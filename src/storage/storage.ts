import { isValidName, sanitizeName, sanitizeProfile, ID_PATTERN } from './sanitize';
import { migrateProfile } from './migrate';
import {
  SCHEMA_VERSION,
  emptyProfile,
  type GlobalSettings,
  type Lang,
  type Profile,
  type ProfileSummary,
  type StorageIndex,
} from './schema';
import { isAvatarId } from '../data/avatars';

/**
 * Persistence layer (ARCHITECTURE.md section 7, DATA_MODEL.md sections 2 and 9).
 * Named AppStorage (not Storage) so it does not shadow the DOM `Storage` type.
 */

export const KEY_PREFIX = 'tfg:v1:';
export const INDEX_KEY = `${KEY_PREFIX}index`;
export const GLOBAL_KEY = `${KEY_PREFIX}global`;
export const PROFILE_PREFIX = `${KEY_PREFIX}profile:`;
export const QUARANTINE_PREFIX = `${KEY_PREFIX}quarantine:`;
export const PROBE_KEY = `${KEY_PREFIX}probe`;

export type SaveFailure = 'quota' | 'blocked' | 'unknown';
export type SaveResult = { ok: true } | { ok: false; reason: SaveFailure };
export type CreateResult =
  { ok: true; profile: Profile } | { ok: false; reason: SaveFailure | 'invalid-name' };

/** Something the user should know about after start-up. UI turns these into messages. */
export type StorageIssue =
  | { kind: 'index-corrupt' }
  | { kind: 'profile-corrupt'; id: string }
  | { kind: 'profile-recovered'; id: string; name: string }
  | { kind: 'profile-newer'; id: string };

export interface AppStorage {
  listProfiles(): ProfileSummary[];
  getActiveProfileId(): string | null;
  setActiveProfileId(id: string | null): SaveResult;
  createProfile(name: string, avatarId: string, lang?: Lang): CreateResult;
  getProfile(id: string): Profile | null;
  /** Bumps `revision`/`updatedAt` on the given object, then writes it. */
  saveProfile(p: Profile): SaveResult;
  /** Writes the profile exactly as given (used by import/merge, which manage revision themselves). */
  putProfile(p: Profile): SaveResult;
  deleteProfile(id: string): SaveResult;
  getGlobalSettings(): GlobalSettings;
  setGlobalSettings(s: GlobalSettings): SaveResult;
  isPersistent(): boolean;
  /** Returns start-up issues once, then forgets them. */
  takeIssues(): StorageIssue[];
}

/** The few operations we need from localStorage, so tests can swap in fakes. */
export interface KvBackend {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
  keys(): string[];
}

export class MemoryBackend implements KvBackend {
  private readonly map = new Map<string, string>();
  getItem(key: string): string | null {
    return this.map.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    this.map.set(key, value);
  }
  removeItem(key: string): void {
    this.map.delete(key);
  }
  keys(): string[] {
    return [...this.map.keys()];
  }
}

export function backendFromWebStorage(
  ls: Pick<Storage, 'getItem' | 'setItem' | 'removeItem' | 'key' | 'length'>,
): KvBackend {
  return {
    getItem: (k) => ls.getItem(k),
    setItem: (k, v) => ls.setItem(k, v),
    removeItem: (k) => ls.removeItem(k),
    keys: () => {
      const out: string[] = [];
      for (let i = 0; i < ls.length; i++) {
        const k = ls.key(i);
        if (k !== null) out.push(k);
      }
      return out;
    },
  };
}

export interface StorageDeps {
  /** ISO 8601 UTC "now". Injected so tests are deterministic. */
  now: () => string;
  newId: () => string;
  /** Used when a stored profile has no valid name. Provided by the UI layer (i18n). */
  fallbackName: () => string;
}

export function classifyError(error: unknown): SaveFailure {
  const e = error as { name?: string; code?: number } | null;
  if (
    e &&
    (e.name === 'QuotaExceededError' ||
      e.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
      e.code === 22 ||
      e.code === 1014)
  ) {
    return 'quota';
  }
  if (e && e.name === 'SecurityError') return 'blocked';
  return 'unknown';
}

function emptyIndex(): StorageIndex {
  return { schemaVersion: SCHEMA_VERSION, profiles: [], activeId: null };
}

function parseJson(raw: string): { ok: true; value: unknown } | { ok: false } {
  try {
    return { ok: true, value: JSON.parse(raw) as unknown };
  } catch {
    return { ok: false };
  }
}

function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

class KeyValueStorage implements AppStorage {
  private index: StorageIndex = emptyIndex();
  private issues: StorageIssue[] = [];

  constructor(
    private readonly backend: KvBackend,
    private readonly persistent: boolean,
    private readonly deps: StorageDeps,
  ) {
    this.repair();
  }

  isPersistent(): boolean {
    return this.persistent;
  }

  takeIssues(): StorageIssue[] {
    const out = this.issues;
    this.issues = [];
    return out;
  }

  // ---- start-up repair -------------------------------------------------------------------------

  /**
   * Reads the index, checks every profile key, and fixes what it can. Nothing is deleted without a
   * copy in a `quarantine` key first (DATA_MODEL.md section 2, ARCHITECTURE.md section 7).
   */
  private repair(): void {
    let changed = false;

    const rawIndex = this.safeGet(INDEX_KEY);
    if (rawIndex !== null) {
      const parsed = parseJson(rawIndex);
      const value = parsed.ok ? parsed.value : null;
      if (isObject(value) && Array.isArray(value.profiles)) {
        this.index = this.readIndex(value);
      } else {
        this.quarantine('index', INDEX_KEY, rawIndex, 'index-unreadable');
        this.issues.push({ kind: 'index-corrupt' });
        changed = true;
      }
    }

    const known = new Map(this.index.profiles.map((p) => [p.id, p]));
    const seen = new Set<string>();
    for (const key of this.backend.keys()) {
      if (!key.startsWith(PROFILE_PREFIX)) continue;
      const id = key.slice(PROFILE_PREFIX.length);
      seen.add(id);
      const raw = this.safeGet(key);
      if (raw === null) continue;

      const loaded = this.parseStoredProfile(raw, id);
      if (loaded.kind === 'newer') {
        // Written by a newer app version: keep untouched, keep listed if it was already.
        this.issues.push({ kind: 'profile-newer', id });
        continue;
      }
      if (loaded.kind === 'corrupt') {
        const saved = this.quarantine('profile', key, raw, 'profile-unreadable');
        if (saved) this.backend.removeItem(key);
        this.index.profiles = this.index.profiles.filter((p) => p.id !== id);
        this.issues.push({ kind: 'profile-corrupt', id });
        changed = true;
        continue;
      }
      const p = loaded.profile;
      const summary = known.get(id);
      if (!summary) {
        this.index.profiles.push(this.summaryOf(p, null));
        this.issues.push({ kind: 'profile-recovered', id, name: p.name });
        changed = true;
      } else if (summary.name !== p.name || summary.avatarId !== p.avatarId) {
        summary.name = p.name;
        summary.avatarId = p.avatarId;
        changed = true;
      }
    }

    // Index entries whose data key vanished cannot be opened; drop them from the list.
    const before = this.index.profiles.length;
    this.index.profiles = this.index.profiles.filter((p) => seen.has(p.id));
    if (this.index.profiles.length !== before) changed = true;

    if (
      this.index.activeId !== null &&
      !this.index.profiles.some((p) => p.id === this.index.activeId)
    ) {
      this.index.activeId = null;
      changed = true;
    }
    if (changed) this.writeIndex();
  }

  private readIndex(value: Record<string, unknown>): StorageIndex {
    const profiles: ProfileSummary[] = [];
    for (const item of value.profiles as unknown[]) {
      if (!isObject(item) || typeof item.id !== 'string' || !ID_PATTERN.test(item.id)) continue;
      if (profiles.some((p) => p.id === item.id)) continue;
      const name = sanitizeName(item.name);
      profiles.push({
        id: item.id,
        name: isValidName(name) ? name : this.deps.fallbackName(),
        avatarId: isAvatarId(item.avatarId) ? item.avatarId : 'owl',
        createdAt: typeof item.createdAt === 'string' ? item.createdAt : this.deps.now(),
        lastPlayedAt: typeof item.lastPlayedAt === 'string' ? item.lastPlayedAt : null,
      });
    }
    const activeId = typeof value.activeId === 'string' ? value.activeId : null;
    return { schemaVersion: SCHEMA_VERSION, profiles, activeId };
  }

  private parseStoredProfile(
    raw: string,
    expectedId: string,
  ): { kind: 'ok'; profile: Profile } | { kind: 'corrupt' } | { kind: 'newer' } {
    const parsed = parseJson(raw);
    if (!parsed.ok) return { kind: 'corrupt' };
    const migrated = migrateProfile(parsed.value);
    if (!migrated.ok) return { kind: migrated.reason === 'newer' ? 'newer' : 'corrupt' };
    const result = sanitizeProfile(migrated.data, {
      now: this.deps.now(),
      fallbackName: this.deps.fallbackName(),
      lang: this.getGlobalSettings().lang ?? 'en',
    });
    if (!result || result.profile.id !== expectedId) return { kind: 'corrupt' };
    return { kind: 'ok', profile: result.profile };
  }

  private quarantine(label: string, key: string, raw: string, reason: string): boolean {
    const stamp = Date.parse(this.deps.now());
    let name = `${QUARANTINE_PREFIX}${Number.isNaN(stamp) ? 0 : stamp}`;
    for (let n = 1; this.safeGet(name) !== null; n++) name = `${QUARANTINE_PREFIX}${stamp}-${n}`;
    const wrapper = JSON.stringify({ label, key, reason, savedAt: this.deps.now(), raw });
    return this.write(name, wrapper).ok;
  }

  // ---- low-level helpers -----------------------------------------------------------------------

  private safeGet(key: string): string | null {
    try {
      return this.backend.getItem(key);
    } catch {
      return null;
    }
  }

  private write(key: string, value: string): SaveResult {
    try {
      this.backend.setItem(key, value);
      return { ok: true };
    } catch (error) {
      return { ok: false, reason: classifyError(error) };
    }
  }

  private writeIndex(): SaveResult {
    return this.write(INDEX_KEY, JSON.stringify(this.index));
  }

  private summaryOf(p: Profile, lastPlayedAt: string | null): ProfileSummary {
    return { id: p.id, name: p.name, avatarId: p.avatarId, createdAt: p.createdAt, lastPlayedAt };
  }

  // ---- AppStorage ------------------------------------------------------------------------------

  listProfiles(): ProfileSummary[] {
    return this.index.profiles.map((p) => ({ ...p }));
  }

  getActiveProfileId(): string | null {
    return this.index.activeId;
  }

  setActiveProfileId(id: string | null): SaveResult {
    if (id !== null) {
      const entry = this.index.profiles.find((p) => p.id === id);
      if (!entry) return { ok: false, reason: 'unknown' };
      entry.lastPlayedAt = this.deps.now();
    }
    this.index.activeId = id;
    return this.writeIndex();
  }

  createProfile(name: string, avatarId: string, lang?: Lang): CreateResult {
    const clean = sanitizeName(name);
    if (!isValidName(clean)) return { ok: false, reason: 'invalid-name' };
    const now = this.deps.now();
    const profile = emptyProfile({
      id: this.deps.newId(),
      name: clean,
      avatarId: isAvatarId(avatarId) ? avatarId : undefined,
      now,
      lang: lang ?? this.getGlobalSettings().lang ?? 'en',
    });
    const saved = this.putProfile(profile);
    return saved.ok ? { ok: true, profile } : saved;
  }

  getProfile(id: string): Profile | null {
    if (!ID_PATTERN.test(id)) return null;
    const raw = this.safeGet(PROFILE_PREFIX + id);
    if (raw === null) return null;
    const loaded = this.parseStoredProfile(raw, id);
    return loaded.kind === 'ok' ? loaded.profile : null;
  }

  saveProfile(p: Profile): SaveResult {
    const prevRevision = p.revision;
    const prevUpdated = p.updatedAt;
    p.revision = prevRevision + 1;
    p.updatedAt = this.deps.now();
    const result = this.putProfile(p);
    if (!result.ok) {
      p.revision = prevRevision;
      p.updatedAt = prevUpdated;
    }
    return result;
  }

  putProfile(p: Profile): SaveResult {
    // Data key first, then the index: if we are interrupted in between, repair() finds the orphan.
    const written = this.write(PROFILE_PREFIX + p.id, JSON.stringify(p));
    if (!written.ok) return written;
    const existing = this.index.profiles.find((s) => s.id === p.id);
    if (existing) {
      existing.name = p.name;
      existing.avatarId = p.avatarId;
    } else {
      this.index.profiles.push(this.summaryOf(p, null));
    }
    return this.writeIndex();
  }

  deleteProfile(id: string): SaveResult {
    try {
      this.backend.removeItem(PROFILE_PREFIX + id);
    } catch (error) {
      return { ok: false, reason: classifyError(error) };
    }
    this.index.profiles = this.index.profiles.filter((p) => p.id !== id);
    if (this.index.activeId === id) this.index.activeId = null;
    return this.writeIndex();
  }

  getGlobalSettings(): GlobalSettings {
    const raw = this.safeGet(GLOBAL_KEY);
    if (raw !== null) {
      const parsed = parseJson(raw);
      if (parsed.ok && isObject(parsed.value)) {
        const lang = parsed.value.lang;
        return {
          schemaVersion: SCHEMA_VERSION,
          lang: lang === 'en' || lang === 'vi' ? lang : null,
        };
      }
    }
    return { schemaVersion: SCHEMA_VERSION, lang: null };
  }

  setGlobalSettings(s: GlobalSettings): SaveResult {
    return this.write(GLOBAL_KEY, JSON.stringify({ schemaVersion: SCHEMA_VERSION, lang: s.lang }));
  }
}

export class LocalStorageImpl extends KeyValueStorage {
  constructor(backend: KvBackend, deps: StorageDeps) {
    super(backend, true, deps);
  }
}

/** Used when localStorage is unavailable (private mode, blocked). Data lives until the tab closes. */
export class MemoryStorageImpl extends KeyValueStorage {
  constructor(deps: StorageDeps, backend: KvBackend = new MemoryBackend()) {
    super(backend, false, deps);
  }
}

/**
 * Picks localStorage when it really works (a write/delete probe), otherwise memory.
 * `getWebStorage` is a function because merely reading `window.localStorage` can throw.
 */
export function openStorage(
  deps: StorageDeps,
  getWebStorage: () => Pick<Storage, 'getItem' | 'setItem' | 'removeItem' | 'key' | 'length'>,
): AppStorage {
  try {
    const ls = getWebStorage();
    ls.setItem(PROBE_KEY, '1');
    ls.removeItem(PROBE_KEY);
    return new LocalStorageImpl(backendFromWebStorage(ls), deps);
  } catch {
    return new MemoryStorageImpl(deps);
  }
}

import { checksumOf } from './hash';
import { mergeProfiles } from './merge';
import { migrateProfile } from './migrate';
import { sanitizeProfile } from './sanitize';
import { APP_ID, APP_VERSION, LIMITS, SCHEMA_VERSION, type Lang, type Profile } from './schema';
import type { AppStorage, SaveFailure } from './storage';

/** Export/import of profiles as JSON files (DATA_MODEL.md sections 5-7). No DOM access here. */

export const EXPORT_FORMAT = 'profile-export';
const MAX_PROFILES_PER_FILE = 50;

export interface ExportFile {
  app: typeof APP_ID;
  format: typeof EXPORT_FORMAT;
  schemaVersion: number;
  appVersion: string;
  exportedAt: string;
  profiles: Profile[];
  checksum: string;
}

export function buildExport(profiles: readonly Profile[], exportedAt: string): ExportFile {
  // JSON round trip so the checksum covers exactly what ends up in the file.
  const plain = JSON.parse(JSON.stringify(profiles)) as Profile[];
  return {
    app: APP_ID,
    format: EXPORT_FORMAT,
    schemaVersion: SCHEMA_VERSION,
    appVersion: APP_VERSION,
    exportedAt,
    profiles: plain,
    checksum: checksumOf(plain),
  };
}

export function serializeExport(file: ExportFile): string {
  return JSON.stringify(file, null, 2);
}

// Combining accents (U+0300-U+036F) and the Vietnamese d-with-stroke (U+0110, U+0111), as code
// points so this file contains no accented or invisible characters.
const COMBINING_MARKS = new RegExp(
  '[' + String.fromCharCode(0x300) + '-' + String.fromCharCode(0x36f) + ']',
  'g',
);
const D_STROKE_LOWER = new RegExp(String.fromCharCode(0x111), 'g');
const D_STROKE_UPPER = new RegExp(String.fromCharCode(0x110), 'g');

/** Letters, digits and dashes only; Vietnamese accents removed. Falls back to "profile". */
export function slugify(name: string): string {
  const slug = name
    .normalize('NFD')
    .replace(COMBINING_MARKS, '')
    .replace(D_STROKE_LOWER, 'd')
    .replace(D_STROKE_UPPER, 'D')
    .replace(/[^A-Za-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .toLowerCase();
  return slug === '' ? 'profile' : slug;
}

export function exportFileName(name: string, localDate: string): string {
  return `typing-fun_${slugify(name)}_${localDate}.json`;
}

/** After a successful export the profile remembers when it was last backed up. */
export function markExported(profile: Profile, nowIso: string): void {
  profile.backup.lastExportAt = nowIso;
  profile.backup.lastExportSessions = profile.totals.sessions;
  profile.backup.lastExportStreak = profile.streak.current;
}

export type ImportError =
  | 'too-large'
  | 'not-json'
  | 'wrong-app'
  | 'wrong-format'
  | 'bad-version'
  | 'newer-version'
  | 'no-profiles';

export interface ImportedProfile {
  profile: Profile;
  /** What had to be repaired while reading (empty for a clean file). */
  report: string[];
}

export type ParseResult =
  | { ok: false; error: ImportError }
  | {
      ok: true;
      exportedAt: string | null;
      checksumOk: boolean;
      profiles: ImportedProfile[];
      /** Entries that could not be read at all. */
      skipped: number;
    };

export interface ParseOptions {
  now: string;
  fallbackName: string;
  lang: Lang;
}

/** Validates an export file. Pure: it never touches storage, so a bad file changes nothing. */
export function parseImport(text: string, opts: ParseOptions): ParseResult {
  if (new TextEncoder().encode(text).length > LIMITS.importBytes) {
    return { ok: false, error: 'too-large' };
  }
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return { ok: false, error: 'not-json' };
  }
  if (typeof data !== 'object' || data === null || Array.isArray(data)) {
    return { ok: false, error: 'wrong-app' };
  }
  const file = data as Record<string, unknown>;
  if (file.app !== APP_ID) return { ok: false, error: 'wrong-app' };
  if (file.format !== EXPORT_FORMAT) return { ok: false, error: 'wrong-format' };
  const version = file.schemaVersion;
  if (typeof version !== 'number' || !Number.isInteger(version) || version < 1) {
    return { ok: false, error: 'bad-version' };
  }
  if (version > SCHEMA_VERSION) return { ok: false, error: 'newer-version' };
  if (!Array.isArray(file.profiles) || file.profiles.length === 0) {
    return { ok: false, error: 'no-profiles' };
  }

  const checksumOk =
    typeof file.checksum === 'string' && file.checksum === checksumOf(file.profiles);
  const exportedAt =
    typeof file.exportedAt === 'string' && !Number.isNaN(Date.parse(file.exportedAt))
      ? new Date(file.exportedAt).toISOString()
      : null;

  const profiles: ImportedProfile[] = [];
  const seen = new Set<string>();
  let skipped = 0;
  for (const raw of file.profiles.slice(0, MAX_PROFILES_PER_FILE)) {
    const migrated = migrateProfile(raw);
    const result = migrated.ok ? sanitizeProfile(migrated.data, opts) : null;
    if (!result || seen.has(result.profile.id)) {
      skipped++;
      continue;
    }
    seen.add(result.profile.id);
    profiles.push(result);
  }
  skipped += Math.max(0, file.profiles.length - MAX_PROFILES_PER_FILE);
  if (profiles.length === 0) return { ok: false, error: 'no-profiles' };
  return { ok: true, exportedAt, checksumOk, profiles, skipped };
}

export type ImportAction = 'create' | 'merge' | 'replace';

export interface ImportDecision {
  profile: Profile;
  action: ImportAction;
}

export interface ImportOutcome {
  applied: { id: string; name: string; action: ImportAction }[];
  failed: { id: string; name: string; reason: SaveFailure | 'missing-local' }[];
}

/**
 * Writes the already-validated profiles. Each profile is its own storage key, so one failure
 * (for example a full disk) leaves the others intact and is reported.
 */
export function applyImport(
  storage: AppStorage,
  decisions: readonly ImportDecision[],
  opts: { exportedAt: string | null },
): ImportOutcome {
  const outcome: ImportOutcome = { applied: [], failed: [] };
  for (const { profile, action } of decisions) {
    const local = action === 'create' ? null : storage.getProfile(profile.id);
    if (action !== 'create' && local === null) {
      // The local copy vanished between the preview and now; treat it as a new profile.
      const saved = storage.putProfile(profile);
      record(outcome, profile, 'create', saved);
      continue;
    }

    let next: Profile = profile;
    if (action === 'merge' && local) {
      next = mergeProfiles(
        local,
        profile,
        opts.exportedAt ? { incomingExportedAt: opts.exportedAt } : {},
      );
    } else if (action === 'replace' && local) {
      next = { ...profile, revision: Math.max(local.revision, profile.revision) + 1 };
    }
    record(outcome, next, action, storage.putProfile(next));
  }
  return outcome;
}

function record(
  outcome: ImportOutcome,
  profile: Profile,
  action: ImportAction,
  result: { ok: true } | { ok: false; reason: SaveFailure },
): void {
  if (result.ok) outcome.applied.push({ id: profile.id, name: profile.name, action });
  else outcome.failed.push({ id: profile.id, name: profile.name, reason: result.reason });
}

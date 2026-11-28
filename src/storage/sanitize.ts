import { isAvatarId, DEFAULT_AVATAR_ID } from '../data/avatars';
import {
  LIMITS,
  SCHEMA_VERSION,
  defaultSettings,
  type BackupState,
  type DayActivity,
  type KeyStat,
  type Lang,
  type Profile,
  type ProfileSettings,
  type Progress,
  type Records,
  type SessionSummary,
  type Stars,
  type StreakState,
  type TopEntry,
  type Totals,
  type UnitProgress,
  type UnitRecord,
} from './schema';

/**
 * Turns untrusted data (a JSON import, or a localStorage value) into a valid Profile.
 * Rules: DATA_MODEL.md section 6 step 6. Wrong types or out-of-range values are replaced by
 * defaults and mentioned in `report`; unknown keys are dropped. Never throws.
 */

export const ID_PATTERN = /^[0-9a-f]{32}$/;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const ISO_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?Z$/;
const FORBIDDEN_KEYS = new Set(['__proto__']);
const MAX_KEY_LENGTH = 24;

// Control characters (C0, DEL, C1), zero-width and bidi marks have no place in a nickname.
// Built from code points (not written literally) so no invisible characters live in this file.
const HIDDEN_RANGES: ReadonlyArray<readonly [number, number]> = [
  [0x00, 0x1f],
  [0x7f, 0x9f],
  [0x200b, 0x200f],
  [0x202a, 0x202e],
  [0x2066, 0x2069],
  [0xfeff, 0xfeff],
];
const CONTROL_CHARS = new RegExp(
  '[' +
    HIDDEN_RANGES.map(([a, b]) => String.fromCharCode(a) + '-' + String.fromCharCode(b)).join('') +
    ']',
  'g',
);

export function sanitizeName(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const cleaned = raw.replace(CONTROL_CHARS, '').replace(/\s+/g, ' ').trim();
  // Array.from keeps surrogate pairs (emoji) whole when truncating.
  return Array.from(cleaned).slice(0, LIMITS.nameMax).join('').trim();
}

export function isValidName(name: string): boolean {
  const length = Array.from(name).length;
  return length >= LIMITS.nameMin && length <= LIMITS.nameMax;
}

export interface SanitizeResult {
  profile: Profile;
  report: string[];
}

class Reader {
  readonly report: string[] = [];

  constructor(readonly now: string) {}

  note(path: string, why: string): void {
    this.report.push(`${path}: ${why}`);
  }

  isObject(v: unknown): v is Record<string, unknown> {
    return typeof v === 'object' && v !== null && !Array.isArray(v);
  }

  obj(v: unknown, path: string): Record<string, unknown> {
    if (this.isObject(v)) return v;
    if (v !== undefined) this.note(path, 'expected an object');
    return {};
  }

  num(v: unknown, path: string, min: number, max: number, def: number): number {
    if (typeof v === 'number' && Number.isFinite(v)) {
      if (v >= min && v <= max) return v;
      this.note(path, 'out of range');
      return Math.min(max, Math.max(min, v));
    }
    if (v !== undefined) this.note(path, 'expected a number');
    return def;
  }

  int(v: unknown, path: string, min: number, max: number, def: number): number {
    return Math.round(this.num(v, path, min, max, def));
  }

  bool(v: unknown, path: string, def: boolean): boolean {
    if (typeof v === 'boolean') return v;
    if (v !== undefined) this.note(path, 'expected true/false');
    return def;
  }

  oneOf<T extends string | number>(v: unknown, path: string, allowed: readonly T[], def: T): T {
    if ((allowed as readonly unknown[]).includes(v)) return v as T;
    if (v !== undefined) this.note(path, 'unexpected value');
    return def;
  }

  iso(v: unknown, path: string, def: string): string {
    if (typeof v === 'string' && ISO_PATTERN.test(v) && !Number.isNaN(Date.parse(v))) return v;
    if (v !== undefined) this.note(path, 'expected an ISO date');
    return def;
  }

  optIso(v: unknown, path: string): string | undefined {
    if (v === undefined) return undefined;
    const out = this.iso(v, path, '');
    return out === '' ? undefined : out;
  }

  nullableIso(v: unknown, path: string): string | null {
    if (v === null || v === undefined) return null;
    const out = this.iso(v, path, '');
    return out === '' ? null : out;
  }

  day(v: unknown, path: string): string | null {
    if (typeof v === 'string' && DATE_PATTERN.test(v)) return v;
    if (v !== undefined && v !== null) this.note(path, 'expected YYYY-MM-DD');
    return null;
  }

  str(v: unknown, path: string, maxLen: number, def: string): string {
    if (typeof v === 'string') {
      const cleaned = v.replace(CONTROL_CHARS, '');
      if (cleaned.length <= maxLen) return cleaned;
      this.note(path, 'too long');
      return cleaned.slice(0, maxLen);
    }
    if (v !== undefined) this.note(path, 'expected text');
    return def;
  }

  safeKey(key: string, path: string): boolean {
    if (key.length === 0 || key.length > MAX_KEY_LENGTH || FORBIDDEN_KEYS.has(key)) {
      this.note(path, `dropped key ${JSON.stringify(key.slice(0, 10))}`);
      return false;
    }
    return true;
  }
}

const STARS: readonly Stars[] = [0, 1, 2, 3];

function readSettings(r: Reader, raw: unknown, lang: Lang): ProfileSettings {
  const o = r.obj(raw, 'settings');
  const d = defaultSettings(lang);
  return {
    lang: r.oneOf(o.lang, 'settings.lang', ['en', 'vi'], d.lang),
    soundOn: r.bool(o.soundOn, 'settings.soundOn', d.soundOn),
    volume: r.num(o.volume, 'settings.volume', 0, 1, d.volume),
    keyboardHint: r.oneOf(
      o.keyboardHint,
      'settings.keyboardHint',
      ['auto', 'always', 'never'],
      d.keyboardHint,
    ),
    dailyGoalMin: r.oneOf(o.dailyGoalMin, 'settings.dailyGoalMin', [3, 5, 10], d.dailyGoalMin),
    assist: r.bool(o.assist, 'settings.assist', d.assist),
    fontScale: r.oneOf(o.fontScale, 'settings.fontScale', ['m', 'l', 'xl'], d.fontScale),
    reducedMotion: r.bool(o.reducedMotion, 'settings.reducedMotion', d.reducedMotion),
    fingerPatterns: r.bool(o.fingerPatterns, 'settings.fingerPatterns', d.fingerPatterns),
    layoutId: r.str(o.layoutId, 'settings.layoutId', 32, d.layoutId) || d.layoutId,
  };
}

function readProgress(r: Reader, raw: unknown): Progress {
  const o = r.obj(raw, 'progress');
  const units: Record<string, UnitProgress> = {};
  for (const [id, value] of Object.entries(r.obj(o.units, 'progress.units'))) {
    if (!r.safeKey(id, 'progress.units')) continue;
    const p = `progress.units.${id}`;
    const u = r.obj(value, p);
    const unit: UnitProgress = {
      attempts: r.int(u.attempts, `${p}.attempts`, 0, 1_000_000, 0),
      passed: r.bool(u.passed, `${p}.passed`, false),
      bestStars: r.oneOf(u.bestStars, `${p}.bestStars`, STARS, 0),
      bestScore: r.num(u.bestScore, `${p}.bestScore`, 0, 1e9, 0),
      bestAccuracy: r.num(u.bestAccuracy, `${p}.bestAccuracy`, 0, 1, 0),
      bestWpm: r.num(u.bestWpm, `${p}.bestWpm`, 0, 300, 0),
    };
    const first = r.optIso(u.firstPassedAt, `${p}.firstPassedAt`);
    const last = r.optIso(u.lastPlayedAt, `${p}.lastPlayedAt`);
    if (first) unit.firstPassedAt = first;
    if (last) unit.lastPlayedAt = last;
    units[id] = unit;
  }
  return { units, lesson0Done: r.bool(o.lesson0Done, 'progress.lesson0Done', false) };
}

function readKeyStats(r: Reader, raw: unknown): Record<string, KeyStat> {
  const out: Record<string, KeyStat> = {};
  for (const [key, value] of Object.entries(r.obj(raw, 'keyStats'))) {
    if (!r.safeKey(key, 'keyStats')) continue;
    const p = `keyStats.${key}`;
    const s = r.obj(value, p);
    out[key] = {
      n: r.int(s.n, `${p}.n`, 0, 1e9, 0),
      err: r.int(s.err, `${p}.err`, 0, 1e9, 0),
      ms: r.num(s.ms, `${p}.ms`, 0, 1e13, 0),
      msN: r.int(s.msN, `${p}.msN`, 0, 1e9, 0),
    };
  }
  return out;
}

function readSession(r: Reader, raw: unknown, index: number): SessionSummary | null {
  const p = `sessions[${index}]`;
  if (!r.isObject(raw)) {
    r.note(p, 'dropped (not an object)');
    return null;
  }
  const id = r.str(raw.id, `${p}.id`, 64, '');
  const at = r.iso(raw.at, `${p}.at`, '');
  const localDate = r.day(raw.localDate, `${p}.localDate`);
  if (id === '' || at === '' || localDate === null) {
    r.note(p, 'dropped (missing id/at/localDate)');
    return null;
  }
  const session: SessionSummary = {
    id,
    at,
    localDate,
    mode: r.oneOf(raw.mode, `${p}.mode`, ['lesson', 'game', 'weak'], 'lesson'),
    unitId: r.str(raw.unitId, `${p}.unitId`, MAX_KEY_LENGTH, ''),
    score: r.num(raw.score, `${p}.score`, 0, 1e9, 0),
    accuracy: r.num(raw.accuracy, `${p}.accuracy`, 0, 1, 0),
    wpm: r.num(raw.wpm, `${p}.wpm`, 0, 300, 0),
    maxCombo: r.int(raw.maxCombo, `${p}.maxCombo`, 0, 1e6, 0),
    activeMs: r.num(raw.activeMs, `${p}.activeMs`, 0, 1e9, 0),
    result: r.oneOf(raw.result, `${p}.result`, ['passed', 'failed', 'flooded', 'quit'], 'quit'),
    stars: r.oneOf(raw.stars, `${p}.stars`, STARS, 0),
    hintMode: r.oneOf(raw.hintMode, `${p}.hintMode`, ['full', 'color', 'next', 'hidden'], 'full'),
    assist: r.bool(raw.assist, `${p}.assist`, false),
    peeks: r.int(raw.peeks, `${p}.peeks`, 0, 1e6, 0),
  };
  if (raw.maxWater !== undefined) {
    session.maxWater = r.num(raw.maxWater, `${p}.maxWater`, 0, 100, 0);
  }
  if (raw.speedMulEnd !== undefined) {
    session.speedMulEnd = r.num(raw.speedMulEnd, `${p}.speedMulEnd`, 0, 10, 1);
  }
  return session;
}

function readSessions(r: Reader, raw: unknown): SessionSummary[] {
  if (raw === undefined) return [];
  if (!Array.isArray(raw)) {
    r.note('sessions', 'expected a list');
    return [];
  }
  // Only look at a bounded tail so a hostile file cannot make us scan millions of entries.
  const candidates = raw.slice(-LIMITS.sessions * 5);
  const seen = new Set<string>();
  const out: SessionSummary[] = [];
  candidates.forEach((item, i) => {
    const s = readSession(r, item, i);
    if (s && !seen.has(s.id)) {
      seen.add(s.id);
      out.push(s);
    }
  });
  if (out.length > LIMITS.sessions) r.note('sessions', `trimmed to ${LIMITS.sessions}`);
  return out.slice(-LIMITS.sessions);
}

/** Score descending; ties broken by date then unit so the order is deterministic. */
export function sortTop(entries: readonly TopEntry[]): TopEntry[] {
  return [...entries].sort(
    (a, b) =>
      b.score - a.score ||
      (a.at < b.at ? -1 : a.at > b.at ? 1 : 0) ||
      a.unitId.localeCompare(b.unitId),
  );
}

function readTop(r: Reader, raw: unknown): TopEntry[] {
  if (raw === undefined) return [];
  if (!Array.isArray(raw)) {
    r.note('records.top', 'expected a list');
    return [];
  }
  const out: TopEntry[] = [];
  raw.slice(0, 100).forEach((item, i) => {
    const p = `records.top[${i}]`;
    if (!r.isObject(item)) return;
    const at = r.iso(item.at, `${p}.at`, '');
    const localDate = r.day(item.localDate, `${p}.localDate`);
    if (at === '' || localDate === null) return;
    out.push({
      unitId: r.str(item.unitId, `${p}.unitId`, MAX_KEY_LENGTH, ''),
      score: r.num(item.score, `${p}.score`, 0, 1e9, 0),
      accuracy: r.num(item.accuracy, `${p}.accuracy`, 0, 1, 0),
      wpm: r.num(item.wpm, `${p}.wpm`, 0, 300, 0),
      at,
      localDate,
    });
  });
  return sortTop(out).slice(0, LIMITS.topEntries);
}

function readRecords(r: Reader, raw: unknown): Records {
  const o = r.obj(raw, 'records');
  const perUnit: Record<string, UnitRecord> = {};
  for (const [id, value] of Object.entries(r.obj(o.perUnit, 'records.perUnit'))) {
    if (!r.safeKey(id, 'records.perUnit')) continue;
    const p = `records.perUnit.${id}`;
    const u = r.obj(value, p);
    perUnit[id] = {
      score: r.num(u.score, `${p}.score`, 0, 1e9, 0),
      accuracy: r.num(u.accuracy, `${p}.accuracy`, 0, 1, 0),
      wpm: r.num(u.wpm, `${p}.wpm`, 0, 300, 0),
      at: r.iso(u.at, `${p}.at`, r.now),
    };
  }
  return {
    top: readTop(r, o.top),
    perUnit,
    bestCombo: r.int(o.bestCombo, 'records.bestCombo', 0, 1e6, 0),
    bestWpm: r.num(o.bestWpm, 'records.bestWpm', 0, 300, 0),
    bestAccuracy: r.num(o.bestAccuracy, 'records.bestAccuracy', 0, 1, 0),
  };
}

function readStreak(r: Reader, raw: unknown): StreakState {
  const o = r.obj(raw, 'streak');
  const frozen: string[] = [];
  if (Array.isArray(o.frozenDates)) {
    for (const d of o.frozenDates.slice(-LIMITS.frozenDates)) {
      const day = r.day(d, 'streak.frozenDates');
      if (day) frozen.push(day);
    }
  } else if (o.frozenDates !== undefined) {
    r.note('streak.frozenDates', 'expected a list');
  }
  const current = r.int(o.current, 'streak.current', 0, 100_000, 0);
  const best = r.int(o.best, 'streak.best', 0, 100_000, 0);
  return {
    current,
    best: Math.max(best, current),
    lastGoalDate: r.day(o.lastGoalDate, 'streak.lastGoalDate'),
    freezes: r.int(o.freezes, 'streak.freezes', 0, 1, 1),
    freezeWeek: r.str(o.freezeWeek, 'streak.freezeWeek', 10, ''),
    frozenDates: frozen,
  };
}

function readActivity(r: Reader, raw: unknown): Record<string, DayActivity> {
  const out: Record<string, DayActivity> = {};
  const entries = Object.entries(r.obj(raw, 'activity')).filter(([day]) => DATE_PATTERN.test(day));
  // Keep the newest 120 days; date strings sort chronologically.
  entries.sort(([a], [b]) => (a < b ? -1 : 1));
  if (entries.length > LIMITS.activityDays) {
    r.note('activity', `trimmed to ${LIMITS.activityDays} days`);
  }
  for (const [day, value] of entries.slice(-LIMITS.activityDays)) {
    const p = `activity.${day}`;
    const a = r.obj(value, p);
    out[day] = {
      ms: r.num(a.ms, `${p}.ms`, 0, 86_400_000, 0),
      sessions: r.int(a.sessions, `${p}.sessions`, 0, 100_000, 0),
      goalMet: r.bool(a.goalMet, `${p}.goalMet`, false),
    };
  }
  return out;
}

function readBadges(r: Reader, raw: unknown): Record<string, { at: string; localDate: string }> {
  const out: Record<string, { at: string; localDate: string }> = {};
  for (const [id, value] of Object.entries(r.obj(raw, 'badges'))) {
    if (!r.safeKey(id, 'badges')) continue;
    const b = r.obj(value, `badges.${id}`);
    const at = r.iso(b.at, `badges.${id}.at`, '');
    const localDate = r.day(b.localDate, `badges.${id}.localDate`);
    if (at === '' || localDate === null) continue;
    out[id] = { at, localDate };
  }
  return out;
}

function readTotals(r: Reader, raw: unknown): Totals {
  const o = r.obj(raw, 'totals');
  const n = (key: keyof Totals, max: number): number => r.num(o[key], `totals.${key}`, 0, max, 0);
  return {
    points: n('points', 1e12),
    activeMs: n('activeMs', 1e13),
    sessions: Math.round(n('sessions', 1e7)),
    charsTyped: Math.round(n('charsTyped', 1e9)),
    wordsTyped: Math.round(n('wordsTyped', 1e9)),
    weakPracticeDone: Math.round(n('weakPracticeDone', 1e7)),
    maxStageReached: Math.round(n('maxStageReached', 5)),
  };
}

function readBackup(r: Reader, raw: unknown): BackupState {
  const o = r.obj(raw, 'backup');
  return {
    lastExportAt: r.nullableIso(o.lastExportAt, 'backup.lastExportAt'),
    lastExportSessions: r.int(o.lastExportSessions, 'backup.lastExportSessions', 0, 1e7, 0),
    lastExportStreak: r.int(o.lastExportStreak, 'backup.lastExportStreak', 0, 100_000, 0),
    lastReminderDismissedAt: r.nullableIso(
      o.lastReminderDismissedAt,
      'backup.lastReminderDismissedAt',
    ),
  };
}

/**
 * Returns null only when the value cannot be a profile at all (not an object, or no usable id).
 * A missing/invalid name is repaired to `fallbackName` rather than rejecting the whole profile.
 */
export function sanitizeProfile(
  raw: unknown,
  opts: { now: string; fallbackName: string; lang?: Lang },
): SanitizeResult | null {
  const r = new Reader(opts.now);
  if (!r.isObject(raw)) return null;
  if (typeof raw.id !== 'string' || !ID_PATTERN.test(raw.id)) return null;

  let name = sanitizeName(raw.name);
  if (!isValidName(name)) {
    r.note('name', 'invalid, replaced');
    name = opts.fallbackName;
  }
  const createdAt = r.iso(raw.createdAt, 'createdAt', opts.now);
  const avatarOk = isAvatarId(raw.avatarId);
  if (!avatarOk) r.note('avatarId', 'unknown avatar, replaced');

  const profile: Profile = {
    schemaVersion: SCHEMA_VERSION,
    id: raw.id,
    name,
    avatarId: avatarOk ? (raw.avatarId as string) : DEFAULT_AVATAR_ID,
    createdAt,
    updatedAt: r.iso(raw.updatedAt, 'updatedAt', createdAt),
    revision: r.int(raw.revision, 'revision', 0, 1e9, 1),
    settings: readSettings(r, raw.settings, opts.lang ?? 'en'),
    progress: readProgress(r, raw.progress),
    keyStats: readKeyStats(r, raw.keyStats),
    sessions: readSessions(r, raw.sessions),
    records: readRecords(r, raw.records),
    streak: readStreak(r, raw.streak),
    activity: readActivity(r, raw.activity),
    badges: readBadges(r, raw.badges),
    totals: readTotals(r, raw.totals),
    backup: readBackup(r, raw.backup),
  };
  return { profile, report: r.report };
}

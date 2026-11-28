import {
  LIMITS,
  type BackupState,
  type DayActivity,
  type KeyStat,
  type Profile,
  type SessionSummary,
  type StreakState,
  type TopEntry,
  type UnitProgress,
  type UnitRecord,
} from './schema';
import { sortTop } from './sanitize';

/**
 * Merge two copies of the same profile (DATA_MODEL.md section 7). Goal: never lose an achievement,
 * never silently lower progress. Idempotent (merge(a, a) equals a, except `revision`) and, apart
 * from the "take the newer copy" fields, commutative. Both properties are covered by tests.
 */

const maxIso = (a: string, b: string): string => (a >= b ? a : b);
const minIso = (a: string, b: string): string => (a <= b ? a : b);

function maxIsoNullable(a: string | null, b: string | null): string | null {
  if (a === null) return b;
  if (b === null) return a;
  return maxIso(a, b);
}

function optional(
  a: string | undefined,
  b: string | undefined,
  pick: (x: string, y: string) => string,
) {
  if (a === undefined) return b;
  if (b === undefined) return a;
  return pick(a, b);
}

function mergeUnit(a: UnitProgress, b: UnitProgress): UnitProgress {
  const out: UnitProgress = {
    attempts: Math.max(a.attempts, b.attempts),
    passed: a.passed || b.passed,
    bestStars: Math.max(a.bestStars, b.bestStars) as UnitProgress['bestStars'],
    bestScore: Math.max(a.bestScore, b.bestScore),
    bestAccuracy: Math.max(a.bestAccuracy, b.bestAccuracy),
    bestWpm: Math.max(a.bestWpm, b.bestWpm),
  };
  const first = optional(a.firstPassedAt, b.firstPassedAt, minIso);
  const last = optional(a.lastPlayedAt, b.lastPlayedAt, maxIso);
  if (first !== undefined) out.firstPassedAt = first;
  if (last !== undefined) out.lastPlayedAt = last;
  return out;
}

/** Union of two keyed maps; entries present in both are combined with `both`. */
function mergeMaps<T>(
  a: Record<string, T>,
  b: Record<string, T>,
  both: (x: T, y: T) => T,
): Record<string, T> {
  const out: Record<string, T> = {};
  for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const x = a[key];
    const y = b[key];
    if (x !== undefined && y !== undefined) out[key] = both(x, y);
    else out[key] = (x ?? y) as T;
  }
  return out;
}

function mergeKeyStat(a: KeyStat, b: KeyStat): KeyStat {
  // Adding would double count when both copies share history, so keep the one with more samples.
  if (a.n !== b.n) return a.n > b.n ? a : b;
  return a.err >= b.err ? a : b;
}

function mergeUnitRecord(a: UnitRecord, b: UnitRecord): UnitRecord {
  const better = a.score >= b.score ? a : b;
  return {
    score: Math.max(a.score, b.score),
    accuracy: Math.max(a.accuracy, b.accuracy),
    wpm: Math.max(a.wpm, b.wpm),
    at: better.at,
  };
}

function mergeSessions(a: SessionSummary[], b: SessionSummary[]): SessionSummary[] {
  const byId = new Map<string, SessionSummary>();
  for (const s of [...a, ...b]) if (!byId.has(s.id)) byId.set(s.id, s);
  return [...byId.values()]
    .sort((x, y) => (x.at < y.at ? -1 : x.at > y.at ? 1 : x.id < y.id ? -1 : 1))
    .slice(-LIMITS.sessions);
}

function mergeTop(a: TopEntry[], b: TopEntry[]): TopEntry[] {
  const byKey = new Map<string, TopEntry>();
  for (const e of [...a, ...b]) {
    const key = `${e.unitId}|${e.at}|${e.score}`;
    if (!byKey.has(key)) byKey.set(key, e);
  }
  return sortTop([...byKey.values()]).slice(0, LIMITS.topEntries);
}

function mergeActivity(
  a: Record<string, DayActivity>,
  b: Record<string, DayActivity>,
): Record<string, DayActivity> {
  const merged = mergeMaps(a, b, (x, y) => ({
    ms: Math.max(x.ms, y.ms),
    sessions: Math.max(x.sessions, y.sessions),
    goalMet: x.goalMet || y.goalMet,
  }));
  const days = Object.keys(merged).sort().slice(-LIMITS.activityDays);
  const out: Record<string, DayActivity> = {};
  for (const day of days) out[day] = merged[day] as DayActivity;
  return out;
}

function pickStreak(a: StreakState, b: StreakState): StreakState {
  // The streak fields only make sense as a block, so take one copy whole.
  let winner: StreakState;
  if (a.lastGoalDate !== b.lastGoalDate) {
    winner = (a.lastGoalDate ?? '') > (b.lastGoalDate ?? '') ? a : b;
  } else {
    winner = a.current >= b.current ? a : b;
  }
  return {
    ...winner,
    best: Math.max(a.best, b.best, winner.current),
    frozenDates: [...winner.frozenDates],
  };
}

function mergeBackup(a: BackupState, b: BackupState, incomingExportedAt?: string): BackupState {
  let lastExportAt = maxIsoNullable(a.lastExportAt, b.lastExportAt);
  // The file we are importing is itself a backup, taken at its exportedAt.
  if (incomingExportedAt) lastExportAt = maxIsoNullable(lastExportAt, incomingExportedAt);
  return {
    lastExportAt,
    lastExportSessions: Math.max(a.lastExportSessions, b.lastExportSessions),
    lastExportStreak: Math.max(a.lastExportStreak, b.lastExportStreak),
    lastReminderDismissedAt: maxIsoNullable(a.lastReminderDismissedAt, b.lastReminderDismissedAt),
  };
}

export interface MergeOptions {
  /** When merging an imported file, its `exportedAt` counts as a backup of the merged result. */
  incomingExportedAt?: string;
}

export function mergeProfiles(a: Profile, b: Profile, opts: MergeOptions = {}): Profile {
  if (a.id !== b.id) throw new Error('mergeProfiles: profiles have different ids');
  // On equal timestamps prefer `a` (the local copy); only these "newer wins" fields can differ
  // between merge(a, b) and merge(b, a).
  const newer = b.updatedAt > a.updatedAt ? b : a;

  return {
    schemaVersion: newer.schemaVersion,
    id: a.id,
    name: newer.name,
    avatarId: newer.avatarId,
    createdAt: minIso(a.createdAt, b.createdAt),
    updatedAt: maxIso(a.updatedAt, b.updatedAt),
    revision: Math.max(a.revision, b.revision) + 1,
    settings: { ...newer.settings },
    progress: {
      units: mergeMaps(a.progress.units, b.progress.units, mergeUnit),
      lesson0Done: a.progress.lesson0Done || b.progress.lesson0Done,
    },
    keyStats: mergeMaps(a.keyStats, b.keyStats, mergeKeyStat),
    sessions: mergeSessions(a.sessions, b.sessions),
    records: {
      top: mergeTop(a.records.top, b.records.top),
      perUnit: mergeMaps(a.records.perUnit, b.records.perUnit, mergeUnitRecord),
      bestCombo: Math.max(a.records.bestCombo, b.records.bestCombo),
      bestWpm: Math.max(a.records.bestWpm, b.records.bestWpm),
      bestAccuracy: Math.max(a.records.bestAccuracy, b.records.bestAccuracy),
    },
    streak: pickStreak(a.streak, b.streak),
    activity: mergeActivity(a.activity, b.activity),
    badges: mergeMaps(a.badges, b.badges, (x, y) => (x.at <= y.at ? x : y)),
    totals: {
      points: Math.max(a.totals.points, b.totals.points),
      activeMs: Math.max(a.totals.activeMs, b.totals.activeMs),
      sessions: Math.max(a.totals.sessions, b.totals.sessions),
      charsTyped: Math.max(a.totals.charsTyped, b.totals.charsTyped),
      wordsTyped: Math.max(a.totals.wordsTyped, b.totals.wordsTyped),
      weakPracticeDone: Math.max(a.totals.weakPracticeDone, b.totals.weakPracticeDone),
      maxStageReached: Math.max(a.totals.maxStageReached, b.totals.maxStageReached),
    },
    backup: mergeBackup(a.backup, b.backup, opts.incomingExportedAt),
  };
}

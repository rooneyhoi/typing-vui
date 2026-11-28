import { KEY_STATS, LESSON, WPM_MAX } from '../data/constants';
import type { KeyStat, Stars } from '../storage/schema';

/** Accuracy, speed, stars and per-key statistics (GAME_RULES.md sections 6, 7, 8). */

/** clean / (clean + dirty). With no samples it is 1; use hasSamples() before awarding anything. */
export function accuracyOf(clean: number, dirty: number): number {
  const total = clean + dirty;
  return total === 0 ? 1 : clean / total;
}

export function hasSamples(clean: number, dirty: number): boolean {
  return clean + dirty > 0;
}

/** Words per minute: five keystrokes make a word. 0 when no time has passed. Capped at WPM_MAX. */
export function wpmOf(correctKeystrokes: number, activeMs: number): number {
  if (activeMs <= 0 || correctKeystrokes <= 0) return 0;
  return Math.min(WPM_MAX, correctKeystrokes / 5 / (activeMs / 60000));
}

/**
 * Stars for a lesson. Works on whole counts and whole percentages, so a boundary such as 27 of 30
 * (exactly 90%) is never decided by floating point rounding.
 */
export function lessonStars(clean: number, dirty: number): Stars {
  const total = clean + dirty;
  if (total === 0) return 0;
  const [one, two, three] = LESSON.starPct;
  if (clean * 100 >= total * three) return 3;
  if (clean * 100 >= total * two) return 2;
  if (clean * 100 >= total * one) return 1;
  return 0;
}

export function isLessonPassed(clean: number, dirty: number): boolean {
  return hasSamples(clean, dirty) && clean * 100 >= (clean + dirty) * LESSON.passPct;
}

export type KeyStatBuffer = Record<string, KeyStat>;

/** Records one required character as resolved. `reactionMs` only for clean characters. */
export function recordKey(
  buffer: KeyStatBuffer,
  ch: string,
  outcome: { dirty: boolean; reactionMs?: number },
): void {
  const stat = (buffer[ch] ??= { n: 0, err: 0, ms: 0, msN: 0 });
  stat.n += 1;
  if (outcome.dirty) stat.err += 1;
  const ms = outcome.reactionMs;
  if (!outcome.dirty && ms !== undefined && ms >= 0 && ms < KEY_STATS.reactionCapMs) {
    stat.ms += ms;
    stat.msN += 1;
  }
}

/**
 * Adds a session's buffer to the stored per-key totals (DATA_MODEL.md section 4). A key whose
 * sample count passes the limit has its history halved, so a mistake from months ago stops
 * counting once the key has improved.
 */
export function mergeKeyStats(stored: KeyStatBuffer, session: KeyStatBuffer): KeyStatBuffer {
  const out: KeyStatBuffer = {};
  for (const [ch, s] of Object.entries(stored)) out[ch] = { ...s };
  for (const [ch, add] of Object.entries(session)) {
    const base = (out[ch] ??= { n: 0, err: 0, ms: 0, msN: 0 });
    base.n += add.n;
    base.err += add.err;
    base.ms += add.ms;
    base.msN += add.msN;
    if (base.n > KEY_STATS.halveAbove) {
      base.n = Math.round(base.n / 2);
      base.err = Math.round(base.err / 2);
      base.ms = base.ms / 2;
      base.msN = Math.round(base.msN / 2);
    }
  }
  return out;
}

/** The keys with the most mistakes in a session, worst first (for "keys to practise"). */
export function worstKeys(buffer: KeyStatBuffer, limit = 3): string[] {
  return Object.entries(buffer)
    .filter(([, s]) => s.err > 0)
    .sort(([ka, a], [kb, b]) => b.err - a.err || b.err / b.n - a.err / a.n || (ka < kb ? -1 : 1))
    .slice(0, limit)
    .map(([ch]) => ch);
}

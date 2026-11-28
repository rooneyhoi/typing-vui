import { CAPS_ERROR_THROTTLE_MS, LESSON } from '../data/constants';
import type { Stars } from '../storage/schema';
import {
  isLessonPassed,
  lessonStars,
  accuracyOf,
  recordKey,
  wpmOf,
  worstKeys,
  type KeyStatBuffer,
} from './stats';

/**
 * Typing a drill and a lesson (SPEC section 5.2, GAME_RULES.md sections 5, 6, 8).
 * Time is passed in by the caller (`tMs`), never read from a clock here.
 *
 * Rules worth remembering:
 *  - A wrong key never moves the cursor; the player has to type the right key.
 *  - Each position counts once: "clean" if typed right first time, otherwise "dirty" (once, no
 *    matter how many wrong keys were pressed there).
 *  - Backspace does nothing; it never reaches this module.
 */

export type DrillKeyResult =
  | { type: 'ignored' }
  | { type: 'correct'; index: number; clean: boolean; finished: boolean }
  | { type: 'wrong'; index: number; expected: string; capsLock: boolean };

export interface DrillTotals {
  clean: number;
  dirty: number;
  correctKeystrokes: number;
  wrongKeystrokes: number;
  /** First key to last correct key. */
  activeMs: number;
}

export class DrillRun {
  readonly text: string;
  clean = 0;
  dirty = 0;
  correctKeystrokes = 0;
  wrongKeystrokes = 0;
  readonly keyStats: KeyStatBuffer = {};

  private cursor = 0;
  private wrongHere = 0;
  private readyAtMs: number | null = null;
  private firstKeyAtMs: number | null = null;
  private lastCorrectAtMs: number | null = null;
  private lastCapsWrongAtMs = Number.NEGATIVE_INFINITY;

  constructor(text: string) {
    if (text.length === 0) throw new Error('DrillRun: empty text');
    this.text = text;
  }

  get index(): number {
    return this.cursor;
  }

  get finished(): boolean {
    return this.cursor >= this.text.length;
  }

  get expected(): string | null {
    return this.finished ? null : (this.text[this.cursor] as string);
  }

  /** Call when the text appears on screen: the first character's reaction time starts here. */
  begin(tMs: number): void {
    this.readyAtMs = tMs;
  }

  get activeMs(): number {
    if (this.firstKeyAtMs === null || this.lastCorrectAtMs === null) return 0;
    return Math.max(0, this.lastCorrectAtMs - this.firstKeyAtMs);
  }

  totals(): DrillTotals {
    return {
      clean: this.clean,
      dirty: this.dirty,
      correctKeystrokes: this.correctKeystrokes,
      wrongKeystrokes: this.wrongKeystrokes,
      activeMs: this.activeMs,
    };
  }

  handle(key: string, tMs: number, capsLockOn = false): DrillKeyResult {
    const expected = this.expected;
    if (expected === null) return { type: 'ignored' };
    if (this.firstKeyAtMs === null) this.firstKeyAtMs = tMs;
    const index = this.cursor;

    if (key === expected) {
      // A dirty position was already counted when its first wrong key came in.
      const clean = this.wrongHere === 0;
      if (clean) this.clean += 1;
      recordKey(this.keyStats, expected, {
        dirty: !clean,
        ...(clean && this.readyAtMs !== null ? { reactionMs: tMs - this.readyAtMs } : {}),
      });
      this.correctKeystrokes += 1;
      this.lastCorrectAtMs = tMs;
      this.readyAtMs = tMs;
      this.wrongHere = 0;
      this.cursor += 1;
      return { type: 'correct', index, clean, finished: this.finished };
    }

    // Wrong key. With Caps Lock on, a key that is the same letter in the other case is almost
    // certainly the lock, not a slip: count it as a wrong keystroke at most once per second.
    const capsLock = capsLockOn && key !== expected && key.toLowerCase() === expected.toLowerCase();
    if (this.wrongHere === 0) this.dirty += 1; // once per position, however many wrong keys follow
    this.wrongHere += 1;
    if (capsLock) {
      if (tMs - this.lastCapsWrongAtMs >= CAPS_ERROR_THROTTLE_MS) {
        this.wrongKeystrokes += 1;
        this.lastCapsWrongAtMs = tMs;
      }
    } else {
      this.wrongKeystrokes += 1;
    }
    return { type: 'wrong', index, expected, capsLock };
  }
}

export interface LessonResult {
  clean: number;
  dirty: number;
  accuracy: number;
  correctKeystrokes: number;
  wrongKeystrokes: number;
  activeMs: number;
  wpm: number;
  /** 5 points per clean character (GAME_RULES.md section 5). */
  score: number;
  stars: Stars;
  /** All drills finished and accuracy at or above the pass mark. */
  passed: boolean;
  finished: boolean;
  drillsFinished: number;
  keyStats: KeyStatBuffer;
  worstKeys: string[];
}

export type LessonKeyResult = DrillKeyResult & {
  /** The key finished a drill (the lesson waits for `advance()` unless it was the last one). */
  drillFinished?: boolean;
  lessonFinished?: boolean;
};

export class LessonRun {
  readonly drills: DrillRun[];
  private current = 0;
  private waiting = false;

  constructor(texts: readonly string[]) {
    if (texts.length === 0) throw new Error('LessonRun: no drills');
    this.drills = texts.map((t) => new DrillRun(t));
  }

  get drillIndex(): number {
    return this.current;
  }

  get drill(): DrillRun {
    return this.drills[this.current] as DrillRun;
  }

  /** True after the last drill is done. */
  get finished(): boolean {
    return this.current === this.drills.length - 1 && this.drill.finished;
  }

  /** True between drills: a drill is done and `advance()` has not been called yet. */
  get betweenDrills(): boolean {
    return this.waiting;
  }

  begin(tMs: number): void {
    this.drill.begin(tMs);
  }

  advance(tMs: number): void {
    if (!this.waiting) return;
    this.waiting = false;
    this.current += 1;
    this.drill.begin(tMs);
  }

  handle(key: string, tMs: number, capsLockOn = false): LessonKeyResult {
    if (this.waiting || this.finished) return { type: 'ignored' };
    const result = this.drill.handle(key, tMs, capsLockOn);
    if (result.type === 'correct' && result.finished) {
      if (this.current === this.drills.length - 1) return { ...result, lessonFinished: true };
      this.waiting = true;
      return { ...result, drillFinished: true };
    }
    return result;
  }

  /** Totals so far (also valid for an unfinished lesson that the player leaves). */
  result(): LessonResult {
    let clean = 0;
    let dirty = 0;
    let correct = 0;
    let wrong = 0;
    let activeMs = 0;
    let drillsFinished = 0;
    const keyStats: KeyStatBuffer = {};
    for (const d of this.drills) {
      clean += d.clean;
      dirty += d.dirty;
      correct += d.correctKeystrokes;
      wrong += d.wrongKeystrokes;
      activeMs += d.activeMs;
      if (d.finished) drillsFinished += 1;
      for (const [ch, s] of Object.entries(d.keyStats)) {
        const into = (keyStats[ch] ??= { n: 0, err: 0, ms: 0, msN: 0 });
        into.n += s.n;
        into.err += s.err;
        into.ms += s.ms;
        into.msN += s.msN;
      }
    }
    const finished = this.finished;
    const stars = finished ? lessonStars(clean, dirty) : 0;
    return {
      clean,
      dirty,
      accuracy: accuracyOf(clean, dirty),
      correctKeystrokes: correct,
      wrongKeystrokes: wrong,
      activeMs,
      wpm: wpmOf(correct, activeMs),
      score: LESSON.scorePerCleanChar * clean,
      stars,
      passed: finished && isLessonPassed(clean, dirty),
      finished,
      drillsFinished,
      keyStats,
      worstKeys: worstKeys(keyStats),
    };
  }
}

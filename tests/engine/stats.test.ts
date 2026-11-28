import { describe, expect, it } from 'vitest';
import {
  accuracyOf,
  hasSamples,
  isLessonPassed,
  lessonStars,
  mergeKeyStats,
  recordKey,
  worstKeys,
  wpmOf,
  type KeyStatBuffer,
} from '../../src/engine/stats';

describe('T6 accuracy', () => {
  it('is clean over clean + dirty', () => {
    expect(accuracyOf(80, 20)).toBe(0.8);
    expect(accuracyOf(30, 0)).toBe(1);
  });

  it('is 1 with no samples, and says there were none', () => {
    expect(accuracyOf(0, 0)).toBe(1);
    expect(hasSamples(0, 0)).toBe(false);
    expect(hasSamples(0, 1)).toBe(true);
  });
});

describe('wpm', () => {
  it('counts five keystrokes as a word', () => {
    expect(wpmOf(50, 60000)).toBe(10);
    expect(wpmOf(100, 30000)).toBe(40);
  });

  it('is 0 when no time or no correct keys, and never above the stored maximum', () => {
    expect(wpmOf(10, 0)).toBe(0);
    expect(wpmOf(0, 1000)).toBe(0);
    expect(wpmOf(1000, 1000)).toBe(300);
  });
});

describe('AC-M1.3: the 90% boundary is decided on whole counts', () => {
  it('89.9% does not pass, 90.0% does', () => {
    expect(isLessonPassed(899, 101)).toBe(false);
    expect(lessonStars(899, 101)).toBe(0);
    expect(isLessonPassed(900, 100)).toBe(true);
    expect(lessonStars(900, 100)).toBe(1);
  });

  it('27 of 30 is exactly 90% and passes; 26 of 30 does not', () => {
    expect(accuracyOf(27, 3)).toBe(0.9);
    expect(isLessonPassed(27, 3)).toBe(true);
    expect(isLessonPassed(26, 4)).toBe(false);
  });

  it('a lesson with no characters never passes', () => {
    expect(isLessonPassed(0, 0)).toBe(false);
    expect(lessonStars(0, 0)).toBe(0);
  });
});

describe('lesson stars (GAME_RULES.md section 7)', () => {
  it('gives 1 star from 90%, 2 from 95%, 3 from 98%, exactly on the line', () => {
    expect(lessonStars(90, 10)).toBe(1);
    expect(lessonStars(94, 6)).toBe(1);
    expect(lessonStars(95, 5)).toBe(2);
    expect(lessonStars(97, 3)).toBe(2);
    expect(lessonStars(98, 2)).toBe(3);
    expect(lessonStars(100, 0)).toBe(3);
  });
});

describe('key statistics', () => {
  it('counts every resolved character, and mistakes as errors', () => {
    const buffer: KeyStatBuffer = {};
    recordKey(buffer, 'f', { dirty: false, reactionMs: 400 });
    recordKey(buffer, 'f', { dirty: true });
    expect(buffer.f).toEqual({ n: 2, err: 1, ms: 400, msN: 1 });
  });

  it('only times clean characters, and ignores pauses of 5 seconds or more', () => {
    const buffer: KeyStatBuffer = {};
    recordKey(buffer, 'a', { dirty: false, reactionMs: 4999 });
    recordKey(buffer, 'a', { dirty: false, reactionMs: 5000 });
    recordKey(buffer, 'a', { dirty: true, reactionMs: 300 });
    recordKey(buffer, 'a', { dirty: false });
    expect(buffer.a).toEqual({ n: 4, err: 1, ms: 4999, msN: 1 });
  });

  it('merges a session into the stored totals without changing the stored object', () => {
    const stored = { f: { n: 10, err: 1, ms: 5000, msN: 9 } };
    const merged = mergeKeyStats(stored, {
      f: { n: 5, err: 2, ms: 1000, msN: 3 },
      j: { n: 4, err: 0, ms: 800, msN: 4 },
    });
    expect(merged.f).toEqual({ n: 15, err: 3, ms: 6000, msN: 12 });
    expect(merged.j).toEqual({ n: 4, err: 0, ms: 800, msN: 4 });
    expect(stored.f.n).toBe(10);
  });

  it('halves a key whose history passes 400 samples, so old mistakes fade', () => {
    const merged = mergeKeyStats(
      { f: { n: 390, err: 40, ms: 100000, msN: 380 } },
      { f: { n: 20, err: 2, ms: 8000, msN: 20 } },
    );
    expect(merged.f).toEqual({ n: 205, err: 21, ms: 54000, msN: 200 });
    // Exactly 400 is not above the limit.
    expect(
      mergeKeyStats(
        { f: { n: 390, err: 0, ms: 0, msN: 0 } },
        { f: { n: 10, err: 0, ms: 0, msN: 0 } },
      ).f?.n,
    ).toBe(400);
  });

  it('lists the most-missed keys first, only keys with errors', () => {
    const buffer: KeyStatBuffer = {
      a: { n: 10, err: 0, ms: 0, msN: 0 },
      b: { n: 10, err: 3, ms: 0, msN: 0 },
      c: { n: 5, err: 3, ms: 0, msN: 0 },
      d: { n: 10, err: 1, ms: 0, msN: 0 },
      e: { n: 10, err: 2, ms: 0, msN: 0 },
    };
    expect(worstKeys(buffer)).toEqual(['c', 'b', 'e']);
    expect(worstKeys(buffer, 5)).toEqual(['c', 'b', 'e', 'd']);
    expect(worstKeys({})).toEqual([]);
  });
});

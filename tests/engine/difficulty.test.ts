import { describe, expect, it } from 'vitest';
import { ADAPT } from '../../src/data/constants';
import { SpeedControl, nextSpeed } from '../../src/engine/difficulty';

const N = { min: ADAPT.normal.min, max: ADAPT.normal.max };

describe('adaptive speed (T8)', () => {
  it('walks through windows A to D', () => {
    let s = 1.0;
    s = nextSpeed(s, { correct: 6, wrong: 0, misses: 0 }, N.min, N.max); // A: clean
    expect(s).toBeCloseTo(1.05, 10);
    s = nextSpeed(s, { correct: 5, wrong: 0, misses: 2 }, N.min, N.max); // B: two misses
    expect(s).toBeCloseTo(0.97, 10);
    s = nextSpeed(s, { correct: 3, wrong: 0, misses: 0 }, N.min, N.max); // C: too little typing
    expect(s).toBeCloseTo(0.97, 10);
    s = nextSpeed(s, { correct: 4, wrong: 6, misses: 0 }, N.min, N.max); // D: 40% accurate
    expect(s).toBeCloseTo(0.89, 10);
  });

  it('never goes above the maximum or below the minimum', () => {
    expect(nextSpeed(1.3, { correct: 9, wrong: 0, misses: 0 }, N.min, N.max)).toBe(1.3);
    expect(nextSpeed(0.7, { correct: 1, wrong: 9, misses: 3 }, N.min, N.max)).toBe(0.7);
  });

  it('accuracy only counts with at least 5 keystrokes', () => {
    // 3 right, 1 wrong is 75% but only 4 keystrokes: no slow-down.
    expect(nextSpeed(1, { correct: 3, wrong: 1, misses: 0 }, N.min, N.max)).toBe(1);
    // 5 keystrokes at 80% is below 85%: slow down.
    expect(nextSpeed(1, { correct: 4, wrong: 1, misses: 0 }, N.min, N.max)).toBeCloseTo(0.92, 10);
  });

  it('speeds up only with 95% accuracy and no misses', () => {
    expect(nextSpeed(1, { correct: 19, wrong: 1, misses: 0 }, N.min, N.max)).toBeCloseTo(1.05, 10);
    expect(nextSpeed(1, { correct: 8, wrong: 1, misses: 0 }, N.min, N.max)).toBe(1);
    expect(nextSpeed(1, { correct: 8, wrong: 0, misses: 1 }, N.min, N.max)).toBe(1);
  });
});

describe('SpeedControl', () => {
  const play = (c: SpeedControl, correct: number, wrong = 0, misses = 0): void => {
    for (let i = 0; i < correct; i++) c.correct();
    for (let i = 0; i < wrong; i++) c.wrong();
    for (let i = 0; i < misses; i++) c.miss();
  };

  it('closes a window every 10 seconds of play', () => {
    const c = new SpeedControl({ assist: false, boss: false });
    play(c, 6);
    c.advance(9999);
    expect(c.mul).toBe(1);
    c.advance(1);
    expect(c.mul).toBeCloseTo(1.05, 10);
  });

  it('starts counting a fresh window after each one', () => {
    const c = new SpeedControl({ assist: false, boss: false });
    play(c, 6);
    c.advance(10_000);
    c.advance(10_000); // nothing typed in the second window
    expect(c.mul).toBeCloseTo(1.05, 10);
  });

  it('assist starts at 0.8 with a ceiling of 1.0 and a floor of 0.5', () => {
    const c = new SpeedControl({ assist: true, boss: false });
    expect(c.mul).toBe(0.8);
    for (let i = 0; i < 10; i++) {
      play(c, 8);
      c.advance(10_000);
    }
    expect(c.mul).toBe(1.0);
    for (let i = 0; i < 20; i++) {
      play(c, 0, 0, 3);
      c.advance(10_000);
    }
    expect(c.mul).toBe(0.5);
  });

  it('a storm never adapts: 1.0, or 0.85 with assist', () => {
    const normal = new SpeedControl({ assist: false, boss: true });
    const assist = new SpeedControl({ assist: true, boss: true });
    for (const c of [normal, assist]) {
      play(c, 0, 0, 5);
      c.advance(30_000);
      play(c, 20);
      c.advance(30_000);
    }
    expect(normal.mul).toBe(1.0);
    expect(assist.mul).toBe(0.85);
  });
});

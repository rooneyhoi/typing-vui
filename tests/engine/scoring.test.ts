import { describe, expect, it } from 'vitest';
import {
  charPoints,
  comboMultiplier,
  finalScore,
  gameStars,
  gameVerdict,
  penalised,
  speedFactor,
  wordBonus,
} from '../../src/engine/scoring';

describe('combo and points (GAME_RULES.md T1-T3)', () => {
  it('T1: 12 correct keys from combo 0 score 10x10 + 15 + 15 = 130', () => {
    let score = 0;
    let combo = 0;
    for (let i = 0; i < 12; i++) {
      score += charPoints(combo);
      combo += 1;
    }
    expect(score).toBe(130);
    expect(combo).toBe(12);
  });

  it('T2: a mistake takes 5 points but never goes below 0', () => {
    expect(penalised(12)).toBe(7);
    expect(penalised(3)).toBe(0);
    expect(penalised(0)).toBe(0);
  });

  it('T3: multiplier steps at 10, 25 and 50', () => {
    const at = (c: number): number => comboMultiplier(c);
    expect([at(0), at(9)]).toEqual([1, 1]);
    expect([at(10), at(24)]).toEqual([1.5, 1.5]);
    expect([at(25), at(49)]).toEqual([2, 2]);
    expect([at(50), at(500)]).toEqual([3, 3]);
  });

  it('rounds half up after each addition', () => {
    expect(charPoints(10)).toBe(15);
    expect(charPoints(25)).toBe(20);
    expect(charPoints(50)).toBe(30);
    // 5 * 3 letters * 1.5 = 22.5, which rounds to 23
    expect(wordBonus(3, 10)).toBe(23);
  });

  it('a single key gets no word bonus', () => {
    expect(wordBonus(1, 60)).toBe(0);
    expect(wordBonus(4, 0)).toBe(20);
  });
});

describe('final score (T4)', () => {
  const won = (base: number, accuracy: number, waterEnd: number) =>
    finalScore({ base, accuracy, waterEnd, won: true });

  it('base 1000, accuracy 0.95, water 10: bonus 200 + 180, final 1380', () => {
    expect(won(1000, 0.95, 10)).toEqual({
      base: 1000,
      accuracyBonus: 200,
      waterBonus: 180,
      speedBonus: 0,
      total: 1380,
    });
  });

  it('accuracy 0.85 gives no accuracy bonus; accuracy 1.0 gives 300 on 1000', () => {
    expect(won(1000, 0.85, 10).accuracyBonus).toBe(0);
    expect(won(1000, 0.7, 10).accuracyBonus).toBe(0);
    expect(won(1000, 1.0, 10).accuracyBonus).toBe(300);
  });

  it('a flooded level keeps only the points earned', () => {
    expect(finalScore({ base: 400, accuracy: 1, waterEnd: 100, won: false })).toEqual({
      base: 400,
      accuracyBonus: 0,
      waterBonus: 0,
      speedBonus: 0,
      total: 400,
    });
  });
});

describe('stars and storm verdict (T5)', () => {
  // Accuracy is written as clean/dirty out of 100 so the percentages are exact.
  const stars = (clean: number, maxWater: number, won = true) =>
    gameStars({ won, clean, dirty: 100 - clean, maxWater });

  it('won, accuracy 0.96, max water 25: 3 stars', () => expect(stars(96, 25)).toBe(3));
  it('won, accuracy 0.96, max water 31: 2 stars', () => expect(stars(96, 31)).toBe(2));
  it('won, accuracy 0.89: 1 star', () => expect(stars(89, 0)).toBe(1));
  it('flooded: 0 stars', () => expect(stars(100, 0, false)).toBe(0));

  it('the percentage limits are inclusive and exact', () => {
    expect(stars(95, 30)).toBe(3);
    expect(stars(95, 30.5)).toBe(2);
    expect(stars(94, 0)).toBe(2);
    expect(stars(90, 0)).toBe(2);
    expect(stars(89, 0)).toBe(1);
  });

  it('a level won with less accuracy than its pass mark is failed, at the mark it passes', () => {
    const verdict = (clean: number) =>
      gameVerdict({ outcome: 'won', passPct: 85, clean, dirty: 100 - clean });
    expect(verdict(84)).toBe('failed');
    expect(verdict(85)).toBe('passed');
  });

  it('the pass mark differs per level: 90, 80 and 70 percent', () => {
    const at = (passPct: number, clean: number) =>
      gameVerdict({ outcome: 'won', passPct, clean, dirty: 100 - clean });
    expect([at(90, 89), at(90, 90)]).toEqual(['failed', 'passed']);
    expect([at(80, 79), at(80, 80)]).toEqual(['failed', 'passed']);
    expect([at(70, 69), at(70, 70)]).toEqual(['failed', 'passed']);
  });

  it('a pass mark of 0 passes whatever the accuracy', () => {
    expect(gameVerdict({ outcome: 'won', passPct: 0, clean: 10, dirty: 90 })).toBe('passed');
  });

  it('flooded and quit stay what they are', () => {
    expect(gameVerdict({ outcome: 'flooded', passPct: 90, clean: 100, dirty: 0 })).toBe('flooded');
    expect(gameVerdict({ outcome: 'quit', passPct: 85, clean: 0, dirty: 0 })).toBe('quit');
  });
});

describe('speed bonus', () => {
  it('a key popped within 0.7 s earns it all, after 1.3 s nothing, in between a straight line', () => {
    expect(speedFactor(0, 1)).toBe(1);
    expect(speedFactor(700, 1)).toBe(1);
    expect(speedFactor(1000, 1)).toBeCloseTo(0.5, 10);
    expect(speedFactor(1300, 1)).toBe(0);
    expect(speedFactor(9000, 1)).toBe(0);
  });

  it('a longer word gets more time on both ends', () => {
    // 4 letters: fast 0.7 + 3 x 0.22 = 1.36 s, slow 1.3 + 3 x 0.5 = 2.8 s
    expect(speedFactor(1360, 4)).toBe(1);
    expect(speedFactor(2800, 4)).toBe(0);
    expect(speedFactor(2080, 4)).toBeCloseTo(0.5, 10);
    // the same 1.4 s is a clean sweep for a word and nothing for a single key
    expect(speedFactor(1400, 4)).toBeGreaterThan(0.9);
    expect(speedFactor(1400, 1)).toBe(0);
  });

  it('adds into the final score only when the level was won', () => {
    const args = { base: 500, accuracy: 1, waterEnd: 0, speedBonus: 40 };
    expect(finalScore({ ...args, won: true }).total).toBe(500 + 150 + 200 + 40);
    expect(finalScore({ ...args, won: false }).total).toBe(500);
  });
});

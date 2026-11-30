import { GAME_STARS, RAIN, SCORING, SPEED_BONUS } from '../data/constants';
import type { Stars } from '../storage/schema';

/** Score, combo, end-of-level bonus and stars for the rain game (GAME_RULES.md sections 4, 5, 7). */

/** Score multiplier for a combo of `combo` correct keys in a row. */
export function comboMultiplier(combo: number): number {
  for (const tier of SCORING.comboTiers) if (combo >= tier.minCombo) return tier.mult;
  return 1;
}

/** Points for one correct key; `combo` is the streak before this key counts. */
export function charPoints(combo: number): number {
  return Math.round(SCORING.charPoints * comboMultiplier(combo));
}

/** Extra points for finishing a word of `length` letters (not for single keys). */
export function wordBonus(length: number, combo: number): number {
  if (length <= 1) return 0;
  return Math.round(SCORING.wordBonusPerChar * length * comboMultiplier(combo));
}

export function penalised(score: number): number {
  return Math.max(0, score - SCORING.wrongPenalty);
}

export interface FinalScore {
  base: number;
  accuracyBonus: number;
  waterBonus: number;
  speedBonus: number;
  total: number;
}

/**
 * Bonuses are only for a won level; a flooded level keeps just the points earned. `speedBonus`
 * is the (already rounded) points earned by popping drops quickly.
 */
export function finalScore(args: {
  base: number;
  accuracy: number;
  waterEnd: number;
  won: boolean;
  speedBonus?: number;
}): FinalScore {
  if (!args.won) {
    return { base: args.base, accuracyBonus: 0, waterBonus: 0, speedBonus: 0, total: args.base };
  }
  const speedBonus = args.speedBonus ?? 0;
  const accuracyBonus = Math.round(
    args.base *
      Math.max(0, args.accuracy - SCORING.accuracyBonusFloor) *
      SCORING.accuracyBonusFactor,
  );
  const waterBonus = Math.round((RAIN.floodAt - args.waterEnd) * SCORING.waterBonusFactor);
  return {
    base: args.base,
    accuracyBonus,
    waterBonus,
    speedBonus,
    total: args.base + accuracyBonus + waterBonus + speedBonus,
  };
}

/**
 * How quick a pop was, 0..1: 1 when the drop was finished within `fastMs` of appearing, 0 when it
 * took `slowMs` or more, a straight line between. Longer words get more time on both ends.
 */
export function speedFactor(elapsedMs: number, length: number): number {
  const extra = Math.max(0, length - 1);
  const fast = SPEED_BONUS.fastMs + SPEED_BONUS.fastPerExtraCharMs * extra;
  const slow = SPEED_BONUS.slowMs + SPEED_BONUS.slowPerExtraCharMs * extra;
  return Math.min(1, Math.max(0, (slow - elapsedMs) / (slow - fast)));
}

/** clean * 100 >= total * pct, on whole counts (no float edge cases). False when nothing was typed. */
function atLeast(clean: number, dirty: number, pct: number): boolean {
  const total = clean + dirty;
  return total > 0 && clean * 100 >= total * pct;
}

/** Stars for a won level: 1 for winning, 2 with 90% accuracy, 3 with 95% and little water. */
export function gameStars(args: {
  won: boolean;
  clean: number;
  dirty: number;
  maxWater: number;
}): Stars {
  if (!args.won) return 0;
  if (
    atLeast(args.clean, args.dirty, GAME_STARS.threeStarsPct) &&
    args.maxWater <= GAME_STARS.threeStarsMaxWater
  ) {
    return 3;
  }
  if (atLeast(args.clean, args.dirty, GAME_STARS.twoStarsPct)) return 2;
  return 1;
}

export type GameVerdict = 'passed' | 'failed' | 'flooded' | 'quit';

/**
 * What a finished run means. A level that was won but not accurately enough (`passPct`, whole
 * percent) is `failed` ("so close"), not passed.
 */
export function gameVerdict(args: {
  outcome: 'won' | 'flooded' | 'quit';
  passPct: number;
  clean: number;
  dirty: number;
}): GameVerdict {
  if (args.outcome === 'flooded') return 'flooded';
  if (args.outcome === 'quit') return 'quit';
  if (args.passPct > 0 && !atLeast(args.clean, args.dirty, args.passPct)) return 'failed';
  return 'passed';
}

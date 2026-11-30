import { SPEED_BONUS } from '../data/constants';
import type { RainLevel } from '../data/curriculum';
import { mulberry32 } from './prng';
import { charPoints, finalScore, wordBonus } from './scoring';
import { Spawner } from './spawner';

/**
 * What a perfect run is worth, so that speed can be worth exactly the top 5% of the score.
 *
 * "Perfect" means: every drop typed without a mistake, one after the other, so the combo never
 * breaks and the water ends at 0. Typing order does not change the total, only the drops do.
 */
export class PerfectTally {
  private combo = 0;
  base = 0;
  chars = 0;

  /** Adds one drop (a key or a word) to the perfect run. */
  add(text: string): void {
    for (let i = 0; i < text.length; i++) {
      const before = this.combo;
      this.base += charPoints(before);
      if (i === text.length - 1) this.base += wordBonus(text.length, before);
      this.combo += 1;
      this.chars += 1;
    }
  }

  /** Points of a perfect run without any speed bonus. */
  get core(): number {
    return finalScore({ base: this.base, accuracy: 1, waterEnd: 0, won: true }).total;
  }
}

const cache = new WeakMap<RainLevel, number>();

/**
 * Speed points one letter can earn at most. Chosen so that the speed bonus of a lightning-fast
 * perfect run is `SPEED_BONUS.share` of the best possible score, and a perfect run at an ordinary
 * pace is the other 95%. Estimated from one fixed-seed run of the level's own drop sequence, so
 * word levels (drops of different lengths) get a fair figure too.
 */
export function speedPointsPerChar(level: RainLevel): number {
  const known = cache.get(level);
  if (known !== undefined) return known;

  const spawner = new Spawner(mulberry32(1), level);
  const tally = new PerfectTally();
  for (let i = 0; i < level.quota; i++) {
    // A huge time step makes the next drop due at once; nothing else is on screen.
    const plan = spawner.update(1e9, 1, []);
    if (plan) tally.add(plan.text);
  }
  const share = SPEED_BONUS.share;
  const perChar = (tally.core * (share / (1 - share))) / Math.max(1, tally.chars);
  cache.set(level, perChar);
  return perChar;
}

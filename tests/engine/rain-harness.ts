import { LOOP } from '../../src/data/constants';
import type { RainLevel } from '../../src/data/curriculum';
import { RainGame, type GameEvent } from '../../src/engine/rain-game';

/** Headless helpers: step the game by hand, no clock, no DOM. */

export const STEP = LOOP.stepMs;

/**
 * A plain level for rule tests: no ramp, no pass mark, and a pop pushes the water back by 1.
 * (The real levels in curriculum.ts add the ramp, the pass mark and a stronger recede.)
 */
export function level(over: Partial<RainLevel> = {}): RainLevel {
  const maxActive = over.maxActive ?? 3;
  return {
    theme: 'rain',
    fallSpeed: 55,
    spawnEveryMs: 2600,
    maxActive,
    ramp: { fallMul: 1, spawnMul: 1, maxActiveEnd: maxActive },
    quota: 25,
    passAccuracyPct: 0,
    waterPerMiss: 10,
    waterPerPop: 1,
    caseSensitive: false,
    pool: ['f', 'j', 'd', 'k'],
    boss: false,
    ...over,
  };
}

export function makeGame(
  over: Partial<RainLevel> = {},
  opts: { seed?: number; assist?: boolean } = {},
): { game: RainGame; events: GameEvent[] } {
  const game = new RainGame({
    level: level(over),
    seed: opts.seed ?? 1,
    assist: opts.assist ?? false,
  });
  const events: GameEvent[] = [];
  game.onEvent = (e) => events.push(e);
  return { game, events };
}

/** Runs `ms` of game time in fixed steps. */
export function run(game: RainGame, ms: number): void {
  const steps = Math.round(ms / STEP);
  for (let i = 0; i < steps; i++) game.update(STEP);
}

/** pre -> countdown -> playing. */
export function startPlaying(game: RainGame): void {
  game.start();
  run(game, 3000 + STEP);
}

/** Steps until at least one drop is on screen (fails the test if it takes absurdly long). */
export function waitForDrop(game: RainGame, limitMs = 30_000): void {
  for (let t = 0; t < limitMs && game.snapshot().drops.length === 0; t += STEP) {
    game.update(STEP);
  }
  if (game.snapshot().drops.length === 0) throw new Error('no drop appeared');
}

/** Plays a level to the end by typing every drop's text as soon as it appears. */
export function playPerfectly(game: RainGame, limitMs = 600_000): void {
  startPlaying(game);
  let key = 0;
  for (let t = 0; t < limitMs && !game.ended; t += STEP) {
    game.update(STEP);
    const drops = game.snapshot().drops;
    const first = drops[0];
    if (first) {
      const locked = drops.find((d) => d.locked) ?? first;
      game.handleKey(locked.text[locked.typedCount] as string, (key += 100));
    }
  }
}

/** A game on a real level from the curriculum (not the plain test level). */
export function gameFor(
  level: RainLevel,
  opts: { seed?: number; assist?: boolean } = {},
): RainGame {
  return new RainGame({ level, seed: opts.seed ?? 1, assist: opts.assist ?? false });
}

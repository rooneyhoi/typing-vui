import type { RainLevel } from '../../src/data/curriculum';
import { mulberry32 } from '../../src/engine/prng';
import type { GameResult } from '../../src/engine/rain-game';
import { STEP, gameFor, startPlaying } from './rain-harness';

/**
 * A simulated player, to check how hard the levels really are. It looks at the drops, needs
 * `reactionMs` to notice a new one, then types it at `cps` keys per second, goes for the lowest
 * drop it has noticed, and slips on `errorRate` of its keys (a wrong key, a short stumble, then
 * the right key). Everything is seeded, so a run is repeatable.
 */
export interface BotSpec {
  reactionMs: number;
  cps: number;
  errorRate: number;
}

/** Roughly what the three kinds of player in the owner's request look like. */
export const PLAYERS = {
  /** Knows the keys, types without looking, but is not fast: about 24 words per minute. */
  ordinary: { reactionMs: 1100, cps: 2, errorRate: 0.02 },
  /** Perfectly accurate and unhurried: the slowest way to a flawless run. */
  carefulAndSlow: { reactionMs: 1300, cps: 1.5, errorRate: 0 },
  /** Perfectly accurate and quick: reacts within a blink and types about 70 words per minute. */
  lightning: { reactionMs: 600, cps: 6, errorRate: 0 },
  /** Still learning the keys: slow to find them and slips often. */
  beginner: { reactionMs: 2200, cps: 0.7, errorRate: 0.12 },
} as const satisfies Record<string, BotSpec>;

export function playBot(
  level: RainLevel,
  spec: BotSpec,
  seed: number,
  opts: { assist?: boolean } = {},
): GameResult {
  const game = gameFor(level, { seed, assist: opts.assist ?? false });
  const rng = mulberry32(seed * 7919 + 17);
  startPlaying(game);

  const noticedAt = new Map<number, number>();
  let currentId: number | null = null;
  let nextKeyAt = 0;

  for (let guard = 0; guard < 60 * 60 * 20 && !game.ended; guard++) {
    game.update(STEP);
    const snap = game.snapshot();
    const now = snap.activeMs;

    for (const drop of snap.drops) {
      if (!noticedAt.has(drop.id)) {
        noticedAt.set(drop.id, now + spec.reactionMs * (0.8 + 0.4 * rng()));
      }
    }
    if (now < nextKeyAt) continue;

    if (currentId !== null && !snap.drops.some((d) => d.id === currentId)) currentId = null;
    if (currentId === null) {
      let best: (typeof snap.drops)[number] | null = null;
      for (const drop of snap.drops) {
        if ((noticedAt.get(drop.id) ?? Infinity) > now) continue;
        if (best === null || drop.y > best.y) best = drop;
      }
      currentId = best?.id ?? null;
    }
    const drop = snap.drops.find((d) => d.id === currentId);
    if (!drop) continue;

    const expected = drop.text[drop.typedCount] as string;
    if (rng() < spec.errorRate) {
      game.handleKey('#', now);
      nextKeyAt = now + 1000 / spec.cps + 300;
      continue;
    }
    const outcome = game.handleKey(expected, now);
    nextKeyAt = now + 1000 / spec.cps;
    if (outcome.type === 'correct' && outcome.popped) {
      currentId = null;
      // A moment to look for the next drop.
      nextKeyAt += spec.reactionMs * 0.3;
    }
  }
  return game.result();
}

export const SEEDS = [1, 2, 3, 4, 5, 6] as const;

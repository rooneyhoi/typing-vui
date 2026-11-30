/**
 * Does the game feel the way the owner asked for? Simulated players (see bots.ts) play the real
 * levels from the curriculum, six seeds each.
 *
 *  - Knowing the keys is enough to pass all three games; nobody has to type frantically.
 *  - The final rush (everything twice as fast and thick after 75% of the level) is where a level
 *    gets hard, and the third game, with whole words, asks for a steady pace.
 *  - Only the top 5% of the score (95 to 100%) needs speed.
 *  - A player who is still learning the keys has to try: they do not slip through.
 */
import { describe, expect, it } from 'vitest';
import { getGame, type PlayableGame } from '../../src/data/curriculum';
import type { GameResult } from '../../src/engine/rain-game';
import { PLAYERS, SEEDS, playBot, type BotSpec } from './bots';

const IDS = ['G1.1', 'G1.2', 'G1.3'] as const;

function runs(id: (typeof IDS)[number], spec: BotSpec): GameResult[] {
  const game = getGame(id) as PlayableGame;
  return SEEDS.map((seed) => playBot(game.rain, spec, seed));
}
const passes = (results: GameResult[]): number =>
  results.filter((r) => r.verdict === 'passed').length;
const average = (results: GameResult[], pick: (r: GameResult) => number): number =>
  results.reduce((n, r) => n + pick(r), 0) / results.length;

describe('an ordinary player who knows the keys (accurate, about 24 words per minute)', () => {
  for (const id of IDS) {
    it(`passes ${id} every time, and does not reach the top 5% of the score`, () => {
      const results = runs(id, PLAYERS.ordinary);
      expect(passes(results)).toBe(SEEDS.length);
      expect(average(results, (r) => r.scorePct)).toBeLessThan(95);
    });
  }

  it('each level takes between two and three and a half minutes', () => {
    for (const id of IDS) {
      for (const r of runs(id, PLAYERS.ordinary)) {
        expect(r.activeMs / 1000, id).toBeGreaterThan(110);
        expect(r.activeMs / 1000, id).toBeLessThan(215);
      }
    }
  });
});

describe('a careful but slow player (no slips, about 18 words per minute)', () => {
  for (const id of ['G1.1', 'G1.2'] as const) {
    it(`passes ${id} but never earns the speed part of the score`, () => {
      const results = runs(id, PLAYERS.carefulAndSlow);
      expect(passes(results)).toBe(SEEDS.length);
      // 95% is the ceiling without speed (a little over is the odd quick answer).
      for (const r of results) expect(r.scorePct, `${id} seed ${r.seed}`).toBeLessThanOrEqual(96);
    });
  }

  it('finds G1.3, with whole words, too fast: it asks for a steady pace', () => {
    expect(passes(runs('G1.3', PLAYERS.carefulAndSlow))).toBeLessThanOrEqual(3);
  });

  it('without the final rush, a flawless run at that pace lands on 95%, not above', () => {
    const level = { ...(getGame('G1.1') as PlayableGame).rain, surge: undefined };
    for (const seed of SEEDS) {
      const r = playBot(level, PLAYERS.carefulAndSlow, seed);
      expect(r.accuracy).toBe(1);
      expect(r.scorePct).toBeGreaterThanOrEqual(94);
      expect(r.scorePct).toBeLessThanOrEqual(96);
    }
  });
});

describe('the final rush', () => {
  it('is what makes a careful, slow player slip: more drops reach the water with it than without', () => {
    for (const id of ['G1.1', 'G1.2'] as const) {
      const level = (getGame(id) as PlayableGame).rain;
      const calm = { ...level, surge: undefined };
      const withRush = SEEDS.map((seed) => playBot(level, PLAYERS.carefulAndSlow, seed));
      const without = SEEDS.map((seed) => playBot(calm, PLAYERS.carefulAndSlow, seed));
      expect(
        average(withRush, (r) => r.misses),
        id,
      ).toBeGreaterThan(average(without, (r) => r.misses));
    }
  });
});

describe('a lightning player (no mistakes, quick eyes, about 70 words per minute)', () => {
  for (const id of IDS) {
    it(`passes ${id} and reaches the top 5% of the score`, () => {
      const results = runs(id, PLAYERS.lightning);
      expect(passes(results)).toBe(SEEDS.length);
      for (const r of results)
        expect(r.scorePct, `${id} seed ${r.seed}`).toBeGreaterThanOrEqual(98);
    });
  }
});

describe('a player who is still learning the keys', () => {
  it('does not slip through G1.1 or G1.2 (most runs miss the accuracy mark)', () => {
    for (const id of ['G1.1', 'G1.2'] as const) {
      expect(passes(runs(id, PLAYERS.beginner)), id).toBeLessThanOrEqual(2);
    }
  });

  it('cannot pass G1.3 at all: the fire gets out of hand', () => {
    const results = runs('G1.3', PLAYERS.beginner);
    expect(passes(results)).toBe(0);
    expect(results.filter((r) => r.verdict === 'flooded').length).toBeGreaterThanOrEqual(4);
  });
});

describe('the storm (B1): the hardest test of the stage, the same for everyone', () => {
  const storm = (getGame('B1') as PlayableGame).rain;
  const play = (spec: BotSpec): GameResult[] => SEEDS.map((seed) => playBot(storm, spec, seed));

  it('an ordinary player who knows the keys weathers it', () => {
    const results = play(PLAYERS.ordinary);
    expect(passes(results)).toBe(SEEDS.length);
    // It is a real test: the water climbs well above nothing.
    expect(average(results, (r) => r.maxWater)).toBeGreaterThan(10);
  });

  it('a lightning player passes it and reaches the top 5% of the score', () => {
    const results = play(PLAYERS.lightning);
    expect(passes(results)).toBe(SEEDS.length);
    for (const r of results) expect(r.scorePct).toBeGreaterThanOrEqual(98);
  });

  it('a player who is still learning the keys cannot pass it', () => {
    const results = play(PLAYERS.beginner);
    expect(passes(results)).toBe(0);
    expect(results.filter((r) => r.verdict === 'flooded').length).toBeGreaterThanOrEqual(4);
  });

  it('the speed never adapts: 1.0 for everyone, 0.85 with the easier mode', () => {
    for (const r of play(PLAYERS.lightning)) expect(r.speedMulEnd).toBe(1);
    for (const r of play(PLAYERS.beginner)) expect(r.speedMulEnd).toBe(1);
    const easy = SEEDS.map((seed) => playBot(storm, PLAYERS.ordinary, seed, { assist: true }));
    for (const r of easy) expect(r.speedMulEnd).toBe(0.85);
  });

  it('a run takes about three minutes', () => {
    for (const r of play(PLAYERS.ordinary)) {
      expect(r.activeMs / 1000).toBeGreaterThan(150);
      expect(r.activeMs / 1000).toBeLessThan(240);
    }
  });
});

describe('the easier mode', () => {
  it('helps a slower player through G1.3', () => {
    const game = getGame('G1.3') as PlayableGame;
    const slow: BotSpec = { reactionMs: 1600, cps: 1.1, errorRate: 0.03 };
    const normal = SEEDS.map((seed) => playBot(game.rain, slow, seed));
    const easy = SEEDS.map((seed) => playBot(game.rain, slow, seed, { assist: true }));
    expect(passes(easy)).toBeGreaterThanOrEqual(passes(normal));
    expect(average(easy, (r) => r.maxWater)).toBeLessThanOrEqual(
      average(normal, (r) => r.maxWater),
    );
  });
});

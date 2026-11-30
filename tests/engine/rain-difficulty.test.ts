import { describe, expect, it } from 'vitest';
import { getGame, type PlayableGame } from '../../src/data/curriculum';
import { PerfectTally, speedPointsPerChar } from '../../src/engine/balance';
import { mulberry32 } from '../../src/engine/prng';
import { Spawner } from '../../src/engine/spawner';
import {
  STEP,
  gameFor,
  level,
  makeGame,
  playPerfectly,
  run,
  startPlaying,
  waitForDrop,
} from './rain-harness';

describe('owner request: a correct pop pushes the water back down', () => {
  /** Lets one drop fall into the water so there is something to push back. */
  function withWater(over: Parameters<typeof level>[0]) {
    const { game, events } = makeGame({ fallSpeed: 400, maxActive: 1, ...over });
    startPlaying(game);
    waitForDrop(game);
    for (let i = 0; i < 600 && game.snapshot().water === 0; i++) game.update(STEP);
    return { game, events };
  }

  it("lowers the level by the level's waterPerPop for every finished drop", () => {
    const { game } = withWater({ waterPerMiss: 20, waterPerPop: 3, quota: 40 });
    const start = game.snapshot().water;
    expect(start).toBe(20);
    waitForDrop(game);
    game.handleKey(game.snapshot().drops[0]?.text as string, 1);
    expect(game.snapshot().water).toBe(17);
  });

  it('seven pops clear a miss of 20 with waterPerPop 3, and the level never goes below 0', () => {
    const { game } = withWater({ waterPerMiss: 20, waterPerPop: 3, quota: 40 });
    expect(game.snapshot().water).toBeGreaterThanOrEqual(20);
    let key = 0;
    const before = game.snapshot().water;
    for (let guard = 0; guard < 100_000 && game.snapshot().water > 0; guard++) {
      game.update(STEP);
      const drop = game.snapshot().drops[0];
      if (drop) game.handleKey(drop.text, (key += 100));
    }
    expect(game.snapshot().water).toBe(0);
    expect(before).toBeGreaterThan(0);
  });

  it('finishing a whole word pushes the level back by waterPerPop, once, not per letter', () => {
    const { game } = withWater({
      pool: ['cat', 'dog', 'sun', 'bee'],
      waterPerMiss: 10,
      waterPerPop: 4,
      quota: 40,
    });
    expect(game.snapshot().water).toBe(10);
    waitForDrop(game);
    const word = game.snapshot().drops[0]?.text as string;
    let key = 0;
    for (const ch of word.slice(0, -1)) game.handleKey(ch, (key += 100));
    expect(game.snapshot().water).toBe(10); // letters alone change nothing
    game.handleKey(word.slice(-1), key + 100);
    expect(game.snapshot().water).toBe(6);
  });
});

describe('owner request: the level gets harder as it goes', () => {
  const ramp = { fallMul: 1.5, spawnMul: 0.5, maxActiveEnd: 5 };

  it('the spawner lets more drops fall at once towards the end', () => {
    const s = new Spawner(mulberry32(1), {
      ...level({ pool: ['a', 'b', 'c', 'd', 'e', 'f', 'g'], quota: 40, maxActive: 2 }),
      ramp,
    });
    expect(s.maxActiveAt(0)).toBe(2);
    expect(s.maxActiveAt(0.5)).toBe(4); // 2 + 0.5 x 3 = 3.5 rounds up
    expect(s.maxActiveAt(1)).toBe(5);
  });

  it('never more at once than there are different first letters', () => {
    const s = new Spawner(mulberry32(1), {
      ...level({ pool: ['f', 'j', 'd', 'k'], quota: 40, maxActive: 3 }),
      ramp: { ...ramp, maxActiveEnd: 8 },
    });
    expect(s.maxActiveAt(1)).toBe(4);
  });

  it('drops come closer together: the second half of a level releases faster than the first', () => {
    const l = level({ quota: 60, spawnEveryMs: 2000, ramp, pool: ['a', 's', 'd', 'f', 'g', 'h'] });
    const s = new Spawner(mulberry32(3), l);
    const times: number[] = [];
    let t = 0;
    while (times.length < 60 && t < 1e7) {
      t += STEP;
      if (s.update(STEP, 1, [])) times.push(t);
    }
    const gap = (from: number, to: number): number => (times[to]! - times[from]!) / (to - from);
    expect(gap(0, 15)).toBeGreaterThan(gap(44, 59) * 1.4);
    expect(gap(44, 59)).toBeLessThan(1500);
  });

  it('drops fall faster towards the end of the level', () => {
    const game = gameFor(
      level({ quota: 40, fallSpeed: 50, ramp: { fallMul: 1.5, spawnMul: 1, maxActiveEnd: 3 } }),
    );
    startPlaying(game);
    let early = 0;
    let late = 0;
    let key = 0;
    for (let t = 0; t < 600_000 && !game.ended; t += STEP) {
      game.update(STEP);
      const snap = game.snapshot();
      // The player's adaptive speed is on top of the ramp; divide it out to see the ramp alone.
      if (snap.spawned === 2 && early === 0) early = snap.fallSpeed / snap.speedMul;
      if (snap.spawned >= 38) late = snap.fallSpeed / snap.speedMul;
      const drop = snap.drops[0];
      if (drop) game.handleKey(drop.text, (key += 100));
    }
    expect(early).toBeGreaterThan(50);
    expect(early).toBeLessThan(55);
    expect(late).toBeGreaterThan(70);
    expect(late).toBeLessThanOrEqual(75);
  });

  it('the real levels: a perfect run takes between two and three and a half minutes', () => {
    for (const id of ['G1.1', 'G1.2', 'G1.3']) {
      const game = gameFor((getGame(id) as PlayableGame).rain);
      playPerfectly(game);
      const seconds = game.result().activeMs / 1000;
      expect(seconds, id).toBeGreaterThan(110);
      expect(seconds, id).toBeLessThan(215);
    }
  });
});

describe('owner request: the final rush after 75% of the level', () => {
  const rush = { at: 0.75, mul: 2 };
  const letters = ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k'];
  const plain = { fallMul: 1, spawnMul: 1, maxActiveEnd: 2 };

  it('the spawner allows twice as many drops at once from 75% on', () => {
    const s = new Spawner(mulberry32(1), {
      ...level({ pool: letters, quota: 40, maxActive: 2 }),
      ramp: plain,
      surge: rush,
    });
    expect(s.maxActiveAt(0)).toBe(2);
    expect(s.maxActiveAt(0.74)).toBe(2);
    expect(s.maxActiveAt(0.75)).toBe(4);
    expect(s.maxActiveAt(1)).toBe(4);
  });

  it('twice as many at once still never exceeds the different first letters or the pool of drops', () => {
    const few = new Spawner(mulberry32(1), {
      ...level({ pool: ['f', 'j', 'd'], quota: 40, maxActive: 3 }),
      ramp: { ...plain, maxActiveEnd: 3 },
      surge: rush,
    });
    expect(few.maxActiveAt(1)).toBe(3);
    const many = new Spawner(mulberry32(1), {
      ...level({ pool: [...letters, 'l', ';', 'x', 'y'], quota: 40, maxActive: 6 }),
      ramp: { ...plain, maxActiveEnd: 6 },
      surge: rush,
    });
    expect(many.maxActiveAt(1)).toBe(8);
  });

  it('drops come twice as fast: the gap after 75% is half the gap before', () => {
    const s = new Spawner(mulberry32(5), {
      ...level({ pool: letters, quota: 80, maxActive: 4, spawnEveryMs: 2000 }),
      ramp: { ...plain, maxActiveEnd: 4 },
      surge: rush,
    });
    const times: number[] = [];
    let t = 0;
    while (times.length < 80 && t < 1e7) {
      t += STEP;
      if (s.update(STEP, 1, [])) times.push(t);
    }
    const gap = (from: number, to: number): number =>
      ((times[to] as number) - (times[from] as number)) / (to - from);
    const before = gap(5, 55);
    const after = gap(62, 79);
    expect(before / after).toBeGreaterThan(1.7);
    expect(before / after).toBeLessThan(2.3);
  });

  it('the game announces the rush once and then everything falls twice as fast', () => {
    const game = gameFor(
      level({ quota: 40, fallSpeed: 50, maxActive: 2, ramp: plain, surge: rush, pool: letters }),
    );
    const events: string[] = [];
    game.onEvent = (e) => events.push(e.type);
    startPlaying(game);
    let before = 0;
    let after = 0;
    let rushedBy = -1;
    let key = 0;
    for (let t = 0; t < 600_000 && !game.ended; t += STEP) {
      game.update(STEP);
      const snap = game.snapshot();
      if (snap.spawned === 10 && before === 0) before = snap.fallSpeed / snap.speedMul;
      if (snap.surge && rushedBy < 0) rushedBy = snap.spawned;
      if (snap.spawned >= 35) after = snap.fallSpeed / snap.speedMul;
      const drop = snap.drops[0];
      if (drop) game.handleKey(drop.text, (key += 100));
    }
    expect(events.filter((e) => e === 'surge')).toHaveLength(1);
    expect(rushedBy).toBe(30); // 75% of 40
    expect(before).toBeCloseTo(50, 5);
    expect(after).toBeCloseTo(100, 5);
  });

  it('a level without a rush never announces one', () => {
    const { game, events } = makeGame({ quota: 12 });
    playPerfectly(game);
    expect(events.some((e) => e.type === 'surge')).toBe(false);
    expect(game.snapshot().surge).toBe(false);
  });
});

describe('owner request: pass marks of 90, 80 and 70 percent', () => {
  /** Wins a level while letting some drops hit the water, so accuracy ends below 100%. */
  function playWithMisses(passAccuracyPct: number, missEvery: number) {
    const game = gameFor(
      level({ quota: 20, fallSpeed: 300, waterPerMiss: 2, passAccuracyPct, maxActive: 1 }),
    );
    startPlaying(game);
    let key = 0;
    for (let t = 0; t < 600_000 && !game.ended; t += STEP) {
      game.update(STEP);
      const drop = game.snapshot().drops[0];
      if (drop && drop.id % missEvery !== 0) game.handleKey(drop.text, (key += 100));
    }
    return game.result();
  }

  it('winning with accuracy below the mark is "so close": failed, no stars, no pass', () => {
    // every 4th drop missed: 15 clean, 5 dirty = 75%
    const r = playWithMisses(80, 4);
    expect(r.outcome).toBe('won');
    expect(r.accuracy).toBeCloseTo(0.75, 10);
    expect(r.verdict).toBe('failed');
    expect(r.stars).toBe(0);
  });

  it('the same run passes a lower mark', () => {
    const r = playWithMisses(70, 4);
    expect(r.verdict).toBe('passed');
    expect(r.stars).toBe(1);
  });

  it('the mark itself is enough: 80% exactly passes an 80% level', () => {
    // every 5th drop missed: 16 clean, 4 dirty = 80%
    const r = playWithMisses(80, 5);
    expect(r.accuracy).toBeCloseTo(0.8, 10);
    expect(r.verdict).toBe('passed');
  });
});

describe('owner request: speed is worth only the top 5% of the score', () => {
  it('the speed bonus of a perfect, instant run is 5% of the best possible score', () => {
    for (const id of ['G1.1', 'G1.2', 'G1.3']) {
      const game = gameFor((getGame(id) as PlayableGame).rain);
      playPerfectly(game);
      const r = game.result();
      expect(r.speedBonus / r.maxScore, id).toBeGreaterThan(0.045);
      expect(r.speedBonus / r.maxScore, id).toBeLessThanOrEqual(0.05 + 1e-3);
      expect(r.scorePct, id).toBeGreaterThanOrEqual(99);
    }
  });

  it('popping a key slowly earns nothing extra; popping it fast earns the bonus', () => {
    const lv = level({ quota: 10, maxActive: 1 });
    const slow = gameFor(lv);
    const fast = gameFor(lv);
    for (const [game, delay] of [
      [slow, 3000],
      [fast, 100],
    ] as const) {
      startPlaying(game);
      let key = 0;
      for (let t = 0; t < 600_000 && !game.ended; t += STEP) {
        game.update(STEP);
        const drop = game.snapshot().drops[0];
        if (drop && game.snapshot().activeMs - drop.bornMs >= delay)
          game.handleKey(drop.text, (key += 100));
      }
    }
    expect(slow.result().speedBonus).toBe(0);
    expect(fast.result().speedBonus).toBeGreaterThan(0);
    expect(fast.result().finalScore).toBeGreaterThan(slow.result().finalScore);
  });

  it('a flooded run gets no speed bonus', () => {
    const { game } = makeGame({ fallSpeed: 500, waterPerMiss: 50 });
    startPlaying(game);
    run(game, 60_000);
    expect(game.result().speedBonus).toBe(0);
  });

  it('the best possible score counts the real drops, so a perfect run of any word mix is 100%', () => {
    const lv = (getGame('G1.3') as PlayableGame).rain;
    for (const seed of [1, 2, 3]) {
      const game = gameFor(lv, { seed });
      playPerfectly(game);
      expect(game.result().scorePct).toBeGreaterThanOrEqual(98);
    }
  });

  it('PerfectTally scores a flawless run: ten keys are 100 + 15 x 0 (combo below 10)', () => {
    const tally = new PerfectTally();
    for (let i = 0; i < 12; i++) tally.add('f');
    expect(tally.base).toBe(130); // GAME_RULES T1
    expect(tally.chars).toBe(12);
    tally.add('cat');
    // combo 12, 13, 14 -> 15 each, word bonus 5 x 3 x 1.5 = 22.5 -> 23
    expect(tally.base).toBe(130 + 45 + 23);
  });

  it('speedPointsPerChar is positive, and bigger where a flawless run is worth more', () => {
    const [a, b] = ['G1.1', 'G1.2'].map((id) =>
      speedPointsPerChar((getGame(id) as PlayableGame).rain),
    );
    expect(a).toBeGreaterThan(0);
    // G1.2 has more drops, so its combos climb higher: each letter is worth more.
    expect(b as number).toBeGreaterThan(a as number);
  });
});

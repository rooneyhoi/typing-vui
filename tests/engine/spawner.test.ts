import { describe, expect, it } from 'vitest';
import { RAIN } from '../../src/data/constants';
import { mulberry32 } from '../../src/engine/prng';
import { Spawner, pillWidth, type ActiveDrop } from '../../src/engine/spawner';
import { STEP, makeGame, run, startPlaying, level } from './rain-harness';
import type { GameEvent } from '../../src/engine/rain-game';

const cfg = (over: Partial<Parameters<typeof level>[0]> = {}) => {
  const l = level(over);
  return {
    pool: l.pool,
    quota: l.quota,
    maxActive: l.maxActive,
    spawnEveryMs: l.spawnEveryMs,
    ramp: l.ramp,
    wordShare: l.wordShare,
    surge: l.surge,
  };
};

describe('spawner', () => {
  it('the first drop comes 800 ms after the start, not before', () => {
    const s = new Spawner(mulberry32(7), cfg());
    let t = 0;
    let first: number | null = null;
    while (first === null && t < 5000) {
      t += STEP;
      if (s.update(STEP, 1, [])) first = t;
    }
    expect(first).not.toBeNull();
    expect(first as number).toBeGreaterThanOrEqual(RAIN.firstSpawnMs);
    expect(first as number).toBeLessThan(RAIN.firstSpawnMs + 2 * STEP);
  });

  it('T9: never puts a drop next to one that starts with the same letter', () => {
    const rng = mulberry32(99);
    const s = new Spawner(
      rng,
      cfg({ pool: ['cat', 'can', 'cup', 'dog', 'dig', 'sun'], quota: 500 }),
    );
    const active: (ActiveDrop & { born: number })[] = [];
    for (let i = 0; i < 20000; i++) {
      const plan = s.update(STEP, 1, active);
      if (plan) {
        const firsts = active.map((d) => d.text[0]);
        expect(firsts).not.toContain(plan.text[0]);
        active.push({ ...plan, y: RAIN.spawnY, born: i });
      }
      // Fake falling: drops leave after 3 seconds.
      for (const d of active) d.y += 2;
      while (active[0] && i - active[0].born > 180) active.shift();
    }
    expect(s.spawned).toBeGreaterThan(20);
  });

  it('with few different first letters it holds back instead of breaking the rule', () => {
    const s = new Spawner(mulberry32(1), cfg({ pool: ['ab', 'ac', 'ad'], maxActive: 3 }));
    expect(s.maxActive).toBe(1);
    const active: ActiveDrop[] = [{ text: 'ab', lane: 0, y: 300 }];
    for (let i = 0; i < 1000; i++) expect(s.update(STEP, 1, active)).toBeNull();
  });

  it('the effective maximum is the number of different first letters', () => {
    const s = new Spawner(mulberry32(1), cfg({ pool: ['f', 'j'], maxActive: 3 }));
    expect(s.maxActive).toBe(2);
  });

  it('avoids the last three drops when it can', () => {
    const s = new Spawner(mulberry32(5), cfg({ pool: ['f', 'j', 'd', 'k'], quota: 40 }));
    const seen: string[] = [];
    for (let i = 0; i < 30000 && seen.length < 40; i++) {
      const plan = s.update(STEP, 1, []);
      if (plan) seen.push(plan.text);
    }
    for (let i = 3; i < seen.length; i++) {
      expect(seen.slice(i - 3, i)).not.toContain(seen[i]);
    }
  });

  it('a pool of two still works (the recent-drops rule gives way)', () => {
    const s = new Spawner(mulberry32(5), cfg({ pool: ['f', 'j'], maxActive: 2, quota: 10 }));
    const seen: string[] = [];
    for (let i = 0; i < 30000 && seen.length < 10; i++) {
      const plan = s.update(STEP, 1, []);
      if (plan) seen.push(plan.text);
    }
    expect(seen).toHaveLength(10);
  });

  it('stops at the quota', () => {
    const s = new Spawner(mulberry32(5), cfg({ quota: 4 }));
    let n = 0;
    for (let i = 0; i < 50000; i++) if (s.update(STEP, 1, [])) n += 1;
    expect(n).toBe(4);
    expect(s.done).toBe(true);
  });

  it('uses a free lane only', () => {
    const pool = ['f', 'j', 'd', 'k', 'a', 's', 'l', 'g', 'h'];
    const s = new Spawner(mulberry32(3), cfg({ pool, maxActive: 8 }));
    const busy: ActiveDrop[] = [];
    for (let lane = 0; lane < RAIN.lanes - 1; lane++) {
      busy.push({ text: 'x' + lane, lane, y: 50 });
    }
    // Seven lanes busy: the only free one is 7.
    let plan = null;
    for (let i = 0; i < 200 && !plan; i++) plan = s.update(STEP, 1, busy);
    expect(plan?.lane).toBe(RAIN.lanes - 1);
  });

  it('never has more than 8 drops at once, however many the level asks for', () => {
    const pool = ['f', 'j', 'd', 'k', 'a', 's', 'l', 'g', 'h', ';'];
    const s = new Spawner(mulberry32(3), cfg({ pool, maxActive: 12 }));
    expect(s.maxActive).toBe(8);
    const all: ActiveDrop[] = [];
    for (let lane = 0; lane < RAIN.lanes; lane++) all.push({ text: 'x' + lane, lane, y: 50 });
    // Eight on screen, every lane busy: nothing new for as long as they stay.
    for (let i = 0; i < 600; i++) expect(s.update(STEP, 1, all)).toBeNull();
    // One falls below the busy line and leaves: its lane is the one that gets used.
    const seven = all.slice(1);
    let plan = null;
    for (let i = 0; i < 200 && !plan; i++) plan = s.update(STEP, 1, seven);
    expect(plan?.lane).toBe(0);
  });

  it('keeps wide drops inside the field', () => {
    const s = new Spawner(
      mulberry32(11),
      cfg({ pool: ['planet', 'rocket', 'castle', 'garden'], quota: 200, maxActive: 4 }),
    );
    for (let i = 0; i < 100000; i++) {
      const plan = s.update(STEP, 1, []);
      if (!plan) continue;
      const half = pillWidth(plan.text.length) / 2;
      expect(plan.x - half).toBeGreaterThanOrEqual(0);
      expect(plan.x + half).toBeLessThanOrEqual(RAIN.width);
    }
  });

  it('jitters x by at most 30 px around the lane centre', () => {
    const s = new Spawner(mulberry32(21), cfg({ quota: 300 }));
    for (let i = 0; i < 200000; i++) {
      const plan = s.update(STEP, 1, []);
      if (!plan) continue;
      const centre = (plan.lane + 0.5) * RAIN.laneWidth;
      expect(Math.abs(plan.x - centre)).toBeLessThanOrEqual(RAIN.laneJitterPx + 1e-9);
    }
  });

  it('faster play means shorter gaps', () => {
    const gaps = (speed: number): number => {
      const s = new Spawner(mulberry32(8), cfg({ quota: 60 }));
      let n = 0;
      let t = 0;
      while (n < 40 && t < 1e7) {
        t += STEP;
        if (s.update(STEP, speed, [])) n += 1;
      }
      return t / n;
    };
    expect(gaps(1.3)).toBeLessThan(gaps(0.7));
  });
});

describe('a pool of keys and words (the storm)', () => {
  const keys = ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l', ';'];
  const words = ['ash', 'sad', 'flag', 'half', 'glass', 'lads', 'dash', 'fall', 'gas', 'had'];
  const pool = [...keys, ...words];

  function spawnTexts(extra: Partial<Parameters<typeof level>[0]>): string[] {
    const s = new Spawner(mulberry32(21), cfg({ pool, quota: 400, maxActive: 2, ...extra }));
    const seen: string[] = [];
    for (let i = 0; i < 400000 && seen.length < 400; i++) {
      const plan = s.update(STEP, 1, []);
      if (plan) seen.push(plan.text);
    }
    return seen;
  }

  it('about 30% of the drops are words when wordShare is 0.3', () => {
    const seen = spawnTexts({ wordShare: 0.3 });
    const share = seen.filter((t) => t.length > 1).length / seen.length;
    expect(share).toBeGreaterThan(0.22);
    expect(share).toBeLessThan(0.38);
  });

  it('without wordShare every entry is equally likely (keys are half of this pool)', () => {
    const seen = spawnTexts({});
    const share = seen.filter((t) => t.length > 1).length / seen.length;
    expect(share).toBeGreaterThan(0.4);
    expect(share).toBeLessThan(0.6);
  });

  it('never has two drops starting with the same letter, keys and words together', () => {
    const s = new Spawner(mulberry32(8), cfg({ pool, quota: 300, maxActive: 4, wordShare: 0.3 }));
    const active: (ActiveDrop & { born: number })[] = [];
    for (let i = 0; i < 60000; i++) {
      const plan = s.update(STEP, 1, active);
      if (plan) {
        expect(active.map((d) => d.text[0])).not.toContain(plan.text[0]);
        active.push({ ...plan, y: RAIN.spawnY, born: i });
      }
      for (const d of active) d.y += 2;
      while (active[0] && i - active[0].born > 150) active.shift();
    }
    expect(s.spawned).toBeGreaterThan(30);
  });

  it('a pool of only keys, or only words, still works with a wordShare', () => {
    expect(spawnTexts({ pool: keys, wordShare: 0.3 }).every((t) => t.length === 1)).toBe(true);
    expect(spawnTexts({ pool: words, wordShare: 0.3 }).every((t) => t.length > 1)).toBe(true);
  });
});

describe('T11: the game is deterministic by seed', () => {
  const spawns = (seed: number): { text: string; lane: number; x: number; atMs: number }[] => {
    const { game, events } = makeGame({ pool: ['f', 'j', 'd', 'k', 'a', 's', 'l'] }, { seed });
    startPlaying(game);
    run(game, 60_000); // nobody types: drops fall until the house floods
    return events
      .filter((e): e is Extract<GameEvent, { type: 'spawn' }> => e.type === 'spawn')
      .map(({ text, lane, x, atMs }) => ({ text, lane, x, atMs }));
  };

  it('same seed, same level, same steps: same drops at the same times', () => {
    const a = spawns(1234);
    expect(a.length).toBeGreaterThan(5);
    expect(spawns(1234)).toEqual(a);
  });

  it('a different seed gives a different sequence', () => {
    expect(spawns(1)).not.toEqual(spawns(2));
  });
});

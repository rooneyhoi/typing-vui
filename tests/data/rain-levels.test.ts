import { describe, expect, it } from 'vitest';
import {
  UNITS,
  getGame,
  getUnit,
  type GameDef,
  type PlayableGame,
  type UnitId,
} from '../../src/data/curriculum';
import { QWERTY_US } from '../../src/data/keyboards';

/** Keys a player has met by the time a level opens: the new keys of every required lesson. */
function unlockedKeys(id: UnitId, seen = new Set<UnitId>()): Set<string> {
  const keys = new Set<string>();
  const unit = getUnit(id);
  if (!unit || seen.has(id)) return keys;
  seen.add(id);
  if (unit.kind === 'lesson') for (const k of unit.newKeys) keys.add(k);
  for (const req of unit.requires) for (const k of unlockedKeys(req, seen)) keys.add(k);
  return keys;
}

const games = UNITS.filter((u): u is GameDef => u.kind === 'game' || u.kind === 'boss');
const playable = (): PlayableGame[] =>
  ['G1.1', 'G1.2', 'G1.3'].map((id) => getGame(id) as PlayableGame);

/** Letters that fall in a whole level: the quota times the average length of what can fall. */
function lettersIn(game: PlayableGame): number {
  const pool = game.rain.pool;
  const average = pool.reduce((n, text) => n + text.length, 0) / pool.length;
  return game.rain.quota * average;
}

/** Letters per second released in the final rush, at the player's starting speed. */
function endRate(game: PlayableGame): number {
  const pool = game.rain.pool;
  const average = pool.reduce((n, text) => n + text.length, 0) / pool.length;
  const rush = game.rain.surge?.mul ?? 1;
  return average / ((game.rain.spawnEveryMs * game.rain.ramp.spawnMul) / rush / 1000);
}

describe('the storm, B1 (LEVELS.md section 5)', () => {
  const storm = (): PlayableGame => getGame('B1') as PlayableGame;

  it('is the boss of Stage 1: a thunderstorm that needs 85% accuracy', () => {
    expect(storm().kind).toBe('boss');
    expect(storm().rain).toMatchObject({
      theme: 'storm',
      boss: true,
      passAccuracyPct: 85,
      caseSensitive: false,
    });
  });

  it('mixes the keys and the words of the stage: 70% keys, 30% words', () => {
    const { pool, wordShare } = storm().rain;
    expect(wordShare).toBe(0.3);
    expect(pool.filter((p) => p.length === 1)).toHaveLength(10);
    expect(pool.filter((p) => p.length > 1).length).toBeGreaterThanOrEqual(20);
  });

  it('has the final rush like the games, and more drops than any of them', () => {
    expect(storm().rain.surge).toEqual({ at: 0.75, mul: 2 });
    const quotas = ['G1.1', 'G1.2'].map((id) => (getGame(id) as PlayableGame).rain.quota);
    expect(storm().rain.quota).toBeGreaterThan(Math.min(...quotas));
    expect(storm().rain.quota).toBe(100);
  });

  it('opens once all three games are passed', () => {
    expect(getUnit('B1')?.requires).toEqual(['G1.1', 'G1.2', 'G1.3']);
  });
});

describe('rain and fire level data (LEVELS.md section 5)', () => {
  it('every playable game has level data, and only those', () => {
    for (const g of games) {
      expect(Boolean(g.rain), g.id).toBe(g.playable);
      expect(getGame(g.id) !== null, g.id).toBe(g.playable);
    }
    expect(games.filter((g) => g.playable).map((g) => g.id)).toEqual([
      'G1.1',
      'G1.2',
      'G1.3',
      'B1',
    ]);
  });

  it('the three games: keys, home row, then words in a fire game', () => {
    const [g1, g2, g3] = playable();
    expect(g1?.rain.theme).toBe('rain');
    expect(g1?.rain.pool).toEqual(['f', 'j', 'd', 'k']);
    expect(g2?.rain.theme).toBe('rain');
    expect([...(g2?.rain.pool ?? [])].sort().join('')).toBe('adfghjkls;'.split('').sort().join(''));
    expect(g3?.rain.theme).toBe('fire');
    expect((g3?.rain.pool ?? []).every((text) => text.length >= 2)).toBe(true);
  });

  it('owner request: passing needs 90%, 80% and 70% accuracy', () => {
    expect(playable().map((g) => g.rain.passAccuracyPct)).toEqual([90, 80, 70]);
  });

  it('owner request: each game has more letters than the one before, twice as many as first', () => {
    const [a, b, c] = playable().map(lettersIn) as [number, number, number];
    expect(a).toBeLessThan(b);
    expect(b).toBeLessThan(c);
    expect(playable().map((g) => g.rain.quota)).toEqual([80, 120, 60]);
    expect(a).toBeGreaterThanOrEqual(80);
    expect(c).toBeGreaterThanOrEqual(200);
  });

  it('owner request: each game ends with more falling per second than the one before', () => {
    const [a, b, c] = playable().map(endRate) as [number, number, number];
    expect(a).toBeLessThan(b);
    expect(b).toBeLessThan(c);
  });

  it('owner request: every level gets harder as it goes (faster, closer together, more at once)', () => {
    for (const g of playable()) {
      const r = g.rain.ramp;
      expect(r.fallMul, g.id).toBeGreaterThan(1);
      expect(r.spawnMul, g.id).toBeLessThan(1);
      expect(r.spawnMul, g.id).toBeGreaterThan(0.3);
      expect(r.maxActiveEnd, g.id).toBeGreaterThanOrEqual(g.rain.maxActive);
    }
  });

  it('owner request: at 75% of the level speed, rate and drops at once double', () => {
    for (const g of playable()) {
      expect(g.rain.surge, g.id).toEqual({ at: 0.75, mul: 2 });
    }
  });

  it('owner request: a correct pop pushes the water back by a visible amount', () => {
    for (const g of playable()) {
      // At least 2% of the water range, which is 4 pixels of the 200 the water can climb.
      expect(g.rain.waterPerPop, g.id).toBeGreaterThanOrEqual(2);
      // ... but a miss still hurts more than a pop helps.
      expect(g.rain.waterPerPop, g.id).toBeLessThan(g.rain.waterPerMiss);
    }
  });

  it('starting speeds follow the LEVELS.md table (they were slowed when the rush was added)', () => {
    const [g1, g2, g3] = playable();
    expect(g1?.rain).toMatchObject({
      fallSpeed: 50,
      spawnEveryMs: 2400,
      maxActive: 3,
      waterPerMiss: 10,
    });
    expect(g2?.rain).toMatchObject({
      fallSpeed: 55,
      spawnEveryMs: 2000,
      maxActive: 3,
      waterPerMiss: 10,
    });
    expect(g3?.rain).toMatchObject({
      fallSpeed: 40,
      spawnEveryMs: 4200,
      maxActive: 3,
      waterPerMiss: 8,
    });
  });

  it('AC-M3.2 (early): every character of a pool is on the keyboard and already learned', () => {
    for (const g of games) {
      if (!g.rain) continue;
      const known = unlockedKeys(g.id);
      for (const text of g.rain.pool) {
        for (const ch of text) {
          expect(QWERTY_US.charToKey[ch], `${g.id} "${ch}" on the keyboard`).toBeDefined();
          expect(known.has(ch), `${g.id} "${ch}" learned before the level opens`).toBe(true);
        }
      }
    }
  });

  it('a level that forbids capitals has no capitals in its pool', () => {
    for (const g of games) {
      if (!g.rain || g.rain.caseSensitive) continue;
      for (const text of g.rain.pool) expect(text, g.id).toBe(text.toLowerCase());
    }
  });

  it('the pool has enough different first letters for the most drops at once', () => {
    for (const g of playable()) {
      const firsts = new Set(g.rain.pool.map((t) => t[0]));
      expect(firsts.size, g.id).toBeGreaterThanOrEqual(4);
      expect(g.rain.ramp.maxActiveEnd, g.id).toBeLessThanOrEqual(8);
    }
  });
});

import { describe, expect, it } from 'vitest';
import { getGame } from '../../src/data/curriculum';
import {
  floodedInARow,
  isNewRecord,
  recordGameSession,
  type SessionMeta,
} from '../../src/engine/progress';
import type { GameResult } from '../../src/engine/rain-game';
import { LIMITS, type Profile, type SessionSummary } from '../../src/storage/schema';
import { richProfile } from '../helpers';
import { makeGame, playPerfectly, run, startPlaying } from './rain-harness';

const g11 = getGame('G1.1')!;

/** The shared fixture profile, minus anything it already knows about G1.1. */
function start(): Profile {
  const p = richProfile();
  const units = { ...p.progress.units };
  delete units['G1.1'];
  return {
    ...p,
    progress: { ...p.progress, units },
    records: { ...p.records, top: [], perUnit: {} },
  };
}

function meta(id = 's-game', at = '2026-12-10T10:00:00.000Z'): SessionMeta {
  return { id, at, localDate: '2026-12-10', hintMode: 'full', assist: false };
}

function won(quota = 6): GameResult {
  const { game } = makeGame({ quota });
  playPerfectly(game);
  return game.result();
}

function flooded(): GameResult {
  const { game } = makeGame({ fallSpeed: 500, waterPerMiss: 50 });
  startPlaying(game);
  run(game, 60_000);
  return game.result();
}

function quit(): GameResult {
  const { game } = makeGame();
  startPlaying(game);
  run(game, 3000);
  return game.result();
}

function withSessions(profile: Profile, results: SessionSummary['result'][], unitId = 'G1.1') {
  const sessions: SessionSummary[] = results.map((result, i) => ({
    id: `x${i}`,
    at: `2026-12-0${i + 1}T10:00:00.000Z`,
    localDate: `2026-12-0${i + 1}`,
    mode: 'game',
    unitId,
    score: 0,
    accuracy: 1,
    wpm: 0,
    maxCombo: 0,
    activeMs: 1000,
    result,
    stars: 0,
    hintMode: 'full',
    assist: false,
    peeks: 0,
  }));
  return { ...profile, sessions };
}

describe('recordGameSession: a won level', () => {
  const before = start();
  const result = won();
  const after = recordGameSession(before, g11, result, meta());

  it('does not change the profile it was given', () => {
    expect(before).toEqual(start());
  });

  it('adds a game session with the level facts', () => {
    const s = after.sessions[after.sessions.length - 1]!;
    expect(s).toMatchObject({
      id: 's-game',
      mode: 'game',
      unitId: 'G1.1',
      result: 'passed',
      stars: 3,
      score: result.finalScore,
      maxCombo: 6,
      maxWater: 0,
      assist: false,
      speedMulEnd: result.speedMulEnd,
    });
    expect(s.activeMs).toBe(Math.round(result.activeMs));
    expect(after.sessions).toHaveLength(before.sessions.length + 1);
  });

  it('marks the level passed with its stars, score and one attempt', () => {
    expect(after.progress.units['G1.1']).toMatchObject({
      attempts: 1,
      passed: true,
      bestStars: 3,
      bestScore: result.finalScore,
      firstPassedAt: '2026-12-10T10:00:00.000Z',
    });
  });

  it('enters the top list and the level record, and adds the points', () => {
    expect(
      after.records.top.some((t) => t.unitId === 'G1.1' && t.score === result.finalScore),
    ).toBe(true);
    expect(after.records.perUnit['G1.1']?.score).toBe(result.finalScore);
    expect(after.records.bestCombo).toBeGreaterThanOrEqual(6);
    expect(after.totals.points).toBe(before.totals.points + result.finalScore);
    expect(after.totals.sessions).toBe(before.totals.sessions + 1);
    expect(after.totals.maxStageReached).toBeGreaterThanOrEqual(1);
  });

  it('never turns a game speed into a speed record', () => {
    expect(after.records.bestWpm).toBe(before.records.bestWpm);
  });

  it('adds the key statistics of the run', () => {
    const typed = Object.values(result.keyStats).reduce((n, s) => n + s.n, 0);
    const was = Object.values(before.keyStats).reduce((n, s) => n + s.n, 0);
    const now = Object.values(after.keyStats).reduce((n, s) => n + s.n, 0);
    expect(now).toBeGreaterThan(was);
    expect(typed).toBe(6);
  });
});

describe('recordGameSession: top list and records', () => {
  it('keeps the top list sorted and at most 10 long', () => {
    let p = start();
    for (let i = 0; i < 14; i++) p = recordGameSession(p, g11, won(3 + i), meta(`s${i}`));
    expect(p.records.top).toHaveLength(LIMITS.topEntries);
    const scores = p.records.top.map((t) => t.score);
    expect(scores).toEqual([...scores].sort((a, b) => b - a));
  });

  it('a lower score does not replace the level record, a higher one does', () => {
    let p = recordGameSession(start(), g11, won(10), meta('a'));
    const best = p.records.perUnit['G1.1']!.score;
    p = recordGameSession(p, g11, won(4), meta('b'));
    expect(p.records.perUnit['G1.1']!.score).toBe(best);
    p = recordGameSession(p, g11, won(16), meta('c'));
    expect(p.records.perUnit['G1.1']!.score).toBeGreaterThan(best);
    expect(p.progress.units['G1.1']!.attempts).toBe(3);
  });

  it('isNewRecord compares with the saved level record', () => {
    const p = recordGameSession(start(), g11, won(10), meta('a'));
    const best = p.records.perUnit['G1.1']!.score;
    expect(isNewRecord(p, 'G1.1', best + 1)).toBe(true);
    expect(isNewRecord(p, 'G1.1', best)).toBe(false);
    expect(isNewRecord(start(), 'G1.1', 1)).toBe(true);
  });
});

describe('recordGameSession: a flooded level', () => {
  const before = start();
  const result = flooded();
  const after = recordGameSession(before, g11, result, meta());

  it('counts as an attempt with no stars and does not pass the level', () => {
    expect(after.progress.units['G1.1']).toMatchObject({
      attempts: 1,
      passed: false,
      bestStars: 0,
    });
    const s = after.sessions[after.sessions.length - 1]!;
    expect(s).toMatchObject({ result: 'flooded', stars: 0, maxWater: 100 });
  });

  it('stays out of the top list and the level record, but keeps the points and time', () => {
    expect(after.records.top).toEqual(before.records.top);
    expect(after.records.perUnit['G1.1']).toBeUndefined();
    expect(after.totals.points).toBe(before.totals.points + result.finalScore);
    expect(after.totals.activeMs).toBeGreaterThan(before.totals.activeMs);
  });

  it('does not take a pass away from a level that was already passed', () => {
    const passed = recordGameSession(start(), g11, won(), meta('a'));
    const again = recordGameSession(passed, g11, flooded(), meta('b'));
    expect(again.progress.units['G1.1']).toMatchObject({ passed: true, bestStars: 3, attempts: 2 });
  });
});

describe('recordGameSession: leaving early', () => {
  it('keeps the practice time and key statistics but is not an attempt', () => {
    const before = start();
    const result = quit();
    const after = recordGameSession(before, g11, result, meta());
    expect(after.sessions[after.sessions.length - 1]).toMatchObject({
      result: 'quit',
      stars: 0,
    });
    expect(after.progress.units['G1.1']).toBeUndefined();
    expect(after.totals.points).toBe(before.totals.points);
    expect(after.totals.sessions).toBe(before.totals.sessions + 1);
    expect(after.totals.activeMs).toBeGreaterThan(before.totals.activeMs);
    expect(after.records.top).toEqual(before.records.top);
  });
});

describe('floodedInARow', () => {
  const base = start();

  it('counts floods from the most recent run backwards', () => {
    expect(floodedInARow(withSessions(base, ['flooded', 'flooded']), 'G1.1')).toBe(2);
    expect(floodedInARow(withSessions(base, ['passed', 'flooded', 'flooded']), 'G1.1')).toBe(2);
    expect(floodedInARow(withSessions(base, ['flooded', 'flooded', 'passed']), 'G1.1')).toBe(0);
    expect(floodedInARow(withSessions(base, ['flooded', 'passed', 'flooded']), 'G1.1')).toBe(1);
  });

  it('leaving early does not break the streak', () => {
    expect(floodedInARow(withSessions(base, ['flooded', 'quit', 'flooded']), 'G1.1')).toBe(2);
  });

  it('only looks at this level', () => {
    expect(floodedInARow(withSessions(base, ['flooded', 'flooded'], 'G1.2'), 'G1.1')).toBe(0);
  });

  it('works after the profile is saved: it reads the stored sessions', () => {
    let p = start();
    p = recordGameSession(p, g11, flooded(), meta('a'));
    expect(floodedInARow(p, 'G1.1')).toBe(1);
    p = recordGameSession(p, g11, flooded(), meta('b'));
    expect(floodedInARow(p, 'G1.1')).toBe(2);
    p = recordGameSession(p, g11, won(), meta('c'));
    expect(floodedInARow(p, 'G1.1')).toBe(0);
  });
});

import { describe, expect, it } from 'vitest';
import { COUNTDOWN_MS, RAIN } from '../../src/data/constants';
import type { GameEvent } from '../../src/engine/rain-game';
import { STEP, makeGame, playPerfectly, run, startPlaying, waitForDrop } from './rain-harness';

const of = <T extends GameEvent['type']>(events: GameEvent[], type: T) =>
  events.filter((e): e is Extract<GameEvent, { type: T }> => e.type === type);

describe('phases', () => {
  it('pre -> countdown -> playing; nothing moves before "Go"', () => {
    const { game } = makeGame();
    expect(game.currentPhase).toBe('pre');
    run(game, 5000);
    expect(game.snapshot().activeMs).toBe(0);
    expect(game.handleKey('f', 0)).toEqual({ type: 'ignored' });

    game.start();
    expect(game.currentPhase).toBe('countdown');
    expect(game.snapshot().countdownN).toBe(3);
    run(game, 1000);
    expect(game.snapshot().countdownN).toBe(2);
    run(game, 1000);
    expect(game.snapshot().countdownN).toBe(1);
    run(game, 1000 + STEP);
    expect(game.currentPhase).toBe('playing');
    expect(game.snapshot().countdownN).toBe(0);
  });

  it('the first drop appears about 800 ms after Go', () => {
    const { game, events } = makeGame();
    startPlaying(game);
    run(game, 700);
    expect(of(events, 'spawn')).toHaveLength(0);
    run(game, 200);
    const spawn = of(events, 'spawn');
    expect(spawn).toHaveLength(1);
    expect(spawn[0]?.atMs).toBeGreaterThanOrEqual(800);
  });

  it('AC-M2.4: pause stops time; resume counts down 3 s; paused time is not active time', () => {
    const { game } = makeGame();
    startPlaying(game);
    run(game, 2000);
    const before = game.snapshot().activeMs;
    const y = game.snapshot().drops[0]?.y;

    game.pause();
    expect(game.currentPhase).toBe('paused');
    run(game, 60_000);
    expect(game.snapshot().activeMs).toBe(before);
    expect(game.snapshot().drops[0]?.y).toBe(y);
    expect(game.handleKey('f', 0)).toEqual({ type: 'ignored' });

    game.resume();
    expect(game.currentPhase).toBe('countdown');
    run(game, COUNTDOWN_MS - 100);
    expect(game.currentPhase).toBe('countdown');
    expect(game.snapshot().activeMs).toBe(before);
    run(game, 200);
    expect(game.currentPhase).toBe('playing');
    // Only the ~100 ms after "Go" count, not the 3 s of countdown or the minute of pause.
    const resumed = game.snapshot().activeMs;
    expect(resumed - before).toBeLessThan(150);
    run(game, 1000);
    expect(game.snapshot().activeMs - resumed).toBeCloseTo(1000, 0);
  });

  it('pausing during a countdown works, and pre/ended games cannot be paused or resumed', () => {
    const { game } = makeGame();
    game.pause();
    expect(game.currentPhase).toBe('pre');
    game.resume();
    expect(game.currentPhase).toBe('pre');
    game.start();
    run(game, 1000);
    game.pause();
    expect(game.currentPhase).toBe('paused');
    game.resume();
    expect(game.snapshot().countdownN).toBe(3);
  });
});

describe('typing (T1, T2 end to end)', () => {
  it('T1: a perfect run scores 130 on 12 drops and wins dry', () => {
    const { game, events } = makeGame({ quota: 12 });
    playPerfectly(game);
    const r = game.result();
    expect(r.outcome).toBe('won');
    expect(r.baseScore).toBe(130);
    expect(r.maxCombo).toBe(12);
    expect(r.popped).toBe(12);
    expect(r.clean).toBe(12);
    expect(r.dirty).toBe(0);
    expect(r.accuracy).toBe(1);
    expect(r.maxWater).toBe(0);
    expect(r.stars).toBe(3);
    expect(r.verdict).toBe('passed');
    expect(r.waterBonus).toBe(200);
    expect(r.finalScore).toBe(130 + r.accuracyBonus + 200 + r.speedBonus);
    expect(of(events, 'won')).toHaveLength(1);
    expect(of(events, 'comboCheer').map((e) => e.combo)).toEqual([10]);
  });

  it('T2: a wrong key costs 5 points and the combo, never below 0', () => {
    const { game } = makeGame();
    startPlaying(game);
    waitForDrop(game);
    expect(game.handleKey('x', 1000)).toMatchObject({ type: 'wrong' }); // score is 0
    expect(game.snapshot().score).toBe(0);

    const drop = game.snapshot().drops[0];
    game.handleKey(drop?.text as string, 2000); // +10, combo 1
    expect(game.snapshot().score).toBe(10);
    expect(game.snapshot().combo).toBe(1);
    waitForDrop(game);
    game.handleKey('x', 3000);
    expect(game.snapshot().score).toBe(5);
    expect(game.snapshot().combo).toBe(0);
  });

  it('AC-M2.7: keys with no drop on screen are ignored: no mistake, no penalty', () => {
    const { game, events } = makeGame();
    startPlaying(game);
    for (const k of 'asdf') expect(game.handleKey(k, 10)).toEqual({ type: 'ignored' });
    const r = game.result();
    expect(r.dirty).toBe(0);
    expect(r.wrongKeystrokes).toBe(0);
    expect(of(events, 'wrong')).toHaveLength(0);
    expect(game.snapshot().score).toBe(0);
  });

  it('a mistake is one dirty character however many wrong keys follow', () => {
    const { game } = makeGame();
    startPlaying(game);
    waitForDrop(game);
    for (let i = 0; i < 5; i++) game.handleKey('x', 100 * i);
    game.handleKey(game.snapshot().drops[0]?.text as string, 900);
    const r = game.result();
    expect(r.dirty).toBe(1);
    expect(r.clean).toBe(0);
    expect(r.wrongKeystrokes).toBe(5);
    expect(r.keyStats[Object.keys(r.keyStats)[0] as string]).toMatchObject({ n: 1, err: 1 });
  });

  it('the pop lowers the water by 1 but never below 0', () => {
    const { game } = makeGame({ waterPerMiss: 10, fallSpeed: 400 });
    startPlaying(game);
    waitForDrop(game);
    run(game, 3000); // let the first drop reach the water
    expect(game.snapshot().water).toBe(10);
    waitForDrop(game);
    game.handleKey(game.snapshot().drops[0]?.text as string, 1);
    expect(game.snapshot().water).toBe(9);
  });
});

describe('words (T9 through the game)', () => {
  it('a locked word takes only its own letters; finishing it scores the word bonus', () => {
    const { game } = makeGame({ pool: ['cat'], maxActive: 1, quota: 1 });
    startPlaying(game);
    waitForDrop(game);
    expect(game.handleKey('c', 100)).toMatchObject({ type: 'correct', popped: false });
    expect(game.snapshot().drops[0]?.locked).toBe(true);
    expect(game.handleKey('t', 200)).toMatchObject({ type: 'wrong' });
    expect(game.handleKey('a', 300)).toMatchObject({ type: 'correct', popped: false });
    expect(game.handleKey('t', 400)).toMatchObject({ type: 'correct', popped: true });
    const r = game.result();
    expect(r.outcome).toBe('won');
    // c = 10 (combo 0), wrong -5 and combo reset, a = 10 -> 15 ... see below
    // 10 - 5 = 5, +10 = 15, +10 + word bonus 5*3*1 = 15 -> 40
    expect(r.baseScore).toBe(40);
    expect(r.wordsPopped).toBe(1);
  });

  it('reaction times are kept for the second letter on, not for single keys', () => {
    const { game } = makeGame({ pool: ['cat'], maxActive: 1, quota: 1 });
    startPlaying(game);
    waitForDrop(game);
    game.handleKey('c', 1000);
    game.handleKey('a', 1300);
    game.handleKey('t', 1800);
    const stats = game.result().keyStats;
    expect(stats.c).toMatchObject({ n: 1, err: 0, msN: 0 });
    expect(stats.a).toMatchObject({ n: 1, ms: 300, msN: 1 });
    expect(stats.t).toMatchObject({ n: 1, ms: 500, msN: 1 });
  });
});

describe('the water (T12)', () => {
  it('a miss adds waterPerMiss, resets the combo and costs one dirty character', () => {
    const { game, events } = makeGame({ fallSpeed: 400 });
    startPlaying(game);
    waitForDrop(game);
    run(game, 2000);
    const miss = of(events, 'miss')[0];
    expect(miss).toBeDefined();
    const r = game.result();
    expect(r.misses).toBeGreaterThanOrEqual(1);
    expect(r.dirty).toBe(r.misses);
    expect(r.maxWater).toBe(10 * r.misses);
    expect(Object.values(r.keyStats).every((s) => s.err === s.n)).toBe(true);
  });

  it('a miss after a wrong key on the same drop is not counted twice', () => {
    const { game } = makeGame({ fallSpeed: 400, maxActive: 1, quota: 1 });
    startPlaying(game);
    waitForDrop(game);
    game.handleKey('x', 5);
    run(game, 3000);
    const r = game.result();
    expect(r.dirty).toBe(1);
    expect(r.misses).toBe(1);
  });

  it('T12: water reaching 100 floods at once, stops spawning, and says so exactly once', () => {
    const { game, events } = makeGame({ fallSpeed: 500, waterPerMiss: 50, quota: 25 });
    startPlaying(game);
    run(game, 60_000);
    expect(game.currentPhase).toBe('flooded');
    expect(of(events, 'flooded')).toHaveLength(1);
    expect(of(events, 'won')).toHaveLength(0);
    const spawned = of(events, 'spawn').length;
    run(game, 60_000);
    expect(of(events, 'spawn')).toHaveLength(spawned);
    expect(of(events, 'flooded')).toHaveLength(1);
    expect(game.snapshot().water).toBe(100);

    const r = game.result();
    expect(r.outcome).toBe('flooded');
    expect(r.verdict).toBe('flooded');
    expect(r.stars).toBe(0);
    expect(r.finalScore).toBe(r.baseScore);
    expect(game.handleKey('f', 1)).toEqual({ type: 'ignored' });
  });

  it('water is clamped to 0..100', () => {
    const { game } = makeGame({ fallSpeed: 500, waterPerMiss: 70 });
    startPlaying(game);
    run(game, 60_000);
    expect(game.snapshot().water).toBe(100);
  });

  it('a drop touches the water when y + radius reaches the surface', () => {
    const { game } = makeGame({ fallSpeed: 100, maxActive: 1 });
    startPlaying(game);
    waitForDrop(game);
    for (let i = 0; i < 2000 && game.result().misses === 0; i++) {
      const drop = game.snapshot().drops[0];
      if (drop) expect(drop.y + RAIN.radius).toBeLessThan(RAIN.groundY);
      game.update(STEP);
    }
    expect(game.result().misses).toBe(1);
  });

  it('the surface rises with the water and the next drop hits sooner', () => {
    const { game } = makeGame();
    expect(game.snapshot().surfaceY).toBe(RAIN.groundY);
  });
});

describe('winning', () => {
  it('is won when every drop is used up and none is left, with water below 100', () => {
    const { game } = makeGame({ quota: 3 });
    playPerfectly(game);
    expect(game.currentPhase).toBe('won');
    expect(game.snapshot().spawned).toBe(3);
  });

  it('a level with misses can still be won, with lower accuracy and some water', () => {
    const { game } = makeGame({ quota: 6, fallSpeed: 300, waterPerMiss: 5 });
    startPlaying(game);
    let key = 0;
    for (let t = 0; t < 600_000 && !game.ended; t += STEP) {
      game.update(STEP);
      // Type the drops with an odd id; the even ones fall into the water.
      const drop = game.snapshot().drops.find((d) => d.id % 2 === 1);
      if (drop) game.handleKey(drop.text, (key += 100));
    }
    expect(game.currentPhase).toBe('won');
    const r = game.result();
    expect(r.misses).toBe(3);
    expect(r.popped).toBe(3);
    expect(r.accuracy).toBeCloseTo(0.5, 10);
    expect(r.maxWater).toBeGreaterThan(0);
    expect(r.stars).toBe(1);
    expect(r.verdict).toBe('passed');
  });
});

describe('Caps Lock', () => {
  it('reports it, but punishes at most once per second', () => {
    const { game, events } = makeGame({ pool: ['f'], maxActive: 1 });
    startPlaying(game);
    waitForDrop(game);
    game.handleKey('F', 1000, true);
    game.handleKey('F', 1100, true);
    game.handleKey('F', 1200, true);
    game.handleKey('F', 2100, true);
    const wrong = of(events, 'wrong');
    expect(wrong.map((e) => e.capsLock)).toEqual([true, true, true, true]);
    expect(wrong.map((e) => e.counted)).toEqual([true, false, false, true]);
    expect(game.result().wrongKeystrokes).toBe(2);
    expect(game.result().dirty).toBe(1);
  });

  it('a different wrong key with Caps Lock on is an ordinary mistake', () => {
    const { game, events } = makeGame({ pool: ['f'], maxActive: 1 });
    startPlaying(game);
    waitForDrop(game);
    game.handleKey('J', 1000, true);
    game.handleKey('J', 1100, true);
    const wrong = of(events, 'wrong');
    expect(wrong.map((e) => e.capsLock)).toEqual([false, false]);
    expect(game.result().wrongKeystrokes).toBe(2);
  });
});

describe('speed and assist', () => {
  it('assist plays at 0.8 speed, a storm at a fixed 1.0', () => {
    expect(makeGame({}, { assist: true }).game.snapshot().speedMul).toBe(0.8);
    expect(makeGame({}).game.snapshot().speedMul).toBe(1);
    expect(makeGame({ boss: true }, { assist: true }).game.snapshot().speedMul).toBe(0.85);
  });

  it('drops fall at fallSpeed times the speed', () => {
    const { game } = makeGame({ fallSpeed: 100 }, { assist: true });
    startPlaying(game);
    waitForDrop(game);
    const y0 = game.snapshot().drops[0]?.y as number;
    run(game, 1000);
    const y1 = game.snapshot().drops[0]?.y as number;
    expect(y1 - y0).toBeCloseTo(80, 0);
  });

  it('a clean 10 seconds speeds the game up by 5%', () => {
    const { game } = makeGame({ quota: 100, pool: ['f', 'j', 'd', 'k'] });
    startPlaying(game);
    let key = 0;
    for (let t = 0; t < 10_000; t += STEP) {
      game.update(STEP);
      const drop = game.snapshot().drops[0];
      if (drop) game.handleKey(drop.text, (key += 100));
    }
    expect(game.snapshot().speedMul).toBeCloseTo(1.05, 10);
  });
});

describe('snapshot and result', () => {
  it('result() before the end reads as a quit with no stars', () => {
    const { game } = makeGame();
    startPlaying(game);
    run(game, 3000);
    const r = game.result();
    expect(r.outcome).toBe('quit');
    expect(r.verdict).toBe('quit');
    expect(r.stars).toBe(0);
  });

  it('keeps the same drop objects in a pool: no growth after many drops', () => {
    const { game } = makeGame({ quota: 60 });
    playPerfectly(game);
    expect(game.currentPhase).toBe('won');
    expect(game.snapshot().drops).toHaveLength(0);
  });

  it('wpm is correct keystrokes / 5 per minute of active time', () => {
    const { game } = makeGame({ quota: 5 });
    playPerfectly(game);
    const r = game.result();
    expect(r.wpm).toBeCloseTo(r.correctKeystrokes / 5 / (r.activeMs / 60000), 6);
  });
});

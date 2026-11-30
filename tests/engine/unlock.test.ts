import { describe, expect, it } from 'vitest';
import { UNITS, getUnit, type UnitId } from '../../src/data/curriculum';
import { hintModeFor } from '../../src/engine/hint';
import {
  canStart,
  followingUnit,
  isPassed,
  isPlayable,
  nextUnit,
  unitStatus,
} from '../../src/engine/unlock';
import type { Progress, UnitProgress } from '../../src/storage/schema';

function unit(passed: boolean, stars: UnitProgress['bestStars'] = passed ? 1 : 0): UnitProgress {
  return { attempts: 1, passed, bestStars: stars, bestScore: 0, bestAccuracy: 0.95, bestWpm: 10 };
}

function progressWith(passedIds: UnitId[], lesson0Done = passedIds.includes('L0')): Progress {
  const units: Record<string, UnitProgress> = {};
  for (const id of passedIds) units[id] = unit(true);
  return { units, lesson0Done };
}

const status = (id: UnitId, progress: Progress) => unitStatus(getUnit(id)!, progress);

describe('unlock rules (LEVELS.md section 2)', () => {
  it('rule 1: only hand placement is open on a new profile; lesson 1.1 waits for it', () => {
    const fresh = progressWith([]);
    expect(status('L0', fresh)).toEqual({ state: 'open' });
    expect(status('L1.1', fresh)).toEqual({ state: 'locked', missing: ['L0'] });
    const open = UNITS.filter((u) => unitStatus(u, fresh).state === 'open').map((u) => u.id);
    expect(open).toEqual(['L0']);
  });

  it('rule 1: L0 counts as done from the lesson0Done flag alone', () => {
    const p = { units: {}, lesson0Done: true };
    expect(isPassed(p, 'L0')).toBe(true);
    expect(status('L1.1', p)).toEqual({ state: 'open' });
  });

  it('rule 2 / AC-M1.1: lessons open one after the other, each needing the one before', () => {
    const order: UnitId[] = ['L0', 'L1.1', 'L1.2', 'L1.3', 'L1.4', 'L1.5', 'L1.6', 'L1.7'];
    for (let i = 1; i < order.length; i++) {
      const done = order.slice(0, i);
      const progress = progressWith(done);
      expect(status(order[i]!, progress), `${order[i]} after ${done.join(',')}`).toEqual({
        state: 'open',
      });
      if (i + 1 < order.length) {
        expect(status(order[i + 1]!, progress)).toEqual({ state: 'locked', missing: [order[i]] });
      }
    }
  });

  it('rule 2: a failed attempt (passed = false) does not unlock the next lesson', () => {
    const progress: Progress = {
      units: { L0: unit(true), 'L1.1': unit(false) },
      lesson0Done: true,
    };
    expect(status('L1.1', progress)).toEqual({ state: 'open' });
    expect(status('L1.2', progress)).toEqual({ state: 'locked', missing: ['L1.1'] });
  });

  it('rule 3: a game opens once all of its lessons are passed, and lists only what is missing', () => {
    expect(status('G1.1', progressWith(['L0', 'L1.1']))).toEqual({
      state: 'locked',
      missing: ['L1.2'],
    });
    expect(status('G1.1', progressWith(['L0', 'L1.1', 'L1.2']))).toEqual({ state: 'open' });
    expect(status('G1.2', progressWith(['L0', 'L1.1', 'L1.2', 'L1.3']))).toEqual({
      state: 'locked',
      missing: ['L1.4', 'L1.5', 'L1.6'],
    });
    expect(
      status('G1.3', progressWith(['L0', 'L1.1', 'L1.2', 'L1.3', 'L1.4', 'L1.5', 'L1.6'])),
    ).toEqual({
      state: 'locked',
      missing: ['L1.7'],
    });
  });

  it('rule 4: the storm opens when every game of the stage has been won', () => {
    expect(status('B1', progressWith(['G1.1', 'G1.2']))).toEqual({
      state: 'locked',
      missing: ['G1.3'],
    });
    expect(status('B1', progressWith(['G1.1', 'G1.2', 'G1.3']))).toEqual({ state: 'open' });
  });

  it('rule 6: a passed unit shows its stars and stays playable', () => {
    const progress: Progress = {
      units: { L0: unit(true), 'L1.1': unit(true, 3) },
      lesson0Done: true,
    };
    expect(status('L1.1', progress)).toEqual({ state: 'passed', stars: 3 });
    expect(canStart(getUnit('L1.1')!, progress)).toBe(true);
  });

  it('keeps a passed unit passed even if its prerequisite is missing (for example after an import)', () => {
    expect(status('L1.3', progressWith(['L1.3']))).toEqual({ state: 'passed', stars: 1 });
  });
});

describe('what can be played in this version', () => {
  it('lessons, the three games and the storm are all playable', () => {
    const playable = new Set([
      'L0',
      'L1.1',
      'L1.2',
      'L1.3',
      'L1.4',
      'L1.5',
      'L1.6',
      'L1.7',
      'G1.1',
      'G1.2',
      'G1.3',
      'B1',
    ]);
    for (const def of UNITS) expect(isPlayable(def), def.id).toBe(playable.has(def.id));
  });

  it('never offers a locked unit', () => {
    expect(canStart(getUnit('L1.2')!, progressWith(['L0']))).toBe(false);
    expect(canStart(getUnit('G1.1')!, progressWith(['L0', 'L1.1']))).toBe(false);
    expect(canStart(getUnit('G1.1')!, progressWith(['L0', 'L1.1', 'L1.2']))).toBe(true);
    const lessons = ['L0', 'L1.1', 'L1.2', 'L1.3', 'L1.4', 'L1.5', 'L1.6', 'L1.7'] as const;
    expect(canStart(getUnit('G1.3')!, progressWith([...lessons.slice(0, 7)]))).toBe(false);
    expect(canStart(getUnit('G1.3')!, progressWith([...lessons]))).toBe(true);
    // The storm opens once all three games are passed, and not before.
    expect(canStart(getUnit('B1')!, progressWith([...lessons, 'G1.1', 'G1.2']))).toBe(false);
    expect(canStart(getUnit('B1')!, progressWith([...lessons, 'G1.1', 'G1.2', 'G1.3']))).toBe(true);
  });

  it('nextUnit points at the first open lesson along the journey', () => {
    expect(nextUnit(progressWith([]))?.id).toBe('L0');
    expect(nextUnit(progressWith(['L0']))?.id).toBe('L1.1');
    expect(nextUnit(progressWith(['L0', 'L1.1', 'L1.2']))?.id).toBe('L1.3');
  });

  it('nextUnit is null when nothing playable is left', () => {
    const all = UNITS.map((u) => u.id);
    expect(nextUnit(progressWith(all))).toBeNull();
    const lessons = ['L0', 'L1.1', 'L1.2', 'L1.3', 'L1.4', 'L1.5', 'L1.6', 'L1.7'] as const;
    // After the lessons the first rain game is next.
    expect(nextUnit(progressWith([...lessons]))?.id).toBe('G1.1');
    // After the three games the storm is the last thing on the journey.
    expect(nextUnit(progressWith([...lessons, 'G1.1', 'G1.2', 'G1.3']))?.id).toBe('B1');
  });

  it('followingUnit gives the next entry on the journey', () => {
    expect(followingUnit('L0')?.id).toBe('L1.1');
    expect(followingUnit('L1.7')?.id).toBe('G1.1');
    expect(followingUnit('B1')).toBeNull();
  });
});

describe('curriculum data', () => {
  it('lists each unit once, and every requirement refers to an earlier-defined unit', () => {
    const ids = UNITS.map((u) => u.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const def of UNITS) {
      for (const need of def.requires)
        expect(getUnit(need), `${def.id} needs ${need}`).not.toBeNull();
    }
  });

  it('hands out new keys without repeating them, and knownKeys are exactly the earlier new keys', () => {
    const seen: string[] = [];
    for (const def of UNITS) {
      if (def.kind !== 'lesson') continue;
      expect(def.knownKeys).toEqual(seen);
      for (const key of def.newKeys) expect(seen).not.toContain(key);
      seen.push(...def.newKeys);
    }
    expect(seen.sort()).toEqual(['a', 'd', 'f', 'g', 'h', 'j', 'k', 'l', 's', ';'].sort());
  });
});

describe('hint mode by stage (SPEC section 6)', () => {
  it('fades out stage by stage in auto mode', () => {
    expect(hintModeFor(0, 'auto')).toBe('full');
    expect(hintModeFor(1, 'auto')).toBe('full');
    expect(hintModeFor(2, 'auto')).toBe('color');
    expect(hintModeFor(3, 'auto')).toBe('next');
    expect(hintModeFor(4, 'auto')).toBe('hidden');
    expect(hintModeFor(5, 'auto')).toBe('hidden');
  });

  it('lets the player force it either way', () => {
    expect(hintModeFor(5, 'always')).toBe('full');
    expect(hintModeFor(1, 'never')).toBe('hidden');
  });
});

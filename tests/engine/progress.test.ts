import { describe, expect, it } from 'vitest';
import { getLesson } from '../../src/data/curriculum';
import { LessonRun, type LessonResult } from '../../src/engine/lesson';
import { recordLesson0, recordLessonSession, type SessionMeta } from '../../src/engine/progress';
import { LIMITS } from '../../src/storage/schema';
import { richProfile } from '../helpers';

const lesson = getLesson('L1.1')!;

function meta(id = 's-new', at = '2026-12-10T10:00:00.000Z'): SessionMeta {
  return { id, at, localDate: '2026-12-10', hintMode: 'full', assist: false };
}

/** A finished lesson with `mistakes` dirty characters out of 60 (two drills of 30). */
function finished(mistakes: number, gapMs = 400): LessonResult {
  const run = new LessonRun(['f'.repeat(30), 'j'.repeat(30)]);
  let t = 0;
  let left = mistakes;
  for (const drill of ['f', 'j']) {
    for (let i = 0; i < 30; i++) {
      if (left > 0) {
        run.handle('#', t);
        left -= 1;
      }
      t += gapMs;
      run.handle(drill, t);
    }
    if (run.betweenDrills) run.advance(t);
  }
  return run.result();
}

function partial(): LessonResult {
  const run = new LessonRun(['ffff', 'jjjj']);
  run.begin(0);
  run.handle('f', 500);
  run.handle('x', 700);
  run.handle('f', 900);
  return run.result();
}

describe('recordLessonSession: a passed lesson', () => {
  const before = richProfile();
  const result = finished(0);
  const after = recordLessonSession(before, lesson, result, meta());

  it('does not change the profile it was given', () => {
    expect(before).toEqual(richProfile());
  });

  it('stores a session summary with the rounded numbers', () => {
    const s = after.sessions[after.sessions.length - 1]!;
    expect(s).toMatchObject({
      id: 's-new',
      mode: 'lesson',
      unitId: 'L1.1',
      result: 'passed',
      stars: 3,
      accuracy: 1,
      score: 300,
      hintMode: 'full',
      assist: false,
      peeks: 0,
      localDate: '2026-12-10',
    });
    expect(s.activeMs).toBe(Math.round(result.activeMs));
    expect(Number.isInteger(s.wpm * 10)).toBe(true);
  });

  it('marks the unit passed with its best values and the first-pass time', () => {
    const u = after.progress.units['L1.1']!;
    expect(u.passed).toBe(true);
    expect(u.bestStars).toBe(3);
    expect(u.bestScore).toBe(300);
    expect(u.attempts).toBe(before.progress.units['L1.1']!.attempts + 1);
    // L1.1 was already passed in the sample profile, so the first-pass time is untouched.
    expect(u.firstPassedAt).toBe('2026-12-01T09:10:00.000Z');
    expect(u.lastPlayedAt).toBe('2026-12-10T10:00:00.000Z');
  });

  it('sets firstPassedAt the first time a lesson is passed', () => {
    const fresh = recordLessonSession(richProfile(), getLesson('L1.3')!, result, meta());
    expect(fresh.progress.units['L1.3']).toMatchObject({
      passed: true,
      firstPassedAt: '2026-12-10T10:00:00.000Z',
    });
  });

  it('adds up totals, key statistics, records and the stage reached', () => {
    expect(after.totals.sessions).toBe(before.totals.sessions + 1);
    expect(after.totals.points).toBe(before.totals.points + 300);
    expect(after.totals.charsTyped).toBe(before.totals.charsTyped + 60);
    expect(after.totals.activeMs).toBe(before.totals.activeMs + Math.round(result.activeMs));
    expect(after.totals.maxStageReached).toBe(1);
    expect(after.keyStats.f!.n).toBe(before.keyStats.f!.n + 30);
    expect(after.keyStats.j!.n).toBe(before.keyStats.j!.n + 30);
    expect(after.records.bestAccuracy).toBe(1);
    expect(after.records.bestWpm).toBeGreaterThanOrEqual(before.records.bestWpm);
  });
});

describe('recordLessonSession: other outcomes', () => {
  it('a finished lesson below 90% is a failed attempt: counted, but not passed and no stars', () => {
    const result = finished(8); // 52 of 60 = 86.7%
    expect(result.passed).toBe(false);
    const after = recordLessonSession(richProfile(), getLesson('L1.3')!, result, meta());
    const s = after.sessions[after.sessions.length - 1]!;
    expect(s).toMatchObject({ result: 'failed', stars: 0 });
    expect(after.progress.units['L1.3']).toMatchObject({
      attempts: 1,
      passed: false,
      bestStars: 0,
    });
    expect(after.progress.units['L1.3']!.firstPassedAt).toBeUndefined();
  });

  it('a failed attempt never lowers an earlier pass or its best values', () => {
    const before = richProfile();
    const after = recordLessonSession(before, lesson, finished(10), meta());
    const u = after.progress.units['L1.1']!;
    expect(u.passed).toBe(true);
    expect(u.bestStars).toBe(before.progress.units['L1.1']!.bestStars);
    expect(u.bestAccuracy).toBeGreaterThanOrEqual(before.progress.units['L1.1']!.bestAccuracy);
  });

  it('leaving early keeps the time and key statistics but is not an attempt', () => {
    const before = richProfile();
    const after = recordLessonSession(before, getLesson('L1.3')!, partial(), meta());
    const s = after.sessions[after.sessions.length - 1]!;
    expect(s.result).toBe('quit');
    expect(s.stars).toBe(0);
    expect(after.totals.sessions).toBe(before.totals.sessions + 1);
    expect(after.totals.activeMs).toBe(before.totals.activeMs + 400);
    expect(after.keyStats.f!.n).toBeGreaterThan(before.keyStats.f!.n);
    expect(after.progress.units['L1.3']).toBeUndefined();
    expect(after.totals.points).toBe(before.totals.points);
    expect(after.records).toEqual(before.records);
  });

  it('only counts accuracy records for sessions with at least 30 characters', () => {
    const run = new LessonRun(['f'.repeat(10)]);
    for (let i = 0; i < 10; i++) run.handle('f', i * 100);
    const short = run.result();
    expect(short.passed).toBe(true);
    const before = richProfile();
    before.records.bestAccuracy = 0.5;
    const after = recordLessonSession(before, lesson, short, meta());
    expect(after.records.bestAccuracy).toBe(0.5);
  });

  it('keeps at most 100 sessions, dropping the oldest', () => {
    let profile = richProfile();
    for (let i = 0; i < 105; i++) {
      profile = recordLessonSession(profile, lesson, partial(), meta(`s-${i}`));
    }
    expect(profile.sessions).toHaveLength(LIMITS.sessions);
    expect(profile.sessions[profile.sessions.length - 1]!.id).toBe('s-104');
    expect(profile.sessions.some((s) => s.id === 's0')).toBe(false);
  });
});

describe('recordLesson0', () => {
  it('marks hand placement done and counts the attempt', () => {
    const before = richProfile({});
    before.progress.lesson0Done = false;
    delete before.progress.units.L0;
    const after = recordLesson0(before, '2026-12-10T10:00:00.000Z');
    expect(after.progress.lesson0Done).toBe(true);
    expect(after.progress.units.L0).toMatchObject({
      attempts: 1,
      passed: true,
      firstPassedAt: '2026-12-10T10:00:00.000Z',
    });
    expect(before.progress.lesson0Done).toBe(false);
  });

  it('keeps the original first-pass time when done again', () => {
    const once = recordLesson0(richProfile(), '2026-12-10T10:00:00.000Z');
    const twice = recordLesson0(once, '2026-12-11T10:00:00.000Z');
    expect(twice.progress.units.L0).toMatchObject({
      attempts: 2,
      firstPassedAt: '2026-12-10T10:00:00.000Z',
      lastPlayedAt: '2026-12-11T10:00:00.000Z',
    });
    expect(twice.sessions).toHaveLength(once.sessions.length);
  });
});

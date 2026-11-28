import { describe, expect, it } from 'vitest';
import { mergeProfiles } from '../../src/storage/merge';
import { ID_B, richProfile } from '../helpers';

/** Two copies of one profile that diverged: each has something the other lacks. */
function diverged() {
  const a = richProfile();
  const b = richProfile({
    updatedAt: '2026-12-06T10:00:00.000Z',
    revision: 40,
    name: 'Swift Owl 2',
  });
  b.progress.units['L1.1'] = {
    ...b.progress.units['L1.1']!,
    attempts: 5,
    bestStars: 3,
    bestAccuracy: 0.99,
    bestWpm: 9,
    firstPassedAt: '2026-12-01T08:00:00.000Z',
  };
  b.progress.units['L1.3'] = {
    attempts: 1,
    passed: true,
    bestStars: 1,
    bestScore: 0,
    bestAccuracy: 0.91,
    bestWpm: 7,
  };
  b.keyStats = {
    f: { n: 200, err: 5, ms: 90000, msN: 190 },
    k: { n: 10, err: 1, ms: 4000, msN: 9 },
  };
  b.sessions = [
    a.sessions[1]!,
    { ...a.sessions[0]!, id: 'only-b', at: '2026-12-10T10:00:00.000Z', localDate: '2026-12-10' },
  ];
  b.records = {
    top: [
      {
        unitId: 'G1.2',
        score: 1200,
        accuracy: 0.9,
        wpm: 11,
        at: '2026-12-09T10:00:00.000Z',
        localDate: '2026-12-09',
      },
      a.records.top[0]!,
    ],
    perUnit: { 'G1.1': { score: 700, accuracy: 0.99, wpm: 13, at: '2026-12-09T10:00:00.000Z' } },
    bestCombo: 20,
    bestWpm: 15,
    bestAccuracy: 0.9,
  };
  b.streak = {
    current: 7,
    best: 7,
    lastGoalDate: '2026-12-06',
    freezes: 0,
    freezeWeek: '2026-W49',
    frozenDates: [],
  };
  b.activity = {
    '2026-12-05': { ms: 500000, sessions: 2, goalMet: false },
    '2026-12-06': { ms: 300000, sessions: 1, goalMet: true },
  };
  b.badges = {
    first_lesson: { at: '2026-12-01T08:00:00.000Z', localDate: '2026-12-01' },
    streak_7: { at: '2026-12-06T10:00:00.000Z', localDate: '2026-12-06' },
  };
  b.totals = { ...b.totals, points: 3000, sessions: 20 };
  b.backup = {
    lastExportAt: '2026-12-04T00:00:00.000Z',
    lastExportSessions: 10,
    lastExportStreak: 3,
    lastReminderDismissedAt: null,
  };
  return { a, b };
}

describe('mergeProfiles', () => {
  it('is idempotent: merging a profile with itself changes nothing but the revision', () => {
    const a = richProfile();
    const merged = mergeProfiles(a, a);
    expect({ ...merged, revision: a.revision }).toEqual(a);
    expect(merged.revision).toBe(a.revision + 1);
  });

  it('is commutative on the data', () => {
    const { a, b } = diverged();
    expect(mergeProfiles(a, b)).toEqual(mergeProfiles(b, a));
  });

  it('is idempotent after a real merge as well', () => {
    const { a, b } = diverged();
    const once = mergeProfiles(a, b);
    const twice = mergeProfiles(once, b);
    expect({ ...twice, revision: once.revision }).toEqual(once);
  });

  it('never lowers progress: OR for passed, max for bests, earliest first pass', () => {
    const { a, b } = diverged();
    const m = mergeProfiles(a, b);
    const unit = m.progress.units['L1.1']!;
    expect(unit.attempts).toBe(5);
    expect(unit.bestStars).toBe(3);
    expect(unit.bestAccuracy).toBe(0.99);
    expect(unit.bestWpm).toBe(9);
    expect(unit.firstPassedAt).toBe('2026-12-01T08:00:00.000Z');
    expect(unit.lastPlayedAt).toBe('2026-12-02T09:10:00.000Z');
    expect(Object.keys(m.progress.units).sort()).toEqual(['L1.1', 'L1.2', 'L1.3']);
    expect(m.progress.lesson0Done).toBe(true);
  });

  it('takes name and settings from the copy updated last', () => {
    const { a, b } = diverged();
    expect(mergeProfiles(a, b).name).toBe('Swift Owl 2');
    expect(mergeProfiles(b, a).name).toBe('Swift Owl 2');
  });

  it('keeps the copy with more samples for each key instead of adding (no double counting)', () => {
    const { a, b } = diverged();
    const m = mergeProfiles(a, b);
    expect(m.keyStats.f).toEqual({ n: 200, err: 5, ms: 90000, msN: 190 });
    expect(m.keyStats.j).toEqual(a.keyStats.j);
    expect(m.keyStats.k).toEqual(b.keyStats.k);
  });

  it('unions sessions by id, orders them by time and keeps the newest 100', () => {
    const { a, b } = diverged();
    expect(mergeProfiles(a, b).sessions.map((s) => s.id)).toEqual(['s0', 's1', 's2', 'only-b']);

    const many = richProfile();
    many.sessions = Array.from({ length: 100 }, (_, i) => ({
      ...a.sessions[0]!,
      id: `m${String(i).padStart(3, '0')}`,
      at: new Date(Date.UTC(2026, 5, 1, 0, i)).toISOString(),
    }));
    const merged = mergeProfiles(many, b);
    expect(merged.sessions).toHaveLength(100);
    // 100 + 2 sessions in total: the two oldest are dropped, the newest ("only-b") is kept.
    expect(merged.sessions[0]!.id).toBe('m002');
    expect(merged.sessions[99]!.id).toBe('only-b');
  });

  it('unions the top list by (unit, time, score), best first, max 10', () => {
    const { a, b } = diverged();
    const top = mergeProfiles(a, b).records.top;
    expect(top.map((e) => e.score)).toEqual([1200, 900, 500]);

    const big = richProfile();
    big.records.top = Array.from({ length: 10 }, (_, i) => ({
      unitId: 'G9',
      score: 2000 + i,
      accuracy: 1,
      wpm: 1,
      at: new Date(Date.UTC(2026, 11, 1 + i)).toISOString(),
      localDate: '2026-12-01',
    }));
    expect(mergeProfiles(big, b).records.top).toHaveLength(10);
  });

  it('takes the streak block whole from the copy with the later goal date, keeping the best ever', () => {
    const { a, b } = diverged();
    const m = mergeProfiles(a, b);
    expect(m.streak.current).toBe(7);
    expect(m.streak.lastGoalDate).toBe('2026-12-06');
    expect(m.streak.freezes).toBe(0);
    expect(m.streak.best).toBe(7);
    expect(m.streak.frozenDates).toEqual([]);
    // a.streak.best was 6; a larger best on the losing side must survive.
    const c = richProfile();
    c.streak.best = 30;
    expect(mergeProfiles(c, b).streak.best).toBe(30);
  });

  it('merges activity per day (max, OR), badges (earliest) and totals (max)', () => {
    const { a, b } = diverged();
    const m = mergeProfiles(a, b);
    expect(m.activity['2026-12-05']).toEqual({ ms: 500000, sessions: 3, goalMet: true });
    expect(m.activity['2026-12-06']!.goalMet).toBe(true);
    expect(m.badges.first_lesson!.at).toBe('2026-12-01T08:00:00.000Z');
    expect(Object.keys(m.badges).sort()).toEqual(['first_lesson', 'streak_7']);
    expect(m.totals.points).toBe(4210);
    expect(m.totals.sessions).toBe(20);
  });

  it('counts the imported file as a backup via incomingExportedAt', () => {
    const { a, b } = diverged();
    expect(mergeProfiles(a, b).backup.lastExportAt).toBe('2026-12-04T00:00:00.000Z');
    expect(mergeProfiles(a, b, { incomingExportedAt: '2026-12-08T00:00:00.000Z' }).backup).toEqual({
      lastExportAt: '2026-12-08T00:00:00.000Z',
      lastExportSessions: 10,
      lastExportStreak: 3,
      lastReminderDismissedAt: null,
    });
  });

  it('sets revision to max + 1 and refuses profiles with different ids', () => {
    const { a, b } = diverged();
    expect(mergeProfiles(a, b).revision).toBe(41);
    expect(() => mergeProfiles(a, richProfile({ id: ID_B }))).toThrow();
  });

  it('does not alias the inputs (mutating the result leaves the originals alone)', () => {
    const { a, b } = diverged();
    const m = mergeProfiles(a, b);
    m.streak.frozenDates.push('2099-01-01');
    m.settings.volume = 0;
    expect(a.streak.frozenDates).toEqual(['2026-12-03']);
    expect(b.streak.frozenDates).toEqual([]);
    expect(a.settings.volume).toBe(0.6);
  });
});

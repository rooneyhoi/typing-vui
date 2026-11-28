import { emptyProfile, type Profile } from '../src/storage/schema';
import { MemoryBackend, type StorageDeps } from '../src/storage/storage';

export const NOW = '2026-12-05T08:30:00.000Z';

let counter = 0;

export function fakeDeps(overrides: Partial<StorageDeps> = {}): StorageDeps {
  return {
    now: () => NOW,
    newId: () => (++counter).toString(16).padStart(32, '0'),
    fallbackName: () => 'Player',
    ...overrides,
  };
}

/** A backend whose writes can be switched to fail, to simulate a full or blocked localStorage. */
export class FlakyBackend extends MemoryBackend {
  failWith: { name: string; code?: number } | null = null;

  override setItem(key: string, value: string): void {
    if (this.failWith) throw Object.assign(new Error('boom'), this.failWith);
    super.setItem(key, value);
  }
}

export const ID_A = 'a'.repeat(32);
export const ID_B = 'b'.repeat(32);

/** A profile with data in every section, so merge/round-trip tests exercise all of it. */
export function richProfile(overrides: Partial<Profile> = {}): Profile {
  const p = emptyProfile({
    id: ID_A,
    name: 'Swift Owl',
    avatarId: 'owl',
    now: '2026-12-01T09:00:00.000Z',
    lang: 'vi',
  });
  p.updatedAt = '2026-12-05T08:29:10.000Z';
  p.revision = 37;
  p.progress = {
    lesson0Done: true,
    units: {
      'L1.1': {
        attempts: 2,
        passed: true,
        bestStars: 2,
        bestScore: 0,
        bestAccuracy: 0.96,
        bestWpm: 8.4,
        firstPassedAt: '2026-12-01T09:10:00.000Z',
        lastPlayedAt: '2026-12-02T09:10:00.000Z',
      },
      'L1.2': {
        attempts: 1,
        passed: false,
        bestStars: 0,
        bestScore: 0,
        bestAccuracy: 0.8,
        bestWpm: 6,
      },
    },
  };
  p.keyStats = {
    f: { n: 120, err: 6, ms: 54000, msN: 114 },
    j: { n: 90, err: 2, ms: 40000, msN: 88 },
  };
  p.sessions = [0, 1, 2].map((i) => ({
    id: `s${i}`,
    at: `2026-12-0${i + 1}T10:00:00.000Z`,
    localDate: `2026-12-0${i + 1}`,
    mode: 'lesson' as const,
    unitId: 'L1.1',
    score: 100 * i,
    accuracy: 0.9,
    wpm: 10,
    maxCombo: 5,
    activeMs: 60000,
    result: 'passed' as const,
    stars: 1 as const,
    hintMode: 'full' as const,
    assist: false,
    peeks: 0,
  }));
  p.records = {
    top: [
      {
        unitId: 'G1.1',
        score: 900,
        accuracy: 0.95,
        wpm: 12,
        at: '2026-12-03T10:00:00.000Z',
        localDate: '2026-12-03',
      },
      {
        unitId: 'G1.1',
        score: 500,
        accuracy: 0.9,
        wpm: 10,
        at: '2026-12-02T10:00:00.000Z',
        localDate: '2026-12-02',
      },
    ],
    perUnit: { 'G1.1': { score: 900, accuracy: 0.95, wpm: 12, at: '2026-12-03T10:00:00.000Z' } },
    bestCombo: 31,
    bestWpm: 14.2,
    bestAccuracy: 0.97,
  };
  p.streak = {
    current: 4,
    best: 6,
    lastGoalDate: '2026-12-05',
    freezes: 1,
    freezeWeek: '2026-W49',
    frozenDates: ['2026-12-03'],
  };
  p.activity = { '2026-12-05': { ms: 412000, sessions: 3, goalMet: true } };
  p.badges = { first_lesson: { at: '2026-12-01T09:10:00.000Z', localDate: '2026-12-01' } };
  p.totals = {
    points: 4210,
    activeMs: 2100000,
    sessions: 14,
    charsTyped: 3120,
    wordsTyped: 0,
    weakPracticeDone: 1,
    maxStageReached: 1,
  };
  return { ...p, ...overrides };
}

/** Deep copy without the fields that legitimately change on every write. */
export function withoutVolatile(p: Profile): Omit<Profile, 'revision' | 'updatedAt'> {
  const copy = JSON.parse(JSON.stringify(p)) as Partial<Profile>;
  delete copy.revision;
  delete copy.updatedAt;
  return copy as Omit<Profile, 'revision' | 'updatedAt'>;
}

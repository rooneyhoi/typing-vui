import { describe, expect, it } from 'vitest';
import { isValidName, sanitizeName, sanitizeProfile } from '../../src/storage/sanitize';
import { ID_A, NOW, richProfile } from '../helpers';

const opts = { now: NOW, fallbackName: 'Player', lang: 'en' as const };

describe('sanitizeName', () => {
  it('strips control characters, collapses spaces and trims', () => {
    expect(sanitizeName('  Swift\u0000   Owl' + String.fromCharCode(0x200b) + ' ')).toBe(
      'Swift Owl',
    );
  });

  it('cuts to 16 characters without splitting an emoji', () => {
    const name = sanitizeName('a'.repeat(15) + '🦉🦉');
    expect(Array.from(name)).toHaveLength(16);
    expect(name.endsWith('🦉')).toBe(true);
  });

  it('keeps markup as plain text (it is rendered with textContent, never innerHTML)', () => {
    expect(sanitizeName('<img src=x onerror=alert(1)>')).toBe('<img src=x onerr');
  });

  it('validates the 2-16 length rule', () => {
    expect(isValidName('A')).toBe(false);
    expect(isValidName('Ab')).toBe(true);
    expect(isValidName('x'.repeat(16))).toBe(true);
    expect(isValidName('x'.repeat(17))).toBe(false);
    expect(sanitizeName(42)).toBe('');
  });
});

describe('sanitizeProfile', () => {
  it('accepts a clean profile unchanged and reports nothing', () => {
    const p = richProfile();
    const result = sanitizeProfile(JSON.parse(JSON.stringify(p)), { ...opts, lang: 'vi' });
    expect(result?.report).toEqual([]);
    expect(result?.profile).toEqual(p);
  });

  it('rejects things that cannot be a profile', () => {
    expect(sanitizeProfile(null, opts)).toBeNull();
    expect(sanitizeProfile([], opts)).toBeNull();
    expect(sanitizeProfile('x', opts)).toBeNull();
    expect(sanitizeProfile({ ...richProfile(), id: '../../etc' }, opts)).toBeNull();
    expect(sanitizeProfile({ ...richProfile(), id: 'ABC' }, opts)).toBeNull();
  });

  it('repairs wrong types and out-of-range numbers, and says so', () => {
    const dirty = {
      ...richProfile(),
      name: 5,
      avatarId: 'dragon',
      settings: { volume: 7, dailyGoalMin: 4, lang: 'fr', soundOn: 'yes' },
      records: { bestAccuracy: 1.5, bestWpm: -3, bestCombo: 'many' },
      totals: { points: -10 },
    };
    const result = sanitizeProfile(dirty, opts);
    expect(result).not.toBeNull();
    const { profile, report } = result!;
    expect(profile.name).toBe('Player');
    expect(profile.avatarId).toBe('owl');
    expect(profile.settings.volume).toBe(1);
    expect(profile.settings.dailyGoalMin).toBe(5);
    expect(profile.settings.lang).toBe('en');
    expect(profile.settings.soundOn).toBe(true);
    expect(profile.records.bestAccuracy).toBe(1);
    expect(profile.records.bestWpm).toBe(0);
    expect(profile.records.bestCombo).toBe(0);
    expect(profile.totals.points).toBe(0);
    expect(report.length).toBeGreaterThan(5);
  });

  it('drops unknown fields and the __proto__ key', () => {
    const raw = JSON.parse(
      `{"id":"${ID_A}","name":"Ok Name","evil":1,"keyStats":{"__proto__":{"n":1},"a":{"n":2,"err":0,"ms":0,"msN":0}}}`,
    );
    const { profile } = sanitizeProfile(raw, opts)!;
    expect(profile).not.toHaveProperty('evil');
    expect(Object.keys(profile.keyStats)).toEqual(['a']);
    expect(({} as Record<string, unknown>).n).toBeUndefined();
  });

  it('caps sessions at 100 (newest kept), activity at 120 days, top at 10', () => {
    const base = richProfile();
    const sessions = Array.from({ length: 130 }, (_, i) => ({
      ...base.sessions[0]!,
      id: `id${i}`,
      at: new Date(Date.UTC(2026, 0, 1, 0, i)).toISOString(),
    }));
    const activity: Record<string, unknown> = {};
    for (let i = 0; i < 150; i++) {
      const day = new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10);
      activity[day] = { ms: 1000, sessions: 1, goalMet: false };
    }
    const top = Array.from({ length: 15 }, (_, i) => ({
      unitId: 'G1.1',
      score: i,
      accuracy: 1,
      wpm: 1,
      at: NOW,
      localDate: '2026-12-05',
    }));
    const { profile } = sanitizeProfile(
      { ...base, sessions, activity, records: { ...base.records, top } },
      opts,
    )!;
    expect(profile.sessions).toHaveLength(100);
    expect(profile.sessions[99]!.id).toBe('id129');
    expect(profile.sessions[0]!.id).toBe('id30');
    expect(Object.keys(profile.activity)).toHaveLength(120);
    expect(profile.records.top).toHaveLength(10);
    expect(profile.records.top[0]!.score).toBe(14);
  });

  it('drops broken sessions instead of the whole profile', () => {
    const base = richProfile();
    const { profile, report } = sanitizeProfile(
      { ...base, sessions: [base.sessions[0], { id: 'x' }, 'junk', null] },
      opts,
    )!;
    expect(profile.sessions).toHaveLength(1);
    expect(report.some((line) => line.startsWith('sessions['))).toBe(true);
  });

  it('survives hostile input without throwing', () => {
    const hostile = {
      id: ID_A,
      settings: 'x',
      progress: { units: { a: null, b: 5, c: { attempts: 'NaN' } } },
      keyStats: [],
      sessions: { length: 5 },
      records: { top: 'no', perUnit: [] },
      streak: { frozenDates: 'x', current: Infinity },
      activity: { 'not-a-date': {}, '2026-01-01': 'x' },
      badges: { b: { at: 'now' } },
      totals: null,
      backup: { lastExportAt: 'yesterday' },
    };
    expect(() => sanitizeProfile(hostile, opts)).not.toThrow();
    const { profile } = sanitizeProfile(hostile, opts)!;
    expect(profile.backup.lastExportAt).toBeNull();
    expect(profile.sessions).toEqual([]);
  });
});

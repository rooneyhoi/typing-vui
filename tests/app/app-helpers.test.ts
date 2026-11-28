import { beforeEach, describe, expect, it } from 'vitest';
import { daysSince, localDateString } from '../../src/app/dates';
import { suggestNickname } from '../../src/app/nickname';
import { AVATARS } from '../../src/data/avatars';
import { detectLang, setLang, t, tp } from '../../src/i18n';
import { en } from '../../src/i18n/en';
import { LIMITS } from '../../src/storage/schema';

describe('dates', () => {
  it('formats local dates with zero padding', () => {
    expect(localDateString(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
    expect(localDateString(new Date(2026, 11, 31, 0, 0))).toBe('2026-12-31');
  });

  it('counts calendar days in local time, not 24-hour blocks', () => {
    const late = new Date(2026, 11, 5, 23, 30);
    const early = new Date(2026, 11, 6, 0, 10);
    expect(daysSince(late.toISOString(), early)).toBe(1); // 40 minutes apart, but a new day
    expect(daysSince(early.toISOString(), early)).toBe(0);
    expect(daysSince(new Date(2026, 11, 1).toISOString(), new Date(2026, 11, 8))).toBe(7);
  });

  it('never goes negative when the clock moved back, and ignores garbage', () => {
    expect(daysSince(new Date(2026, 11, 10).toISOString(), new Date(2026, 11, 5))).toBe(0);
    expect(daysSince('not a date', new Date())).toBe(0);
  });
});

describe('language', () => {
  beforeEach(() => setLang('en'));

  it('detects Vietnamese from navigator.language', () => {
    expect(detectLang('vi')).toBe('vi');
    expect(detectLang('vi-VN')).toBe('vi');
    expect(detectLang('VI_vn')).toBe('vi');
    expect(detectLang('en-US')).toBe('en');
    expect(detectLang('de')).toBe('en');
    expect(detectLang('viking')).toBe('en');
    expect(detectLang(undefined)).toBe('en');
  });

  it('fills {params} and leaves unknown ones visible; "$&" in a value stays literal', () => {
    expect(t('home.greeting', { name: 'Ann' })).toBe('Hi, Ann!');
    expect(t('home.greeting', { name: '$&' })).toBe('Hi, $&!');
    expect(t('home.greeting')).toBe('Hi, {name}!');
  });

  it('chooses plural forms: English splits 1 / other, Vietnamese never does', () => {
    expect(tp('import.units', 1)).toBe('1 level passed');
    expect(tp('import.units', 0)).toBe('0 levels passed');
    expect(tp('import.units', 5)).toBe('5 levels passed');
    setLang('vi');
    expect(tp('import.units', 1)).toBe('Đã qua 1 bài');
    expect(tp('import.units', 5)).toBe('Đã qua 5 bài');
  });

  it('switching language changes the output at once', () => {
    expect(t('common.back')).toBe('Back');
    setLang('vi');
    expect(t('common.back')).toBe('Quay lại');
  });

  it('has an English name for every avatar', () => {
    for (const avatar of AVATARS) expect(en).toHaveProperty(`avatar.${avatar.id}`);
  });
});

describe('suggestNickname', () => {
  beforeEach(() => setLang('en'));

  it('puts the adjective first in English and last in Vietnamese', () => {
    expect(suggestNickname('owl', () => 0)).toBe('Swift Owl');
    setLang('vi');
    expect(suggestNickname('owl', () => 0)).toBe('Cú Mèo Nhanh');
  });

  it('always fits the nickname limit, for every avatar, adjective and language', () => {
    for (const lang of ['en', 'vi'] as const) {
      setLang(lang);
      for (const avatar of AVATARS) {
        for (let i = 0; i < 8; i++) {
          const name = suggestNickname(avatar.id, () => i / 8);
          const length = Array.from(name).length;
          expect(length).toBeGreaterThanOrEqual(LIMITS.nameMin);
          expect(length).toBeLessThanOrEqual(LIMITS.nameMax);
        }
      }
    }
  });
});

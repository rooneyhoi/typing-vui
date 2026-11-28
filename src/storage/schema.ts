import { DEFAULT_AVATAR_ID } from '../data/avatars';

export const SCHEMA_VERSION = 1;
export const APP_ID = 'typing-fun-game';
export const APP_VERSION = '0.1.0';

export type Lang = 'en' | 'vi';
export type Stars = 0 | 1 | 2 | 3;

export interface ProfileSettings {
  lang: Lang;
  soundOn: boolean;
  volume: number; // 0..1
  keyboardHint: 'auto' | 'always' | 'never';
  dailyGoalMin: 3 | 5 | 10;
  assist: boolean;
  fontScale: 'm' | 'l' | 'xl';
  reducedMotion: boolean;
  fingerPatterns: boolean;
  layoutId: string;
}

export interface UnitProgress {
  attempts: number;
  passed: boolean;
  bestStars: Stars;
  bestScore: number;
  bestAccuracy: number; // 0..1
  bestWpm: number;
  firstPassedAt?: string;
  lastPlayedAt?: string;
}

export interface Progress {
  units: Record<string, UnitProgress>;
  lesson0Done: boolean;
}

export interface KeyStat {
  n: number;
  err: number;
  ms: number;
  msN: number;
}

export interface SessionSummary {
  id: string;
  at: string;
  localDate: string;
  mode: 'lesson' | 'game' | 'weak';
  unitId: string;
  score: number;
  accuracy: number;
  wpm: number;
  maxCombo: number;
  activeMs: number;
  result: 'passed' | 'failed' | 'flooded' | 'quit';
  stars: Stars;
  maxWater?: number;
  hintMode: 'full' | 'color' | 'next' | 'hidden';
  assist: boolean;
  peeks: number;
  speedMulEnd?: number;
}

export interface TopEntry {
  unitId: string;
  score: number;
  accuracy: number;
  wpm: number;
  at: string;
  localDate: string;
}

export interface UnitRecord {
  score: number;
  accuracy: number;
  wpm: number;
  at: string;
}

export interface Records {
  top: TopEntry[];
  perUnit: Record<string, UnitRecord>;
  bestCombo: number;
  bestWpm: number;
  bestAccuracy: number;
}

export interface StreakState {
  current: number;
  best: number;
  lastGoalDate: string | null;
  freezes: number;
  freezeWeek: string;
  frozenDates: string[];
}

export interface DayActivity {
  ms: number;
  sessions: number;
  goalMet: boolean;
}

export interface BadgeEarned {
  at: string;
  localDate: string;
}

export interface Totals {
  points: number;
  activeMs: number;
  sessions: number;
  charsTyped: number;
  wordsTyped: number;
  weakPracticeDone: number;
  maxStageReached: number;
}

export interface BackupState {
  lastExportAt: string | null;
  lastExportSessions: number;
  lastExportStreak: number;
  lastReminderDismissedAt: string | null;
}

export interface Profile {
  schemaVersion: number;
  id: string;
  name: string;
  avatarId: string;
  createdAt: string;
  updatedAt: string;
  revision: number;
  settings: ProfileSettings;
  progress: Progress;
  keyStats: Record<string, KeyStat>;
  sessions: SessionSummary[];
  records: Records;
  streak: StreakState;
  activity: Record<string, DayActivity>;
  badges: Record<string, BadgeEarned>;
  totals: Totals;
  backup: BackupState;
}

export interface ProfileSummary {
  id: string;
  name: string;
  avatarId: string;
  createdAt: string;
  lastPlayedAt: string | null;
}

export interface StorageIndex {
  schemaVersion: number;
  profiles: ProfileSummary[];
  activeId: string | null;
}

export interface GlobalSettings {
  schemaVersion: number;
  lang: Lang | null; // null = never chosen, detect from navigator.language
}

// Limits from DATA_MODEL.md section 2 and SPEC section 13.
export const LIMITS = {
  nameMin: 2,
  nameMax: 16,
  sessions: 100,
  activityDays: 120,
  frozenDates: 60,
  topEntries: 10,
  softProfileCap: 8,
  importBytes: 5 * 1024 * 1024,
} as const;

export function defaultSettings(lang: Lang): ProfileSettings {
  return {
    lang,
    soundOn: true,
    volume: 0.6,
    keyboardHint: 'auto',
    dailyGoalMin: 5,
    assist: false,
    fontScale: 'm',
    reducedMotion: false,
    fingerPatterns: false,
    layoutId: 'qwerty-us',
  };
}

export function emptyProfile(args: {
  id: string;
  name: string;
  avatarId?: string;
  now: string;
  lang: Lang;
}): Profile {
  return {
    schemaVersion: SCHEMA_VERSION,
    id: args.id,
    name: args.name,
    avatarId: args.avatarId ?? DEFAULT_AVATAR_ID,
    createdAt: args.now,
    updatedAt: args.now,
    revision: 1,
    settings: defaultSettings(args.lang),
    progress: { units: {}, lesson0Done: false },
    keyStats: {},
    sessions: [],
    records: { top: [], perUnit: {}, bestCombo: 0, bestWpm: 0, bestAccuracy: 0 },
    streak: {
      current: 0,
      best: 0,
      lastGoalDate: null,
      freezes: 1,
      freezeWeek: '',
      frozenDates: [],
    },
    activity: {},
    badges: {},
    totals: {
      points: 0,
      activeMs: 0,
      sessions: 0,
      charsTyped: 0,
      wordsTyped: 0,
      weakPracticeDone: 0,
      maxStageReached: 0,
    },
    backup: {
      lastExportAt: null,
      lastExportSessions: 0,
      lastExportStreak: 0,
      lastReminderDismissedAt: null,
    },
  };
}

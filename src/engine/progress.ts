import { LESSON } from '../data/constants';
import type { LessonDef } from '../data/curriculum';
import type { Profile, SessionSummary, UnitProgress } from '../storage/schema';
import { LIMITS } from '../storage/schema';
import type { HintMode } from './hint';
import type { LessonResult } from './lesson';
import { mergeKeyStats } from './stats';

/**
 * Turns a finished (or abandoned) lesson into profile changes. Pure: returns a new profile and
 * never reads a clock; the caller supplies ids and times.
 */
export interface SessionMeta {
  id: string;
  /** ISO 8601 UTC. */
  at: string;
  /** Local date, YYYY-MM-DD. */
  localDate: string;
  hintMode: HintMode;
  assist: boolean;
}

function clone(profile: Profile): Profile {
  return JSON.parse(JSON.stringify(profile)) as Profile;
}

const round1 = (n: number): number => Math.round(n * 10) / 10;

export function recordLessonSession(
  profile: Profile,
  lesson: LessonDef,
  result: LessonResult,
  meta: SessionMeta,
): Profile {
  const next = clone(profile);
  const outcome: SessionSummary['result'] = result.finished
    ? result.passed
      ? 'passed'
      : 'failed'
    : 'quit';

  const session: SessionSummary = {
    id: meta.id,
    at: meta.at,
    localDate: meta.localDate,
    mode: 'lesson',
    unitId: lesson.id,
    score: result.score,
    accuracy: result.accuracy,
    wpm: round1(result.wpm),
    maxCombo: 0,
    activeMs: Math.round(result.activeMs),
    result: outcome,
    stars: outcome === 'passed' ? result.stars : 0,
    hintMode: meta.hintMode,
    assist: meta.assist,
    peeks: 0,
  };
  next.sessions = [...next.sessions, session].slice(-LIMITS.sessions);

  next.totals.sessions += 1;
  next.totals.activeMs += session.activeMs;
  next.totals.charsTyped += result.clean + result.dirty;
  next.keyStats = mergeKeyStats(next.keyStats, result.keyStats);

  // Leaving early keeps the time and key statistics but is not an attempt at the lesson.
  if (!result.finished) return next;

  next.totals.points += result.score;
  if (outcome === 'passed') {
    next.totals.maxStageReached = Math.max(next.totals.maxStageReached, lesson.stage);
  }

  const unit: UnitProgress = next.progress.units[lesson.id] ?? {
    attempts: 0,
    passed: false,
    bestStars: 0,
    bestScore: 0,
    bestAccuracy: 0,
    bestWpm: 0,
  };
  unit.attempts += 1;
  unit.lastPlayedAt = meta.at;
  unit.bestScore = Math.max(unit.bestScore, result.score);
  unit.bestAccuracy = Math.max(unit.bestAccuracy, result.accuracy);
  unit.bestWpm = Math.max(unit.bestWpm, session.wpm);
  unit.bestStars = Math.max(unit.bestStars, session.stars) as UnitProgress['bestStars'];
  if (outcome === 'passed') {
    if (!unit.passed) unit.firstPassedAt = meta.at;
    unit.passed = true;
  }
  next.progress.units[lesson.id] = unit;

  // Records: speed from lessons only, accuracy only when there were enough characters.
  next.records.bestWpm = Math.max(next.records.bestWpm, session.wpm);
  if (result.clean + result.dirty >= LESSON.minCharsForAccuracyRecord) {
    next.records.bestAccuracy = Math.max(next.records.bestAccuracy, result.accuracy);
  }
  return next;
}

/** Hand placement has no accuracy: finishing it is enough (LEVELS.md section 4). */
export function recordLesson0(profile: Profile, atIso: string): Profile {
  const next = clone(profile);
  const unit: UnitProgress = next.progress.units.L0 ?? {
    attempts: 0,
    passed: false,
    bestStars: 0,
    bestScore: 0,
    bestAccuracy: 0,
    bestWpm: 0,
  };
  unit.attempts += 1;
  unit.lastPlayedAt = atIso;
  if (!unit.passed) unit.firstPassedAt = atIso;
  unit.passed = true;
  next.progress.units.L0 = unit;
  next.progress.lesson0Done = true;
  return next;
}

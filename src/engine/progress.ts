import { LESSON } from '../data/constants';
import type { LessonDef, PlayableGame } from '../data/curriculum';
import type { Profile, SessionSummary, UnitProgress } from '../storage/schema';
import { LIMITS } from '../storage/schema';
import type { HintMode } from './hint';
import type { LessonResult } from './lesson';
import type { GameResult } from './rain-game';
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

/**
 * Turns a finished (or abandoned) rain game into profile changes (GAME_RULES.md sections 5-7).
 *  - Every run is a session; leaving early ("quit") keeps the time and key statistics only.
 *  - A level counts as passed when it was won (a storm also needs enough accuracy).
 *  - Only passed runs enter the top list and the per-level record.
 *  - Speed (WPM) from a game is stored for reference but never becomes a speed record, because
 *    waiting for drops drags it down (section 6).
 */
export function recordGameSession(
  profile: Profile,
  game: PlayableGame,
  result: GameResult,
  meta: SessionMeta,
): Profile {
  const next = clone(profile);
  const verdict = result.verdict;
  const wpm = round1(result.wpm);

  const session: SessionSummary = {
    id: meta.id,
    at: meta.at,
    localDate: meta.localDate,
    mode: 'game',
    unitId: game.id,
    score: result.finalScore,
    accuracy: result.accuracy,
    wpm,
    maxCombo: result.maxCombo,
    activeMs: Math.round(result.activeMs),
    result: verdict,
    stars: result.stars,
    maxWater: Math.round(result.maxWater),
    hintMode: meta.hintMode,
    assist: meta.assist,
    peeks: 0,
    speedMulEnd: result.speedMulEnd,
  };
  next.sessions = [...next.sessions, session].slice(-LIMITS.sessions);

  next.totals.sessions += 1;
  next.totals.activeMs += session.activeMs;
  next.totals.charsTyped += result.clean + result.dirty;
  next.totals.wordsTyped += result.wordsPopped;
  next.keyStats = mergeKeyStats(next.keyStats, result.keyStats);

  if (verdict === 'quit') return next;

  next.totals.points += result.finalScore;
  if (verdict === 'passed') {
    next.totals.maxStageReached = Math.max(next.totals.maxStageReached, game.stage);
  }

  const unit: UnitProgress = next.progress.units[game.id] ?? {
    attempts: 0,
    passed: false,
    bestStars: 0,
    bestScore: 0,
    bestAccuracy: 0,
    bestWpm: 0,
  };
  unit.attempts += 1;
  unit.lastPlayedAt = meta.at;
  unit.bestScore = Math.max(unit.bestScore, result.finalScore);
  unit.bestAccuracy = Math.max(unit.bestAccuracy, result.accuracy);
  unit.bestWpm = Math.max(unit.bestWpm, wpm);
  unit.bestStars = Math.max(unit.bestStars, result.stars) as UnitProgress['bestStars'];
  if (verdict === 'passed') {
    if (!unit.passed) unit.firstPassedAt = meta.at;
    unit.passed = true;
  }
  next.progress.units[game.id] = unit;

  next.records.bestCombo = Math.max(next.records.bestCombo, result.maxCombo);
  if (result.clean + result.dirty >= LESSON.minCharsForAccuracyRecord) {
    next.records.bestAccuracy = Math.max(next.records.bestAccuracy, result.accuracy);
  }
  if (verdict === 'passed') {
    next.records.top = [
      ...next.records.top,
      {
        unitId: game.id,
        score: result.finalScore,
        accuracy: result.accuracy,
        wpm,
        at: meta.at,
        localDate: meta.localDate,
      },
    ]
      .sort((a, b) => b.score - a.score)
      .slice(0, LIMITS.topEntries);
    const best = next.records.perUnit[game.id];
    if (!best || result.finalScore > best.score) {
      next.records.perUnit[game.id] = {
        score: result.finalScore,
        accuracy: result.accuracy,
        wpm,
        at: meta.at,
      };
    }
  }
  return next;
}

/** Would a passed run with this score beat the saved record for the level? ("New record!") */
export function isNewRecord(profile: Profile, unitId: string, score: number): boolean {
  return score > (profile.records.perUnit[unitId]?.score ?? 0);
}

/**
 * How many of the most recent finished runs of this level, counting back, were floods. Runs that
 * were abandoned do not break the streak. Used to offer the easier mode after two in a row.
 */
export function floodedInARow(profile: Profile, unitId: string): number {
  let count = 0;
  for (let i = profile.sessions.length - 1; i >= 0; i--) {
    const s = profile.sessions[i] as SessionSummary;
    if (s.mode !== 'game' || s.unitId !== unitId || s.result === 'quit') continue;
    if (s.result !== 'flooded') break;
    count += 1;
  }
  return count;
}

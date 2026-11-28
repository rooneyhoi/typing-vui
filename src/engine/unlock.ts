import { UNITS, getUnit, type UnitDef, type UnitId } from '../data/curriculum';
import type { Progress, Stars } from '../storage/schema';

/** Unlock rules (LEVELS.md section 2). Each unit lists what must be passed first (`requires`). */

export type UnitStatus =
  | { state: 'open' }
  | { state: 'passed'; stars: Stars }
  | {
      state: 'locked';
      /** What is still missing, for the "why is this locked" message. */ missing: UnitId[];
    };

/**
 * A lesson is passed at 90% accuracy; a game or storm when it was won (1 star or more).
 * Both are stored as `passed`. Hand placement (L0) also sets the `lesson0Done` flag.
 */
export function isPassed(progress: Progress, id: UnitId): boolean {
  if (id === 'L0' && progress.lesson0Done) return true;
  return progress.units[id]?.passed === true;
}

export function unitStatus(def: UnitDef, progress: Progress): UnitStatus {
  // Anything already passed stays playable: rule 6, "replay any time".
  if (isPassed(progress, def.id)) {
    return { state: 'passed', stars: progress.units[def.id]?.bestStars ?? 0 };
  }
  const missing = def.requires.filter((id) => !isPassed(progress, id));
  return missing.length > 0 ? { state: 'locked', missing } : { state: 'open' };
}

/** Whether the unit can be started in this version (games and storms arrive in M2). */
export function isPlayable(def: UnitDef): boolean {
  return def.kind === 'lesson0' || def.kind === 'lesson' || def.playable;
}

export function canStart(def: UnitDef, progress: Progress): boolean {
  return isPlayable(def) && unitStatus(def, progress).state !== 'locked';
}

/** The first unit on the journey that is open, not yet passed, and can be played. */
export function nextUnit(progress: Progress): UnitDef | null {
  for (const def of UNITS) {
    if (isPlayable(def) && unitStatus(def, progress).state === 'open') return def;
  }
  return null;
}

/** The lesson that follows `id` in the journey, if any (for the "Next" button). */
export function followingUnit(id: UnitId): UnitDef | null {
  const index = UNITS.findIndex((u) => u.id === id);
  const next = index >= 0 ? UNITS[index + 1] : undefined;
  return next && getUnit(next.id) ? next : null;
}

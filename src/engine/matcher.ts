/**
 * Which drop a typed key goes to (GAME_RULES.md section 3). The rules, in order:
 *  1. A drop that is already locked (its first letter was typed) gets the key, and only it.
 *  2. Otherwise the lowest drop (closest to the water) whose first letter matches is picked.
 *  3. A key that fits nothing is a mistake, charged to the lowest drop.
 *  4. With no drops on screen the key is ignored: no penalty, nothing counted.
 *
 * Characters are compared exactly. That is what makes "level without capitals" strict too: a
 * capital typed (for example by Caps Lock) for a lower-case letter simply does not match.
 */
export interface MatchTarget {
  text: string;
  typedCount: number;
  locked: boolean;
  /** Vertical position; larger is lower, closer to the water. */
  y: number;
}

export type MatchResult<T extends MatchTarget> =
  | { type: 'none' }
  /** `index` is the position that was typed; `completed` means the whole text is done. */
  | { type: 'hit'; target: T; index: number; completed: boolean }
  | { type: 'wrong'; target: T; index: number; expected: string };

function lowest<T extends MatchTarget>(targets: readonly T[]): T | null {
  let best: T | null = null;
  for (const target of targets) if (best === null || target.y > best.y) best = target;
  return best;
}

/** Updates `typedCount` / `locked` on the drop that is hit. Does not remove completed drops. */
export function matchKey<T extends MatchTarget>(
  targets: readonly T[],
  key: string,
): MatchResult<T> {
  if (targets.length === 0) return { type: 'none' };

  const locked = targets.find((t) => t.locked);
  if (locked) {
    const index = locked.typedCount;
    const expected = locked.text[index] as string;
    if (key !== expected) return { type: 'wrong', target: locked, index, expected };
    locked.typedCount += 1;
    const completed = locked.typedCount >= locked.text.length;
    if (completed) locked.locked = false;
    return { type: 'hit', target: locked, index, completed };
  }

  const matching = targets.filter((t) => t.text[0] === key);
  const chosen = lowest(matching);
  if (chosen) {
    chosen.typedCount = 1;
    const completed = chosen.text.length === 1;
    chosen.locked = !completed;
    return { type: 'hit', target: chosen, index: 0, completed };
  }

  const blamed = lowest(targets) as T;
  return { type: 'wrong', target: blamed, index: 0, expected: blamed.text[0] as string };
}

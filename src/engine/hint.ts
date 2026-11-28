export type HintMode = 'full' | 'color' | 'next' | 'hidden';
export type HintPref = 'auto' | 'always' | 'never';

/**
 * How much of the virtual keyboard to show (SPEC section 6, LEVELS.md section 10).
 * "auto" fades the help out stage by stage; the player can override with always/never.
 */
export function hintModeFor(stage: number, pref: HintPref): HintMode {
  if (pref === 'always') return 'full';
  if (pref === 'never') return 'hidden';
  if (stage <= 1) return 'full';
  if (stage === 2) return 'color';
  if (stage === 3) return 'next';
  return 'hidden';
}

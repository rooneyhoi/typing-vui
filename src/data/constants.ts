/**
 * Game and lesson constants, one place only (GAME_RULES.md header). Milestone M2 adds the rain-game
 * constants here as well.
 */
export const LESSON = {
  /** Accuracy needed to pass a lesson, in whole percent (GAME_RULES.md section 7). */
  passPct: 90,
  /** Accuracy needed for 1, 2 and 3 stars, in whole percent. Integers avoid float edge cases. */
  starPct: [90, 95, 98] as const,
  /** Total characters per drill kind (GAME_RULES.md section 15). */
  length: { A: 24, B: 30, C: 32 } as const,
  /** Every focus key must appear at least this often in a kind A drill. */
  minFocusRepeatsA: 6,
  /** Kind C needs at least this many different candidate words, otherwise it falls back to B. */
  minWordsForC: 6,
  /** `lessonScore = scorePerCleanChar * cleanChars`. */
  scorePerCleanChar: 5,
  /** Fewer resolved characters than this and the session does not count for accuracy records. */
  minCharsForAccuracyRecord: 30,
} as const;

export const KEY_STATS = {
  /** Reaction times at or above this are pauses, not typing (DATA_MODEL.md section 4). */
  reactionCapMs: 5000,
  /** When a key's sample count passes this, its history is halved so old mistakes fade. */
  halveAbove: 400,
} as const;

/** Largest WPM we ever store (the profile validator rejects more). */
export const WPM_MAX = 300;

/** Pause between drills so the child sees the "done" mark before the next text appears. */
export const DRILL_DONE_PAUSE_MS = 900;

/** Caps Lock mistakes add at most one wrong-keystroke per this many ms (SPEC section 9). */
export const CAPS_ERROR_THROTTLE_MS = 1000;

/**
 * The live speed on the lesson bar stays blank until there is enough typing to mean something;
 * a few fast keys at the start would otherwise show an absurd number.
 */
export const HUD_WPM_MIN = { activeMs: 3000, keystrokes: 8 } as const;

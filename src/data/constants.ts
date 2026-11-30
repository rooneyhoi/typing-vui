/**
 * Game and lesson constants, one place only (GAME_RULES.md header). The rain-game constants are
 * at the bottom of the file.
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

// ---- Rain game (GAME_RULES.md sections 1, 2, 4, 5, 7, 10, 11) -----------------------------------

/** Playfield geometry in logical pixels. The canvas is 1280 wide; the keyboard sits below it. */
export const RAIN = {
  width: 1280,
  /** Playfield (0..groundY) plus a strip of grass in front of the house. */
  canvasHeight: 430,
  groundY: 400,
  houseHeight: 190,
  waterMaxPx: 200,
  spawnY: -40,
  /** Drop radius; a long word stretches the drop sideways into a "pill" of the same height. */
  radius: 36,
  pillMinWidth: 72,
  pillPerChar: 28,
  pillPadding: 28,
  lanes: 8,
  laneWidth: 160,
  /** A lane is busy while one of its drops is still above this height. */
  laneBusyY: 120,
  /** Wait this long before trying again when every lane is busy. */
  laneDeferMs: 300,
  laneJitterPx: 30,
  /** First drop appears this long after "Go". */
  firstSpawnMs: 800,
  /** Next spawn gap = spawnEveryMs / speed * (base + span * random). */
  intervalJitter: { base: 0.85, span: 0.3 },
  /** A new drop avoids the text of this many most recent drops. */
  recentTexts: 3,
  /** Size of the drop pool; boss levels use at most 5 at once. */
  maxTargets: 8,
  /** Water at or above this floods the house. */
  floodAt: 100,
} as const;

/** The sim runs at a fixed step (ARCHITECTURE.md section 4). */
export const LOOP = {
  stepMs: 1000 / 60,
  /** More steps than this in one frame means the tab was starved; drop the backlog. */
  maxStepsPerFrame: 5,
} as const;

/** 3-2-1 before a level and after a pause. */
export const COUNTDOWN_MS = 3000;

export const SCORING = {
  charPoints: 10,
  wordBonusPerChar: 5,
  wrongPenalty: 5,
  /** Highest tier first: `mult` is the multiplier from `minCombo` upward (GAME_RULES.md section 5). */
  comboTiers: [
    { minCombo: 50, mult: 3 },
    { minCombo: 25, mult: 2 },
    { minCombo: 10, mult: 1.5 },
  ],
  /** accBonus = round(base * max(0, accuracy - floor) * factor). */
  accuracyBonusFloor: 0.85,
  accuracyBonusFactor: 2,
  /** waterBonus = round((100 - waterEnd) * factor). */
  waterBonusFactor: 2,
} as const;

/** Whole percentages, so a boundary such as exactly 95% is never decided by float rounding. */
export const GAME_STARS = {
  twoStarsPct: 90,
  threeStarsPct: 95,
  threeStarsMaxWater: 30,
} as const;

/** Adaptive speed (GAME_RULES.md section 10). */
export const ADAPT = {
  windowMs: 10_000,
  normal: { start: 1.0, min: 0.7, max: 1.3 },
  assist: { start: 0.8, min: 0.5, max: 1.0 },
  /** Storms do not adapt, so the test is the same for everyone. */
  bossFixed: { normal: 1.0, assist: 0.85 },
  slowDownBy: 0.08,
  speedUpBy: 0.05,
  slowDownMisses: 2,
  /** Accuracy only counts in a window with at least this many keystrokes. */
  ratioMinKeystrokes: 5,
  slowDownBelow: 0.85,
  speedUpMinCorrect: 4,
  speedUpAtLeast: 0.95,
} as const;

/**
 * Speed bonus (owner request, GAME_RULES.md section 5). Speed is worth only the top 5% of the best
 * possible score: perfect accuracy at an ordinary pace reaches about 95%, and only fast reactions
 * and fast typing earn the last 5%.
 */
export const SPEED_BONUS = {
  /** Share of the best possible score that only speed can earn. */
  share: 0.05,
  /** A single key popped within this long after it appeared earns the full bonus ... */
  fastMs: 700,
  /** ... and one popped this long after it appeared earns none. */
  slowMs: 1300,
  /** Every extra letter of a word adds this much time to both limits. */
  fastPerExtraCharMs: 220,
  slowPerExtraCharMs: 500,
} as const;

/**
 * The final rush (owner request): once this share of a level's drops has been released, falling
 * speed, the rate of new drops and the number of drops allowed at once all multiply by `mul`.
 */
export const SURGE = { at: 0.75, mul: 2 } as const;

/** After this many floods in a row on one level the summary offers the easier mode. */
export const ASSIST_SUGGEST_AFTER_FLOODS = 2;

/** Combo values at which the game plays a "combo up" cheer. */
export const COMBO_CHEER_AT = [10, 25, 50] as const;

/** Enter/Space on the summary is ignored this long, so a key meant for the game cannot restart it. */
export const SUMMARY_KEY_GRACE_MS = 500;

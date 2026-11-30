/**
 * Curriculum for Stage 0-1 (LEVELS.md sections 2, 4, 5). Stage 2-3 content arrives in M3.
 * Names and hand tips are not stored here; they live in the i18n tables under
 * `unit.<id>.name` and `unit.<id>.tip`.
 */
import { SURGE } from './constants';
import { HOME_ROW_WORDS } from './words/home-row';

export type DrillKind = 'A' | 'B' | 'C';

export type LessonId = 'L0' | 'L1.1' | 'L1.2' | 'L1.3' | 'L1.4' | 'L1.5' | 'L1.6' | 'L1.7';
export type GameId = 'G1.1' | 'G1.2' | 'G1.3';
export type BossId = 'B1';
export type UnitId = LessonId | GameId | BossId;

export interface Lesson0Def {
  kind: 'lesson0';
  id: 'L0';
  stage: 0;
  requires: readonly UnitId[];
}

export interface LessonDef {
  kind: 'lesson';
  id: Exclude<LessonId, 'L0'>;
  stage: number;
  /** Keys introduced by this lesson (empty for review lessons). */
  newKeys: readonly string[];
  /** Keys practised in earlier lessons. */
  knownKeys: readonly string[];
  /** What the drills concentrate on: the new keys, or for review lessons the reviewed keys. */
  focusKeys: readonly string[];
  /** One drill kind per drill; always three drills (LEVELS.md section 3). */
  drills: readonly DrillKind[];
  requires: readonly UnitId[];
}

/**
 * Rain: water rises. Fire: flames rise. Storm: the rain game in a thunderstorm (the boss).
 * Same rules, different picture.
 */
export type GameTheme = 'rain' | 'fire' | 'storm';

/**
 * The level gets harder as it goes: when the last drop is released, falling speed is `fallMul`
 * times, gaps between drops `spawnMul` times and the number of drops allowed on screen
 * `maxActiveEnd`, and everything in between is a straight line from the start values.
 */
export interface Ramp {
  fallMul: number;
  /** Below 1 means drops come closer together. */
  spawnMul: number;
  maxActiveEnd: number;
}

/**
 * The final rush: when `at` (0 to 1) of the level's drops have been released, falling speed, the
 * rate at which drops come and how many may be on screen at once all multiply by `mul`.
 */
export interface Surge {
  at: number;
  mul: number;
}

/**
 * How one rain or fire level plays (LEVELS.md section 5 tables). `pool` is what the drops can
 * say: single keys, or whole words. The engine calls the hazard "water" in both themes.
 */
export interface RainLevel {
  theme: GameTheme;
  /** Pixels per second at speed 1.0, at the start of the level. */
  fallSpeed: number;
  /** Milliseconds between drops at speed 1.0, at the start of the level. */
  spawnEveryMs: number;
  /** Most drops on screen at once, at the start of the level. */
  maxActive: number;
  ramp: Ramp;
  /** The final rush near the end of the level; leave out for none. */
  surge?: Surge;
  /** Drops per run; the level is won when all are used up and none is left. */
  quota: number;
  /** Accuracy (whole percent) needed to pass; winning with less is "so close", not a pass. */
  passAccuracyPct: number;
  waterPerMiss: number;
  /** Water for a missed word, when it differs from a missed single key (storms mix both). */
  waterPerMissWord?: number;
  /** How much a finished drop pushes the water (or fire) back down. */
  waterPerPop: number;
  /**
   * Whether capital letters are required. The matcher compares characters exactly either way;
   * this flag tells the pool builder (M3) whether capitals may appear in the pool at all.
   */
  caseSensitive: boolean;
  pool: readonly string[];
  /**
   * For a pool that mixes single keys and whole words: the share of drops (0 to 1) that is a
   * word. Left out, every entry of the pool is equally likely.
   */
  wordShare?: number;
  /** A storm: speed never adapts and passing needs enough accuracy. */
  boss: boolean;
}

/** Games and storms. Only those with `rain` data are playable; the others show "coming soon". */
export interface GameDef {
  kind: 'game' | 'boss';
  id: GameId | BossId;
  stage: number;
  requires: readonly UnitId[];
  playable: boolean;
  rain?: RainLevel;
}

export type PlayableGame = GameDef & { rain: RainLevel };

export type UnitDef = Lesson0Def | LessonDef | GameDef;

const HOME_ROW = ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l', ';'] as const;

interface LessonSpec {
  id: LessonDef['id'];
  newKeys: readonly string[];
  review?: boolean;
  drills: readonly DrillKind[];
}

const STAGE_1: readonly LessonSpec[] = [
  { id: 'L1.1', newKeys: ['f', 'j'], drills: ['A', 'B', 'C'] },
  { id: 'L1.2', newKeys: ['d', 'k'], drills: ['A', 'B', 'C'] },
  { id: 'L1.3', newKeys: ['s', 'l'], drills: ['A', 'B', 'C'] },
  { id: 'L1.4', newKeys: ['a', ';'], drills: ['A', 'B', 'C'] },
  { id: 'L1.5', newKeys: ['g', 'h'], drills: ['A', 'B', 'C'] },
  // Review lessons have no new keys: kind A (only new keys) makes no sense, so they use B and C.
  { id: 'L1.6', newKeys: [], review: true, drills: ['B', 'B', 'C'] },
  { id: 'L1.7', newKeys: [], review: true, drills: ['C', 'C', 'C'] },
];

function buildStage1(): LessonDef[] {
  const out: LessonDef[] = [];
  const learned: string[] = [];
  let previous: UnitId = 'L0';
  for (const spec of STAGE_1) {
    out.push({
      kind: 'lesson',
      id: spec.id,
      stage: 1,
      newKeys: spec.newKeys,
      knownKeys: [...learned],
      focusKeys: spec.review ? HOME_ROW : spec.newKeys,
      drills: spec.drills,
      requires: [previous],
    });
    learned.push(...spec.newKeys);
    previous = spec.id;
  }
  return out;
}

const L0: Lesson0Def = { kind: 'lesson0', id: 'L0', stage: 0, requires: [] };

const GAMES: readonly GameDef[] = [
  {
    kind: 'game',
    id: 'G1.1',
    stage: 1,
    requires: ['L1.1', 'L1.2'],
    playable: true,
    rain: {
      theme: 'rain',
      fallSpeed: 50,
      spawnEveryMs: 2400,
      maxActive: 3,
      ramp: { fallMul: 1.05, spawnMul: 0.9, maxActiveEnd: 3 },
      surge: SURGE,
      quota: 80,
      passAccuracyPct: 90,
      waterPerMiss: 10,
      waterPerPop: 2,
      caseSensitive: false,
      pool: ['f', 'j', 'd', 'k'],
      boss: false,
    },
  },
  {
    kind: 'game',
    id: 'G1.2',
    stage: 1,
    requires: ['L1.1', 'L1.2', 'L1.3', 'L1.4', 'L1.5', 'L1.6'],
    playable: true,
    rain: {
      theme: 'rain',
      fallSpeed: 55,
      spawnEveryMs: 2000,
      maxActive: 3,
      ramp: { fallMul: 1.05, spawnMul: 0.85, maxActiveEnd: 4 },
      surge: SURGE,
      quota: 120,
      passAccuracyPct: 80,
      waterPerMiss: 10,
      waterPerPop: 2,
      caseSensitive: false,
      pool: [...HOME_ROW],
      boss: false,
    },
  },
  {
    kind: 'game',
    id: 'G1.3',
    stage: 1,
    requires: ['L1.7'],
    playable: true,
    rain: {
      theme: 'fire',
      fallSpeed: 40,
      spawnEveryMs: 4200,
      maxActive: 3,
      ramp: { fallMul: 1.05, spawnMul: 0.9, maxActiveEnd: 3 },
      surge: SURGE,
      quota: 60,
      passAccuracyPct: 70,
      waterPerMiss: 8,
      waterPerPop: 5,
      caseSensitive: false,
      pool: HOME_ROW_WORDS,
      boss: false,
    },
  },
  {
    kind: 'boss',
    id: 'B1',
    stage: 1,
    requires: ['G1.1', 'G1.2', 'G1.3'],
    playable: true,
    // The storm: every key and word of the stage mixed (70% keys, 30% words). Its speed never
    // adapts, so everyone sits the same test, and it needs 85% accuracy to pass.
    rain: {
      theme: 'storm',
      fallSpeed: 52,
      spawnEveryMs: 2300,
      maxActive: 3,
      ramp: { fallMul: 1.05, spawnMul: 0.9, maxActiveEnd: 4 },
      surge: SURGE,
      quota: 100,
      passAccuracyPct: 85,
      waterPerMiss: 10,
      waterPerMissWord: 12,
      waterPerPop: 3,
      caseSensitive: false,
      pool: [...HOME_ROW, ...HOME_ROW_WORDS],
      wordShare: 0.3,
      boss: true,
    },
  },
];

/** Journey order: Stage 0, Stage 1 lessons, then Stage 1 games and the storm. */
export const UNITS: readonly UnitDef[] = [L0, ...buildStage1(), ...GAMES];

export const STAGES = [0, 1] as const;

const BY_ID = new Map<string, UnitDef>(UNITS.map((u) => [u.id, u]));

export function getUnit(id: string): UnitDef | null {
  return BY_ID.get(id) ?? null;
}

export function getGame(id: string): PlayableGame | null {
  const unit = BY_ID.get(id);
  if (unit && (unit.kind === 'game' || unit.kind === 'boss') && unit.rain) {
    return { ...unit, rain: unit.rain };
  }
  return null;
}

export function getLesson(id: string): LessonDef | null {
  const unit = BY_ID.get(id);
  return unit && unit.kind === 'lesson' ? unit : null;
}

export function unitsOfStage(stage: number): readonly UnitDef[] {
  return UNITS.filter((u) => u.stage === stage);
}

/**
 * Curriculum for Stage 0-1 (LEVELS.md sections 2, 4, 5). Stage 2-3 content arrives in M3.
 * Names and hand tips are not stored here; they live in the i18n tables under
 * `unit.<id>.name` and `unit.<id>.tip`.
 */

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

/** Games and bosses are playable from M2; until then the map shows them as "coming soon". */
export interface GameDef {
  kind: 'game' | 'boss';
  id: GameId | BossId;
  stage: number;
  requires: readonly UnitId[];
  playable: boolean;
}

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
  { kind: 'game', id: 'G1.1', stage: 1, requires: ['L1.1', 'L1.2'], playable: false },
  {
    kind: 'game',
    id: 'G1.2',
    stage: 1,
    requires: ['L1.1', 'L1.2', 'L1.3', 'L1.4', 'L1.5', 'L1.6'],
    playable: false,
  },
  { kind: 'game', id: 'G1.3', stage: 1, requires: ['L1.7'], playable: false },
  { kind: 'boss', id: 'B1', stage: 1, requires: ['G1.1', 'G1.2', 'G1.3'], playable: false },
];

/** Journey order: Stage 0, Stage 1 lessons, then Stage 1 games and the storm. */
export const UNITS: readonly UnitDef[] = [L0, ...buildStage1(), ...GAMES];

export const STAGES = [0, 1] as const;

const BY_ID = new Map<string, UnitDef>(UNITS.map((u) => [u.id, u]));

export function getUnit(id: string): UnitDef | null {
  return BY_ID.get(id) ?? null;
}

export function getLesson(id: string): LessonDef | null {
  const unit = BY_ID.get(id);
  return unit && unit.kind === 'lesson' ? unit : null;
}

export function unitsOfStage(stage: number): readonly UnitDef[] {
  return UNITS.filter((u) => u.stage === stage);
}

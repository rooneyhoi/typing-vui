import { RAIN } from '../data/constants';
import type { RainLevel } from '../data/curriculum';
import { pick, type Rng } from './prng';

/**
 * Decides when and where the next drop appears (GAME_RULES.md sections 1 and 11). Deterministic:
 * the same seed, level and sequence of time steps always give the same drops.
 */
export interface SpawnPlan {
  text: string;
  lane: number;
  x: number;
}

/** What the spawner needs to know about a drop that is already falling. */
export interface ActiveDrop {
  text: string;
  lane: number;
  y: number;
}

export function pillWidth(length: number): number {
  return Math.max(RAIN.pillMinWidth, RAIN.pillPerChar * length + RAIN.pillPadding);
}

export class Spawner {
  /** Drops used so far (the level ends when this reaches the quota and none is left). */
  spawned = 0;
  /** Most drops at once at the start: never more than there are different first letters. */
  readonly maxActive: number;
  private readonly firstLetters: number;

  private sinceMs = 0;
  private dueMs: number = RAIN.firstSpawnMs;
  private readonly recent: string[] = [];

  constructor(
    private readonly rng: Rng,
    private readonly level: Pick<
      RainLevel,
      'pool' | 'quota' | 'maxActive' | 'spawnEveryMs' | 'ramp' | 'surge' | 'wordShare'
    >,
  ) {
    if (level.pool.length === 0) throw new Error('Spawner: empty pool');
    this.firstLetters = new Set(level.pool.map((text) => text[0])).size;
    this.maxActive = this.maxActiveAt(0);
  }

  get done(): boolean {
    return this.spawned >= this.level.quota;
  }

  /** How far through the level we are: 0 before the first drop, 1 once the last one is out. */
  get progress(): number {
    return Math.min(1, this.spawned / this.level.quota);
  }

  /** True from the moment the final rush starts (see `Surge`). */
  get surging(): boolean {
    const surge = this.level.surge;
    return surge !== undefined && this.progress >= surge.at;
  }

  /** Drops allowed at once at a point in the level (grows with the ramp, doubles in the rush). */
  maxActiveAt(progress: number): number {
    const { maxActive, ramp, surge } = this.level;
    let wanted = maxActive + (ramp.maxActiveEnd - maxActive) * progress;
    if (surge && progress >= surge.at) wanted *= surge.mul;
    return Math.max(1, Math.min(Math.round(wanted), this.firstLetters, RAIN.maxTargets));
  }

  /**
   * Advances time by `dtMs` and returns a drop to add, or null. `speedMul` is the adaptive speed:
   * faster play means shorter gaps.
   */
  update(dtMs: number, speedMul: number, active: readonly ActiveDrop[]): SpawnPlan | null {
    this.sinceMs += dtMs;
    const progress = this.progress;
    if (this.done || this.sinceMs < this.dueMs || active.length >= this.maxActiveAt(progress)) {
      return null;
    }

    const text = this.chooseText(active);
    // Nothing allowed right now (every first letter is on screen): try again next step.
    if (text === null) return null;

    const lane = this.chooseLane(active);
    if (lane === null) {
      this.dueMs = this.sinceMs + RAIN.laneDeferMs;
      return null;
    }

    const half = pillWidth(text.length) / 2;
    const jitter = (this.rng() * 2 - 1) * RAIN.laneJitterPx;
    const centre = (lane + 0.5) * RAIN.laneWidth + jitter;
    const x = Math.min(RAIN.width - half, Math.max(half, centre));

    this.spawned += 1;
    this.recent.push(text);
    if (this.recent.length > RAIN.recentTexts) this.recent.shift();
    this.sinceMs = 0;
    // Gaps shrink as the level goes on (the ramp), and with the player's adaptive speed.
    const spawnMul = 1 + (this.level.ramp.spawnMul - 1) * this.progress;
    const rush = this.surging ? (this.level.surge?.mul ?? 1) : 1;
    const gap = (this.level.spawnEveryMs * spawnMul) / (speedMul * rush);
    this.dueMs = gap * (RAIN.intervalJitter.base + RAIN.intervalJitter.span * this.rng());
    return { text, lane, x };
  }

  /**
   * Never two drops with the same first letter at once (otherwise a key could mean either), and
   * avoid the last few texts. A tiny pool cannot honour the second rule, so it is dropped first.
   */
  private chooseText(active: readonly ActiveDrop[]): string | null {
    const taken = new Set(active.map((d) => d.text[0]));
    const allowed = this.level.pool.filter((text) => !taken.has(text[0]));
    if (allowed.length === 0) return null;
    const fresh = allowed.filter((text) => !this.recent.includes(text));
    const candidates = fresh.length > 0 ? fresh : allowed;

    // A pool of keys and words: first decide which kind (70% keys, 30% words in the storm).
    const share = this.level.wordShare;
    if (share !== undefined) {
      const words = candidates.filter((text) => text.length > 1);
      const keys = candidates.filter((text) => text.length === 1);
      if (words.length > 0 && keys.length > 0) {
        return pick(this.rng, this.rng() < share ? words : keys);
      }
    }
    return pick(this.rng, candidates);
  }

  private chooseLane(active: readonly ActiveDrop[]): number | null {
    const free: number[] = [];
    for (let lane = 0; lane < RAIN.lanes; lane++) {
      if (!active.some((d) => d.lane === lane && d.y < RAIN.laneBusyY)) free.push(lane);
    }
    return free.length === 0 ? null : pick(this.rng, free);
  }
}

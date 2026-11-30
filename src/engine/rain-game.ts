import { CAPS_ERROR_THROTTLE_MS, COMBO_CHEER_AT, COUNTDOWN_MS, RAIN } from '../data/constants';
import type { RainLevel } from '../data/curriculum';
import type { Stars } from '../storage/schema';
import { PerfectTally, speedPointsPerChar } from './balance';
import { SpeedControl } from './difficulty';
import { matchKey } from './matcher';
import { mulberry32 } from './prng';
import {
  charPoints,
  finalScore,
  gameStars,
  gameVerdict,
  penalised,
  speedFactor,
  wordBonus,
  type GameVerdict,
} from './scoring';
import { Spawner, pillWidth } from './spawner';
import { accuracyOf, recordKey, worstKeys, wpmOf, type KeyStatBuffer } from './stats';

/**
 * The rain game as a state machine (GAME_RULES.md sections 1 to 6, 8, 10, 11).
 *
 *   pre --start()--> countdown --3 s--> playing --water 100--> flooded
 *                        ^                 |  \--all drops used--> won
 *                        |             pause()
 *                        +--resume()-- paused
 *
 * Pure logic: time only moves when `update(dtMs)` is called, randomness comes from the seed, and
 * keys arrive through `handleKey`. Nothing here touches the DOM or a clock.
 */
export type GamePhase = 'pre' | 'countdown' | 'playing' | 'paused' | 'won' | 'flooded';

/** One falling drop. Objects are pooled and reused, so do not keep references across a restart. */
export interface Drop {
  id: number;
  text: string;
  typedCount: number;
  locked: boolean;
  x: number;
  y: number;
  lane: number;
  width: number;
  /** A wrong key was already counted for the character that is next. */
  wrongHere: boolean;
  /** When the previous correct key of this word was typed (for reaction times). */
  lastKeyMs: number;
  /** Play time at which the drop appeared (for the speed bonus). */
  bornMs: number;
}

export type GameEvent =
  | { type: 'spawn'; id: number; text: string; lane: number; x: number; atMs: number }
  /** A right key. `popped` means it finished the drop. */
  | {
      type: 'correct';
      id: number;
      text: string;
      x: number;
      y: number;
      popped: boolean;
      points: number;
      combo: number;
    }
  | { type: 'wrong'; expected: string; capsLock: boolean; counted: boolean; id: number }
  | { type: 'miss'; id: number; text: string; x: number; y: number; water: number }
  | { type: 'comboCheer'; combo: number }
  /** The final rush has just started: everything now falls faster and thicker. */
  | { type: 'surge' }
  | { type: 'flooded' }
  | { type: 'won' };

export interface GameSnapshot {
  phase: GamePhase;
  /** Whole seconds left on the 3-2-1, 0 outside a countdown. */
  countdownN: number;
  countdownMs: number;
  /** Time spent in the playing phase (pre-level, countdown and pause do not count). */
  activeMs: number;
  score: number;
  combo: number;
  water: number;
  surfaceY: number;
  /** Current fall speed in pixels per second (the renderer uses it to draw between steps). */
  fallSpeed: number;
  speedMul: number;
  /** The final rush is on. */
  surge: boolean;
  accuracy: number;
  /** Drops used up so far and the total for this level. */
  spawned: number;
  quota: number;
  drops: readonly Drop[];
}

export interface GameResult {
  outcome: 'won' | 'flooded' | 'quit';
  verdict: GameVerdict;
  stars: Stars;
  baseScore: number;
  accuracyBonus: number;
  waterBonus: number;
  /** Points for popping drops quickly; at most 5% of `maxScore`. */
  speedBonus: number;
  finalScore: number;
  /** What a perfect, lightning-fast run of the same drops would score. */
  maxScore: number;
  /** `finalScore` as a whole percent of `maxScore` (meaningful for a won level). */
  scorePct: number;
  clean: number;
  dirty: number;
  accuracy: number;
  correctKeystrokes: number;
  wrongKeystrokes: number;
  misses: number;
  popped: number;
  wordsPopped: number;
  maxCombo: number;
  maxWater: number;
  waterEnd: number;
  activeMs: number;
  /** Kept for reference only: waiting for drops makes it low (GAME_RULES.md section 6). */
  wpm: number;
  speedMulEnd: number;
  spawned: number;
  keyStats: KeyStatBuffer;
  worstKeys: string[];
  seed: number;
}

export type KeyOutcome =
  { type: 'ignored' } | { type: 'correct'; popped: boolean } | { type: 'wrong'; capsLock: boolean };

export interface RainGameOptions {
  level: RainLevel;
  seed: number;
  assist: boolean;
}

function newDrop(): Drop {
  return {
    id: 0,
    text: '',
    typedCount: 0,
    locked: false,
    x: 0,
    y: 0,
    lane: 0,
    width: 0,
    wrongHere: false,
    lastKeyMs: 0,
    bornMs: 0,
  };
}

export class RainGame {
  readonly level: RainLevel;
  readonly seed: number;
  readonly assist: boolean;
  /** Called for every event as it happens (visual and sound effects hook in here). */
  onEvent: ((event: GameEvent) => void) | null = null;

  private phase: GamePhase = 'pre';
  private countdownMs = 0;
  private activeMs = 0;
  private score = 0;
  private combo = 0;
  private maxCombo = 0;
  private water = 0;
  private maxWater = 0;
  private clean = 0;
  private dirty = 0;
  private correctKeystrokes = 0;
  private wrongKeystrokes = 0;
  private misses = 0;
  private popped = 0;
  private wordsPopped = 0;
  private nextId = 1;
  private surged = false;
  private speedPoints = 0;
  private readonly speedPerChar: number;
  private readonly perfect = new PerfectTally();
  private lastCapsWrongAtMs = Number.NEGATIVE_INFINITY;
  private readonly keyStats: KeyStatBuffer = {};

  private readonly spawner: Spawner;
  private readonly speed: SpeedControl;
  private readonly active: Drop[] = [];
  private readonly free: Drop[] = [];
  private readonly snap: GameSnapshot;

  constructor(options: RainGameOptions) {
    this.level = options.level;
    this.seed = options.seed >>> 0;
    this.assist = options.assist;
    this.spawner = new Spawner(mulberry32(this.seed), this.level);
    this.speed = new SpeedControl({ assist: this.assist, boss: this.level.boss });
    this.speedPerChar = speedPointsPerChar(this.level);
    for (let i = 0; i < RAIN.maxTargets; i++) this.free.push(newDrop());
    this.snap = {
      phase: 'pre',
      countdownN: 0,
      countdownMs: 0,
      activeMs: 0,
      score: 0,
      combo: 0,
      water: 0,
      surfaceY: RAIN.groundY,
      fallSpeed: 0,
      speedMul: 1,
      surge: false,
      accuracy: 1,
      spawned: 0,
      quota: this.level.quota,
      drops: this.active,
    };
  }

  // ---- state changes ---------------------------------------------------------------------

  get currentPhase(): GamePhase {
    return this.phase;
  }

  get ended(): boolean {
    return this.phase === 'won' || this.phase === 'flooded';
  }

  /** Leaves the pre-level and starts the 3-2-1. */
  start(): void {
    if (this.phase === 'pre') this.beginCountdown();
  }

  /** Esc or a lost window: freezes everything. Pressing nothing counts while paused. */
  pause(): void {
    if (this.phase === 'playing' || this.phase === 'countdown') {
      this.phase = 'paused';
      this.countdownMs = 0;
    }
  }

  /** Back from a pause: another 3-2-1 first, so the player can get their hands ready. */
  resume(): void {
    if (this.phase === 'paused') this.beginCountdown();
  }

  private beginCountdown(): void {
    this.phase = 'countdown';
    this.countdownMs = COUNTDOWN_MS;
  }

  // ---- time ------------------------------------------------------------------------------

  /** Advances the simulation by one step of `dtMs` milliseconds. */
  update(dtMs: number): void {
    if (this.phase === 'countdown') {
      this.countdownMs -= dtMs;
      if (this.countdownMs <= 0) {
        // The few milliseconds left over are dropped; the first spawn is 800 ms away anyway.
        this.countdownMs = 0;
        this.phase = 'playing';
      }
      return;
    }
    if (this.phase !== 'playing') return;

    this.activeMs += dtMs;
    this.speed.advance(dtMs);
    this.fall(dtMs);
    if (this.phase !== 'playing') return; // flooded while falling

    const plan = this.spawner.update(dtMs, this.speed.mul, this.active);
    if (plan) this.addDrop(plan.text, plan.lane, plan.x);
    if (!this.surged && this.spawner.surging) {
      this.surged = true;
      this.emit({ type: 'surge' });
    }
    this.checkWon();
  }

  private fall(dtMs: number): void {
    const dy = this.fallSpeed * (dtMs / 1000);
    // Oldest (lowest) first. A missed drop leaves the list, so the index only moves on a keep.
    for (let i = 0; i < this.active.length;) {
      const drop = this.active[i] as Drop;
      drop.y += dy;
      if (drop.y + RAIN.radius >= this.surfaceY) {
        this.miss(drop, i);
        if (this.phase !== 'playing') return;
      } else {
        i += 1;
      }
    }
  }

  /** Pixels per second now: the level's speed, the player's adaptive speed, and the ramp. */
  private get fallSpeed(): number {
    const ramp = 1 + (this.level.ramp.fallMul - 1) * this.spawner.progress;
    const rush = this.spawner.surging ? (this.level.surge?.mul ?? 1) : 1;
    return this.level.fallSpeed * this.speed.mul * ramp * rush;
  }

  private get surfaceY(): number {
    return RAIN.groundY - (this.water / 100) * RAIN.waterMaxPx;
  }

  private addDrop(text: string, lane: number, x: number): void {
    const drop = this.free.pop() as Drop;
    drop.id = this.nextId++;
    drop.text = text;
    drop.typedCount = 0;
    drop.locked = false;
    drop.x = x;
    drop.y = RAIN.spawnY;
    drop.lane = lane;
    drop.width = pillWidth(text.length);
    drop.wrongHere = false;
    drop.lastKeyMs = 0;
    drop.bornMs = this.activeMs;
    this.perfect.add(text);
    this.active.push(drop);
    this.emit({ type: 'spawn', id: drop.id, text, lane, x, atMs: this.activeMs });
  }

  private removeDrop(index: number): void {
    const [drop] = this.active.splice(index, 1);
    if (drop) this.free.push(drop);
  }

  /** A drop reached the water (GAME_RULES.md section 4, row "target touches the water"). */
  private miss(drop: Drop, index: number): void {
    // The next character that was never typed counts as one mistake, unless a wrong key already did.
    const missed = drop.text[drop.typedCount] as string;
    if (!drop.wrongHere) this.dirty += 1;
    recordKey(this.keyStats, missed, { dirty: true });

    const text = drop.text;
    const perMiss =
      text.length > 1
        ? (this.level.waterPerMissWord ?? this.level.waterPerMiss)
        : this.level.waterPerMiss;
    this.combo = 0;
    this.misses += 1;
    this.speed.miss();
    this.setWater(this.water + perMiss);
    this.emit({ type: 'miss', id: drop.id, text, x: drop.x, y: drop.y, water: this.water });
    this.removeDrop(index);
    if (this.water >= RAIN.floodAt) this.flood();
  }

  private setWater(value: number): void {
    this.water = Math.min(100, Math.max(0, value));
    this.maxWater = Math.max(this.maxWater, this.water);
  }

  private flood(): void {
    this.phase = 'flooded';
    this.emit({ type: 'flooded' });
  }

  private checkWon(): void {
    if (this.phase === 'playing' && this.spawner.done && this.active.length === 0) {
      this.phase = 'won';
      this.emit({ type: 'won' });
    }
  }

  // ---- keys ------------------------------------------------------------------------------

  /**
   * A typed character. `tMs` is the time of the key press (any monotonic clock; only differences
   * between keys are used). Only counts while playing.
   */
  handleKey(key: string, tMs: number, capsLockOn = false): KeyOutcome {
    if (this.phase !== 'playing') return { type: 'ignored' };
    const match = matchKey(this.active, key);
    if (match.type === 'none') return { type: 'ignored' };

    const drop = match.target;
    if (match.type === 'wrong') return this.wrongKey(drop, key, match.expected, tMs, capsLockOn);

    const clean = !drop.wrongHere;
    if (clean) this.clean += 1;
    recordKey(this.keyStats, drop.text[match.index] as string, {
      dirty: !clean,
      // Single keys have no "gap between keys"; reaction times are only kept inside words.
      ...(clean && match.index >= 1 ? { reactionMs: tMs - drop.lastKeyMs } : {}),
    });
    drop.wrongHere = false;
    drop.lastKeyMs = tMs;
    this.correctKeystrokes += 1;
    this.speed.correct();

    // Points use the combo as it was before this key (GAME_RULES.md section 5).
    const before = this.combo;
    let points = charPoints(before);
    if (match.completed) points += wordBonus(drop.text.length, before);
    this.score += points;
    this.combo += 1;
    this.maxCombo = Math.max(this.maxCombo, this.combo);
    if ((COMBO_CHEER_AT as readonly number[]).includes(this.combo)) {
      this.emit({ type: 'comboCheer', combo: this.combo });
    }

    if (match.completed) {
      this.popped += 1;
      if (drop.text.length > 1) this.wordsPopped += 1;
      this.setWater(this.water - this.level.waterPerPop);
      this.speedPoints +=
        this.speedPerChar *
        drop.text.length *
        speedFactor(this.activeMs - drop.bornMs, drop.text.length);
    }
    this.emit({
      type: 'correct',
      id: drop.id,
      text: drop.text,
      x: drop.x,
      y: drop.y,
      popped: match.completed,
      points,
      combo: this.combo,
    });
    if (match.completed) {
      this.removeDrop(this.active.indexOf(drop));
      this.checkWon();
    }
    return { type: 'correct', popped: match.completed };
  }

  private wrongKey(
    drop: Drop,
    key: string,
    expected: string,
    tMs: number,
    capsLockOn: boolean,
  ): KeyOutcome {
    // With Caps Lock on, the same letter in the other case is almost certainly the lock, not a
    // slip. It is reported (the screen shows a banner) but punished at most once per second.
    const capsLock = capsLockOn && key !== expected && key.toLowerCase() === expected.toLowerCase();
    if (!drop.wrongHere) {
      drop.wrongHere = true;
      this.dirty += 1;
    }
    let counted = true;
    if (capsLock) {
      counted = tMs - this.lastCapsWrongAtMs >= CAPS_ERROR_THROTTLE_MS;
      if (counted) this.lastCapsWrongAtMs = tMs;
    }
    if (counted) {
      this.wrongKeystrokes += 1;
      this.speed.wrong();
      this.score = penalised(this.score);
      this.combo = 0;
    }
    this.emit({ type: 'wrong', expected, capsLock, counted, id: drop.id });
    return { type: 'wrong', capsLock };
  }

  private emit(event: GameEvent): void {
    this.onEvent?.(event);
  }

  // ---- reading the state -----------------------------------------------------------------

  /** Live values for the renderer and the HUD. The same object is refreshed on every call. */
  snapshot(): GameSnapshot {
    const s = this.snap;
    s.phase = this.phase;
    s.countdownMs = this.countdownMs;
    // The small epsilon keeps "2.0000000001 s left" (float sums of 1/60 s) from showing as 3.
    s.countdownN = this.phase === 'countdown' ? Math.ceil(this.countdownMs / 1000 - 1e-6) : 0;
    s.activeMs = this.activeMs;
    s.score = this.score;
    s.combo = this.combo;
    s.water = this.water;
    s.surfaceY = this.surfaceY;
    s.fallSpeed = this.phase === 'playing' ? this.fallSpeed : 0;
    s.speedMul = this.speed.mul;
    s.surge = this.spawner.surging;
    s.accuracy = accuracyOf(this.clean, this.dirty);
    s.spawned = this.spawner.spawned;
    s.quota = this.level.quota;
    return s;
  }

  /** The totals so far. A run that was not finished reads as `quit`. */
  result(): GameResult {
    const outcome: GameResult['outcome'] =
      this.phase === 'won' ? 'won' : this.phase === 'flooded' ? 'flooded' : 'quit';
    const accuracy = accuracyOf(this.clean, this.dirty);
    const speedBonus = Math.round(this.speedPoints);
    const score = finalScore({
      base: this.score,
      accuracy,
      waterEnd: this.water,
      won: outcome === 'won',
      speedBonus,
    });
    const maxScore = this.perfect.core + Math.round(this.speedPerChar * this.perfect.chars);
    const verdict = gameVerdict({
      outcome,
      passPct: this.level.passAccuracyPct,
      clean: this.clean,
      dirty: this.dirty,
    });
    return {
      outcome,
      verdict,
      stars:
        verdict === 'passed'
          ? gameStars({
              won: true,
              clean: this.clean,
              dirty: this.dirty,
              maxWater: this.maxWater,
            })
          : 0,
      baseScore: score.base,
      accuracyBonus: score.accuracyBonus,
      waterBonus: score.waterBonus,
      speedBonus: score.speedBonus,
      finalScore: score.total,
      maxScore,
      scorePct: maxScore > 0 ? Math.min(100, Math.floor((100 * score.total) / maxScore)) : 0,
      clean: this.clean,
      dirty: this.dirty,
      accuracy,
      correctKeystrokes: this.correctKeystrokes,
      wrongKeystrokes: this.wrongKeystrokes,
      misses: this.misses,
      popped: this.popped,
      wordsPopped: this.wordsPopped,
      maxCombo: this.maxCombo,
      maxWater: this.maxWater,
      waterEnd: this.water,
      activeMs: this.activeMs,
      wpm: wpmOf(this.correctKeystrokes, this.activeMs),
      speedMulEnd: this.speed.mul,
      spawned: this.spawner.spawned,
      keyStats: cloneStats(this.keyStats),
      worstKeys: worstKeys(this.keyStats),
      seed: this.seed,
    };
  }
}

function cloneStats(stats: KeyStatBuffer): KeyStatBuffer {
  const out: KeyStatBuffer = {};
  for (const [ch, s] of Object.entries(stats)) out[ch] = { ...s };
  return out;
}

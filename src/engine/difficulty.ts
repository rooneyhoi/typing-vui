import { ADAPT } from '../data/constants';

/**
 * Adaptive speed (GAME_RULES.md section 10). Every 10 seconds of play the game looks at how the
 * last window went and nudges the speed: a bit slower after trouble, a bit faster after a clean
 * stretch. Storms never adapt.
 */
export interface WindowCounts {
  correct: number;
  wrong: number;
  misses: number;
}

const round2 = (n: number): number => Math.round(n * 100) / 100;

export function nextSpeed(speed: number, w: WindowCounts, min: number, max: number): number {
  const keystrokes = w.correct + w.wrong;
  const ratio = keystrokes === 0 ? 1 : w.correct / keystrokes;

  const struggled =
    w.misses >= ADAPT.slowDownMisses ||
    (keystrokes >= ADAPT.ratioMinKeystrokes && ratio < ADAPT.slowDownBelow);
  if (struggled) return round2(Math.max(min, speed - ADAPT.slowDownBy));

  const flowing =
    w.misses === 0 && w.correct >= ADAPT.speedUpMinCorrect && ratio >= ADAPT.speedUpAtLeast;
  if (flowing) return round2(Math.min(max, speed + ADAPT.speedUpBy));

  return speed;
}

export class SpeedControl {
  private speed: number;
  private readonly min: number;
  private readonly max: number;
  private readonly adaptive: boolean;
  private windowMs = 0;
  private counts: WindowCounts = { correct: 0, wrong: 0, misses: 0 };

  constructor(opts: { assist: boolean; boss: boolean }) {
    const limits = opts.assist ? ADAPT.assist : ADAPT.normal;
    this.min = limits.min;
    this.max = limits.max;
    this.adaptive = !opts.boss;
    this.speed = opts.boss
      ? opts.assist
        ? ADAPT.bossFixed.assist
        : ADAPT.bossFixed.normal
      : limits.start;
  }

  /** Multiplier for fall speed; spawn gaps are divided by it. */
  get mul(): number {
    return this.speed;
  }

  correct(): void {
    this.counts.correct += 1;
  }

  wrong(): void {
    this.counts.wrong += 1;
  }

  miss(): void {
    this.counts.misses += 1;
  }

  /** Call with the play time that passed; closes a window every ADAPT.windowMs. */
  advance(dtMs: number): void {
    this.windowMs += dtMs;
    while (this.windowMs >= ADAPT.windowMs) {
      this.windowMs -= ADAPT.windowMs;
      if (this.adaptive) this.speed = nextSpeed(this.speed, this.counts, this.min, this.max);
      this.counts = { correct: 0, wrong: 0, misses: 0 };
    }
  }
}

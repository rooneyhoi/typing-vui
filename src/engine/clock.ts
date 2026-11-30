import { LOOP } from '../data/constants';

/**
 * Fixed-timestep accumulator (ARCHITECTURE.md section 4). The app feeds it the real time that
 * passed since the last frame; it says how many 1/60 s simulation steps to run. The engine itself
 * never reads a clock: its time is the sum of the steps it is given, so tests step it by hand.
 */
export class FixedStepper {
  private carry = 0;

  constructor(
    readonly stepMs: number = LOOP.stepMs,
    private readonly maxSteps: number = LOOP.maxStepsPerFrame,
  ) {}

  /** Adds `frameMs` of real time and returns the number of steps to run now. */
  advance(frameMs: number): number {
    this.carry += Math.max(0, frameMs);
    const steps = Math.floor(this.carry / this.stepMs + 1e-9);
    if (steps > this.maxSteps) {
      // The tab was starved (a long frame). Catching up would freeze the game: drop the backlog.
      this.carry = 0;
      return this.maxSteps;
    }
    this.carry -= steps * this.stepMs;
    return steps;
  }

  /** How far into the next step we are, 0..1; the renderer uses it to draw between steps. */
  get alpha(): number {
    return Math.min(1, Math.max(0, this.carry / this.stepMs));
  }

  reset(): void {
    this.carry = 0;
  }
}

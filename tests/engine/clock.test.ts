import { describe, expect, it } from 'vitest';
import { FixedStepper } from '../../src/engine/clock';

describe('FixedStepper', () => {
  it('turns frame time into whole steps and keeps the remainder', () => {
    const s = new FixedStepper(10, 5);
    expect(s.advance(25)).toBe(2);
    expect(s.alpha).toBeCloseTo(0.5, 10);
    expect(s.advance(5)).toBe(1);
    expect(s.alpha).toBeCloseTo(0, 10);
  });

  it('gives no steps for a frame shorter than one step', () => {
    const s = new FixedStepper(10, 5);
    expect(s.advance(4)).toBe(0);
    expect(s.advance(4)).toBe(0);
    expect(s.advance(4)).toBe(1);
  });

  it('caps the steps after a long stall and drops the backlog', () => {
    const s = new FixedStepper(10, 5);
    expect(s.advance(10_000)).toBe(5);
    expect(s.alpha).toBe(0);
    expect(s.advance(10)).toBe(1);
  });

  it('ignores negative time and can be reset', () => {
    const s = new FixedStepper(10, 5);
    expect(s.advance(-50)).toBe(0);
    s.advance(7);
    s.reset();
    expect(s.alpha).toBe(0);
  });

  it('is exact for 60 Hz frames', () => {
    const s = new FixedStepper();
    let steps = 0;
    for (let i = 0; i < 600; i++) steps += s.advance(1000 / 60);
    expect(steps).toBe(600);
  });
});

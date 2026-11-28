import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { FINGERS, type Finger } from '../../src/data/keyboards';
import {
  VISIONS,
  contrast,
  deltaE,
  hexToRgb,
  minDeltaAcrossVisions,
  simulate,
  type Rgb,
} from '../helpers/color';

const css = readFileSync(new URL('../../src/styles/tokens.css', import.meta.url), 'utf8');

function token(name: string): string {
  const match = new RegExp(`--${name}:\\s*([^;]+);`).exec(css);
  if (!match) throw new Error(`missing token --${name}`);
  return (match[1] as string).trim();
}

function colorOf(finger: Finger): Rgb {
  return hexToRgb(token(`finger-${finger}`));
}

/** The key label colour for a finger: tokens are either a hex value or var(--other-token). */
function inkOf(finger: Finger): Rgb {
  const value = token(`finger-${finger}-ink`);
  const ref = /^var\(--([a-z-]+)\)$/.exec(value);
  return hexToRgb(ref ? token(ref[1] as string) : value);
}

const HANDS: Finger[][] = [
  ['L-pinky', 'L-ring', 'L-middle', 'L-index'],
  ['R-index', 'R-middle', 'R-ring', 'R-pinky'],
];
const NEIGHBOURS: [Finger, Finger][] = HANDS.flatMap((hand) =>
  hand.slice(0, -1).map((f, i) => [f, hand[i + 1] as Finger] as [Finger, Finger]),
);
const eight = FINGERS.filter((f) => f !== 'thumb');

describe('finger colour palette (LEVELS.md section 1)', () => {
  it('defines a colour for all nine fingers, all different', () => {
    const colours = FINGERS.map((f) => token(`finger-${f}`).toLowerCase());
    expect(new Set(colours).size).toBe(9);
  });

  it('keeps neighbouring fingers of one hand clearly apart for every kind of colour vision', () => {
    for (const [a, b] of NEIGHBOURS) {
      for (const vision of VISIONS) {
        const d = deltaE(simulate(colorOf(a), vision), simulate(colorOf(b), vision));
        expect(d, `${a} vs ${b} (${vision})`).toBeGreaterThanOrEqual(30);
      }
    }
  });

  it('makes neighbouring fingers the most distinguishable pairs, not the weak link', () => {
    const weakestNeighbour = Math.min(
      ...NEIGHBOURS.map(([a, b]) => minDeltaAcrossVisions(colorOf(a), colorOf(b))),
    );
    const others: number[] = [];
    for (let i = 0; i < eight.length; i++) {
      for (let j = i + 1; j < eight.length; j++) {
        const pair = [eight[i], eight[j]] as [Finger, Finger];
        const isNeighbour = NEIGHBOURS.some(([a, b]) => a === pair[0] && b === pair[1]);
        if (!isNeighbour) others.push(minDeltaAcrossVisions(colorOf(pair[0]), colorOf(pair[1])));
      }
    }
    expect(weakestNeighbour).toBeGreaterThan(Math.min(...others));
  });

  it('still tells the eight fingers apart for normal vision (far pairs may need the labels)', () => {
    for (let i = 0; i < eight.length; i++) {
      for (let j = i + 1; j < eight.length; j++) {
        const d = deltaE(colorOf(eight[i] as Finger), colorOf(eight[j] as Finger));
        expect(d, `${eight[i]} vs ${eight[j]}`).toBeGreaterThan(15);
      }
    }
  });

  it('gives every key label at least 4.5:1 contrast on its finger colour', () => {
    for (const finger of FINGERS) {
      expect(contrast(colorOf(finger), inkOf(finger)), finger).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('keeps the softer "color" mode (40% colour mixed with white) readable too', () => {
    const ink = hexToRgb(token('key-ink-dark'));
    for (const finger of FINGERS) {
      const c = colorOf(finger);
      const soft = c.map((v) => Math.round(v * 0.4 + 255 * 0.6)) as unknown as Rgb;
      expect(contrast(soft, ink), finger).toBeGreaterThanOrEqual(4.5);
    }
  });
});

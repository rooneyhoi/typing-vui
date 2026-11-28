import { describe, expect, it } from 'vitest';
import { LESSON } from '../../src/data/constants';
import { UNITS, type DrillKind, type LessonDef } from '../../src/data/curriculum';
import { generateDrill, type DrillSpec } from '../../src/engine/drill';
import { mulberry32, pick, randInt } from '../../src/engine/prng';

const LESSONS = UNITS.filter((u): u is LessonDef => u.kind === 'lesson');
const SEEDS = Array.from({ length: 150 }, (_, i) => i * 7919 + 1);

function specFor(lesson: LessonDef, kind: DrillKind): DrillSpec {
  return {
    kind,
    focusKeys: lesson.focusKeys,
    knownKeys: lesson.knownKeys,
    length: LESSON.length[kind],
  };
}

function count(text: string, ch: string): number {
  return text.split(ch).length - 1;
}

describe('mulberry32', () => {
  it('is deterministic and stays in [0, 1)', () => {
    const a = mulberry32(12345);
    const b = mulberry32(12345);
    const seen = Array.from({ length: 1000 }, () => a());
    expect(seen).toEqual(Array.from({ length: 1000 }, () => b()));
    for (const v of seen) {
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });

  it('gives different streams for different seeds and a usable spread', () => {
    expect(mulberry32(1)()).not.toBe(mulberry32(2)());
    const rng = mulberry32(99);
    const buckets = new Array<number>(10).fill(0);
    for (let i = 0; i < 10000; i++) buckets[randInt(rng, 10)]! += 1;
    for (const n of buckets) expect(n).toBeGreaterThan(800);
  });

  it('pick refuses an empty list', () => {
    expect(() => pick(mulberry32(1), [])).toThrow();
  });
});

describe('generateDrill: properties that hold for every lesson, kind and seed', () => {
  for (const lesson of LESSONS) {
    lesson.drills.forEach((kind, drillIndex) => {
      it(`${lesson.id} drill ${drillIndex + 1} (kind ${kind})`, () => {
        const allowed = new Set([...lesson.focusKeys, ...lesson.knownKeys, ' ']);
        const spec = specFor(lesson, kind);
        for (const seed of SEEDS) {
          const drill = generateDrill(mulberry32(seed), spec);
          const { text } = drill;
          // Exactly the requested length, single spaces, nothing at the ends.
          expect(text.length, `seed ${seed}`).toBe(spec.length);
          expect(text.startsWith(' ') || text.endsWith(' ')).toBe(false);
          expect(text.includes('  ')).toBe(false);
          expect(text.split(' ').every((token) => token.length > 0)).toBe(true);
          // Only keys the player has met.
          for (const ch of text) expect(allowed.has(ch), `"${ch}" in "${text}"`).toBe(true);
          // Every key the lesson is about shows up (a word drill reviewing the whole home row
          // cannot show ";" because no word contains it).
          if (drill.kind !== 'C' || lesson.focusKeys.length <= 3) {
            for (const key of lesson.focusKeys)
              expect(text.includes(key), `${key} in "${text}"`).toBe(true);
          }
          // Same seed, same text.
          expect(generateDrill(mulberry32(seed), spec)).toEqual(drill);
        }
      });
    });
  }
});

describe('generateDrill: kind A (only the new keys)', () => {
  it('uses every new key at least 6 times in 24 characters', () => {
    for (const lesson of LESSONS.filter((l) => l.drills.includes('A'))) {
      for (const seed of SEEDS) {
        const { text } = generateDrill(mulberry32(seed), specFor(lesson, 'A'));
        for (const key of lesson.newKeys) {
          expect(count(text, key), `${key} in "${text}"`).toBeGreaterThanOrEqual(
            LESSON.minFocusRepeatsA,
          );
        }
      }
    }
  });

  it('uses only repeat, alternate and mirror patterns of the new keys', () => {
    const { text } = generateDrill(mulberry32(3), {
      kind: 'A',
      focusKeys: ['j', 'f'],
      knownKeys: [],
      length: 24,
    });
    expect(text).toMatch(/^[jf ]+$/);
  });

  it('still meets the rule with three new keys', () => {
    for (const seed of SEEDS) {
      const { text } = generateDrill(mulberry32(seed), {
        kind: 'A',
        focusKeys: ['a', 's', 'd'],
        knownKeys: [],
        length: 24,
      });
      for (const key of 'asd') expect(count(text, key)).toBeGreaterThanOrEqual(6);
    }
  });
});

describe('generateDrill: kind B (new keys mixed with learned ones)', () => {
  const spec: DrillSpec = { kind: 'B', focusKeys: ['d', 'k'], knownKeys: ['f', 'j'], length: 30 };

  it('uses short tokens, no token more than 3 times, never 3 in a row', () => {
    for (const seed of SEEDS) {
      const tokens = generateDrill(mulberry32(seed), spec).text.split(' ');
      // The last token may have been cut short to reach the exact length.
      for (const token of tokens.slice(0, -1)) {
        expect(token.length).toBeGreaterThanOrEqual(2);
        expect(token.length).toBeLessThanOrEqual(4);
        expect(
          [...token].some((c) => 'dk'.includes(c)),
          `new key in "${token}"`,
        ).toBe(true);
      }
      const uses = new Map<string, number>();
      tokens.forEach((token, i) => {
        uses.set(token, (uses.get(token) ?? 0) + 1);
        const run = tokens[i - 1] === token && tokens[i - 2] === token;
        expect(run, `three in a row: ${tokens.join(' ')}`).toBe(false);
      });
      for (const [token, n] of uses) expect(n, token).toBeLessThanOrEqual(3);
    }
  });

  it('is about 60% new keys', () => {
    let focus = 0;
    let total = 0;
    for (const seed of SEEDS) {
      for (const ch of generateDrill(mulberry32(seed), spec).text.replace(/ /g, '')) {
        total += 1;
        if ('dk'.includes(ch)) focus += 1;
      }
    }
    const share = focus / total;
    expect(share).toBeGreaterThan(0.5);
    expect(share).toBeLessThan(0.78);
  });

  it('works when nothing has been learned yet', () => {
    const { text } = generateDrill(mulberry32(5), {
      kind: 'B',
      focusKeys: ['f', 'j'],
      knownKeys: [],
      length: 30,
    });
    expect(text).toMatch(/^[fj ]+$/);
  });
});

describe('generateDrill: kind C (real words)', () => {
  const words = ['sad', 'dad', 'ask', 'all', 'fall', 'flask', 'salad', 'half'];
  const base = {
    kind: 'C' as const,
    focusKeys: ['a', 'l'],
    knownKeys: ['s', 'd', 'k', 'f', 'h'],
    length: 32,
    words,
  };

  it('builds the text from the list (the last word may be cut to fit)', () => {
    for (const seed of SEEDS) {
      const drill = generateDrill(mulberry32(seed), base);
      expect(drill.kind).toBe('C');
      expect(drill.fallback).toBe(false);
      for (const word of drill.text.split(' ').slice(0, -1)) expect(words).toContain(word);
    }
  });

  it('never repeats a word twice in a row or more than twice in total', () => {
    for (const seed of SEEDS) {
      const tokens = generateDrill(mulberry32(seed), base).text.split(' ').slice(0, -1);
      tokens.forEach((w, i) => expect(w).not.toBe(tokens[i - 1]));
      for (const w of new Set(tokens))
        expect(tokens.filter((t) => t === w).length).toBeLessThanOrEqual(2);
    }
  });

  it('falls back to kind B when fewer than 6 different words fit the keys', () => {
    const few = generateDrill(mulberry32(1), {
      ...base,
      words: ['sad', 'dad', 'ask', 'all', 'fall'],
    });
    expect(few).toMatchObject({ kind: 'B', requestedKind: 'C', fallback: true });
    expect(few.text.length).toBe(32);
  });

  it('ignores words that use keys the player has not met', () => {
    const drill = generateDrill(mulberry32(1), { ...base, words: [...words, 'jug', 'quiz'] });
    expect(drill.text).not.toMatch(/[ujqz]/);
  });

  it('falls back when a new key (such as the semicolon) is in no word', () => {
    const drill = generateDrill(mulberry32(2), {
      ...base,
      focusKeys: [';'],
      knownKeys: ['a', 's', 'd', 'f', 'j', 'k', 'l'],
    });
    expect(drill.fallback).toBe(true);
    expect(drill.text).toContain(';');
  });
});

describe('the shipped curriculum', () => {
  it('has three drills per lesson and at most three focus keys wherever kind A is used', () => {
    for (const lesson of LESSONS) {
      expect(lesson.drills).toHaveLength(3);
      if (lesson.drills.includes('A')) expect(lesson.focusKeys.length).toBeLessThanOrEqual(3);
    }
  });

  it('really uses words in L1.7 and falls back to B where no word fits (L1.1, L1.4)', () => {
    const l17 = LESSONS.find((l) => l.id === 'L1.7') as LessonDef;
    for (const seed of SEEDS) {
      const drill = generateDrill(mulberry32(seed), specFor(l17, 'C'));
      expect(drill.fallback, `seed ${seed}`).toBe(false);
      expect(drill.kind).toBe('C');
    }
    for (const id of ['L1.1', 'L1.4']) {
      const lesson = LESSONS.find((l) => l.id === id) as LessonDef;
      expect(generateDrill(mulberry32(1), specFor(lesson, 'C')).fallback, id).toBe(true);
    }
  });
});

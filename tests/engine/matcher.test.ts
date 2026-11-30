import { describe, expect, it } from 'vitest';
import { matchKey, type MatchTarget } from '../../src/engine/matcher';

const drop = (text: string, y: number): MatchTarget => ({
  text,
  typedCount: 0,
  locked: false,
  y,
});

describe('matcher (T9)', () => {
  it('locks the drop whose first letter is typed; any other key is then a mistake', () => {
    const the = drop('the', 120);
    const cat = drop('cat', 200);
    const targets = [the, cat];

    const t = matchKey(targets, 't');
    expect(t).toMatchObject({ type: 'hit', index: 0, completed: false });
    expect(the.locked).toBe(true);
    expect(the.typedCount).toBe(1);

    // "c" would start "cat", but "the" is locked.
    const c = matchKey(targets, 'c');
    expect(c).toMatchObject({ type: 'wrong', expected: 'h' });
    expect(cat.typedCount).toBe(0);
    expect(cat.locked).toBe(false);
    expect(the.locked).toBe(true);

    expect(matchKey(targets, 'h')).toMatchObject({ type: 'hit', completed: false });
    expect(matchKey(targets, 'e')).toMatchObject({ type: 'hit', index: 2, completed: true });
    expect(the.typedCount).toBe(3);
    expect(the.locked).toBe(false);
  });

  it('a mistake on a locked drop leaves it locked and does not advance it', () => {
    const word = drop('moon', 100);
    matchKey([word], 'm');
    expect(matchKey([word], 'x')).toMatchObject({ type: 'wrong', expected: 'o' });
    expect(word.typedCount).toBe(1);
    expect(word.locked).toBe(true);
  });

  it('a single key pops at once and never locks', () => {
    const f = drop('f', 50);
    expect(matchKey([f], 'f')).toMatchObject({ type: 'hit', completed: true });
    expect(f.locked).toBe(false);
  });

  it('only the drop whose first letter matches is hit, whatever its height', () => {
    const f = drop('f', 300);
    const j = drop('j', 100);
    expect(matchKey([f, j], 'j')).toMatchObject({ type: 'hit', target: j });
  });

  it('when two drops share a first letter the lowest one is picked', () => {
    // The spawner never creates this, but the matcher is defined for it anyway.
    const high = drop('cat', 100);
    const low = drop('can', 300);
    const result = matchKey([high, low], 'c');
    expect(result).toMatchObject({ type: 'hit', target: low });
    expect(high.typedCount).toBe(0);
  });

  it('an unknown key is a mistake charged to the lowest drop, with its first letter expected', () => {
    const a = drop('dog', 100);
    const b = drop('sun', 250);
    expect(matchKey([a, b], 'z')).toMatchObject({ type: 'wrong', target: b, expected: 's' });
  });

  it('is ignored when there is nothing on screen', () => {
    expect(matchKey([], 'a')).toEqual({ type: 'none' });
  });

  it('compares exactly: a capital does not match a lower-case drop', () => {
    const f = drop('f', 100);
    expect(matchKey([f], 'F')).toMatchObject({ type: 'wrong', expected: 'f' });
    const cap = drop('Leo', 100);
    expect(matchKey([cap], 'l')).toMatchObject({ type: 'wrong', expected: 'L' });
    expect(matchKey([cap], 'L')).toMatchObject({ type: 'hit' });
  });
});

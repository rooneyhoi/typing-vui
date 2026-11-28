import { describe, expect, it } from 'vitest';
import { canonicalJson, checksumOf, cyrb53 } from '../../src/storage/hash';

describe('cyrb53', () => {
  it('matches the published reference value for "a" (seed 0)', () => {
    expect(cyrb53('a')).toBe(7929297801672961);
  });

  it('is deterministic, seed-sensitive and stays below 2^53', () => {
    expect(cyrb53('hello')).toBe(cyrb53('hello'));
    expect(cyrb53('hello', 1)).not.toBe(cyrb53('hello', 2));
    expect(cyrb53('hello')).not.toBe(cyrb53('hellp'));
    expect(cyrb53('x'.repeat(10000))).toBeLessThan(2 ** 53);
  });
});

describe('canonicalJson / checksumOf', () => {
  it('ignores key order and whitespace', () => {
    expect(canonicalJson({ b: 1, a: { d: [1, 2], c: 'x' } })).toBe(
      '{"a":{"c":"x","d":[1,2]},"b":1}',
    );
    expect(checksumOf({ a: 1, b: 2 })).toBe(checksumOf({ b: 2, a: 1 }));
  });

  it('changes when a value changes and uses the documented prefix', () => {
    expect(checksumOf({ a: 1 })).not.toBe(checksumOf({ a: 2 }));
    expect(checksumOf({ a: 1 })).toMatch(/^cyrb53:[0-9a-f]+$/);
  });

  it('treats undefined object fields as absent', () => {
    expect(canonicalJson({ a: 1, b: undefined })).toBe('{"a":1}');
  });
});

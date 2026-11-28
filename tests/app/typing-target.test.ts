import { describe, expect, it } from 'vitest';
import { chipLabel, targetFor } from '../../src/app/typing-target';
import { QWERTY_US } from '../../src/data/keyboards';

describe('targetFor (what lights up on the keyboard and the hands)', () => {
  it('lights the key and its finger for a lower-case letter', () => {
    expect(targetFor(QWERTY_US, 'f')).toEqual({ codes: ['KeyF'], fingers: ['L-index'] });
    expect(targetFor(QWERTY_US, ';')).toEqual({ codes: ['Semicolon'], fingers: ['R-pinky'] });
  });

  it('AC-M1.7: a capital also lights the Shift on the opposite hand', () => {
    // A is typed by the left pinky, so the right Shift (right pinky) is used.
    expect(targetFor(QWERTY_US, 'A')).toEqual({
      codes: ['KeyA', 'ShiftRight'],
      fingers: ['L-pinky', 'R-pinky'],
    });
    // J is typed by the right index finger, so the left Shift (left pinky) is used.
    expect(targetFor(QWERTY_US, 'J')).toEqual({
      codes: ['KeyJ', 'ShiftLeft'],
      fingers: ['R-index', 'L-pinky'],
    });
  });

  it('every capital letter lights Shift on the other hand than its own finger', () => {
    for (const ch of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') {
      const { fingers, codes } = targetFor(QWERTY_US, ch);
      const typing = fingers[0] as string;
      const shift = fingers[1] as string;
      expect(codes).toHaveLength(2);
      expect(typing.charAt(0), ch).not.toBe(shift.charAt(0));
    }
  });

  it('uses the thumb for the space bar and lights nothing for unknown characters or the end', () => {
    expect(targetFor(QWERTY_US, ' ')).toEqual({ codes: ['Space'], fingers: ['thumb'] });
    expect(targetFor(QWERTY_US, null)).toEqual({ codes: [], fingers: [] });
    expect(targetFor(QWERTY_US, 'é')).toEqual({ codes: [], fingers: [] });
  });
});

describe('chipLabel', () => {
  it('prints letters in capitals like a keycap and leaves other keys alone', () => {
    expect(chipLabel('f')).toBe('F');
    expect(chipLabel(';')).toBe(';');
  });
});

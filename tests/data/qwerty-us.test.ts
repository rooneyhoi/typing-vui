import { describe, expect, it } from 'vitest';
import { QWERTY_US, describeChar, findKey, getLayout, type Finger } from '../../src/data/keyboards';

const allKeys = QWERTY_US.rows.flat();

/** The finger table from LEVELS.md section 1, written out character by character. */
const FINGER_TABLE: Record<Finger, string[]> = {
  'L-pinky': ['q', 'a', 'z', '1'],
  'L-ring': ['w', 's', 'x', '2'],
  'L-middle': ['e', 'd', 'c', '3'],
  'L-index': ['r', 'f', 'v', 't', 'g', 'b', '4', '5'],
  'R-index': ['u', 'j', 'm', 'y', 'h', 'n', '6', '7'],
  'R-middle': ['i', 'k', ',', '8'],
  'R-ring': ['o', 'l', '.', '9'],
  'R-pinky': ['p', ';', '/', '0', '-', '=', '[', ']', "'", '\\'],
  thumb: [' '],
};

describe('QWERTY-US layout', () => {
  it('has no two keys with the same code', () => {
    const codes = allKeys.map((k) => k.code);
    expect(new Set(codes).size).toBe(codes.length);
  });

  it('assigns each character to the finger in the LEVELS.md table', () => {
    for (const [finger, chars] of Object.entries(FINGER_TABLE)) {
      for (const ch of chars) {
        expect(describeChar(QWERTY_US, ch)?.key.finger, `finger for "${ch}"`).toBe(finger);
      }
    }
  });

  it('gives every letter exactly one finger and a hand that matches it', () => {
    for (const ch of 'abcdefghijklmnopqrstuvwxyz') {
      const info = describeChar(QWERTY_US, ch);
      expect(info, ch).not.toBeNull();
      expect(info?.key.finger).toBeTruthy();
    }
    for (const key of allKeys) {
      if (key.finger !== 'thumb') expect(key.hand).toBe(key.finger.charAt(0));
    }
  });

  it('puts the raised bumps on F and J only, and the eight home keys on the home row', () => {
    expect(
      allKeys
        .filter((k) => k.homeBump)
        .map((k) => k.code)
        .sort(),
    ).toEqual(['KeyF', 'KeyJ']);
    expect(QWERTY_US.homeKeys).toEqual([
      'KeyA',
      'KeyS',
      'KeyD',
      'KeyF',
      'KeyJ',
      'KeyK',
      'KeyL',
      'Semicolon',
    ]);
    const fingers = QWERTY_US.homeKeys.map((code) => findKey(QWERTY_US, code)?.finger);
    expect(new Set(fingers).size).toBe(8);
    for (const code of QWERTY_US.homeKeys) expect(findKey(QWERTY_US, code)?.row).toBe(2);
  });

  it('maps every printable character the curriculum will need, both cases', () => {
    const needed = [
      ...'abcdefghijklmnopqrstuvwxyz',
      ...'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
      ...'0123456789',
      ' ',
      ...",.;'/?!-",
    ];
    for (const ch of needed) expect(QWERTY_US.charToKey[ch], `charToKey["${ch}"]`).toBeDefined();
  });

  it('knows which characters need Shift, and uses the Shift on the opposite hand', () => {
    expect(describeChar(QWERTY_US, 'a')).toMatchObject({ shift: false, shiftKey: null });
    // A is typed by the left hand, so the capital uses the right Shift.
    expect(describeChar(QWERTY_US, 'A')?.shiftKey?.code).toBe('ShiftRight');
    // J is typed by the right hand, so the capital uses the left Shift.
    expect(describeChar(QWERTY_US, 'J')?.shiftKey?.code).toBe('ShiftLeft');
    expect(describeChar(QWERTY_US, '?')).toMatchObject({ shift: true });
    expect(describeChar(QWERTY_US, '?')?.shiftKey?.code).toBe('ShiftLeft');
    expect(describeChar(QWERTY_US, '!')?.shiftKey?.code).toBe('ShiftRight');
  });

  it('types the space bar with the thumb and ignores unknown characters', () => {
    expect(describeChar(QWERTY_US, ' ')?.key.finger).toBe('thumb');
    expect(describeChar(QWERTY_US, 'é')).toBeNull();
    expect(describeChar(QWERTY_US, 'Tab')).toBeNull();
  });

  it('fills every row to 15 key units, so the drawn keyboard is rectangular', () => {
    for (const row of QWERTY_US.rows) {
      const units = row.reduce((sum, k) => sum + k.widthU + (k.offsetU ?? 0), 0);
      // The space-bar row is centred with a gap on both sides, so only its keys + left gap count.
      if (row.length === 1) expect(units).toBeLessThanOrEqual(15);
      else expect(units).toBeCloseTo(15, 5);
    }
  });

  it('looks layouts up by id and falls back to QWERTY', () => {
    expect(getLayout('qwerty-us')).toBe(QWERTY_US);
    expect(getLayout('nope')).toBe(QWERTY_US);
  });
});

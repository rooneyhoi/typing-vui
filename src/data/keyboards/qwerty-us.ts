import type { Finger, Hand, KeyDef, KeyboardLayout } from './types';

/**
 * QWERTY (US) layout and finger map (LEVELS.md section 1). This is the only place that knows which
 * finger types which key; everything else (virtual keyboard, hand diagram, lessons) reads it.
 */

type Row = KeyDef['row'];

function key(
  code: string,
  label: string,
  shiftLabel: string | undefined,
  row: Row,
  finger: Finger,
  widthU = 1,
  extra: Partial<KeyDef> = {},
): KeyDef {
  const hand: Hand = finger === 'thumb' ? 'R' : (finger.charAt(0) as Hand);
  const def: KeyDef = { code, label, row, widthU, finger, hand, ...extra };
  if (shiftLabel !== undefined) def.shiftLabel = shiftLabel;
  return def;
}

/** A letter key: lower-case label, upper-case shift label. */
function letter(ch: string, row: Row, finger: Finger, extra: Partial<KeyDef> = {}): KeyDef {
  return key(`Key${ch.toUpperCase()}`, ch, ch.toUpperCase(), row, finger, 1, extra);
}

const rows: KeyDef[][] = [
  // Row 0: numbers
  [
    key('Backquote', '`', '~', 0, 'L-pinky'),
    key('Digit1', '1', '!', 0, 'L-pinky'),
    key('Digit2', '2', '@', 0, 'L-ring'),
    key('Digit3', '3', '#', 0, 'L-middle'),
    key('Digit4', '4', '$', 0, 'L-index'),
    key('Digit5', '5', '%', 0, 'L-index'),
    key('Digit6', '6', '^', 0, 'R-index'),
    key('Digit7', '7', '&', 0, 'R-index'),
    key('Digit8', '8', '*', 0, 'R-middle'),
    key('Digit9', '9', '(', 0, 'R-ring'),
    key('Digit0', '0', ')', 0, 'R-pinky'),
    key('Minus', '-', '_', 0, 'R-pinky'),
    key('Equal', '=', '+', 0, 'R-pinky'),
    key('Backspace', 'Backspace', undefined, 0, 'R-pinky', 2),
  ],
  // Row 1: top letters
  [
    key('Tab', 'Tab', undefined, 1, 'L-pinky', 1.5),
    letter('q', 1, 'L-pinky'),
    letter('w', 1, 'L-ring'),
    letter('e', 1, 'L-middle'),
    letter('r', 1, 'L-index'),
    letter('t', 1, 'L-index'),
    letter('y', 1, 'R-index'),
    letter('u', 1, 'R-index'),
    letter('i', 1, 'R-middle'),
    letter('o', 1, 'R-ring'),
    letter('p', 1, 'R-pinky'),
    key('BracketLeft', '[', '{', 1, 'R-pinky'),
    key('BracketRight', ']', '}', 1, 'R-pinky'),
    key('Backslash', '\\', '|', 1, 'R-pinky', 1.5),
  ],
  // Row 2: home row
  [
    key('CapsLock', 'Caps', undefined, 2, 'L-pinky', 1.75),
    letter('a', 2, 'L-pinky'),
    letter('s', 2, 'L-ring'),
    letter('d', 2, 'L-middle'),
    letter('f', 2, 'L-index', { homeBump: true }),
    letter('g', 2, 'L-index'),
    letter('h', 2, 'R-index'),
    letter('j', 2, 'R-index', { homeBump: true }),
    letter('k', 2, 'R-middle'),
    letter('l', 2, 'R-ring'),
    key('Semicolon', ';', ':', 2, 'R-pinky'),
    key('Quote', "'", '"', 2, 'R-pinky'),
    key('Enter', 'Enter', undefined, 2, 'R-pinky', 2.25),
  ],
  // Row 3: bottom letters
  [
    key('ShiftLeft', 'Shift', undefined, 3, 'L-pinky', 2.25),
    letter('z', 3, 'L-pinky'),
    letter('x', 3, 'L-ring'),
    letter('c', 3, 'L-middle'),
    letter('v', 3, 'L-index'),
    letter('b', 3, 'L-index'),
    letter('n', 3, 'R-index'),
    letter('m', 3, 'R-index'),
    key('Comma', ',', '<', 3, 'R-middle'),
    key('Period', '.', '>', 3, 'R-ring'),
    key('Slash', '/', '?', 3, 'R-pinky'),
    key('ShiftRight', 'Shift', undefined, 3, 'R-pinky', 2.75),
  ],
  // Row 4: space bar (centred under the letters)
  [key('Space', ' ', undefined, 4, 'thumb', 6.25, { offsetU: 3.75 })],
];

function buildCharMap(all: KeyDef[][]): KeyboardLayout['charToKey'] {
  const map: KeyboardLayout['charToKey'] = {};
  for (const def of all.flat()) {
    if (def.label.length === 1) map[def.label] = { code: def.code, shift: false };
    if (def.shiftLabel !== undefined && def.shiftLabel.length === 1) {
      map[def.shiftLabel] = { code: def.code, shift: true };
    }
  }
  return map;
}

export const QWERTY_US: KeyboardLayout = {
  id: 'qwerty-us',
  rows,
  homeKeys: ['KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyJ', 'KeyK', 'KeyL', 'Semicolon'],
  charToKey: buildCharMap(rows),
};

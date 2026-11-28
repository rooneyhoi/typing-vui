import { QWERTY_US } from './qwerty-us';
import type { CharInfo, KeyDef, KeyboardLayout } from './types';

export * from './types';
export { QWERTY_US };

/** All layouts the game knows. Settings lists these; adding QWERTZ later means adding one entry. */
export const LAYOUTS: Readonly<Record<string, KeyboardLayout>> = {
  [QWERTY_US.id]: QWERTY_US,
};

export const DEFAULT_LAYOUT_ID = QWERTY_US.id;

export function getLayout(id: string): KeyboardLayout {
  return LAYOUTS[id] ?? QWERTY_US;
}

export function findKey(layout: KeyboardLayout, code: string): KeyDef | null {
  for (const row of layout.rows) {
    for (const key of row) if (key.code === code) return key;
  }
  return null;
}

/** Which key, finger and Shift a character needs. Null for characters not on the keyboard. */
export function describeChar(layout: KeyboardLayout, ch: string): CharInfo | null {
  const entry = layout.charToKey[ch];
  if (!entry) return null;
  const key = findKey(layout, entry.code);
  if (!key) return null;
  let shiftKey: KeyDef | null = null;
  if (entry.shift) {
    // Capitals use the Shift on the opposite hand, so the typing hand stays on its keys.
    shiftKey = findKey(layout, key.hand === 'L' ? 'ShiftRight' : 'ShiftLeft');
  }
  return { key, shift: entry.shift, shiftKey };
}

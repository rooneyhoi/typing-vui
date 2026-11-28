import { describeChar, type Finger, type KeyboardLayout } from '../data/keyboards';

/** The physical keys and fingers needed to type one character (including the Shift partner). */
export interface TypingTarget {
  codes: string[];
  fingers: Finger[];
}

export function targetFor(layout: KeyboardLayout, ch: string | null): TypingTarget {
  if (ch === null) return { codes: [], fingers: [] };
  const info = describeChar(layout, ch);
  if (!info) return { codes: [], fingers: [] };
  const codes = [info.key.code];
  const fingers: Finger[] = [info.key.finger];
  if (info.shiftKey) {
    codes.push(info.shiftKey.code);
    fingers.push(info.shiftKey.finger);
  }
  return { codes, fingers };
}

/** What to print on a small key chip: capitals for letters, as on a real keycap. */
export function chipLabel(key: string): string {
  return /^[a-z]$/.test(key) ? key.toUpperCase() : key;
}

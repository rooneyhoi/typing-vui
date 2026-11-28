export type Finger =
  | 'L-pinky'
  | 'L-ring'
  | 'L-middle'
  | 'L-index'
  | 'R-index'
  | 'R-middle'
  | 'R-ring'
  | 'R-pinky'
  | 'thumb';

export const FINGERS: readonly Finger[] = [
  'L-pinky',
  'L-ring',
  'L-middle',
  'L-index',
  'R-index',
  'R-middle',
  'R-ring',
  'R-pinky',
  'thumb',
];

export type Hand = 'L' | 'R';

export interface KeyDef {
  /** Physical key (event.code), for example 'KeyF'. */
  code: string;
  /** Character produced without Shift. A single character, except named keys (Tab, Shift, ...). */
  label: string;
  /** Character produced with Shift. */
  shiftLabel?: string;
  /** 0 numbers, 1 top, 2 home, 3 bottom, 4 space bar row. */
  row: 0 | 1 | 2 | 3 | 4;
  /** Width in key units (1 = a normal key). */
  widthU: number;
  /** Blank space before the key, in key units (used to centre the space bar). */
  offsetU?: number;
  finger: Finger;
  hand: Hand;
  /** The raised bump on F and J. */
  homeBump?: boolean;
}

export interface CharInfo {
  key: KeyDef;
  /** Whether Shift must be held. */
  shift: boolean;
  /** The Shift key to use: always on the hand opposite to the typing finger. */
  shiftKey: KeyDef | null;
}

export interface KeyboardLayout {
  id: string;
  rows: KeyDef[][];
  /** Codes of the eight home-row keys. */
  homeKeys: string[];
  charToKey: Record<string, { code: string; shift: boolean }>;
}

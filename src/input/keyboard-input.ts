/**
 * The one place that listens to the keyboard during lessons and games (ARCHITECTURE.md section 5,
 * SPEC.md section 9). Raw `keydown` events become small InputEvents; everything else ignores the
 * DOM event.
 *
 * Space is delivered as a normal character (key " "), because drills type spaces.
 * Right or wrong is decided from `event.key` (the character); `event.code` is only for lighting up
 * the physical key.
 */
export type ControlName = 'Escape' | 'Enter' | 'Tab' | 'Backspace' | 'Arrow';

export type InputEvent =
  | {
      type: 'char';
      key: string;
      code: string;
      shift: boolean;
      /** Caps Lock was on when the key was pressed. */
      capsLock: boolean;
      tMs: number;
    }
  | { type: 'control'; name: ControlName; tMs: number }
  /** An input method (Telex/VNI/IME) is composing; typed keys are not reliable. */
  | { type: 'ime-warning' }
  | { type: 'capslock'; on: boolean };

/** The parts of a KeyboardEvent we read; lets tests pass plain objects. */
export interface KeyEventLike {
  key: string;
  code: string;
  repeat: boolean;
  ctrlKey: boolean;
  metaKey: boolean;
  altKey: boolean;
  shiftKey: boolean;
  isComposing: boolean;
  keyCode?: number;
  timeStamp: number;
  getModifierState(name: string): boolean;
}

export interface InputState {
  capsOn: boolean;
}

export interface Normalized {
  events: InputEvent[];
  /** The caller should call event.preventDefault(). */
  preventDefault: boolean;
}

/**
 * Keys with a browser action that would get in the way while typing: Space scrolls, ' and / open
 * quick find in Firefox, Tab moves focus, arrows scroll, Backspace can navigate back.
 * F5, F11, F12 and Ctrl/Cmd shortcuts are deliberately not on this list.
 */
const BLOCKED_KEYS = new Set([
  ' ',
  "'",
  '/',
  'Tab',
  'Backspace',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
]);

const IME_KEYS = new Set(['Process', 'Dead']);
const IME_KEY_CODE = 229;

const CONTROLS: Record<string, ControlName> = {
  Escape: 'Escape',
  Enter: 'Enter',
  Tab: 'Tab',
  Backspace: 'Backspace',
  ArrowUp: 'Arrow',
  ArrowDown: 'Arrow',
  ArrowLeft: 'Arrow',
  ArrowRight: 'Arrow',
};

/** True for one visible character (counts an emoji as one, unlike key.length). */
function isSingleChar(key: string): boolean {
  return Array.from(key).length === 1;
}

export function normalizeKeydown(e: KeyEventLike, state: InputState): Normalized {
  const events: InputEvent[] = [];

  // Shortcuts (Ctrl+F, Cmd+R, Alt+Left ...) belong to the browser. Never block or count them.
  if (e.ctrlKey || e.metaKey || e.altKey) return { events, preventDefault: false };

  const caps = e.getModifierState('CapsLock');
  if (caps !== state.capsOn) {
    state.capsOn = caps;
    events.push({ type: 'capslock', on: caps });
  }

  if (e.isComposing || IME_KEYS.has(e.key) || e.keyCode === IME_KEY_CODE) {
    events.push({ type: 'ime-warning' });
    return { events, preventDefault: false };
  }

  const block = BLOCKED_KEYS.has(e.key);
  // Holding a key down must not type it again, but it must still not scroll the page.
  if (e.repeat) return { events, preventDefault: block };

  const control = CONTROLS[e.key];
  if (control) {
    events.push({ type: 'control', name: control, tMs: e.timeStamp });
    // Space and the others in BLOCKED_KEYS that are controls (Tab, Backspace, arrows).
    return { events, preventDefault: block };
  }

  // Shift, Control, Alt, CapsLock, function keys ...: not typing, never a mistake.
  if (!isSingleChar(e.key)) return { events, preventDefault: false };

  events.push({
    type: 'char',
    key: e.key,
    code: e.code,
    shift: e.shiftKey,
    capsLock: caps,
    tMs: e.timeStamp,
  });
  return { events, preventDefault: block };
}

export interface InputOptions {
  /** Where to listen; the window in the app. */
  target: Pick<EventTarget, 'addEventListener' | 'removeEventListener'>;
  onEvent: (event: InputEvent) => void;
  /** Called on every key; when it returns false the event is left completely alone. */
  isActive: () => boolean;
}

export interface InputHandle {
  dispose(): void;
}

export function attachKeyboardInput(options: InputOptions): InputHandle {
  const state: InputState = { capsOn: false };

  const onKeyDown = (event: Event): void => {
    if (!options.isActive()) return;
    const e = event as KeyboardEvent;
    const result = normalizeKeydown(e, state);
    if (result.preventDefault && e.cancelable) e.preventDefault();
    for (const item of result.events) options.onEvent(item);
  };

  // Some browsers act on Space when the key is released (pressing a focused button), so block
  // the release too while typing.
  const onKeyUp = (event: Event): void => {
    if (!options.isActive()) return;
    const e = event as KeyboardEvent;
    if (!e.ctrlKey && !e.metaKey && !e.altKey && BLOCKED_KEYS.has(e.key) && e.cancelable) {
      e.preventDefault();
    }
  };

  options.target.addEventListener('keydown', onKeyDown);
  options.target.addEventListener('keyup', onKeyUp);
  return {
    dispose(): void {
      options.target.removeEventListener('keydown', onKeyDown);
      options.target.removeEventListener('keyup', onKeyUp);
    },
  };
}

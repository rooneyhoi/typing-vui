import { describe, expect, it, vi } from 'vitest';
import {
  attachKeyboardInput,
  normalizeKeydown,
  type InputEvent,
  type InputState,
  type KeyEventLike,
} from '../../src/input/keyboard-input';

function ev(over: Partial<KeyEventLike> & { caps?: boolean } = {}): KeyEventLike {
  const { caps = false, ...rest } = over;
  return {
    key: 'a',
    code: 'KeyA',
    repeat: false,
    ctrlKey: false,
    metaKey: false,
    altKey: false,
    shiftKey: false,
    isComposing: false,
    timeStamp: 1234,
    getModifierState: (name: string) => name === 'CapsLock' && caps,
    ...rest,
  };
}

const fresh = (): InputState => ({ capsOn: false });

describe('normalizeKeydown: characters', () => {
  it('turns a letter into a char event decided by event.key, with the code for highlighting', () => {
    const r = normalizeKeydown(ev({ key: 'f', code: 'KeyF', timeStamp: 42 }), fresh());
    expect(r.events).toEqual([
      { type: 'char', key: 'f', code: 'KeyF', shift: false, capsLock: false, tMs: 42 },
    ]);
    expect(r.preventDefault).toBe(false);
  });

  it('keeps the case the keyboard produced, and the Shift flag', () => {
    const r = normalizeKeydown(ev({ key: 'F', code: 'KeyF', shiftKey: true }), fresh());
    expect(r.events[0]).toMatchObject({ type: 'char', key: 'F', shift: true });
  });

  it('trusts event.key, not event.code (another layout, same physical key)', () => {
    const r = normalizeKeydown(ev({ key: 'z', code: 'KeyY' }), fresh());
    expect(r.events[0]).toMatchObject({ key: 'z', code: 'KeyY' });
  });

  it('treats the space bar as a character', () => {
    const r = normalizeKeydown(ev({ key: ' ', code: 'Space' }), fresh());
    expect(r.events[0]).toMatchObject({ type: 'char', key: ' ' });
  });

  it('accepts punctuation and an emoji as single characters', () => {
    for (const key of [';', ',', '?', '😀']) {
      expect(normalizeKeydown(ev({ key }), fresh()).events[0], key).toMatchObject({
        type: 'char',
        key,
      });
    }
  });
});

describe('AC-M1.6: keys that would do something in the browser are blocked', () => {
  it.each([' ', "'", '/', 'Tab', 'Backspace', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'])(
    'prevents the default action of %j',
    (key) => {
      expect(normalizeKeydown(ev({ key }), fresh()).preventDefault).toBe(true);
    },
  );

  it.each(['a', 'F5', 'F11', 'F12', 'Escape', 'Enter', ';'])('leaves %j alone', (key) => {
    expect(normalizeKeydown(ev({ key }), fresh()).preventDefault).toBe(false);
  });

  it('holding Space down still blocks scrolling, but types nothing more', () => {
    const r = normalizeKeydown(ev({ key: ' ', repeat: true }), fresh());
    expect(r.events).toEqual([]);
    expect(r.preventDefault).toBe(true);
  });

  it('ignores repeats of letters entirely', () => {
    const r = normalizeKeydown(ev({ key: 'a', repeat: true }), fresh());
    expect(r).toEqual({ events: [], preventDefault: false });
  });

  it('never touches Ctrl, Cmd or Alt shortcuts, even on a blocked key', () => {
    for (const mod of ['ctrlKey', 'metaKey', 'altKey'] as const) {
      for (const key of ['f', ' ', 'Tab', 'r', 'ArrowLeft']) {
        const r = normalizeKeydown(ev({ key, [mod]: true }), fresh());
        expect(r, `${mod}+${key}`).toEqual({ events: [], preventDefault: false });
      }
    }
  });
});

describe('controls and modifiers', () => {
  it('reports Escape, Enter, Tab, Backspace and arrows as controls', () => {
    const names = [
      ['Escape', 'Escape'],
      ['Enter', 'Enter'],
      ['Tab', 'Tab'],
      ['Backspace', 'Backspace'],
      ['ArrowLeft', 'Arrow'],
    ] as const;
    for (const [key, name] of names) {
      expect(normalizeKeydown(ev({ key, timeStamp: 7 }), fresh()).events).toEqual([
        { type: 'control', name, tMs: 7 },
      ]);
    }
  });

  it.each([
    'Shift',
    'Control',
    'Alt',
    'Meta',
    'AltGraph',
    'CapsLock',
    'F5',
    'Unidentified',
    'Home',
  ])('a lone %s is never a typed character or a mistake', (key) => {
    const r = normalizeKeydown(ev({ key }), fresh());
    expect(r.events.filter((e) => e.type === 'char')).toEqual([]);
  });
});

describe('AC-M1.4: input methods (Telex / VNI / IME)', () => {
  it('warns instead of typing while a composition is in progress', () => {
    const r = normalizeKeydown(ev({ key: 'a', isComposing: true }), fresh());
    expect(r.events).toEqual([{ type: 'ime-warning' }]);
  });

  it.each(['Process', 'Dead'])('warns on key %s', (key) => {
    expect(normalizeKeydown(ev({ key }), fresh()).events).toEqual([{ type: 'ime-warning' }]);
  });

  it('warns on the legacy IME key code 229', () => {
    expect(normalizeKeydown(ev({ key: 'a', keyCode: 229 }), fresh()).events).toEqual([
      { type: 'ime-warning' },
    ]);
  });

  it('does not block the key, so the input method keeps working normally', () => {
    expect(normalizeKeydown(ev({ key: 'Process' }), fresh()).preventDefault).toBe(false);
  });
});

describe('AC-M1.5: Caps Lock', () => {
  it('announces a change of the Caps Lock state once, and flags characters typed under it', () => {
    const state = fresh();
    const first = normalizeKeydown(ev({ key: 'F', caps: true }), state);
    expect(first.events).toEqual([
      { type: 'capslock', on: true },
      { type: 'char', key: 'F', code: 'KeyA', shift: false, capsLock: true, tMs: 1234 },
    ]);
    const second = normalizeKeydown(ev({ key: 'G', caps: true }), state);
    expect(second.events.map((e) => e.type)).toEqual(['char']);
    const off = normalizeKeydown(ev({ key: 'g', caps: false }), state);
    expect(off.events.map((e) => e.type)).toEqual(['capslock', 'char']);
    expect((off.events[0] as { on: boolean }).on).toBe(false);
  });

  it('notices Caps Lock from the Caps Lock key itself', () => {
    const r = normalizeKeydown(ev({ key: 'CapsLock', code: 'CapsLock', caps: true }), fresh());
    expect(r.events).toEqual([{ type: 'capslock', on: true }]);
  });
});

describe('attachKeyboardInput', () => {
  function setup(active: boolean) {
    const listeners = new Map<string, (e: Event) => void>();
    const target = {
      addEventListener: (type: string, fn: (e: Event) => void) => void listeners.set(type, fn),
      removeEventListener: (type: string) => void listeners.delete(type),
    };
    const seen: InputEvent[] = [];
    const state = { active };
    const handle = attachKeyboardInput({
      target,
      onEvent: (e) => seen.push(e),
      isActive: () => state.active,
    });
    const fire = (type: string, key: string, extra: Partial<KeyEventLike> = {}) => {
      const preventDefault = vi.fn();
      const event = {
        ...ev({ key }),
        ...extra,
        cancelable: true,
        preventDefault,
      } as unknown as Event;
      listeners.get(type)?.(event);
      return preventDefault;
    };
    return { seen, state, fire, handle, listeners };
  }

  it('passes events on and blocks the default action while active', () => {
    const { seen, fire } = setup(true);
    const prevent = fire('keydown', ' ');
    expect(seen).toEqual([expect.objectContaining({ type: 'char', key: ' ' })]);
    expect(prevent).toHaveBeenCalledOnce();
  });

  it('leaves everything alone while inactive (menus keep working)', () => {
    const { seen, fire, state } = setup(false);
    expect(fire('keydown', ' ')).not.toHaveBeenCalled();
    expect(fire('keyup', ' ')).not.toHaveBeenCalled();
    expect(seen).toEqual([]);
    state.active = true;
    fire('keydown', 'a');
    expect(seen).toHaveLength(1);
  });

  it('also blocks the key release of Space (some browsers click a focused button on release)', () => {
    const { fire } = setup(true);
    expect(fire('keyup', ' ')).toHaveBeenCalledOnce();
    expect(fire('keyup', 'a')).not.toHaveBeenCalled();
  });

  it('stops listening after dispose', () => {
    const { handle, listeners } = setup(true);
    handle.dispose();
    expect(listeners.size).toBe(0);
  });
});

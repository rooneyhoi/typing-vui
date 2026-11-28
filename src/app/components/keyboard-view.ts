import { h } from '../dom';
import { t } from '../../i18n';
import type { KeyDef, KeyboardLayout } from '../../data/keyboards';
import type { HintMode } from '../../engine/hint';

export interface KeyboardViewOptions {
  layout: KeyboardLayout;
  mode: HintMode;
  /** Extra pattern fills for players who cannot tell the finger colours apart. */
  patterns: boolean;
}

export interface KeyboardView {
  element: HTMLElement;
  setMode(mode: HintMode): void;
  /** Lights up the keys to press next (a letter and, for capitals, the Shift key). */
  setNext(codes: readonly string[]): void;
  /** Briefly marks the key the player actually pressed in red. */
  flashWrong(code: string): void;
}

const ROW_UNITS = 15;
const FLASH_MS = 350;

function keyCap(def: KeyDef): string {
  // Letters are printed in capitals on a real keyboard; the layout stores them in lower case.
  return def.label.length === 1 && /[a-z]/.test(def.label) ? def.label.toUpperCase() : def.label;
}

function buildKey(def: KeyDef): HTMLElement {
  const isLetter = def.label.length === 1 && /[a-z]/.test(def.label);
  const parts: (HTMLElement | null)[] = [
    !isLetter && def.shiftLabel && def.label.length === 1
      ? h('span', { class: 'key-shift' }, def.shiftLabel)
      : null,
    h(
      'span',
      { class: def.label.length > 1 ? 'key-cap key-cap-name' : 'key-cap' },
      def.code === 'Space' ? '' : keyCap(def),
    ),
    h('span', { class: 'key-finger', 'aria-hidden': 'true' }, t(`finger.abbr.${def.finger}`)),
    def.homeBump ? h('span', { class: 'key-bump', 'aria-hidden': 'true' }) : null,
  ];
  return h(
    'div',
    {
      class: 'key',
      style: `flex: ${def.widthU} 1 0`,
      'data-code': def.code,
      'data-finger': def.finger,
      'data-bump': def.homeBump ? '' : undefined,
    },
    ...parts,
  );
}

function buildRow(row: readonly KeyDef[]): HTMLElement {
  const nodes: HTMLElement[] = [];
  let used = 0;
  for (const def of row) {
    if (def.offsetU) {
      nodes.push(h('div', { class: 'key-gap', style: `flex: ${def.offsetU} 1 0` }));
      used += def.offsetU;
    }
    nodes.push(buildKey(def));
    used += def.widthU;
  }
  if (used < ROW_UNITS) {
    nodes.push(h('div', { class: 'key-gap', style: `flex: ${ROW_UNITS - used} 1 0` }));
  }
  return h('div', { class: 'kb-row' }, ...nodes);
}

/**
 * The on-screen keyboard. `mode` follows the hint level of the stage (SPEC section 6):
 * full = finger colours and labels, color = softer colours, next = plain with the next key lit,
 * hidden = invisible except the two home-row bumps.
 */
export function createKeyboardView(options: KeyboardViewOptions): KeyboardView {
  const rows = options.layout.rows.map(buildRow);
  const element = h(
    'div',
    { class: 'kb', role: 'group', 'aria-label': t('keyboard.label') },
    ...rows,
  );
  const keys = new Map<string, HTMLElement>();
  for (const el of element.querySelectorAll<HTMLElement>('.key')) {
    keys.set(el.getAttribute('data-code') ?? '', el);
  }

  const setMode = (mode: HintMode): void => {
    element.classList.remove('kb-full', 'kb-color', 'kb-next', 'kb-hidden');
    element.classList.add(`kb-${mode}`);
  };
  setMode(options.mode);
  element.classList.toggle('kb-patterns', options.patterns);

  const flashTimers = new Map<string, number>();

  return {
    element,
    setMode,
    setNext(codes: readonly string[]): void {
      for (const el of keys.values()) el.classList.remove('next');
      for (const code of codes) keys.get(code)?.classList.add('next');
    },
    flashWrong(code: string): void {
      const el = keys.get(code);
      if (!el) return;
      el.classList.add('wrong');
      window.clearTimeout(flashTimers.get(code));
      flashTimers.set(
        code,
        window.setTimeout(() => el.classList.remove('wrong'), FLASH_MS),
      );
    },
  };
}

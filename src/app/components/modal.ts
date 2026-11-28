import { h } from '../dom';
import { t } from '../../i18n';

export interface ModalOptions {
  title: string;
  body: Node[];
  actions: HTMLElement[];
  /** Called when the user dismisses with Esc or the backdrop. Defaults to closing. */
  onDismiss?: () => void;
  /** Element to focus first. Defaults to the first form field, else the last (primary) action. */
  initialFocus?: HTMLElement;
}

export interface ModalHandle {
  close(): void;
  readonly element: HTMLElement;
}

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** Accessible dialog: focus moves in, Tab stays inside, Esc closes, focus returns afterwards. */
export function openModal(options: ModalOptions): ModalHandle {
  const previouslyFocused = document.activeElement as HTMLElement | null;
  const titleId = `modal-title-${Math.floor(performance.now())}`;

  const dialog = h(
    'div',
    { class: 'modal', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': titleId },
    h('h2', { id: titleId, class: 'modal-title' }, options.title),
    h('div', { class: 'modal-body' }, ...options.body),
    h('div', { class: 'modal-actions' }, ...options.actions),
  );
  const backdrop = h('div', { class: 'modal-backdrop' }, dialog);

  let closed = false;
  const close = (): void => {
    if (closed) return;
    closed = true;
    document.removeEventListener('keydown', onKeyDown, true);
    backdrop.remove();
    previouslyFocused?.focus();
  };
  const dismiss = (): void => (options.onDismiss ?? close)();

  function onKeyDown(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      dismiss();
      return;
    }
    if (event.key !== 'Tab') return;
    const items = [...dialog.querySelectorAll<HTMLElement>(FOCUSABLE)];
    if (items.length === 0) return;
    const first = items[0] as HTMLElement;
    const last = items[items.length - 1] as HTMLElement;
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  backdrop.addEventListener('mousedown', (event) => {
    if (event.target === backdrop) dismiss();
  });
  document.addEventListener('keydown', onKeyDown, true);
  document.body.appendChild(backdrop);

  const firstField = dialog.querySelector<HTMLElement>('input, select, textarea');
  const firstAction = options.actions[options.actions.length - 1];
  (
    options.initialFocus ??
    firstField ??
    firstAction ??
    dialog.querySelector<HTMLElement>(FOCUSABLE)
  )?.focus();

  return { close, element: dialog };
}

export function cancelButton(onClick: () => void): HTMLButtonElement {
  return h(
    'button',
    { type: 'button', class: 'btn btn-quiet', onclick: onClick },
    t('common.cancel'),
  );
}

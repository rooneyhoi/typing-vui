import { h } from '../dom';

export type ToastKind = 'info' | 'warn';

let region: HTMLElement | null = null;

function ensureRegion(): HTMLElement {
  if (region && region.isConnected) return region;
  region = h('div', { class: 'toast-region', role: 'status', 'aria-live': 'polite' });
  document.body.appendChild(region);
  return region;
}

/** Short message at the bottom of the screen. `action` adds one button (for example "Back up"). */
export function showToast(
  message: string,
  kind: ToastKind = 'info',
  action?: { label: string; run: () => void },
  durationMs = 8000,
): void {
  const toast = h('div', { class: `toast toast-${kind}` }, h('span', {}, message));
  if (action) {
    toast.appendChild(
      h(
        'button',
        {
          type: 'button',
          class: 'btn btn-small',
          onclick: () => {
            toast.remove();
            action.run();
          },
        },
        action.label,
      ),
    );
  }
  ensureRegion().appendChild(toast);
  setTimeout(() => toast.remove(), durationMs);
}

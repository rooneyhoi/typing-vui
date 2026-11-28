import { h, svg } from '../dom';
import { t } from '../../i18n';
import type { Finger } from '../../data/keyboards';

export interface HandDiagram {
  element: HTMLElement;
  /** Lights up these fingers (an empty list clears the highlight) and names them underneath. */
  show(fingers: readonly Finger[]): void;
}

interface FingerShape {
  finger: Finger;
  x: number;
  height: number;
}

// Left hand seen from above, little finger on the left. The right hand is this drawing mirrored.
const BASE_Y = 130;
const FINGERS: readonly FingerShape[] = [
  { finger: 'L-pinky', x: 10, height: 70 },
  { finger: 'L-ring', x: 46, height: 95 },
  { finger: 'L-middle', x: 82, height: 105 },
  { finger: 'L-index', x: 118, height: 95 },
];

const MIRROR: Record<string, Finger> = {
  'L-pinky': 'R-pinky',
  'L-ring': 'R-ring',
  'L-middle': 'R-middle',
  'L-index': 'R-index',
};

function drawHand(side: 'L' | 'R'): SVGGElement {
  const group = svg(
    'g',
    side === 'R' ? { transform: 'translate(420 0) scale(-1 1)' } : {},
    svg('rect', { class: 'palm', x: 6, y: 118, width: 148, height: 72, rx: 32 }),
  );
  for (const shape of FINGERS) {
    const finger = side === 'L' ? shape.finger : (MIRROR[shape.finger] as Finger);
    group.appendChild(
      svg('rect', {
        class: 'finger',
        'data-finger': finger,
        x: shape.x,
        y: BASE_Y - shape.height,
        width: 30,
        height: shape.height + 12,
        rx: 15,
      }),
    );
  }
  group.appendChild(
    svg('rect', {
      class: 'finger',
      'data-finger': 'thumb',
      'data-hand': side,
      x: 148,
      y: 118,
      width: 30,
      height: 62,
      rx: 15,
      transform: 'rotate(-32 163 149)',
    }),
  );
  return group;
}

/** Two hands, drawn in SVG. The finger to use glows; the others fade back. */
export function createHandDiagram(): HandDiagram {
  const picture = svg(
    'svg',
    {
      viewBox: '0 0 420 200',
      class: 'hands',
      role: 'img',
      'aria-label': t('hand.diagram'),
      focusable: 'false',
    },
    drawHand('L'),
    drawHand('R'),
  );
  const label = h('p', { class: 'hand-label', 'aria-live': 'polite' });
  const element = h('div', { class: 'hand-diagram' }, picture, label);

  const shapes = [...picture.querySelectorAll<SVGElement>('.finger')];

  return {
    element,
    show(fingers: readonly Finger[]): void {
      const active = new Set<string>(fingers);
      for (const shape of shapes) {
        const finger = shape.getAttribute('data-finger') ?? '';
        const on = active.has(finger);
        shape.classList.toggle('active', on);
        shape.classList.toggle('dim', active.size > 0 && !on);
      }
      label.textContent =
        fingers.length === 0
          ? ''
          : t('hand.use', { finger: fingers.map((f) => t(`finger.${f}`)).join(' + ') });
    },
  };
}

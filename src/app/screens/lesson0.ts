import type { App } from '../app';
import { h, svg } from '../dom';
import { screenContainer, type Route } from '../screen-manager';
import { createHandDiagram } from '../components/hand-diagram';
import { createKeyboardView } from '../components/keyboard-view';
import { chipLabel, targetFor } from '../typing-target';
import { getLayout } from '../../data/keyboards';
import { recordLesson0 } from '../../engine/progress';
import { attachKeyboardInput, type InputEvent, type InputHandle } from '../../input/keyboard-input';
import { t } from '../../i18n';

/**
 * Lesson 0, hand placement (LEVELS.md section 4): sit well, find the bumps on F and J, put eight
 * fingers on the home row, rest the thumbs on the space bar. There is no accuracy and no score;
 * pressing the lit key moves on, a wrong key only gets a friendly hint.
 */
interface Step {
  id: 's1' | 's2' | 's3' | 's4';
  /** Keys to press, in order. Empty for the sitting-posture step. */
  targets: readonly string[];
}

const STEPS: readonly Step[] = [
  { id: 's1', targets: [] },
  { id: 's2', targets: ['f', 'j'] },
  { id: 's3', targets: ['a', 's', 'd', 'f', 'j', 'k', 'l', ';'] },
  { id: 's4', targets: [' '] },
];

function postureDrawing(): SVGSVGElement {
  return svg(
    'svg',
    { viewBox: '0 0 240 180', class: 'posture', role: 'img', 'aria-label': t('lesson0.s1.alt') },
    svg('line', { x1: 10, y1: 165, x2: 230, y2: 165 }), // floor
    svg('rect', { x: 150, y: 95, width: 80, height: 8, rx: 2 }), // desk top
    svg('line', { x1: 160, y1: 103, x2: 160, y2: 165 }),
    svg('line', { x1: 220, y1: 103, x2: 220, y2: 165 }),
    svg('rect', { x: 165, y: 89, width: 46, height: 6, rx: 2 }), // keyboard
    svg('line', { x1: 50, y1: 70, x2: 50, y2: 125 }), // chair back
    svg('line', { x1: 50, y1: 125, x2: 105, y2: 125 }), // seat
    svg('line', { x1: 55, y1: 125, x2: 55, y2: 165 }),
    svg('line', { x1: 100, y1: 125, x2: 100, y2: 165 }),
    svg('circle', { cx: 72, cy: 56, r: 14 }), // head
    svg('line', { x1: 72, y1: 70, x2: 72, y2: 122 }), // back
    svg('line', { x1: 72, y1: 122, x2: 118, y2: 122 }), // thigh
    svg('line', { x1: 118, y1: 122, x2: 118, y2: 163 }), // shin
    svg('line', { x1: 118, y1: 163, x2: 134, y2: 163 }), // foot
    svg('line', { x1: 72, y1: 84, x2: 80, y2: 106 }), // upper arm
    svg('line', { x1: 80, y1: 106, x2: 165, y2: 93 }), // forearm and straight wrist
  );
}

class Lesson0Controller {
  private stepIndex = 0;
  private targetIndex = 0;
  private finished = false;
  private hintKey: string | null = null;
  private readonly input: InputHandle;
  private disposed = false;
  private message: HTMLElement | null = null;
  private keyboard: ReturnType<typeof createKeyboardView> | null = null;
  private hands: ReturnType<typeof createHandDiagram> | null = null;
  private chips: HTMLElement[] = [];

  constructor(private readonly app: App) {
    this.input = attachKeyboardInput({
      target: window,
      onEvent: (event) => this.onInput(event),
      // Only the key-pressing steps take over the keyboard; the others use ordinary buttons.
      isActive: () => !this.disposed && !this.finished && this.step.targets.length > 0,
    });
    window.addEventListener('keydown', this.onEscape);
    app.nav.onLeave(() => this.dispose());
  }

  private get step(): Step {
    return STEPS[this.stepIndex] as Step;
  }

  private dispose(): void {
    this.disposed = true;
    this.input.dispose();
    window.removeEventListener('keydown', this.onEscape);
  }

  private readonly onEscape = (e: KeyboardEvent): void => {
    if (e.key === 'Escape' && !this.disposed) this.app.nav.go({ name: 'home' });
  };

  private keyName(key: string): string {
    return key === ' ' ? t('key.space') : chipLabel(key);
  }

  private onInput(event: InputEvent): void {
    if (event.type !== 'char') return;
    const target = this.step.targets[this.targetIndex];
    if (target === undefined) return;
    // Letters count in either case here: this lesson is about finding keys, not accuracy.
    if (event.key.toLowerCase() === target) this.press();
    else this.wrong(target, event.code);
  }

  private press(): void {
    this.hintKey = null;
    this.targetIndex += 1;
    if (this.targetIndex < this.step.targets.length) {
      this.refreshTarget();
      return;
    }
    this.nextStep();
  }

  private wrong(target: string, pressedCode: string): void {
    this.hintKey = target;
    if (this.message) this.message.textContent = t('lesson0.wrong', { key: this.keyName(target) });
    this.keyboard?.flashWrong(pressedCode);
  }

  private nextStep(): void {
    this.targetIndex = 0;
    this.hintKey = null;
    if (this.stepIndex < STEPS.length - 1) {
      this.stepIndex += 1;
    } else {
      this.complete();
    }
    this.app.nav.rerender();
  }

  private complete(): void {
    this.finished = true;
    const profile = this.app.profile;
    if (!profile) return;
    const next = recordLesson0(profile, this.app.now().toISOString());
    if (this.app.report(this.app.storage.saveProfile(next))) this.app.profile = next;
  }

  private refreshTarget(): void {
    const key = this.step.targets[this.targetIndex];
    const target = targetFor(getLayout(this.layoutId()), key ?? null);
    this.keyboard?.setNext(target.codes);
    this.hands?.show(target.fingers);
    this.chips.forEach((chip, i) => {
      chip.classList.toggle('done', i < this.targetIndex);
      chip.classList.toggle('current', i === this.targetIndex);
    });
    if (this.message && key !== undefined) {
      this.message.textContent = t('lesson0.press', { key: this.keyName(key) });
    }
  }

  private layoutId(): string {
    return this.app.profile?.settings.layoutId ?? 'qwerty-us';
  }

  // ---- views -----------------------------------------------------------------------------

  render(): HTMLElement {
    if (this.finished) return this.buildDone();
    return this.step.id === 's1' ? this.buildPosture() : this.buildKeyStep();
  }

  private stepLabel(): HTMLElement {
    return h(
      'p',
      { class: 'hint' },
      t('lesson0.step', { n: this.stepIndex + 1, total: STEPS.length }),
    );
  }

  private buildPosture(): HTMLElement {
    return screenContainer(
      h('div', { class: 'screen-wide-marker' }),
      this.stepLabel(),
      h('h1', { class: 'title', tabindex: '-1', 'data-screen-title': '' }, t('lesson0.s1.title')),
      h(
        'div',
        { class: 'posture-row' },
        postureDrawing(),
        h(
          'ul',
          { class: 'tips' },
          h('li', {}, t('lesson0.s1.tip1')),
          h('li', {}, t('lesson0.s1.tip2')),
          h('li', {}, t('lesson0.s1.tip3')),
        ),
      ),
      h(
        'div',
        { class: 'actions' },
        h(
          'button',
          { type: 'button', class: 'btn btn-primary', onclick: () => this.nextStep() },
          t('lesson0.next'),
        ),
        this.mapButton(),
      ),
    );
  }

  private buildKeyStep(): HTMLElement {
    const layout = getLayout(this.layoutId());
    const step = this.step;
    this.keyboard = createKeyboardView({
      layout,
      mode: 'full',
      patterns: this.app.profile?.settings.fingerPatterns ?? false,
    });
    this.hands = createHandDiagram();
    this.message = h('p', { class: 'lead lesson0-message', 'aria-live': 'polite' });
    this.chips = step.targets.map((k) => h('span', { class: 'key-chip' }, this.keyName(k)));
    this.refreshTarget();
    if (this.hintKey !== null) {
      this.message.textContent = t('lesson0.wrong', { key: this.keyName(this.hintKey) });
    }

    return screenContainer(
      h('div', { class: 'screen-wide-marker' }),
      this.stepLabel(),
      h(
        'h1',
        { class: 'title', tabindex: '-1', 'data-screen-title': '' },
        t(`lesson0.${step.id}.title` as 'lesson0.s2.title'),
      ),
      h('p', { class: 'lead' }, t(`lesson0.${step.id}.text` as 'lesson0.s2.text')),
      h(
        'div',
        { class: 'step-body' },
        this.hands.element,
        h(
          'div',
          { class: 'step-side' },
          step.targets.length > 1 && h('div', { class: 'key-chips' }, ...this.chips),
          this.message,
        ),
      ),
      this.keyboard.element,
      h('div', { class: 'actions' }, this.mapButton()),
    );
  }

  private buildDone(): HTMLElement {
    return screenContainer(
      h('div', { class: 'screen-wide-marker' }),
      h('h1', { class: 'title', tabindex: '-1', 'data-screen-title': '' }, t('lesson0.done.title')),
      h('p', { class: 'lead' }, t('lesson0.done.text')),
      h(
        'div',
        { class: 'actions' },
        h(
          'button',
          {
            type: 'button',
            class: 'btn btn-primary',
            onclick: () => this.app.nav.go({ name: 'lesson', id: 'L1.1' }),
          },
          t('lesson0.start1'),
        ),
        h(
          'button',
          {
            type: 'button',
            class: 'btn',
            onclick: () => this.app.nav.go({ name: 'lesson', id: 'L0' }),
          },
          t('lesson0.replay'),
        ),
        this.mapButton(),
      ),
    );
  }

  private mapButton(): HTMLElement {
    return h(
      'button',
      { type: 'button', class: 'btn btn-quiet', onclick: () => this.app.nav.go({ name: 'home' }) },
      t('lesson0.map'),
    );
  }
}

const controllers = new WeakMap<Route, Lesson0Controller>();

export function lesson0Screen(app: App, route: Route): HTMLElement {
  let controller = controllers.get(route);
  if (!controller) {
    controller = new Lesson0Controller(app);
    controllers.set(route, controller);
  }
  return controller.render();
}

import type { App } from '../app';
import { localDateString } from '../dates';
import { h } from '../dom';
import { screenContainer, type Route } from '../screen-manager';
import { openModal, type ModalHandle } from '../components/modal';
import { createHandDiagram, type HandDiagram } from '../components/hand-diagram';
import { createKeyboardView, type KeyboardView } from '../components/keyboard-view';
import { chipLabel, targetFor } from '../typing-target';
import { DRILL_DONE_PAUSE_MS, HUD_WPM_MIN, LESSON } from '../../data/constants';
import { getUnit, type LessonDef } from '../../data/curriculum';
import { getLayout, type Finger, type KeyboardLayout } from '../../data/keyboards';
import { generateDrill } from '../../engine/drill';
import { hintModeFor, type HintMode } from '../../engine/hint';
import { LessonRun, type LessonResult } from '../../engine/lesson';
import { mulberry32 } from '../../engine/prng';
import { recordLessonSession } from '../../engine/progress';
import { canStart, followingUnit } from '../../engine/unlock';
import { attachKeyboardInput, type InputEvent, type InputHandle } from '../../input/keyboard-input';
import { t, tIn } from '../../i18n';
import { randomId } from '../../storage/id';

type Phase = 'intro' | 'drill' | 'between' | 'finishing' | 'result';

const WRONG_FLASH_MS = 320;
const FINISH_PAUSE_MS = 500;

/** Accuracy as a whole percent, rounded down so 89.9% never reads as 90%. */
function percent(accuracy: number): number {
  return Math.floor(accuracy * 100 + 1e-9);
}

/** The line of text being typed. Scrolls sideways so the current character stays in view. */
class DrillLine {
  readonly element: HTMLElement;
  private readonly inner: HTMLElement;
  private readonly spans: HTMLElement[];
  private cursor = -1;

  constructor(text: string, cursor: number) {
    this.spans = text
      .split('')
      .map((ch) => h('span', { class: ch === ' ' ? 'ch space' : 'ch' }, ch));
    this.inner = h('div', { class: 'drill-text' }, ...this.spans);
    this.element = h('div', { class: 'drill-viewport' }, this.inner);
    this.setCursor(cursor);
  }

  setCursor(index: number): void {
    this.spans.forEach((span, i) => {
      span.classList.toggle('done', i < index);
      span.classList.toggle('cursor', i === index);
    });
    this.cursor = index;
    this.scroll();
  }

  markWrong(index: number): void {
    const span = this.spans[index];
    if (!span) return;
    span.classList.remove('wrong');
    // Reading offsetWidth restarts the CSS animation when the same character is missed twice.
    void span.offsetWidth;
    span.classList.add('wrong');
    window.setTimeout(() => span.classList.remove('wrong'), WRONG_FLASH_MS);
  }

  showDone(): void {
    this.element.classList.add('complete');
  }

  scroll(): void {
    const target = this.spans[Math.min(Math.max(this.cursor, 0), this.spans.length - 1)];
    if (!target) return;
    const width = this.element.clientWidth;
    const shift = Math.max(0, target.offsetLeft - width * 0.35);
    this.inner.style.transform = `translateX(${-shift}px)`;
  }
}

interface DrillView {
  area: HTMLElement;
  line: DrillLine;
  keyboard: KeyboardView;
  hands: HandDiagram | null;
  accuracy: HTMLElement;
  speed: HTMLElement;
  caps: HTMLElement;
  ime: HTMLElement;
}

/** One lesson: intro, three drills, result. All the typing rules live in engine/lesson.ts. */
class LessonController {
  readonly def: LessonDef;
  private phase: Phase = 'intro';
  private run!: LessonRun;
  private view: DrillView | null = null;
  private modal: ModalHandle | null = null;
  private timer: number | null = null;
  private capsOn = false;
  private imeWarning = false;
  private committed = false;
  private disposed = false;
  private readonly input: InputHandle;
  private readonly layout: KeyboardLayout;
  private readonly hint: HintMode;

  constructor(
    private readonly app: App,
    def: LessonDef,
  ) {
    this.def = def;
    const settings = (app.profile as NonNullable<App['profile']>).settings;
    this.layout = getLayout(settings.layoutId);
    this.hint = hintModeFor(def.stage, settings.keyboardHint);
    this.newAttempt();

    this.input = attachKeyboardInput({
      target: window,
      onEvent: (event) => this.onInput(event),
      isActive: () => !this.disposed && !this.modal && this.phase !== 'result',
    });
    window.addEventListener('keydown', this.onResultKey);
    app.nav.onLeave(() => this.dispose());
    app.nav.setFocusTarget(() => this.focusTarget());
  }

  // ---- lifecycle ---------------------------------------------------------------------------

  private newAttempt(): void {
    // The seed comes from the clock here, in the app layer; the engine itself stays deterministic.
    const seed = (Date.now() ^ Math.floor(Math.random() * 0x100000000)) >>> 0;
    const rng = mulberry32(seed);
    const texts = this.def.drills.map(
      (kind) =>
        generateDrill(rng, {
          kind,
          focusKeys: this.def.focusKeys,
          knownKeys: this.def.knownKeys,
          length: LESSON.length[kind],
        }).text,
    );
    this.run = new LessonRun(texts);
    this.committed = false;
  }

  dispose(): void {
    if (this.disposed) return;
    this.commitIfAbandoned();
    this.disposed = true;
    this.input.dispose();
    window.removeEventListener('keydown', this.onResultKey);
    if (this.timer !== null) window.clearTimeout(this.timer);
    this.closeModal();
  }

  /** Esc on the result screen goes back to the map (typing phases handle Esc through the input module). */
  private readonly onResultKey = (e: KeyboardEvent): void => {
    if (this.phase === 'result' && !this.modal && e.key === 'Escape') this.leaveToMap();
  };

  private setPhase(phase: Phase): void {
    this.phase = phase;
    this.app.nav.rerender();
  }

  private leaveToMap(): void {
    this.app.nav.go({ name: 'home' });
  }

  // ---- input -------------------------------------------------------------------------------

  private onInput(event: InputEvent): void {
    switch (event.type) {
      case 'capslock':
        this.capsOn = event.on;
        this.updateBanners();
        return;
      case 'ime-warning':
        this.imeWarning = true;
        this.updateBanners();
        return;
      case 'control':
        if (event.name === 'Escape') this.requestLeave();
        else if (event.name === 'Enter' && this.phase === 'intro') this.start();
        return;
      case 'char':
        if (this.imeWarning) {
          this.imeWarning = false;
          this.updateBanners();
        }
        if (this.phase === 'intro') {
          if (event.key === ' ') this.start();
          return;
        }
        if (this.phase === 'drill') this.typeChar(event);
        return;
    }
  }

  private typeChar(event: Extract<InputEvent, { type: 'char' }>): void {
    const view = this.view;
    if (!view) return;
    const result = this.run.handle(event.key, event.tMs, event.capsLock);
    if (result.type === 'wrong') {
      view.line.markWrong(result.index);
      view.keyboard.flashWrong(event.code);
      if (result.capsLock && !this.capsOn) {
        this.capsOn = true;
        this.updateBanners();
      }
    } else if (result.type === 'correct') {
      view.line.setCursor(this.run.drill.index);
      this.updateTarget();
      if (result.drillFinished) this.finishDrill();
      else if (result.lessonFinished) this.finishLesson();
    }
    this.updateHud();
  }

  // ---- flow --------------------------------------------------------------------------------

  private start(): void {
    if (this.phase !== 'intro') return;
    this.run.begin(performance.now());
    this.setPhase('drill');
  }

  private finishDrill(): void {
    this.phase = 'between';
    this.view?.line.showDone();
    this.timer = window.setTimeout(() => {
      this.run.advance(performance.now());
      this.setPhase('drill');
    }, DRILL_DONE_PAUSE_MS);
  }

  private finishLesson(): void {
    this.phase = 'finishing';
    this.view?.line.showDone();
    this.timer = window.setTimeout(() => {
      this.commit(this.run.result());
      this.setPhase('result');
    }, FINISH_PAUSE_MS);
  }

  private retry(): void {
    this.newAttempt();
    this.run.begin(performance.now());
    this.setPhase('drill');
  }

  private commit(result: LessonResult): void {
    if (this.committed) return;
    this.committed = true;
    const profile = this.app.profile;
    if (!profile) return;
    const now = this.app.now();
    const next = recordLessonSession(profile, this.def, result, {
      id: randomId(),
      at: now.toISOString(),
      localDate: localDateString(now),
      hintMode: this.hint,
      assist: profile.settings.assist,
    });
    if (this.app.report(this.app.storage.saveProfile(next))) this.app.profile = next;
  }

  /** Leaving mid-lesson keeps the practice time and key statistics as a "quit" session. */
  private commitIfAbandoned(): void {
    if (this.committed || this.phase === 'intro' || this.phase === 'result') return;
    const result = this.run.result();
    if (result.clean + result.dirty + result.wrongKeystrokes === 0) return;
    this.commit(result);
  }

  private requestLeave(): void {
    if (this.modal) return;
    if (this.phase === 'intro' || this.phase === 'result') {
      this.leaveToMap();
      return;
    }
    const keep = h(
      'button',
      { type: 'button', class: 'btn btn-primary', onclick: () => this.closeModal() },
      t('lesson.leave.keep'),
    );
    const leave = h(
      'button',
      {
        type: 'button',
        class: 'btn btn-quiet-danger',
        onclick: () => {
          this.closeModal();
          this.leaveToMap();
        },
      },
      t('lesson.leave.confirm'),
    );
    // While the dialog is open the input module is switched off (see isActive in the constructor).
    this.modal = openModal({
      title: t('lesson.leave.title'),
      body: [h('p', {}, t('lesson.leave.body'))],
      actions: [leave, keep],
      initialFocus: keep,
      onDismiss: () => this.closeModal(),
    });
  }

  private closeModal(): void {
    const modal = this.modal;
    this.modal = null;
    modal?.close();
    if (!this.disposed) this.view?.area.focus();
  }

  private focusTarget(): HTMLElement | null {
    if (this.phase === 'drill' || this.phase === 'between' || this.phase === 'finishing') {
      return this.view?.area ?? null;
    }
    if (this.phase === 'result') {
      return document.querySelector<HTMLElement>('[data-primary]');
    }
    return null;
  }

  // ---- live updates ------------------------------------------------------------------------

  private updateTarget(): void {
    const view = this.view;
    if (!view) return;
    const target = targetFor(this.layout, this.run.drill.expected);
    view.keyboard.setNext(target.codes);
    view.hands?.show(target.fingers);
  }

  private updateHud(): void {
    const view = this.view;
    if (!view) return;
    const r = this.run.result();
    view.accuracy.textContent = r.clean + r.dirty === 0 ? '--' : `${percent(r.accuracy)}%`;
    const enough =
      r.activeMs >= HUD_WPM_MIN.activeMs && r.correctKeystrokes >= HUD_WPM_MIN.keystrokes;
    view.speed.textContent = enough ? String(Math.round(r.wpm)) : '--';
  }

  private updateBanners(): void {
    const view = this.view;
    if (!view) return;
    view.caps.hidden = !this.capsOn;
    view.ime.hidden = !this.imeWarning;
  }

  // ---- views -------------------------------------------------------------------------------

  render(): HTMLElement {
    if (this.phase === 'intro') return this.buildIntro();
    if (this.phase === 'result') return this.buildResult();
    return this.buildDrill();
  }

  private unitName(): string {
    return t(`unit.${this.def.id}.name` as const);
  }

  private buildIntro(): HTMLElement {
    const keys = this.def.newKeys.length > 0 ? this.def.newKeys : this.def.focusKeys;
    const chips = keys.map((k) => h('span', { class: 'key-chip' }, chipLabel(k)));
    const fingers: Finger[] = [];
    const codes: string[] = [];
    for (const k of keys) {
      const target = targetFor(this.layout, k);
      for (const f of target.fingers) if (!fingers.includes(f)) fingers.push(f);
      codes.push(...target.codes);
    }

    const keyboard = createKeyboardView({
      layout: this.layout,
      mode: this.hint,
      patterns: this.app.profile?.settings.fingerPatterns ?? false,
    });
    keyboard.setNext(codes);
    const hands = this.hint === 'full' ? createHandDiagram() : null;
    hands?.show(fingers);

    return screenContainer(
      h('div', { class: 'screen-wide-marker' }),
      h('h1', { class: 'title', tabindex: '-1', 'data-screen-title': '' }, this.unitName()),
      h('p', { class: 'lead' }, t(`unit.${this.def.id}.tip` as const)),
      h(
        'div',
        { class: 'intro-keys' },
        h(
          'strong',
          {},
          this.def.newKeys.length > 0 ? t('lesson.intro.newKeys') : t('lesson.intro.focusKeys'),
        ),
        h('span', { class: 'key-chips' }, ...chips),
      ),
      hands?.element,
      h('p', { class: 'hint' }, t('lesson.intro.goal', { pct: LESSON.passPct })),
      h(
        'div',
        { class: 'actions' },
        h(
          'button',
          { type: 'button', class: 'btn btn-primary', onclick: () => this.start() },
          t('lesson.intro.start'),
        ),
        h(
          'button',
          { type: 'button', class: 'btn btn-quiet', onclick: () => this.leaveToMap() },
          t('result.map'),
        ),
      ),
      h('p', { class: 'hint' }, t('lesson.intro.pressKey')),
      keyboard.element,
    );
  }

  private buildDrill(): HTMLElement {
    const drill = this.run.drill;
    const line = new DrillLine(drill.text, drill.index);
    if (this.phase !== 'drill') line.showDone();
    const keyboard = createKeyboardView({
      layout: this.layout,
      mode: this.hint,
      patterns: this.app.profile?.settings.fingerPatterns ?? false,
    });
    const hands = this.hint === 'full' ? createHandDiagram() : null;

    const accuracy = h('strong', { class: 'hud-value' }, '--');
    const speed = h('strong', { class: 'hud-value' }, '--');
    const caps = h('p', { class: 'notice notice-warn', hidden: true }, t('caps.warning'));
    const ime = h(
      'div',
      { class: 'notice notice-warn', hidden: true },
      h('p', { lang: 'en' }, tIn('en', 'ime.warning')),
      h('p', { lang: 'vi' }, tIn('vi', 'ime.warning')),
    );
    const area = h(
      'div',
      { class: 'drill-area', tabindex: '-1', 'aria-label': t('lesson.typingArea') },
      line.element,
      h('div', { class: 'banners', 'aria-live': 'polite' }, caps, ime),
    );

    this.view = { area, line, keyboard, hands, accuracy, speed, caps, ime };
    this.updateTarget();
    this.updateHud();
    this.updateBanners();
    // The sideways scroll needs real widths, which exist only once the screen is in the page.
    window.requestAnimationFrame(() => line.scroll());

    return screenContainer(
      h('div', { class: 'screen-wide-marker' }),
      h(
        'div',
        { class: 'lesson-hud' },
        h('h1', { class: 'lesson-name', tabindex: '-1', 'data-screen-title': '' }, this.unitName()),
        h(
          'span',
          { class: 'hud-item' },
          t('lesson.hud.drill', { n: this.run.drillIndex + 1, total: this.run.drills.length }),
        ),
        h('span', { class: 'hud-item' }, t('lesson.hud.accuracy'), ' ', accuracy),
        h('span', { class: 'hud-item' }, t('lesson.hud.wpm'), ' ', speed),
        h(
          'button',
          { type: 'button', class: 'btn btn-small btn-quiet', onclick: () => this.requestLeave() },
          t('lesson.leave'),
        ),
      ),
      h('div', { class: 'lesson-body' }, hands?.element, area),
      keyboard.element,
    );
  }

  private buildResult(): HTMLElement {
    const r = this.run.result();
    const passed = r.passed;
    const next = passed ? followingUnit(this.def.id) : null;
    const profile = this.app.profile;
    const nextOk = next !== null && profile !== null && canStart(next, profile.progress);

    const stars = h(
      'p',
      { class: 'stars', role: 'img', 'aria-label': t('unit.stars', { n: r.stars }) },
      '★'.repeat(r.stars),
      h('span', { class: 'stars-off' }, '☆'.repeat(3 - r.stars)),
    );

    const tryAgain = h(
      'button',
      {
        type: 'button',
        class: passed ? 'btn' : 'btn btn-primary',
        'data-primary': passed ? undefined : '',
        onclick: () => this.retry(),
      },
      t('result.tryAgain'),
    );
    const mapButton = h(
      'button',
      {
        type: 'button',
        class: passed && !nextOk ? 'btn btn-primary' : 'btn btn-quiet',
        'data-primary': passed && !nextOk ? '' : undefined,
        onclick: () => this.leaveToMap(),
      },
      t('result.map'),
    );
    const nextButton =
      nextOk && next
        ? h(
            'button',
            {
              type: 'button',
              class: 'btn btn-primary',
              'data-primary': '',
              onclick: () => {
                if (next.kind === 'lesson' || next.kind === 'lesson0') {
                  this.app.nav.go({ name: 'lesson', id: next.id });
                } else this.leaveToMap();
              },
            },
            t('result.next', { unit: t(`unit.${next.id}.name` as const) }),
          )
        : null;

    return screenContainer(
      h('div', { class: 'screen-wide-marker' }),
      h(
        'h1',
        { class: 'title', tabindex: '-1', 'data-screen-title': '' },
        passed ? t('result.passed.title') : t('result.retry.title'),
      ),
      passed && stars,
      passed &&
        h(
          'p',
          { class: 'lead' },
          t(
            r.stars >= 3
              ? 'result.praise.3'
              : r.stars === 2
                ? 'result.praise.2'
                : 'result.praise.1',
          ),
        ),
      h(
        'p',
        { class: 'lead' },
        passed
          ? t('result.passed.note', { pct: percent(r.accuracy) })
          : t('result.retry.note', { goal: LESSON.passPct, pct: percent(r.accuracy) }),
      ),
      h(
        'dl',
        { class: 'result-stats' },
        h('div', {}, h('dt', {}, t('result.accuracy')), h('dd', {}, `${percent(r.accuracy)}%`)),
        h(
          'div',
          {},
          h('dt', {}, t('result.speed')),
          h('dd', {}, t('result.wpm', { n: Math.round(r.wpm) })),
        ),
        h('div', {}, h('dt', {}, t('result.score')), h('dd', {}, String(r.score))),
      ),
      h(
        'div',
        { class: 'result-keys' },
        h('strong', {}, t('result.worstKeys')),
        r.worstKeys.length > 0
          ? h(
              'span',
              { class: 'key-chips' },
              ...r.worstKeys.map((k) =>
                h('span', { class: 'key-chip' }, k === ' ' ? t('key.space') : chipLabel(k)),
              ),
            )
          : h('span', {}, t('result.noMistakes')),
      ),
      h('div', { class: 'actions' }, nextButton, tryAgain, mapButton),
    );
  }
}

const controllers = new WeakMap<Route, LessonController>();

/**
 * One controller per visit to the screen (keyed by the route object), so redrawing after a
 * language change continues the same lesson instead of starting a new one.
 */
export function lessonScreen(app: App, route: Extract<Route, { name: 'lesson' }>): HTMLElement {
  let controller = controllers.get(route);
  if (!controller) {
    const def = getUnit(route.id);
    if (!def || def.kind !== 'lesson' || !app.profile) {
      queueMicrotask(() => app.nav.go({ name: 'home' }));
      return screenContainer();
    }
    controller = new LessonController(app, def);
    controllers.set(route, controller);
  }
  return controller.render();
}

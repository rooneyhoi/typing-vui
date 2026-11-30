import type { App } from '../app';
import { localDateString } from '../dates';
import { h } from '../dom';
import { openUnit } from '../open-unit';
import { screenContainer, type Route } from '../screen-manager';
import { openModal, type ModalHandle } from '../components/modal';
import { createKeyboardView, type KeyboardView } from '../components/keyboard-view';
import { chipLabel, targetFor } from '../typing-target';
import { ASSIST_SUGGEST_AFTER_FLOODS, LOOP, SUMMARY_KEY_GRACE_MS } from '../../data/constants';
import { getGame, type PlayableGame } from '../../data/curriculum';
import { getLayout, type KeyboardLayout } from '../../data/keyboards';
import { FixedStepper } from '../../engine/clock';
import { hintModeFor, type HintMode } from '../../engine/hint';
import { floodedInARow, isNewRecord, recordGameSession } from '../../engine/progress';
import { mulberry32 } from '../../engine/prng';
import { RainGame, type GameResult, type GameSnapshot } from '../../engine/rain-game';
import { canStart, followingUnit } from '../../engine/unlock';
import { attachKeyboardInput, type InputEvent, type InputHandle } from '../../input/keyboard-input';
import { getLang, t, tIn } from '../../i18n';
import { createCanvasStage, FrameLoop, type CanvasStage } from '../../render/canvas-stage';
import { RainRenderer } from '../../render/rain-renderer';
import { randomId } from '../../storage/id';

type Stage = 'intro' | 'play' | 'summary';

/** Time to look at the last pop, or the flooded house, before the summary appears. */
const END_PAUSE_MS = 900;
let formatter: { lang: string; format: Intl.NumberFormat } | null = null;
function num(n: number): string {
  const lang = getLang();
  if (formatter?.lang !== lang) formatter = { lang, format: new Intl.NumberFormat(lang) };
  return formatter.format.format(n);
}

/** Accuracy as a whole percent, rounded down so 89.9% never reads as 90%. */
function percent(accuracy: number): number {
  return Math.floor(accuracy * 100 + 1e-9);
}

function duration(ms: number): string {
  const total = Math.max(0, Math.round(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return m > 0 ? t('time.minSec', { m, s }) : t('time.sec', { s });
}

interface HudLast {
  score: number;
  combo: number;
  accuracy: number;
  water: number;
  drops: number;
  active: number;
  dropSig: number;
  phase: string;
  surge: boolean | null;
}

interface PlayView {
  area: HTMLElement;
  canvas: HTMLCanvasElement;
  keyboard: KeyboardView;
  caps: HTMLElement;
  ime: HTMLElement;
  stage: CanvasStage | null;
  /** The canvas buffer has been sized at least once. */
  sized: boolean;
  /** HUD value elements. */
  hud: Record<'score' | 'combo' | 'accuracy' | 'water' | 'drops', HTMLElement>;
  waterBar: HTMLElement;
  /** What the HUD last showed, as numbers: a frame that changed nothing writes nothing. */
  last: HudLast;
  hintChar: string | null;
}

/**
 * One visit to a rain game: intro, play (3-2-1, rain, pause), summary. The rules live in
 * engine/rain-game.ts; this class connects them to the keyboard, the canvas, the DOM and storage.
 */
class GameController {
  private stage: Stage = 'intro';
  private game: RainGame | null = null;
  private renderer: RainRenderer | null = null;
  private view: PlayView | null = null;
  private modal: ModalHandle | null = null;
  private timer: number | null = null;
  private capsOn = false;
  private imeWarning = false;
  private ending = false;
  private committed = false;
  private disposed = false;
  private summaryAt = 0;
  private summary: { result: GameResult; newRecord: boolean; floodsInRow: number } | null = null;
  private assistJustEnabled = false;

  private readonly stepper = new FixedStepper();
  private readonly loop = new FrameLoop((ms) => this.frame(ms));
  private readonly input: InputHandle;
  private readonly layout: KeyboardLayout;
  private readonly hint: HintMode;

  constructor(
    private readonly app: App,
    private readonly def: PlayableGame,
  ) {
    const settings = (app.profile as NonNullable<App['profile']>).settings;
    this.layout = getLayout(settings.layoutId);
    this.hint = hintModeFor(def.stage, settings.keyboardHint);

    this.input = attachKeyboardInput({
      target: window,
      onEvent: (event) => this.onInput(event),
      isActive: () => this.inputActive(),
    });
    window.addEventListener('keydown', this.onSummaryKey, true);
    window.addEventListener('blur', this.onFocusLost);
    document.addEventListener('visibilitychange', this.onVisibility);
    app.nav.onLeave(() => this.dispose());
    app.nav.setFocusTarget(() => this.focusTarget());
    // The canvas draws letters in the page font; ask for it now so it is ready by the first frame.
    void document.fonts?.load('800 40px Nunito').catch(() => undefined);
  }

  // ---- lifecycle ---------------------------------------------------------------------------

  dispose(): void {
    if (this.disposed) return;
    this.commitIfAbandoned();
    this.disposed = true;
    this.loop.stop();
    this.input.dispose();
    window.removeEventListener('keydown', this.onSummaryKey, true);
    window.removeEventListener('blur', this.onFocusLost);
    document.removeEventListener('visibilitychange', this.onVisibility);
    if (this.timer !== null) window.clearTimeout(this.timer);
    this.view?.stage?.dispose();
    this.modal?.close();
    this.modal = null;
  }

  private leaveToMap(): void {
    this.app.nav.go({ name: 'home' });
  }

  private inputActive(): boolean {
    if (this.disposed || this.modal) return false;
    if (this.stage === 'play') return true;
    if (this.stage === 'intro') {
      // Space and Enter belong to a focused button or checkbox, not to "start".
      const tag = document.activeElement?.tagName;
      return tag !== 'INPUT' && tag !== 'BUTTON';
    }
    return false;
  }

  // ---- starting and restarting -------------------------------------------------------------

  private newGame(): RainGame {
    // The seed comes from the clock in the app layer; the engine itself stays deterministic.
    const seed = (Date.now() ^ Math.floor(Math.random() * 0x100000000)) >>> 0;
    const profile = this.app.profile as NonNullable<App['profile']>;
    const game = new RainGame({
      level: this.def.rain,
      seed,
      assist: profile.settings.assist,
    });
    const rand = mulberry32(seed ^ 0x9e3779b9);
    const reduced =
      profile.settings.reducedMotion ||
      (typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    const renderer = new RainRenderer({
      theme: this.def.rain.theme,
      reducedMotion: reduced,
      goLabel: t('game.go'),
      surgeLabel: t('game.surge'),
      rand,
    });
    game.onEvent = (event) => renderer.onEvent(event);
    this.game = game;
    this.renderer = renderer;
    this.committed = false;
    this.ending = false;
    this.summary = null;
    this.assistJustEnabled = false;
    this.capsOn = false;
    this.imeWarning = false;
    return game;
  }

  /** Starts a fresh run at once (3-2-1 first). Used by Start, Play again and Start over. */
  private begin(): void {
    if (this.timer !== null) window.clearTimeout(this.timer);
    this.timer = null;
    this.loop.stop();
    const game = this.newGame();
    this.stepper.reset();
    game.start();
    this.stage = 'play';
    this.app.nav.rerender();
    this.loop.start();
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
        if (event.name === 'Escape') this.onEscape();
        else if (event.name === 'Enter' && this.stage === 'intro') this.begin();
        return;
      case 'char':
        if (this.imeWarning) {
          this.imeWarning = false;
          this.updateBanners();
        }
        if (this.stage === 'intro') {
          if (event.key === ' ') this.begin();
          return;
        }
        if (this.stage === 'play') this.typeChar(event);
        return;
    }
  }

  private onEscape(): void {
    if (this.stage === 'intro') this.leaveToMap();
    else if (this.stage === 'play') this.openPauseMenu();
  }

  private typeChar(event: Extract<InputEvent, { type: 'char' }>): void {
    const game = this.game;
    if (!game || this.ending) return;
    const result = game.handleKey(event.key, event.tMs, event.capsLock);
    if (result.type === 'wrong') {
      this.view?.keyboard.flashWrong(event.code);
      if (result.capsLock && !this.capsOn) {
        this.capsOn = true;
        this.updateBanners();
      }
    }
    this.checkEnd();
  }

  /** Enter and Esc on the summary. Ignored for a moment, so a late key from the game does nothing. */
  private readonly onSummaryKey = (e: KeyboardEvent): void => {
    if (this.stage !== 'summary' || this.modal || this.disposed) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key !== 'Enter' && e.key !== ' ' && e.key !== 'Escape') return;
    if (performance.now() - this.summaryAt < SUMMARY_KEY_GRACE_MS) {
      e.preventDefault();
      return;
    }
    if (e.key === 'Escape') {
      e.preventDefault();
      this.leaveToMap();
    } else if (e.key === 'Enter' && document.activeElement?.tagName !== 'BUTTON') {
      e.preventDefault();
      this.begin();
    }
  };

  private readonly onFocusLost = (): void => this.autoPause();

  private readonly onVisibility = (): void => {
    if (document.hidden) this.autoPause();
  };

  /** Losing the window freezes the game; the player decides when to carry on. */
  private autoPause(): void {
    const game = this.game;
    if (this.stage !== 'play' || this.ending || this.modal || !game) return;
    if (game.currentPhase === 'playing' || game.currentPhase === 'countdown') {
      this.openPauseMenu();
    }
  }

  // ---- pause menu --------------------------------------------------------------------------

  private openPauseMenu(): void {
    const game = this.game;
    if (!game || this.modal || this.ending) return;
    game.pause();
    const resume = h(
      'button',
      { type: 'button', class: 'btn btn-primary', onclick: () => this.resume() },
      t('game.pause.resume'),
    );
    const restart = h(
      'button',
      {
        type: 'button',
        class: 'btn',
        onclick: () => {
          this.closeModal();
          this.commitIfAbandoned();
          this.begin();
        },
      },
      t('game.pause.restart'),
    );
    const home = h(
      'button',
      {
        type: 'button',
        class: 'btn btn-quiet',
        onclick: () => {
          this.closeModal();
          this.leaveToMap();
        },
      },
      t('game.pause.map'),
    );
    // While the dialog is open the input module is off (see inputActive).
    this.modal = openModal({
      title: t('game.pause.title'),
      body: [h('p', {}, t('game.pause.body'))],
      actions: [home, restart, resume],
      initialFocus: resume,
      onDismiss: () => this.resume(),
    });
  }

  private resume(): void {
    this.closeModal();
    this.game?.resume();
    this.stepper.reset();
  }

  private closeModal(): void {
    const modal = this.modal;
    this.modal = null;
    modal?.close();
    if (!this.disposed) this.view?.area.focus();
  }

  // ---- the frame loop ----------------------------------------------------------------------

  private frame(frameMs: number): void {
    const game = this.game;
    const view = this.view;
    const renderer = this.renderer;
    if (!game || !view || !renderer || this.stage !== 'play') return;

    const running = game.currentPhase === 'countdown' || game.currentPhase === 'playing';
    if (running) {
      const steps = this.stepper.advance(frameMs);
      for (let i = 0; i < steps; i++) game.update(LOOP.stepMs);
    }
    this.checkEnd();

    // The canvas is new on the first frame and after a language change redrew the screen.
    view.stage ??= createCanvasStage(view.canvas);
    const stage = view.stage;
    if (!view.sized) view.sized = stage.resize();
    if (!view.sized) return; // not laid out yet
    renderer.resize(stage.scale);
    stage.begin();
    const snap = game.snapshot();
    renderer.draw(
      stage.ctx,
      snap,
      running ? this.stepper.alpha : 0,
      running ? frameMs : 0,
      stage.scale,
    );
    this.updateHud(view, snap);
    this.updateHint(view, snap);
  }

  /** Called after every key and every frame: when the run is over, save it and show the summary. */
  private checkEnd(): void {
    const game = this.game;
    if (!game || this.ending || !game.ended) return;
    this.ending = true;
    this.commit(game.result());
    // The loop keeps drawing, so the player sees the last drop pop or the water cover the house.
    this.timer = window.setTimeout(() => this.showSummary(), END_PAUSE_MS);
  }

  private showSummary(): void {
    this.timer = null;
    this.loop.stop();
    this.view?.stage?.dispose();
    this.stage = 'summary';
    this.summaryAt = performance.now();
    this.app.nav.rerender();
  }

  // ---- saving ------------------------------------------------------------------------------

  private commit(result: GameResult): void {
    if (this.committed) return;
    this.committed = true;
    const profile = this.app.profile;
    if (!profile) return;
    const newRecord =
      result.verdict === 'passed' && isNewRecord(profile, this.def.id, result.finalScore);
    const now = this.app.now();
    const next = recordGameSession(profile, this.def, result, {
      id: randomId(),
      at: now.toISOString(),
      localDate: localDateString(now),
      hintMode: this.hint,
      assist: this.game?.assist ?? profile.settings.assist,
    });
    if (this.app.report(this.app.storage.saveProfile(next))) this.app.profile = next;
    this.summary = {
      result,
      newRecord,
      floodsInRow: floodedInARow(this.app.profile ?? next, this.def.id),
    };
  }

  /** Leaving mid-run keeps the practice time and key statistics as a "quit" session. */
  private commitIfAbandoned(): void {
    const game = this.game;
    if (!game || this.committed || this.stage !== 'play') return;
    const result = game.result();
    if (result.activeMs <= 0) return;
    this.commit(result);
  }

  private focusTarget(): HTMLElement | null {
    if (this.stage === 'play') return this.view?.area ?? null;
    if (this.stage === 'summary') return document.querySelector<HTMLElement>('[data-primary]');
    return null;
  }

  // ---- live updates ------------------------------------------------------------------------

  private updateHud(view: PlayView, snap: GameSnapshot): void {
    const last = view.last;
    const hud = view.hud;
    if (last.score !== snap.score) {
      last.score = snap.score;
      hud.score.textContent = num(snap.score);
    }
    if (last.combo !== snap.combo) {
      last.combo = snap.combo;
      hud.combo.textContent = String(snap.combo);
    }
    const accuracy = percent(snap.accuracy);
    if (last.accuracy !== accuracy) {
      last.accuracy = accuracy;
      hud.accuracy.textContent = `${accuracy}%`;
    }
    const water = Math.round(snap.water);
    if (last.water !== water) {
      last.water = water;
      hud.water.textContent = `${water}%`;
      view.waterBar.style.width = `${water}%`;
    }
    if (last.drops !== snap.spawned) {
      last.drops = snap.spawned;
      hud.drops.textContent = `${snap.spawned}/${snap.quota}`;
    }
    this.updateTestHooks(view, snap);
  }

  /**
   * The letters live on the canvas, where tests cannot read them, so the play area mirrors the
   * state it shows as data attributes (phase, falling texts, play time in tenths of a second).
   */
  private updateTestHooks(view: PlayView, snap: GameSnapshot): void {
    const last = view.last;
    if (last.phase !== snap.phase) {
      last.phase = snap.phase;
      view.area.dataset.phase = snap.phase;
    }
    const active = Math.floor(snap.activeMs / 100);
    if (last.active !== active) {
      last.active = active;
      view.area.dataset.active = String(active);
    }
    if (last.surge !== snap.surge) {
      last.surge = snap.surge;
      view.area.dataset.surge = String(snap.surge);
    }
    // A drop appears or goes away only when one of these two numbers changes.
    const signature = snap.spawned * 100 + snap.drops.length;
    if (last.dropSig !== signature) {
      last.dropSig = signature;
      view.area.dataset.drops = snap.drops.map((d) => d.text).join(',');
    }
  }

  /** Lights the key for the drop the next keystroke would go to. */
  private updateHint(view: PlayView, snap: GameSnapshot): void {
    let char: string | null = null;
    let lowest: GameSnapshot['drops'][number] | null = null;
    for (const drop of snap.drops) {
      if (drop.locked) {
        lowest = drop;
        break;
      }
      if (lowest === null || drop.y > lowest.y) lowest = drop;
    }
    if (lowest) char = lowest.text[lowest.typedCount] ?? null;
    if (char === view.hintChar) return;
    view.hintChar = char;
    view.keyboard.setNext(targetFor(this.layout, char).codes);
  }

  private updateBanners(): void {
    const view = this.view;
    if (!view) return;
    view.caps.hidden = !this.capsOn;
    view.ime.hidden = !this.imeWarning;
  }

  // ---- views -------------------------------------------------------------------------------

  render(): HTMLElement {
    if (this.stage === 'intro') return this.buildIntro();
    if (this.stage === 'summary') return this.buildSummary();
    return this.buildPlay();
  }

  private unitName(): string {
    return t(`unit.${this.def.id}.name` as const);
  }

  private poolKeys(): string[] {
    const keys: string[] = [];
    for (const text of this.def.rain.pool) {
      for (const ch of text) if (!keys.includes(ch)) keys.push(ch);
    }
    return keys;
  }

  private buildIntro(): HTMLElement {
    const profile = this.app.profile as NonNullable<App['profile']>;
    const keys = this.poolKeys();
    const keyboard = createKeyboardView({
      layout: this.layout,
      mode: this.hint,
      patterns: profile.settings.fingerPatterns,
    });
    keyboard.setNext(keys.flatMap((k) => targetFor(this.layout, k).codes));

    const assist = h('input', {
      type: 'checkbox',
      id: 'assist-toggle',
      checked: profile.settings.assist,
      onchange: (e: Event) => {
        this.setAssist((e.target as HTMLInputElement).checked);
        // Hand the keyboard back to the screen, so Enter or Space starts the game again.
        document.querySelector<HTMLElement>('[data-screen-title]')?.focus();
      },
    });
    // `checked` as an attribute only sets the default; keep the property in step as well.
    assist.checked = profile.settings.assist;

    return screenContainer(
      h('div', { class: 'screen-wide-marker' }),
      h('h1', { class: 'title', tabindex: '-1', 'data-screen-title': '' }, this.unitName()),
      h('p', { class: 'lead' }, t(`unit.${this.def.id}.tip` as const)),
      h('p', {}, t(`game.intro.how.${this.def.rain.theme}` as const)),
      h(
        'div',
        { class: 'intro-keys' },
        h('strong', {}, t('game.intro.keys')),
        h(
          'span',
          { class: 'key-chips' },
          ...keys.map((k) => h('span', { class: 'key-chip' }, chipLabel(k))),
        ),
      ),
      h(
        'p',
        { class: 'hint' },
        t(`game.intro.goal.${this.def.rain.theme}` as const, {
          n: this.def.rain.quota,
          pct: this.def.rain.passAccuracyPct,
        }),
      ),
      this.def.rain.surge &&
        h('p', { class: 'hint' }, t('game.intro.surge', { pct: this.surgePercent() })),
      h(
        'div',
        { class: 'assist-row' },
        assist,
        h('label', { for: 'assist-toggle' }, t('game.intro.assist')),
        h('p', { class: 'hint' }, t('game.intro.assistNote')),
      ),
      h(
        'div',
        { class: 'actions' },
        h(
          'button',
          { type: 'button', class: 'btn btn-primary', onclick: () => this.begin() },
          t('game.intro.start'),
        ),
        h(
          'button',
          { type: 'button', class: 'btn btn-quiet', onclick: () => this.leaveToMap() },
          t('result.map'),
        ),
      ),
      h('p', { class: 'hint' }, t('game.intro.pressKey')),
      keyboard.element,
    );
  }

  /** Where the final rush starts, as a whole percent of the level (75). */
  private surgePercent(): number {
    return Math.round((this.def.rain.surge?.at ?? 1) * 100);
  }

  private setAssist(on: boolean): void {
    const profile = this.app.profile;
    if (!profile) return;
    profile.settings.assist = on;
    this.app.report(this.app.storage.saveProfile(profile));
  }

  private buildPlay(): HTMLElement {
    const profile = this.app.profile as NonNullable<App['profile']>;
    this.view?.stage?.dispose();

    const keyboard = createKeyboardView({
      layout: this.layout,
      mode: this.hint,
      patterns: profile.settings.fingerPatterns,
    });
    keyboard.element.classList.add('game-kb');
    const canvas = h('canvas', {
      class: 'game-canvas',
      role: 'img',
      'aria-label': t(`game.canvas.${this.def.rain.theme}` as const),
    });
    const caps = h('p', { class: 'notice notice-warn', hidden: true }, t('caps.warning'));
    const ime = h(
      'div',
      { class: 'notice notice-warn', hidden: true },
      h('p', { lang: 'en' }, tIn('en', 'ime.warning')),
      h('p', { lang: 'vi' }, tIn('vi', 'ime.warning')),
    );
    const area = h(
      'div',
      { class: 'game-area', tabindex: '-1', 'data-theme': this.def.rain.theme },
      canvas,
      h('div', { class: 'banners game-banners', 'aria-live': 'polite' }, caps, ime),
    );

    const value = (): HTMLElement => h('strong', { class: 'hud-value' }, '--');
    const hud = {
      score: value(),
      combo: value(),
      accuracy: value(),
      water: value(),
      drops: value(),
    };
    const waterBar = h('span', { class: 'water-fill' });

    this.view = {
      area,
      canvas,
      keyboard,
      caps,
      ime,
      stage: null,
      sized: false,
      hud,
      waterBar,
      last: {
        score: -1,
        combo: -1,
        accuracy: -1,
        water: -1,
        drops: -1,
        active: -1,
        dropSig: -1,
        phase: '',
        surge: null,
      },
      hintChar: null,
    };
    this.updateBanners();
    // Show the real state at once instead of "--" until the first frame arrives.
    if (this.game) {
      const snap = this.game.snapshot();
      this.updateHud(this.view, snap);
    }

    const item = (label: string, el: HTMLElement): HTMLElement =>
      h('span', { class: 'hud-item' }, label, ' ', el);

    return screenContainer(
      h('div', { class: 'screen-wide-marker game-marker' }),
      h(
        'div',
        { class: 'game-column' },
        h(
          'div',
          { class: 'lesson-hud game-hud' },
          h(
            'h1',
            { class: 'lesson-name', tabindex: '-1', 'data-screen-title': '' },
            this.unitName(),
          ),
          item(t('game.hud.score'), hud.score),
          item(t('game.hud.combo'), hud.combo),
          item(t('game.hud.accuracy'), hud.accuracy),
          h(
            'span',
            { class: 'hud-item hud-water' },
            t(this.def.rain.theme === 'fire' ? 'game.hud.fire' : 'game.hud.water'),
            ' ',
            hud.water,
            h('span', { class: 'water-bar', 'aria-hidden': 'true' }, waterBar),
          ),
          item(t('game.hud.drops'), hud.drops),
          h(
            'button',
            {
              type: 'button',
              class: 'btn btn-small btn-quiet',
              onclick: () => this.openPauseMenu(),
            },
            t('game.hud.pause'),
          ),
          // Leaves at once, even in the middle of a run; the run is kept as a "quit" session.
          h(
            'button',
            {
              type: 'button',
              class: 'btn btn-small btn-quiet',
              onclick: () => this.leaveToMap(),
            },
            t('common.back'),
          ),
        ),
        area,
        keyboard.element,
      ),
    );
  }

  private buildSummary(): HTMLElement {
    const summary = this.summary;
    const profile = this.app.profile;
    if (!summary || !profile) {
      queueMicrotask(() => this.leaveToMap());
      return screenContainer();
    }
    const r = summary.result;
    const verdict = r.verdict;
    const passed = verdict === 'passed';

    const next = passed ? followingUnit(this.def.id) : null;
    const nextOk = next !== null && canStart(next, profile.progress);

    const fire = this.def.rain.theme === 'fire';
    let title = t('game.won.title');
    let note = t(`game.won.note.${this.def.rain.theme}` as const);
    if (verdict === 'flooded') {
      title = t(fire ? 'game.burned.title' : 'game.flooded.title');
      note = t(fire ? 'game.burned.note' : 'game.flooded.note', { time: duration(r.activeMs) });
    } else if (verdict === 'failed') {
      title = t('game.failed.title');
      note = t('game.failed.note', {
        goal: this.def.rain.passAccuracyPct,
        pct: percent(r.accuracy),
      });
    }
    // Speed is the top 5% of the score: show how close the run got and celebrate reaching it.
    const lightning = passed && r.scorePct >= 95;

    const stars = h(
      'p',
      { class: 'stars', role: 'img', 'aria-label': t('unit.stars', { n: r.stars }) },
      '★'.repeat(r.stars),
      h('span', { class: 'stars-off' }, '☆'.repeat(3 - r.stars)),
    );

    const stat = (label: string, text: string): HTMLElement =>
      h('div', {}, h('dt', {}, label), h('dd', {}, text));

    const again = h(
      'button',
      {
        type: 'button',
        class: 'btn btn-primary',
        'data-primary': '',
        onclick: () => this.begin(),
      },
      t('game.again'),
    );
    const nextButton =
      nextOk && next
        ? h(
            'button',
            { type: 'button', class: 'btn', onclick: () => openUnit(this.app, next) },
            t('result.next', { unit: t(`unit.${next.id}.name` as const) }),
          )
        : null;

    const suggestAssist =
      verdict === 'flooded' &&
      summary.floodsInRow >= ASSIST_SUGGEST_AFTER_FLOODS &&
      (!profile.settings.assist || this.assistJustEnabled);

    return screenContainer(
      h('div', { class: 'screen-wide-marker' }),
      h('h1', { class: 'title', tabindex: '-1', 'data-screen-title': '' }, title),
      passed && stars,
      passed && summary.newRecord && h('p', { class: 'record-badge' }, '🏆 ', t('game.record')),
      lightning && h('p', { class: 'record-badge' }, '⚡ ', t('game.lightning')),
      h('p', { class: 'lead' }, note),
      h(
        'dl',
        { class: 'result-stats' },
        stat(t('result.score'), num(r.finalScore)),
        stat(t('result.accuracy'), `${percent(r.accuracy)}%`),
        stat(t('game.stat.combo'), String(r.maxCombo)),
        stat(t(fire ? 'game.stat.fire' : 'game.stat.water'), `${Math.round(r.maxWater)}%`),
        r.outcome === 'won' && stat(t('game.stat.scorePct'), `${r.scorePct}%`),
      ),
      verdict === 'flooded' &&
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
      suggestAssist && this.buildAssistNotice(),
      h(
        'div',
        { class: 'actions' },
        again,
        nextButton,
        h(
          'button',
          { type: 'button', class: 'btn btn-quiet', onclick: () => this.leaveToMap() },
          t('result.map'),
        ),
      ),
      h('p', { class: 'hint' }, t('game.again.key')),
    );
  }

  /** Offered after two floods in a row on the same level (SPEC.md section 5.3). */
  private buildAssistNotice(): HTMLElement {
    if (this.assistJustEnabled) {
      return h('p', { class: 'notice' }, t('game.assist.done'));
    }
    return h(
      'div',
      { class: 'notice' },
      h('p', {}, t('game.assist.suggest')),
      h(
        'button',
        {
          type: 'button',
          class: 'btn btn-small',
          onclick: () => {
            this.setAssist(true);
            this.assistJustEnabled = true;
            this.app.nav.rerender();
          },
        },
        t('game.assist.on'),
      ),
    );
  }
}

const controllers = new WeakMap<Route, GameController>();

/**
 * One controller per visit to the screen (keyed by the route object), so redrawing after a
 * language change continues the same game instead of starting a new one.
 */
export function gameScreen(app: App, route: Extract<Route, { name: 'game' }>): HTMLElement {
  let controller = controllers.get(route);
  if (!controller) {
    const def = getGame(route.id);
    if (!def || !app.profile) {
      queueMicrotask(() => app.nav.go({ name: 'home' }));
      return screenContainer();
    }
    controller = new GameController(app, def);
    controllers.set(route, controller);
  }
  return controller.render();
}

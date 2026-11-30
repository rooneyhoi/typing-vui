import type { App } from './app';
import { h, type Child } from './dom';
import { buildShell } from './components/shell';
import type { BossId, GameId, LessonId } from '../data/curriculum';

export type Route =
  | { name: 'profiles' }
  | { name: 'create' }
  | { name: 'home' }
  | { name: 'backup'; back: 'profiles' | 'home' }
  | { name: 'lesson'; id: LessonId }
  | { name: 'game'; id: GameId | BossId };

export type ScreenFactory<R extends Route = Route> = (app: App, route: R) => HTMLElement;

export type ScreenMap = { [N in Route['name']]: ScreenFactory<Extract<Route, { name: N }>> };

/**
 * In-memory screen switching (no URL routing, SPEC section 5). Every language change re-renders
 * the current screen from scratch, so a screen that holds live state (a lesson) keeps it in an
 * object outside the DOM and rebuilds its view from that object.
 */
export class ScreenManager {
  private route: Route = { name: 'profiles' };
  private leaveHandlers: (() => void)[] = [];
  private focusTarget: (() => HTMLElement | null) | null = null;

  constructor(
    private readonly root: HTMLElement,
    private readonly app: App,
    private readonly screens: ScreenMap,
  ) {}

  /** Runs `fn` once, when the player moves to another screen (not on a language re-render). */
  onLeave(fn: () => void): void {
    this.leaveHandlers.push(fn);
  }

  /**
   * Where focus should go after every re-render of this screen (for example the typing area of a
   * lesson). Cleared when the player leaves the screen.
   */
  setFocusTarget(fn: (() => HTMLElement | null) | null): void {
    this.focusTarget = fn;
  }

  go(route: Route): void {
    const handlers = this.leaveHandlers;
    this.leaveHandlers = [];
    this.focusTarget = null;
    for (const fn of handlers) fn();
    this.route = route;
    this.draw();
    // Land on the new screen's heading so keyboard and screen-reader users start at the top.
    this.root.querySelector<HTMLElement>('[data-screen-title]')?.focus();
    window.scrollTo(0, 0);
  }

  /** Redraws the current screen. `keepFocus` is a selector to focus again afterwards. */
  rerender(opts: { keepFocus?: string } = {}): void {
    this.draw();
    const wanted = this.focusTarget?.();
    if (wanted) wanted.focus();
    else if (opts.keepFocus) this.root.querySelector<HTMLElement>(opts.keepFocus)?.focus();
  }

  private draw(): void {
    const factory = this.screens[this.route.name] as ScreenFactory;
    const content = factory(this.app, this.route);
    this.root.replaceChildren(buildShell(this.app, content));
  }
}

export function screenContainer(...children: Child[]): HTMLElement {
  return h('div', { class: 'screen' }, ...children);
}

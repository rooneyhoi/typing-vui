import type { App } from './app';
import { h, type Child } from './dom';
import { buildShell } from './components/shell';

export type Route =
  | { name: 'profiles' }
  | { name: 'create' }
  | { name: 'home' }
  | { name: 'backup'; back: 'profiles' | 'home' };

export type ScreenFactory<R extends Route = Route> = (app: App, route: R) => HTMLElement;

export type ScreenMap = { [N in Route['name']]: ScreenFactory<Extract<Route, { name: N }>> };

/**
 * In-memory screen switching (no URL routing, SPEC section 5). Every language change re-renders
 * the current screen from scratch, so screens keep any unsaved form state outside their DOM.
 */
export class ScreenManager {
  private route: Route = { name: 'profiles' };

  constructor(
    private readonly root: HTMLElement,
    private readonly app: App,
    private readonly screens: ScreenMap,
  ) {}

  go(route: Route): void {
    this.route = route;
    this.draw();
    // Land on the new screen's heading so keyboard and screen-reader users start at the top.
    this.root.querySelector<HTMLElement>('[data-screen-title]')?.focus();
    window.scrollTo(0, 0);
  }

  /** Redraws the current screen. `keepFocus` is a selector to focus again afterwards. */
  rerender(opts: { keepFocus?: string } = {}): void {
    this.draw();
    if (opts.keepFocus) this.root.querySelector<HTMLElement>(opts.keepFocus)?.focus();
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

import type { App } from '../app';
import { h } from '../dom';
import { getLang, t } from '../../i18n';
import type { Lang } from '../../storage/schema';

const LANGS: readonly Lang[] = ['en', 'vi'];

function languageToggle(app: App): HTMLElement {
  const buttons = LANGS.map((lang) =>
    h(
      'button',
      {
        type: 'button',
        class: 'lang-btn',
        lang,
        'aria-pressed': String(getLang() === lang),
        'data-lang-toggle': getLang() === lang ? '' : undefined,
        onclick: () => {
          if (getLang() !== lang) app.setLanguage(lang);
        },
      },
      t(`lang.${lang}`),
    ),
  );
  return h(
    'div',
    { class: 'lang-toggle', role: 'group', 'aria-label': t('lang.label') },
    ...buttons,
  );
}

function memoryBanner(app: App): HTMLElement | null {
  if (app.storage.isPersistent()) return null;
  return h(
    'div',
    { class: 'banner banner-warn', role: 'alert' },
    h('span', {}, t('banner.memory')),
    h(
      'button',
      {
        type: 'button',
        class: 'btn btn-small',
        onclick: () => app.nav.go({ name: 'backup', back: app.profile ? 'home' : 'profiles' }),
      },
      t('banner.memory.action'),
    ),
  );
}

/** Frame shared by every screen: title bar with the language switch, optional banner, content. */
export function buildShell(app: App, content: HTMLElement): HTMLElement {
  return h(
    'div',
    { class: 'shell' },
    h(
      'header',
      { class: 'topbar' },
      h('span', { class: 'brand' }, t('app.title')),
      languageToggle(app),
    ),
    memoryBanner(app),
    h('main', { class: 'main' }, content),
  );
}

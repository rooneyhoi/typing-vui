import type { App } from '../app';
import { h } from '../dom';
import { daysSince } from '../dates';
import { screenContainer } from '../screen-manager';
import { avatarGlyph } from '../../data/avatars';
import { t, tp } from '../../i18n';
import type { Profile } from '../../storage/schema';

export function lastBackupText(profile: Profile, now: Date): string {
  const last = profile.backup.lastExportAt;
  if (last === null) return t('home.lastBackup.never');
  const days = daysSince(last, now);
  return days === 0 ? t('home.lastBackup.today') : tp('home.lastBackup.days', days);
}

/** Empty frame for M0: header, last-backup line, and a placeholder where the journey map goes (M1+). */
export function homeScreen(app: App): HTMLElement {
  const profile = app.profile;
  if (!profile) {
    // Reached without choosing a player (for example after deleting the active one).
    queueMicrotask(() => app.nav.go({ name: 'profiles' }));
    return screenContainer();
  }
  return screenContainer(
    h(
      'div',
      { class: 'home-header' },
      h(
        'span',
        { class: 'avatar avatar-large', 'aria-hidden': 'true' },
        avatarGlyph(profile.avatarId),
      ),
      h(
        'h1',
        { class: 'title', tabindex: '-1', 'data-screen-title': '' },
        t('home.greeting', { name: profile.name }),
      ),
    ),
    h(
      'p',
      { class: 'backup-line' },
      h('span', { id: 'last-backup' }, lastBackupText(profile, app.now())),
      ' ',
      h(
        'button',
        {
          type: 'button',
          class: 'btn btn-small',
          onclick: () => app.nav.go({ name: 'backup', back: 'home' }),
        },
        t('home.backup'),
      ),
    ),
    h('section', { class: 'placeholder' }, h('p', { class: 'lead' }, t('home.empty'))),
    h(
      'div',
      { class: 'actions' },
      h(
        'button',
        { type: 'button', class: 'btn', onclick: () => app.nav.go({ name: 'profiles' }) },
        t('home.switch'),
      ),
    ),
  );
}

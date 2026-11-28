import type { App } from '../app';
import { exportProfiles } from '../backup-actions';
import { cancelButton, openModal } from '../components/modal';
import { h } from '../dom';
import { screenContainer } from '../screen-manager';
import { showToast } from '../components/toast';
import { avatarGlyph } from '../../data/avatars';
import { t } from '../../i18n';
import { LIMITS, type ProfileSummary } from '../../storage/schema';
import { isValidName, sanitizeName } from '../../storage/sanitize';

function renameDialog(app: App, summary: ProfileSummary): void {
  const input = h('input', {
    type: 'text',
    id: 'rename-input',
    class: 'text-input',
    maxlength: LIMITS.nameMax,
    value: summary.name,
    autocomplete: 'off',
  });
  const error = h('p', { class: 'field-error', role: 'alert' });

  const save = (): void => {
    const name = sanitizeName(input.value);
    if (!isValidName(name)) {
      error.textContent = t('create.errorName');
      input.focus();
      return;
    }
    const profile = app.storage.getProfile(summary.id);
    if (!profile) return;
    profile.name = name;
    if (!app.report(app.storage.saveProfile(profile))) return;
    if (app.profile?.id === profile.id) app.profile = profile;
    modal.close();
    app.nav.rerender();
  };

  const form = h(
    'form',
    {
      class: 'form',
      onsubmit: (event) => {
        event.preventDefault();
        save();
      },
    },
    h('label', { for: 'rename-input' }, t('create.nameLabel')),
    input,
    h('p', { class: 'hint' }, t('create.nameHint')),
    error,
  );
  const modal = openModal({
    title: t('rename.title'),
    body: [form],
    actions: [
      cancelButton(() => modal.close()),
      h('button', { type: 'button', class: 'btn btn-primary', onclick: save }, t('rename.submit')),
    ],
  });
  input.select();
}

function deleteDialog(app: App, summary: ProfileSummary): void {
  const finish = (): void => {
    if (!app.report(app.storage.deleteProfile(summary.id))) return;
    if (app.profile?.id === summary.id) app.profile = null;
    app.nav.rerender();
  };

  const stepTwo = (): void => {
    const cancel = h(
      'button',
      { type: 'button', class: 'btn', onclick: () => second.close() },
      t('common.cancel'),
    );
    const second = openModal({
      title: t('delete.title', { name: summary.name }),
      body: [h('p', {}, t('delete.step2', { name: summary.name }))],
      actions: [
        cancel,
        h(
          'button',
          {
            type: 'button',
            class: 'btn btn-danger',
            onclick: () => {
              second.close();
              finish();
            },
          },
          t('delete.confirm'),
        ),
      ],
      initialFocus: cancel,
    });
  };

  const saveBackup = h(
    'button',
    {
      type: 'button',
      class: 'btn btn-primary',
      onclick: () => {
        const file = exportProfiles(app, [summary.id]);
        if (file) showToast(t('backup.exported', { file }));
      },
    },
    t('delete.exportFirst'),
  );
  const first = openModal({
    title: t('delete.title', { name: summary.name }),
    body: [h('p', {}, t('delete.step1', { name: summary.name }))],
    actions: [
      cancelButton(() => first.close()),
      h(
        'button',
        {
          type: 'button',
          class: 'btn btn-quiet-danger',
          onclick: () => {
            first.close();
            stepTwo();
          },
        },
        t('delete.next'),
      ),
      saveBackup,
    ],
    initialFocus: saveBackup,
  });
}

function profileCard(app: App, summary: ProfileSummary): HTMLElement {
  return h(
    'li',
    { class: 'card' },
    h(
      'button',
      {
        type: 'button',
        class: 'card-main',
        'aria-label': t('profiles.play', { name: summary.name }),
        onclick: () => {
          if (app.enterProfile(summary.id)) app.nav.go({ name: 'home' });
        },
      },
      h('span', { class: 'avatar', 'aria-hidden': 'true' }, avatarGlyph(summary.avatarId)),
      // textContent via a text node: the nickname is untrusted data.
      h('span', { class: 'card-name' }, summary.name),
    ),
    h(
      'div',
      { class: 'card-tools' },
      h(
        'button',
        {
          type: 'button',
          class: 'icon-btn',
          'aria-label': t('profiles.rename', { name: summary.name }),
          onclick: () => renameDialog(app, summary),
        },
        '✎',
      ),
      h(
        'button',
        {
          type: 'button',
          class: 'icon-btn',
          'aria-label': t('profiles.delete', { name: summary.name }),
          onclick: () => deleteDialog(app, summary),
        },
        '🗑',
      ),
    ),
  );
}

export function profilesScreen(app: App): HTMLElement {
  const profiles = app.storage.listProfiles();
  return screenContainer(
    h('h1', { class: 'title', tabindex: '-1', 'data-screen-title': '' }, t('profiles.title')),
    profiles.length === 0
      ? h('p', { class: 'lead' }, t('profiles.empty'))
      : h('ul', { class: 'card-grid' }, ...profiles.map((p) => profileCard(app, p))),
    profiles.length >= LIMITS.softProfileCap &&
      h('p', { class: 'hint' }, t('profiles.softLimit', { n: profiles.length })),
    h(
      'div',
      { class: 'actions' },
      h(
        'button',
        { type: 'button', class: 'btn btn-primary', onclick: () => app.nav.go({ name: 'create' }) },
        t('profiles.new'),
      ),
      h(
        'button',
        {
          type: 'button',
          class: 'btn',
          onclick: () => app.nav.go({ name: 'backup', back: 'profiles' }),
        },
        t('profiles.restore'),
      ),
    ),
  );
}

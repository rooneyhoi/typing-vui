import type { App } from '../app';
import { h } from '../dom';
import { screenContainer } from '../screen-manager';
import { suggestNickname } from '../nickname';
import { showToast } from '../components/toast';
import { AVATARS, DEFAULT_AVATAR_ID, type AvatarId } from '../../data/avatars';
import { getLang, t } from '../../i18n';
import { LIMITS } from '../../storage/schema';
import { isValidName, sanitizeName } from '../../storage/sanitize';

// Kept outside the DOM so switching language (which redraws the screen) does not wipe the form.
const draft = { name: '', avatarId: DEFAULT_AVATAR_ID as AvatarId };

export function createScreen(app: App): HTMLElement {
  const input = h('input', {
    type: 'text',
    id: 'nickname',
    class: 'text-input',
    maxlength: LIMITS.nameMax,
    autocomplete: 'off',
    'aria-describedby': 'nickname-hint nickname-error',
    value: draft.name,
  });
  input.addEventListener('input', () => {
    draft.name = input.value;
    error.textContent = '';
  });
  const error = h('p', { id: 'nickname-error', class: 'field-error', role: 'alert' });

  const avatarChoices = AVATARS.map((avatar) => {
    const radio = h('input', {
      type: 'radio',
      name: 'avatar',
      value: avatar.id,
      class: 'avatar-radio',
      checked: draft.avatarId === avatar.id,
    });
    radio.addEventListener('change', () => {
      draft.avatarId = avatar.id;
    });
    return h(
      'label',
      { class: 'avatar-choice' },
      radio,
      h('span', { class: 'avatar', 'aria-hidden': 'true' }, avatar.glyph),
      h('span', { class: 'avatar-name' }, t(`avatar.${avatar.id}` as const)),
    );
  });

  const submit = (): void => {
    const name = sanitizeName(input.value);
    if (!isValidName(name)) {
      error.textContent = t('create.errorName');
      input.focus();
      return;
    }
    const result = app.storage.createProfile(name, draft.avatarId, getLang());
    if (!result.ok) {
      if (result.reason === 'invalid-name') error.textContent = t('create.errorName');
      else {
        showToast(t('create.errorSave'), 'warn');
        app.report({ ok: false, reason: result.reason });
      }
      return;
    }
    draft.name = '';
    draft.avatarId = DEFAULT_AVATAR_ID;
    if (app.enterProfile(result.profile.id)) app.nav.go({ name: 'home' });
  };

  return screenContainer(
    h('h1', { class: 'title', tabindex: '-1', 'data-screen-title': '' }, t('create.title')),
    h(
      'form',
      {
        class: 'form',
        onsubmit: (event) => {
          event.preventDefault();
          submit();
        },
      },
      h('label', { for: 'nickname' }, t('create.nameLabel')),
      h(
        'div',
        { class: 'row' },
        input,
        h(
          'button',
          {
            type: 'button',
            class: 'btn',
            onclick: () => {
              draft.name = suggestNickname(draft.avatarId, Math.random);
              input.value = draft.name;
              error.textContent = '';
              input.focus();
            },
          },
          t('create.random'),
        ),
      ),
      h('p', { id: 'nickname-hint', class: 'hint' }, t('create.nameHint')),
      error,
      h(
        'fieldset',
        { class: 'avatar-picker' },
        h('legend', {}, t('create.avatarLabel')),
        ...avatarChoices,
      ),
      h(
        'div',
        { class: 'actions' },
        h(
          'button',
          {
            type: 'button',
            class: 'btn btn-quiet',
            onclick: () => app.nav.go({ name: 'profiles' }),
          },
          t('common.back'),
        ),
        h('button', { type: 'submit', class: 'btn btn-primary' }, t('create.submit')),
      ),
    ),
  );
}

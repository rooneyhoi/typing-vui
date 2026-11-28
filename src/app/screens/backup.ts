import type { App } from '../app';
import { exportProfiles } from '../backup-actions';
import { cancelButton, openModal } from '../components/modal';
import { showToast } from '../components/toast';
import { h } from '../dom';
import { screenContainer, type Route } from '../screen-manager';
import { avatarGlyph } from '../../data/avatars';
import { formatDate, getLang, t, tp } from '../../i18n';
import {
  applyImport,
  parseImport,
  type ImportAction,
  type ImportDecision,
  type ImportedProfile,
  type ParseResult,
} from '../../storage/export-import';
import { LIMITS } from '../../storage/schema';

type BackRoute = Extract<Route, { name: 'backup' }>['back'];

function importPreview(app: App, parsed: Extract<ParseResult, { ok: true }>): void {
  const existing = new Set(app.storage.listProfiles().map((p) => p.id));
  const choices = new Map<string, ImportAction>();

  const rows = parsed.profiles.map(({ profile, report }: ImportedProfile) => {
    const isLocal = existing.has(profile.id);
    choices.set(profile.id, isLocal ? 'merge' : 'create');
    const units = Object.values(profile.progress.units).filter((u) => u.passed).length;
    const badges = Object.keys(profile.badges).length;

    const options = isLocal
      ? h(
          'fieldset',
          { class: 'choice' },
          h('legend', {}, t('import.exists')),
          ...(['merge', 'replace'] as const).map((action) => {
            const radio = h('input', {
              type: 'radio',
              name: `action-${profile.id}`,
              value: action,
              checked: action === 'merge',
            });
            radio.addEventListener('change', () => choices.set(profile.id, action));
            return h('label', { class: 'choice-option' }, radio, ' ', t(`import.${action}`));
          }),
        )
      : h('p', { class: 'hint' }, t('import.isNew'));

    return h(
      'li',
      { class: 'preview-row' },
      h('span', { class: 'avatar', 'aria-hidden': 'true' }, avatarGlyph(profile.avatarId)),
      h(
        'div',
        { class: 'preview-info' },
        h('strong', {}, profile.name),
        h(
          'div',
          { class: 'hint' },
          [
            t('import.streak', { n: profile.streak.current }),
            tp('import.units', units),
            tp('import.badges', badges),
          ].join(' · '),
        ),
        options,
        report.length > 0 && h('p', { class: 'hint' }, tp('import.repaired', report.length)),
      ),
    );
  });

  const body: Node[] = [];
  if (parsed.exportedAt)
    body.push(h('p', {}, t('import.fileDate', { date: formatDate(parsed.exportedAt) })));
  if (!parsed.checksumOk) body.push(h('p', { class: 'banner banner-warn' }, t('import.checksum')));
  body.push(h('ul', { class: 'preview-list' }, ...rows));
  if (parsed.skipped > 0)
    body.push(h('p', { class: 'hint' }, tp('import.skipped', parsed.skipped)));

  const confirm = (): void => {
    const decisions: ImportDecision[] = parsed.profiles.map(({ profile }) => ({
      profile,
      action: choices.get(profile.id) ?? 'create',
    }));
    const outcome = applyImport(app.storage, decisions, { exportedAt: parsed.exportedAt });
    modal.close();
    app.refreshProfile();
    for (const failure of outcome.failed)
      showToast(t('import.failed', { name: failure.name }), 'warn');
    if (outcome.applied.length > 0) showToast(tp('import.done', outcome.applied.length));
    app.nav.rerender();
  };

  const modal = openModal({
    title: t('import.title'),
    body,
    actions: [
      cancelButton(() => modal.close()),
      h(
        'button',
        { type: 'button', class: 'btn btn-primary', onclick: confirm },
        parsed.checksumOk ? t('import.confirm') : t('import.confirmAnyway'),
      ),
    ],
  });
}

async function chooseFile(
  app: App,
  file: File,
  showError: (message: string) => void,
): Promise<void> {
  if (file.size > LIMITS.importBytes) {
    showError(`${t('import.error.too-large')} ${t('import.nothingChanged')}`);
    return;
  }
  let text: string;
  try {
    text = await file.text();
  } catch {
    showError(`${t('import.error.read')} ${t('import.nothingChanged')}`);
    return;
  }
  const parsed = parseImport(text, {
    now: app.now().toISOString(),
    fallbackName: t('profile.fallbackName'),
    lang: getLang(),
  });
  if (!parsed.ok) {
    showError(`${t(`import.error.${parsed.error}` as const)} ${t('import.nothingChanged')}`);
    return;
  }
  showError('');
  importPreview(app, parsed);
}

export function backupScreen(app: App, route: { name: 'backup'; back: BackRoute }): HTMLElement {
  const profiles = app.storage.listProfiles();
  const message = h('p', { class: 'field-error', role: 'alert', id: 'import-message' });

  const exportButtons: HTMLElement[] = [];
  if (app.profile) {
    const { id, name } = app.profile;
    exportButtons.push(
      h(
        'button',
        {
          type: 'button',
          class: 'btn btn-primary',
          onclick: () => {
            const file = exportProfiles(app, [id]);
            if (file) showToast(t('backup.exported', { file }));
          },
        },
        t('backup.exportOne', { name }),
      ),
    );
  }
  if (profiles.length > 0) {
    exportButtons.push(
      h(
        'button',
        {
          type: 'button',
          class: 'btn',
          onclick: () => {
            const file = exportProfiles(
              app,
              profiles.map((p) => p.id),
            );
            if (file) showToast(t('backup.exported', { file }));
          },
        },
        t('backup.exportAll'),
      ),
    );
  }

  const fileInput = h('input', {
    type: 'file',
    id: 'import-file',
    accept: '.json,application/json',
    class: 'visually-hidden',
    tabindex: '-1',
  });
  fileInput.addEventListener('change', () => {
    const file = fileInput.files?.[0];
    // Reset so choosing the same file again still fires `change`.
    const done = (): void => {
      fileInput.value = '';
    };
    if (file) void chooseFile(app, file, (text) => (message.textContent = text)).finally(done);
  });

  return screenContainer(
    h('h1', { class: 'title', tabindex: '-1', 'data-screen-title': '' }, t('backup.title')),
    h('p', { class: 'lead' }, t('backup.explain')),
    h(
      'section',
      { class: 'panel' },
      exportButtons.length > 0
        ? h('div', { class: 'actions' }, ...exportButtons)
        : h('p', { class: 'hint' }, t('backup.exportNone')),
    ),
    h(
      'section',
      { class: 'panel' },
      h('h2', { class: 'subtitle' }, t('backup.restoreTitle')),
      h('p', { class: 'hint' }, t('backup.restoreHint')),
      h(
        'div',
        { class: 'actions' },
        h(
          'button',
          { type: 'button', class: 'btn', onclick: () => fileInput.click() },
          t('backup.restoreButton'),
        ),
        fileInput,
      ),
      message,
    ),
    h(
      'div',
      { class: 'actions' },
      h(
        'button',
        {
          type: 'button',
          class: 'btn btn-quiet',
          onclick: () => app.nav.go({ name: route.back }),
        },
        t('backup.back'),
      ),
    ),
  );
}

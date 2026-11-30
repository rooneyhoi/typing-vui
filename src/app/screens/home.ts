import type { App } from '../app';
import { h } from '../dom';
import { daysSince } from '../dates';
import { openUnit } from '../open-unit';
import { screenContainer } from '../screen-manager';
import { avatarGlyph } from '../../data/avatars';
import { STAGES, getUnit, unitsOfStage, type UnitDef, type UnitId } from '../../data/curriculum';
import { isPlayable, nextUnit, unitStatus } from '../../engine/unlock';
import { t, tp } from '../../i18n';
import type { Profile } from '../../storage/schema';

export function lastBackupText(profile: Profile, now: Date): string {
  const last = profile.backup.lastExportAt;
  if (last === null) return t('home.lastBackup.never');
  const days = daysSince(last, now);
  return days === 0 ? t('home.lastBackup.today') : tp('home.lastBackup.days', days);
}

const ICON: Record<UnitDef['kind'], string> = {
  lesson0: '📖',
  lesson: '📖',
  game: '💧',
  boss: '⛈',
};

/** The fire game wears a flame; every other game a drop. */
function unitIcon(def: UnitDef): string {
  return def.kind === 'game' && def.rain?.theme === 'fire' ? '🔥' : ICON[def.kind];
}

function unitName(id: UnitId): string {
  return t(`unit.${id}.name` as const);
}

/** Why a unit is locked, in words a child can follow ("Pass X first"). */
function lockReason(missing: readonly UnitId[]): string {
  const first = getUnit(missing[0] ?? '');
  const units = missing.map(unitName).join(', ');
  switch (first?.kind) {
    case 'lesson0':
      return t('lock.lesson0', { units });
    case 'game':
      return t('lock.game', { units });
    case 'boss':
      return t('lock.boss', { units });
    default:
      return t('lock.lesson', { units });
  }
}

function starsText(n: number): HTMLElement {
  return h(
    'span',
    { class: 'stars', role: 'img', 'aria-label': t('unit.stars', { n }) },
    '★'.repeat(n),
    h('span', { class: 'stars-off' }, '☆'.repeat(3 - n)),
  );
}

function unitTile(app: App, def: UnitDef, profile: Profile): HTMLElement {
  const status = unitStatus(def, profile.progress);
  const playable = isPlayable(def);
  const name = unitName(def.id);
  const kind = def.kind === 'lesson0' ? 'lesson' : def.kind;

  let footer: HTMLElement | null;
  if (status.state === 'locked') {
    footer = h('p', { class: 'unit-note' }, '🔒 ', lockReason(status.missing));
  } else if (!playable) {
    footer = h('p', { class: 'unit-note' }, t('unit.soon'));
  } else {
    const label = status.state === 'passed' ? t('unit.again') : t('unit.start');
    footer = h(
      'button',
      {
        type: 'button',
        class: status.state === 'passed' ? 'btn btn-small' : 'btn btn-small btn-primary',
        'aria-label': `${label}: ${name}`,
        onclick: () => openUnit(app, def),
      },
      label,
    );
  }

  return h(
    'li',
    { class: `unit unit-${status.state}`, 'data-unit': def.id, 'data-state': status.state },
    h(
      'div',
      { class: 'unit-head' },
      h('span', { class: 'unit-icon', 'aria-hidden': 'true' }, unitIcon(def)),
      h(
        'div',
        {},
        h('h3', { class: 'unit-name' }, name),
        h('p', { class: 'hint' }, t(`unit.kind.${kind}` as const)),
      ),
    ),
    status.state === 'passed' && def.kind !== 'lesson0' && starsText(status.stars),
    status.state === 'passed' &&
      def.kind === 'lesson0' &&
      h('p', { class: 'unit-note' }, t('unit.passed')),
    footer,
  );
}

/** Home: the journey map. Stages in order; each unit shows if it is open, locked (and why) or passed. */
export function homeScreen(app: App): HTMLElement {
  const profile = app.profile;
  if (!profile) {
    // Reached without choosing a player (for example after deleting the active one).
    queueMicrotask(() => app.nav.go({ name: 'profiles' }));
    return screenContainer();
  }

  const next = nextUnit(profile.progress);
  const continueButton = next
    ? h(
        'button',
        { type: 'button', class: 'btn btn-primary', onclick: () => openUnit(app, next) },
        t('home.continue', { unit: unitName(next.id) }),
      )
    : h('p', { class: 'lead' }, t('home.allDone'));

  const stages = STAGES.map((stage) =>
    h(
      'section',
      { class: 'stage', 'aria-labelledby': `stage-${stage}` },
      h('h2', { class: 'subtitle', id: `stage-${stage}` }, t(`stage.${stage}.name` as const)),
      h(
        'ul',
        { class: 'unit-grid' },
        ...unitsOfStage(stage).map((def) => unitTile(app, def, profile)),
      ),
    ),
  );

  return screenContainer(
    h('div', { class: 'screen-wide-marker' }),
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
    h('div', { class: 'actions' }, continueButton),
    ...stages,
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

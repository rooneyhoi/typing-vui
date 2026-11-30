import type { UnitDef } from '../data/curriculum';
import type { App } from './app';

/** Opens the screen for a unit: a lesson, hand placement, or a rain game. */
export function openUnit(app: App, def: UnitDef): void {
  switch (def.kind) {
    case 'lesson0':
    case 'lesson':
      app.nav.go({ name: 'lesson', id: def.id });
      return;
    case 'game':
    case 'boss':
      if (def.playable) app.nav.go({ name: 'game', id: def.id });
      return;
  }
}

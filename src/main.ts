import './styles/fonts.css';
import './styles/tokens.css';
import './styles/main.css';

import { App } from './app/app';
import { ScreenManager } from './app/screen-manager';
import { backupScreen } from './app/screens/backup';
import { createScreen } from './app/screens/create';
import { gameScreen } from './app/screens/game';
import { homeScreen } from './app/screens/home';
import { lessonScreen } from './app/screens/lesson';
import { lesson0Screen } from './app/screens/lesson0';
import { profilesScreen } from './app/screens/profiles';
import { detectLang, setLang, t } from './i18n';
import { randomId } from './storage/id';
import { openStorage } from './storage/storage';

/** Boot: open storage (localStorage or memory), pick the language, show the profile list. */
function start(): void {
  const root = document.getElementById('app');
  if (!root) throw new Error('#app is missing from index.html');

  const storage = openStorage(
    {
      now: () => new Date().toISOString(),
      newId: randomId,
      fallbackName: () => t('profile.fallbackName'),
    },
    () => window.localStorage,
  );

  setLang(storage.getGlobalSettings().lang ?? detectLang(navigator.language));

  // Ask the browser not to evict our data when space runs low. Optional, so ignore any failure.
  try {
    void navigator.storage?.persist?.().catch(() => undefined);
  } catch {
    /* not available on this origin */
  }

  const app = new App(storage);
  app.nav = new ScreenManager(root, app, {
    profiles: profilesScreen,
    create: createScreen,
    home: homeScreen,
    backup: backupScreen,
    game: gameScreen,
    lesson: (a, route) => (route.id === 'L0' ? lesson0Screen(a, route) : lessonScreen(a, route)),
  });
  app.nav.go({ name: 'profiles' });
  app.announce(storage.takeIssues());
}

start();

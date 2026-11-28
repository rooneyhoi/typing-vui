import { SCHEMA_VERSION, type Lang, type Profile } from '../storage/schema';
import type { AppStorage, SaveResult, StorageIssue } from '../storage/storage';
import { getLang, setLang, t } from '../i18n';
import { showToast } from './components/toast';
import type { ScreenManager } from './screen-manager';

/** Shared state and services for the screens: storage, the active profile, language, messages. */
export class App {
  /** Set by main.ts right after construction. */
  nav!: ScreenManager;
  profile: Profile | null = null;

  constructor(readonly storage: AppStorage) {}

  now(): Date {
    return new Date();
  }

  /** Shows a toast if a storage write failed; returns whether it worked. */
  report(result: SaveResult): boolean {
    if (result.ok) return true;
    showToast(t(`save.failed.${result.reason}` as const), 'warn', {
      label: t('save.failed.action'),
      run: () => this.nav.go({ name: 'backup', back: this.profile ? 'home' : 'profiles' }),
    });
    return false;
  }

  /** Turns start-up findings from storage into friendly messages. */
  announce(issues: readonly StorageIssue[]): void {
    for (const issue of issues) {
      switch (issue.kind) {
        case 'index-corrupt':
          showToast(t('issue.indexCorrupt'), 'warn');
          break;
        case 'profile-corrupt':
          showToast(t('issue.profileCorrupt'), 'warn');
          break;
        case 'profile-recovered':
          showToast(t('issue.profileRecovered', { name: issue.name }));
          break;
        case 'profile-newer':
          showToast(t('issue.profileNewer'), 'warn');
          break;
      }
    }
  }

  /** Switches the interface language at once and remembers it (globally and in the profile). */
  setLanguage(lang: Lang): void {
    setLang(lang);
    this.report(this.storage.setGlobalSettings({ schemaVersion: SCHEMA_VERSION, lang }));
    if (this.profile && this.profile.settings.lang !== lang) {
      this.profile.settings.lang = lang;
      this.report(this.storage.saveProfile(this.profile));
    }
    this.nav.rerender({ keepFocus: '[data-lang-toggle]' });
  }

  /** Makes a profile the active one and adopts its language. */
  enterProfile(id: string): boolean {
    const profile = this.storage.getProfile(id);
    if (!profile) {
      showToast(t('issue.profileCorrupt'), 'warn');
      return false;
    }
    this.report(this.storage.setActiveProfileId(id));
    this.profile = profile;
    if (profile.settings.lang !== getLang()) {
      setLang(profile.settings.lang);
      this.report(
        this.storage.setGlobalSettings({
          schemaVersion: SCHEMA_VERSION,
          lang: profile.settings.lang,
        }),
      );
    }
    return true;
  }

  /** Re-reads the active profile from storage (after an import or an export stamp). */
  refreshProfile(): void {
    if (!this.profile) return;
    this.profile = this.storage.getProfile(this.profile.id);
  }
}

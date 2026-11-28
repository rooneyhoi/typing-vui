import type { App } from './app';
import { localDateString } from './dates';
import { downloadText } from './download';
import {
  buildExport,
  exportFileName,
  markExported,
  serializeExport,
} from '../storage/export-import';
import type { Profile } from '../storage/schema';

/**
 * Downloads the given profiles as one JSON file, then stamps each profile with the backup time
 * (home screen "Last backup", reminder rules in M4). Returns the file name, or null if there was
 * nothing to export.
 */
export function exportProfiles(app: App, ids: readonly string[]): string | null {
  const profiles: Profile[] = [];
  for (const id of ids) {
    const profile = app.storage.getProfile(id);
    if (profile) profiles.push(profile);
  }
  const first = profiles[0];
  if (!first) return null;

  const now = app.now();
  const nowIso = now.toISOString();
  const fileName = exportFileName(profiles.length === 1 ? first.name : 'all', localDateString(now));
  downloadText(fileName, serializeExport(buildExport(profiles, nowIso)));

  // Stamp after building the file: the file describes the state before this backup.
  for (const profile of profiles) {
    markExported(profile, nowIso);
    app.report(app.storage.saveProfile(profile));
  }
  app.refreshProfile();
  return fileName;
}

/**
 * English strings. This file is the source of truth for the MessageKey type: vi.ts must define
 * exactly the same keys (checked by TypeScript and by `npm run check:i18n`).
 * Keys ending in .one / .other are plural forms, used through tp() in index.ts.
 */
export const en = {
  'app.title': 'Typing Fun Game',

  'common.back': 'Back',
  'common.cancel': 'Cancel',
  'common.close': 'Close',
  'common.continue': 'Continue',

  'lang.label': 'Language',
  'lang.en': 'English',
  'lang.vi': 'Tiếng Việt',

  'profile.fallbackName': 'Player',

  'banner.memory':
    'Your progress is only kept until you close this tab. Save a backup file so you do not lose it.',
  'banner.memory.action': 'Back up now',

  'issue.indexCorrupt':
    'The list of players was damaged. We rebuilt it. A copy of the damaged data was kept safe.',
  'issue.profileCorrupt':
    'One player could not be read and was set aside safely. The other players are fine.',
  'issue.profileRecovered': 'Found a lost player and brought them back: {name}.',
  'issue.profileNewer':
    'One player was saved by a newer version of this game. Please update the game to open them.',

  'save.failed.quota':
    'There is no more room to save in this browser. Please save a backup file now.',
  'save.failed.blocked': 'This browser does not let the game save. Please save a backup file.',
  'save.failed.unknown': 'Saving did not work. Please save a backup file.',
  'save.failed.action': 'Back up',

  'profiles.title': 'Who is playing?',
  'profiles.empty': 'No players yet. Make one to start!',
  'profiles.new': 'New player',
  'profiles.restore': 'Restore from a backup file',
  'profiles.rename': 'Rename {name}',
  'profiles.delete': 'Delete {name}',
  'profiles.play': 'Play as {name}',
  'profiles.softLimit': 'There are already {n} players on this computer. That is plenty!',

  'create.title': 'Make a new player',
  'create.nameLabel': 'Nickname',
  'create.nameHint': '2 to 16 letters. Please do not use your real name.',
  'create.random': 'Random name',
  'create.avatarLabel': 'Pick a friend',
  'create.submit': 'Start',
  'create.errorName': 'The nickname needs 2 to 16 characters.',
  'create.errorSave': 'Could not save the new player.',

  'rename.title': 'Change nickname',
  'rename.submit': 'Save',

  'delete.title': 'Delete {name}?',
  'delete.step1':
    'This removes everything {name} has done on this computer. Save a backup first, so you can bring it back later.',
  'delete.exportFirst': 'Save a backup first',
  'delete.next': 'I still want to delete',
  'delete.step2': 'Are you really sure? Deleting {name} cannot be undone.',
  'delete.confirm': 'Yes, delete',

  'avatar.owl': 'Owl',
  'avatar.fox': 'Fox',
  'avatar.cat': 'Cat',
  'avatar.dog': 'Dog',
  'avatar.panda': 'Panda',
  'avatar.rabbit': 'Rabbit',
  'avatar.penguin': 'Penguin',
  'avatar.tiger': 'Tiger',
  'avatar.koala': 'Koala',
  'avatar.frog': 'Frog',
  'avatar.lion': 'Lion',
  'avatar.bear': 'Bear',

  'nick.swift': 'Swift',
  'nick.brave': 'Brave',
  'nick.happy': 'Happy',
  'nick.clever': 'Clever',
  'nick.lucky': 'Lucky',
  'nick.sunny': 'Sunny',
  'nick.speedy': 'Speedy',
  'nick.cheerful': 'Cheerful',

  'home.greeting': 'Hi, {name}!',
  'home.empty': 'The journey map is coming soon. Your player is ready!',
  'home.switch': 'Switch player',
  'home.backup': 'Backup',
  'home.lastBackup.never': 'Last backup: never',
  'home.lastBackup.today': 'Last backup: today',
  'home.lastBackup.days.one': 'Last backup: {n} day ago',
  'home.lastBackup.days.other': 'Last backup: {n} days ago',

  'backup.title': 'Backup and restore',
  'backup.explain':
    'Your progress is saved in this browser on this computer. Download a file now and then, so nothing is lost if browsing data is cleared or you change computers.',
  'backup.exportOne': 'Save {name}',
  'backup.exportAll': 'Save all players',
  'backup.exportNone': 'There are no players to save yet.',
  'backup.exported': 'Saved: {file}',
  'backup.restoreTitle': 'Restore from a file',
  'backup.restoreHint': 'Choose a backup file ending in .json.',
  'backup.restoreButton': 'Choose a file',
  'backup.back': 'Back',

  'import.error.too-large':
    'That file is too big (the limit is 5 MB). It is probably not a backup.',
  'import.error.not-json': 'That file could not be read. Is it really a backup file?',
  'import.error.wrong-app': 'That file is not a backup from this game.',
  'import.error.wrong-format': 'That file is from this game but is not a player backup.',
  'import.error.bad-version': 'That backup file looks damaged (no version number).',
  'import.error.newer-version':
    'That backup was made by a newer version of the game. Please update the game first.',
  'import.error.no-profiles': 'There is no player we can read in that file.',
  'import.error.read': 'The file could not be opened.',
  'import.nothingChanged': 'Nothing was changed.',
  'import.title': 'Check before restoring',
  'import.fileDate': 'Backup made on {date}',
  'import.checksum':
    'This file may be damaged or changed by hand. Do you still want to restore it?',
  'import.skipped.one': '{n} entry in the file could not be read and was skipped.',
  'import.skipped.other': '{n} entries in the file could not be read and were skipped.',
  'import.repaired.one': '{n} odd value was fixed while reading.',
  'import.repaired.other': '{n} odd values were fixed while reading.',
  'import.isNew': 'New player on this computer',
  'import.exists': 'This player is already here. What should we do?',
  'import.merge': 'Merge (keep the best of both)',
  'import.replace': 'Replace (use only the file)',
  'import.streak': 'Streak: {n}',
  'import.units.one': '{n} level passed',
  'import.units.other': '{n} levels passed',
  'import.badges.one': '{n} badge',
  'import.badges.other': '{n} badges',
  'import.confirm': 'Restore',
  'import.confirmAnyway': 'Restore anyway',
  'import.done.one': 'Restored {n} player.',
  'import.done.other': 'Restored {n} players.',
  'import.failed': 'Could not save {name}. Nothing else was lost.',
} as const;

export type MessageKey = keyof typeof en;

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
  'home.switch': 'Switch player',
  'home.backup': 'Backup',
  'home.lastBackup.never': 'Last backup: never',
  'home.lastBackup.today': 'Last backup: today',
  'home.lastBackup.days.one': 'Last backup: {n} day ago',
  'home.lastBackup.days.other': 'Last backup: {n} days ago',

  'stage.0.name': 'Getting started',
  'stage.1.name': 'The home row',

  'unit.L0.name': 'Hand placement',
  'unit.L1.1.name': 'Index fingers',
  'unit.L1.2.name': 'Middle fingers',
  'unit.L1.3.name': 'Ring fingers',
  'unit.L1.4.name': 'Pinkies',
  'unit.L1.5.name': 'Reach to G and H',
  'unit.L1.6.name': 'Home row review',
  'unit.L1.7.name': 'Home row words',
  'unit.G1.1.name': 'Rain: four keys',
  'unit.G1.2.name': 'Rain: the home row',
  'unit.G1.3.name': 'Fire: short words',
  'unit.B1.name': 'Storm: the home row',

  'unit.L1.1.tip': 'Your index fingers rest on F and J. Feel the little bumps!',
  'unit.L1.2.tip':
    'Keep your other fingers resting on the home row. Reach D and K with your middle fingers.',
  'unit.L1.3.tip': 'Your ring fingers type S and L. Lift only the finger you need.',
  'unit.L1.4.tip':
    'Your pinkies type A and the semicolon (;). The right pinky reaches the semicolon.',
  'unit.L1.5.tip': 'Stretch an index finger sideways to G or H, then bring it back to F or J.',
  'unit.L1.6.tip': 'The whole home row together. Keep your fingers resting on their own keys.',
  'unit.L1.7.tip': 'Real words now! The same keys, one word at a time.',

  'unit.kind.lesson': 'Lesson',
  'unit.kind.game': 'Game',
  'unit.kind.boss': 'Storm',
  'unit.start': 'Start',
  'unit.again': 'Play again',
  'unit.soon': 'Coming soon',
  'unit.locked': 'Locked',
  'unit.passed': 'Passed',
  'unit.stars': '{n} of 3 stars',
  'lock.lesson0': 'Finish "{units}" first.',
  'lock.lesson': 'Pass {units} with 90% accuracy or more first.',
  'lock.game': 'Pass {units} first.',
  'lock.boss': 'Pass {units} first.',

  'home.continue': 'Continue: {unit}',
  'home.allDone': 'You have finished everything that is ready. More is coming soon!',

  'lesson.intro.newKeys': 'New keys',
  'lesson.intro.focusKeys': 'Keys to practise',
  'lesson.intro.goal':
    'Three short exercises. You pass with {pct}% accuracy or more. Go slowly: accuracy comes first!',
  'lesson.intro.start': 'Start',
  'lesson.intro.pressKey': 'Press Enter or Space to start',
  'lesson.hud.accuracy': 'Accuracy',
  'lesson.hud.wpm': 'Words/min',
  'lesson.hud.drill': 'Exercise {n} of {total}',
  'lesson.typingArea': 'Typing exercise',
  'lesson.drillDone': 'Well done!',
  'lesson.leave': 'Leave (Esc)',
  'lesson.leave.title': 'Leave this lesson?',
  'lesson.leave.body':
    'You can start it again any time. What you typed so far still counts for your practice time.',
  'lesson.leave.keep': 'Keep going',
  'lesson.leave.confirm': 'Leave lesson',

  'result.passed.title': 'Lesson complete!',
  'result.retry.title': 'So close!',
  'result.passed.note': 'You passed with {pct}% accuracy.',
  'result.retry.note':
    'You need {goal}% accuracy to pass and you got {pct}%. You can do it, take your time!',
  'result.praise.1': 'Nice work!',
  'result.praise.2': 'Great typing!',
  'result.praise.3': 'Perfect fingers!',
  'result.accuracy': 'Accuracy',
  'result.speed': 'Speed',
  'result.wpm': '{n} words/min',
  'result.score': 'Points',
  'result.worstKeys': 'Keys to practise',
  'result.noMistakes': 'No mistakes at all!',
  'result.tryAgain': 'Try again',
  'result.next': 'Next: {unit}',
  'result.map': 'Back to the map',

  'ime.warning': 'Please switch your keyboard to English (EN) to play.',
  'caps.warning': 'Caps Lock is on. Press the Caps Lock key to turn it off.',

  'finger.L-pinky': 'left pinky',
  'finger.L-ring': 'left ring finger',
  'finger.L-middle': 'left middle finger',
  'finger.L-index': 'left index finger',
  'finger.R-index': 'right index finger',
  'finger.R-middle': 'right middle finger',
  'finger.R-ring': 'right ring finger',
  'finger.R-pinky': 'right pinky',
  'finger.thumb': 'thumb',
  'finger.abbr.L-pinky': 'L5',
  'finger.abbr.L-ring': 'L4',
  'finger.abbr.L-middle': 'L3',
  'finger.abbr.L-index': 'L2',
  'finger.abbr.R-index': 'R2',
  'finger.abbr.R-middle': 'R3',
  'finger.abbr.R-ring': 'R4',
  'finger.abbr.R-pinky': 'R5',
  'finger.abbr.thumb': '1',
  'hand.diagram': 'Your hands. The finger to use is highlighted.',
  'hand.use': 'Use your {finger}',
  'keyboard.label': 'On-screen keyboard',

  'lesson0.step': 'Step {n} of {total}',
  'lesson0.s1.title': 'Sit comfortably',
  'lesson0.s1.tip1': 'Sit up straight with your feet flat on the floor.',
  'lesson0.s1.tip2': 'Bend your elbows like the letter L and keep your wrists straight.',
  'lesson0.s1.tip3': 'Look at the screen, not at your hands.',
  'lesson0.s1.alt':
    'Drawing of a person sitting straight at a desk, elbows bent and wrists straight',
  'lesson0.s2.title': 'Find the bumps',
  'lesson0.s2.text':
    'Put your index fingers on the keys with a little bump: F on the left and J on the right. Now press F, then J.',
  'lesson0.s3.title': 'The home row',
  'lesson0.s3.text':
    'Rest your eight fingers on A S D F and J K L ; and press each key as it lights up.',
  'lesson0.s4.title': 'Thumbs',
  'lesson0.s4.text': 'Rest both thumbs on the space bar and press it.',
  'lesson0.done.title': 'You are ready!',
  'lesson0.done.text':
    'Your hands know their home now. Whenever you feel lost, come back to these keys.',
  'lesson0.next': 'Next',
  'lesson0.press': 'Press {key}',
  'lesson0.good': 'Good!',
  'lesson0.wrong': 'Almost! Look for {key}.',
  'lesson0.start1': 'Start lesson 1',
  'lesson0.replay': 'Do it again',
  'lesson0.map': 'Back to the map',
  'key.space': 'the space bar',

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

  'unit.G1.1.tip':
    'Only four keys this time: F, J, D and K. Look at the drop, find the key with your fingers, press!',
  'unit.G1.2.tip':
    'The whole home row falls from the sky. Keep your fingers resting on their keys.',
  'unit.G1.3.tip':
    'Fireballs with whole words fall now. Type each word from its first letter to its last.',
  'unit.B1.tip':
    'A storm! Keys and words fall together and the storm never slows down, so everyone gets the same test. Stay calm and keep your fingers home.',

  'game.intro.how.rain':
    'Type the letter on each raindrop before it reaches the water. Every drop you pop pushes the water back down!',
  'game.intro.how.fire':
    'Type each word on a falling fireball before it hits the ground. Every word you finish puts out some of the fire!',
  'game.intro.keys': 'Keys in this game',
  'game.intro.goal.rain':
    'Pop all {n} drops and get at least {pct}% of your letters right. Accuracy comes first, speed second.',
  'game.intro.goal.fire':
    'Stop all {n} fireballs and get at least {pct}% of your letters right. Accuracy comes first, speed second.',
  'game.intro.how.storm':
    'A thunderstorm! Keys and whole words fall together. Type each one before it reaches the water, and every one you finish pushes the water back down.',
  'game.intro.goal.storm':
    'Stop all {n} drops and get at least {pct}% of your letters right. The storm never slows down for anyone, so take a breath and keep your fingers home.',
  'game.intro.surge':
    'Careful: after {pct}% of the way, everything speeds up and twice as many drops fall. Stay calm and keep your fingers home!',
  'game.surge': 'Faster!',
  'game.intro.assist': 'Easier mode: the drops fall more slowly',
  'game.intro.assistNote':
    'It never takes stars away. You can switch it on or off whenever you like.',
  'game.intro.start': 'Start',
  'game.intro.pressKey': 'Press Enter or Space to start',
  'game.canvas.rain':
    'The rain game. Letters fall inside raindrops: type them before they reach the water.',
  'game.canvas.fire':
    'The fire game. Words fall inside fireballs: type them before they hit the ground.',
  'game.canvas.storm':
    'The storm. Keys and words fall inside raindrops: type them before they reach the water.',
  'game.hud.score': 'Score',
  'game.hud.combo': 'Combo',
  'game.hud.accuracy': 'Accuracy',
  'game.hud.water': 'Water',
  'game.hud.fire': 'Fire',
  'game.hud.drops': 'Drops',
  'game.hud.pause': 'Pause (Esc)',
  'game.go': 'Go!',

  'game.pause.title': 'Paused',
  'game.pause.body': 'Take a breath. After you continue there is a 3 second countdown.',
  'game.pause.resume': 'Continue',
  'game.pause.restart': 'Start over',
  'game.pause.map': 'Back to the map',

  'game.won.title': 'The house is safe!',
  'game.won.note.rain': 'Every drop is gone and the house stayed dry enough.',
  'game.won.note.fire': 'Every fireball is out and the house is safe.',
  'game.won.note.storm': 'You weathered the storm and the house is safe. The home row is yours!',
  'game.failed.title': 'So close!',
  'game.failed.note':
    'You got all the way through, but this game needs {goal}% accuracy and you had {pct}%. Try again, a little more carefully!',
  'game.flooded.title': 'Splash! The house got wet.',
  'game.flooded.note':
    'But you kept the house safe for {time}. That is a good start. Let us try again!',
  'game.burned.title': 'Oh no! The house caught fire.',
  'game.burned.note':
    'But you kept the house safe for {time}. That is a good start. Let us try again!',
  'game.record': 'New record!',
  'game.stat.combo': 'Best combo',
  'game.stat.water': 'Highest water',
  'game.stat.fire': 'Highest fire',
  'game.stat.scorePct': 'Of the best score',
  'game.lightning': 'Lightning fingers! You are in the top 5% of scores.',
  'game.again': 'Play again',
  'game.again.key': 'Press Enter to play again',
  'game.assist.suggest':
    'That one was tricky twice in a row. Want to try easier mode? Everything falls more slowly and you keep all your stars.',
  'game.assist.on': 'Turn on easier mode',
  'game.assist.done': 'Easier mode is on. Press "Play again"!',

  'time.minSec': '{m} min {s} s',
  'time.sec': '{s} s',
} as const;

export type MessageKey = keyof typeof en;

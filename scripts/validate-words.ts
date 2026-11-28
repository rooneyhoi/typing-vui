/**
 * npm run validate:words  (LEVELS.md section 11)
 *
 * Checks every shipped word list. Today there is one list (home-row words, M1). Milestone M3 adds
 * WORDS_3/4/5/NAMES, the blocklist and the owner's hand review; this script already has the shape
 * for them: add an entry to LISTS and, in M3, the blocklist check below.
 *
 * Rules checked now: lower-case ASCII, no duplicates, length, every character exists on the
 * keyboard, only the allowed letters, and a minimum number of words.
 * NOT checked yet (M3): the content blocklist and the owner's approval. The script says so.
 */
import { QWERTY_US } from '../src/data/keyboards';
import { HOME_ROW_WORDS } from '../src/data/words';

interface WordList {
  name: string;
  words: readonly string[];
  /** Letters the words may use (rule 8), or null for no limit. */
  allowedLetters: string | null;
  minLength: number;
  maxLength: number;
  minCount: number;
  /** Names list: first letter capitalised. */
  capitalised?: boolean;
}

const LISTS: readonly WordList[] = [
  {
    name: 'HOME_ROW_WORDS',
    words: HOME_ROW_WORDS,
    allowedLetters: 'asdfghjkl',
    minLength: 2,
    maxLength: 6,
    minCount: 20,
  },
];

const errors: string[] = [];

for (const list of LISTS) {
  const seen = new Set<string>();
  for (const word of list.words) {
    const where = `${list.name}: "${word}"`;
    const pattern = list.capitalised ? /^[A-Z][a-z]*$/ : /^[a-z]+$/;
    if (!pattern.test(word))
      errors.push(
        `${where} is not ${list.capitalised ? 'Capitalised' : 'lower-case'} ASCII letters`,
      );
    if (seen.has(word)) errors.push(`${where} appears twice`);
    seen.add(word);
    if (word.length < list.minLength || word.length > list.maxLength) {
      errors.push(
        `${where} has ${word.length} letters (allowed ${list.minLength}-${list.maxLength})`,
      );
    }
    for (const ch of word) {
      if (!QWERTY_US.charToKey[ch]) errors.push(`${where}: "${ch}" is not on the keyboard layout`);
      if (list.allowedLetters !== null && !list.allowedLetters.includes(ch.toLowerCase())) {
        errors.push(`${where}: "${ch}" is not an allowed letter for this list`);
      }
    }
  }
  if (list.words.length < list.minCount) {
    errors.push(`${list.name} has ${list.words.length} words, at least ${list.minCount} needed`);
  }
}

if (errors.length > 0) {
  console.error(`validate:words FAILED (${errors.length})`);
  for (const message of errors) console.error('  - ' + message);
  process.exit(1);
}

const total = LISTS.reduce((sum, l) => sum + l.words.length, 0);
console.log(`validate:words OK (${LISTS.length} list, ${total} words)`);
console.log('  not checked yet: content blocklist and owner review (milestone M3)');

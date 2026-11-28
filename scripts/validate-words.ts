/**
 * npm run validate:words
 *
 * The word lists arrive in milestone M3 (src/data/words/*.ts, rules in docs/LEVELS.md section 11).
 * Until then there is nothing to validate, and this script says so instead of failing, so that the
 * "all green" check after every milestone stays meaningful. M3 replaces this stub.
 */
import { existsSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const wordsDir = fileURLToPath(new URL('../src/data/words/', import.meta.url));
const lists = existsSync(wordsDir) ? readdirSync(wordsDir).filter((f) => f.endsWith('.ts')) : [];

if (lists.length > 0) {
  console.error(
    `validate:words FAILED: found ${lists.length} word list file(s) in src/data/words/ ` +
      'but the real validator (M3) is not implemented yet.',
  );
  process.exit(1);
}
console.log('validate:words OK (no word lists yet; the validator is built in M3)');

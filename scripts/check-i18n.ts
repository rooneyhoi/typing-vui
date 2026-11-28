/**
 * npm run check:i18n
 *  1. en.ts and vi.ts define the same keys, with the same {placeholders}, none empty.
 *  2. Every .one plural form has a matching .other.
 *  3. Nothing under src/ (except src/i18n) contains hard-coded Vietnamese, or an obvious
 *     user-facing English literal (CLAUDE.md rule 7). Add `// i18n-ignore` to a line to exempt it.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { en } from '../src/i18n/en';
import { vi } from '../src/i18n/vi';

const root = fileURLToPath(new URL('..', import.meta.url));
const errors: string[] = [];

// ---- 1 and 2: the tables ---------------------------------------------------------------------
const enTable = en as Record<string, string>;
const viTable = vi as Record<string, string>;
const placeholders = (text: string): string =>
  [...text.matchAll(/\{(\w+)\}/g)]
    .map((m) => m[1])
    .sort()
    .join(',');

for (const key of Object.keys(enTable)) {
  if (!(key in viTable)) errors.push(`vi.ts is missing key "${key}"`);
}
for (const key of Object.keys(viTable)) {
  if (!(key in enTable)) errors.push(`vi.ts has extra key "${key}" (not in en.ts)`);
}
for (const [key, text] of Object.entries(enTable)) {
  const other = viTable[key];
  if (text.trim() === '') errors.push(`en.ts: "${key}" is empty`);
  if (other === undefined) continue;
  if (other.trim() === '') errors.push(`vi.ts: "${key}" is empty`);
  if (placeholders(text) !== placeholders(other)) {
    errors.push(
      `"${key}": placeholders differ (en: {${placeholders(text)}} vi: {${placeholders(other)}})`,
    );
  }
}
for (const key of Object.keys(enTable)) {
  if (key.endsWith('.one') && !(`${key.slice(0, -4)}.other` in enTable)) {
    errors.push(`"${key}" has no .other form`);
  }
}

// ---- 3: hard-coded strings in source ----------------------------------------------------------
const VIETNAMESE = /[àáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ]/i;

// A string literal with at least two ASCII letters in a place users can see.
const LITERAL = String.raw`(['"\`])(?:(?!\1)[^\\\n]|\\.)*?[A-Za-z]{2,}(?:(?!\1)[^\\\n]|\\.)*?\1`;
const SUSPICIOUS: { name: string; pattern: RegExp }[] = [
  {
    name: 'textContent/innerText literal',
    pattern: new RegExp(String.raw`\.(?:textContent|innerText)\s*=\s*${LITERAL}`),
  },
  {
    name: 'placeholder/title/alt literal',
    pattern: new RegExp(String.raw`\b(?:placeholder|title|alt)\s*:\s*${LITERAL}`),
  },
  {
    name: 'aria-label literal',
    pattern: new RegExp(String.raw`['"]aria-(?:label|description)['"]\s*:\s*${LITERAL}`),
  },
  { name: 'toast literal', pattern: new RegExp(String.raw`showToast\(\s*${LITERAL}`) },
  {
    name: 'element text literal',
    pattern: new RegExp(String.raw`\bh\(\s*['"][a-z0-9]+['"]\s*,\s*\{[^}]*\}\s*,\s*${LITERAL}`),
  },
  {
    name: 'document.title literal',
    pattern: new RegExp(String.raw`document\.title\s*=\s*${LITERAL}`),
  },
];

function sourceFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) out.push(...sourceFiles(path));
    else if (/\.(ts|js|html)$/.test(entry)) out.push(path);
  }
  return out;
}

const i18nDir = join(root, 'src', 'i18n') + sep;
for (const file of sourceFiles(join(root, 'src'))) {
  if (file.startsWith(i18nDir)) continue;
  const rel = relative(root, file).split(sep).join('/');
  const lines = readFileSync(file, 'utf8').split('\n');
  lines.forEach((line, index) => {
    if (line.includes('i18n-ignore')) return;
    if (VIETNAMESE.test(line)) errors.push(`${rel}:${index + 1}: Vietnamese text outside src/i18n`);
    // Code inside ${...} of a template literal is not text a user can read.
    const visible = line.replace(/\$\{[^}]*\}/g, '');
    for (const { name, pattern } of SUSPICIOUS) {
      if (pattern.test(visible)) errors.push(`${rel}:${index + 1}: ${name}: ${line.trim()}`);
    }
  });
}

if (errors.length > 0) {
  console.error(`check:i18n FAILED (${errors.length})`);
  for (const message of errors) console.error('  - ' + message);
  process.exit(1);
}
console.log(`check:i18n OK (${Object.keys(enTable).length} keys, en and vi match)`);

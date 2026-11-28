import { LESSON } from '../data/constants';
import type { DrillKind } from '../data/curriculum';
import { DRILL_WORDS } from '../data/words';
import { pick, randInt, type Rng } from './prng';

/**
 * Practice text generator (GAME_RULES.md section 15). Pure and seeded: the same seed and spec give
 * the same text. Text is tokens separated by exactly one space, never starting or ending with one,
 * and exactly `length` characters long.
 */
export interface DrillSpec {
  kind: DrillKind;
  /** Keys the drill is about (a lesson's new keys, or the reviewed keys). */
  focusKeys: readonly string[];
  /** Keys learned earlier; allowed but not the point. */
  knownKeys: readonly string[];
  length: number;
  /** Words for kind C. Defaults to the shipped lists. */
  words?: readonly string[];
}

export interface Drill {
  text: string;
  /** The kind actually produced (a kind C request can fall back to B). */
  kind: DrillKind;
  requestedKind: DrillKind;
  fallback: boolean;
}

/** Whole-text retries before settling for a deterministic fallback. */
const MAX_ATTEMPTS = 80;
/** Rules for kind B tokens (GAME_RULES.md section 15). */
const B_MAX_USES = 3;
const B_MAX_RUN = 2;
const B_FOCUS_SHARE = 0.6;
const C_MAX_USES = 2;
const C_PREFER_FOCUS = 0.7;

/**
 * Joins tokens and cuts to exactly `length`. If the cut lands right after a space, the space is
 * dropped and the next character takes its place, so the text never ends in a space.
 */
function fit(tokens: readonly string[], length: number): string {
  const full = tokens.join(' ');
  if (full.length <= length) throw new Error('fit: not enough tokens');
  const cut = full.slice(0, length);
  return cut.endsWith(' ') ? full.slice(0, length - 1) + full.charAt(length) : cut;
}

/** Keeps adding tokens until there is more than `length` characters, then fits. */
function build(makeToken: () => string, length: number): { text: string; tokens: string[] } {
  const tokens: string[] = [];
  let size = -1; // joining n tokens costs (n - 1) spaces
  while (size <= length) {
    const token = makeToken();
    tokens.push(token);
    size += token.length + 1;
  }
  const text = fit(tokens, length);
  return { text, tokens: text.split(' ') };
}

function count(text: string, ch: string): number {
  let n = 0;
  for (const c of text) if (c === ch) n++;
  return n;
}

function exclude(keys: readonly string[], not: readonly string[]): string[] {
  return keys.filter((k) => !not.includes(k));
}

// ---- kind A: only the new keys -----------------------------------------------------------------

function tokenA(rng: Rng, keys: readonly string[]): string {
  const style = randInt(rng, 3); // 0 repeat, 1 alternate, 2 mirror
  const a = pick(rng, keys);
  const others = keys.filter((k) => k !== a);
  if (style === 0 || others.length === 0) return a.repeat(3 + randInt(rng, 2));
  const b = pick(rng, others);
  if (style === 1) return randInt(rng, 2) === 0 ? a + b + a + b : a + b + a;
  return a + b + b + a;
}

function generateA(rng: Rng, spec: DrillSpec): string {
  const keys = spec.focusKeys;
  const ok = (text: string): boolean =>
    keys.every((k) => count(text, k) >= LESSON.minFocusRepeatsA);
  for (let i = 0; i < MAX_ATTEMPTS; i++) {
    const { text } = build(() => tokenA(rng, keys), spec.length);
    if (ok(text)) return text;
  }
  // Deterministic fallback: take turns, three of each key per token. Meets the "6 times" rule for
  // up to three keys in 24 characters.
  let i = 0;
  return build(() => (keys[i++ % keys.length] as string).repeat(3), spec.length).text;
}

// ---- kind B: new keys mixed with learned keys --------------------------------------------------

function tokenB(rng: Rng, focus: readonly string[], known: readonly string[]): string {
  const len = 2 + randInt(rng, 3);
  const chars: string[] = [];
  for (let i = 0; i < len; i++) {
    const useFocus = known.length === 0 || rng() < B_FOCUS_SHARE;
    chars.push(pick(rng, useFocus ? focus : known));
  }
  if (!chars.some((c) => focus.includes(c))) chars[randInt(rng, len)] = pick(rng, focus);
  return chars.join('');
}

function validB(tokens: readonly string[]): boolean {
  const uses = new Map<string, number>();
  let run = 0;
  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i] as string;
    const n = (uses.get(token) ?? 0) + 1;
    uses.set(token, n);
    run = i > 0 && tokens[i - 1] === token ? run + 1 : 1;
    if (run > B_MAX_RUN || n > B_MAX_USES) return false;
  }
  return true;
}

function generateB(rng: Rng, spec: DrillSpec): string {
  const focus = spec.focusKeys;
  const known = exclude(spec.knownKeys, focus);
  let last = '';
  for (let i = 0; i < MAX_ATTEMPTS; i++) {
    const made: string[] = [];
    const result = build(() => {
      // Avoid obvious repeats while drawing; validB checks the final text, including the cut token.
      let token = tokenB(rng, focus, known);
      for (let tries = 0; tries < 12; tries++) {
        const uses = made.filter((t) => t === token).length;
        const run = made.length >= B_MAX_RUN && made.slice(-B_MAX_RUN).every((t) => t === token);
        if (uses < B_MAX_USES && !run) break;
        token = tokenB(rng, focus, known);
      }
      made.push(token);
      return token;
    }, spec.length);
    last = result.text;
    if (validB(result.tokens) && focus.every((k) => last.includes(k))) return last;
  }
  return last;
}

// ---- kind C: real words ------------------------------------------------------------------------

function wordsFor(spec: DrillSpec): string[] {
  const allowed = new Set([...spec.focusKeys, ...spec.knownKeys]);
  const pool = spec.words ?? DRILL_WORDS;
  return pool.filter((w) => w.length > 0 && [...w].every((c) => allowed.has(c)));
}

/** A lesson about a few keys must show every one of them; a review of many keys cannot. */
const C_COVER_AT_MOST = 3;

function generateC(rng: Rng, spec: DrillSpec, candidates: readonly string[]): string | null {
  const mustCover = spec.focusKeys.length <= C_COVER_AT_MOST ? spec.focusKeys : [];
  const preferred = candidates.filter((w) => [...w].some((c) => spec.focusKeys.includes(c)));
  for (let i = 0; i < MAX_ATTEMPTS; i++) {
    const made: string[] = [];
    const { text } = build(() => {
      let word = '';
      for (let tries = 0; tries < 20; tries++) {
        const fromPreferred = preferred.length > 0 && rng() < C_PREFER_FOCUS;
        word = pick(rng, fromPreferred ? preferred : candidates);
        const uses = made.filter((w) => w === word).length;
        if (word !== made[made.length - 1] && uses < C_MAX_USES) break;
      }
      made.push(word);
      return word;
    }, spec.length);
    if (mustCover.every((k) => text.includes(k))) return text;
  }
  return null;
}

export function generateDrill(rng: Rng, spec: DrillSpec): Drill {
  if (spec.focusKeys.length === 0) throw new Error('generateDrill: focusKeys is empty');
  if (spec.kind === 'A') {
    return { text: generateA(rng, spec), kind: 'A', requestedKind: 'A', fallback: false };
  }
  if (spec.kind === 'C') {
    const candidates = wordsFor(spec);
    const text = candidates.length >= LESSON.minWordsForC ? generateC(rng, spec, candidates) : null;
    if (text !== null) return { text, kind: 'C', requestedKind: 'C', fallback: false };
    return { text: generateB(rng, spec), kind: 'B', requestedKind: 'C', fallback: true };
  }
  return { text: generateB(rng, spec), kind: 'B', requestedKind: 'B', fallback: false };
}

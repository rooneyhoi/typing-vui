import { en, type MessageKey } from './en';
import { vi } from './vi';
import type { Lang } from '../storage/schema';

export type { MessageKey };

type PluralBase<K extends string> = K extends `${infer Base}.one`
  ? `${Base}.other` extends MessageKey
    ? Base
    : never
  : never;

/** Keys that have both a `.one` and a `.other` form, written without the suffix. */
export type PluralKey = PluralBase<MessageKey>;

export type Params = Record<string, string | number>;

const tables: Record<Lang, Record<MessageKey, string>> = { en, vi };

let current: Lang = 'en';
const listeners = new Set<(lang: Lang) => void>();

export function getLang(): Lang {
  return current;
}

/** Switches language immediately; the document `lang` attribute and title follow. */
export function setLang(lang: Lang): void {
  current = lang;
  if (typeof document !== 'undefined') {
    document.documentElement.lang = lang;
    document.title = t('app.title');
  }
  listeners.forEach((fn) => fn(lang));
}

export function onLangChange(fn: (lang: Lang) => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** Anything starting with "vi" (vi, vi-VN) selects Vietnamese; everything else English. */
export function detectLang(navigatorLanguage: string | undefined): Lang {
  return /^vi(\b|-|_)/i.test(navigatorLanguage ?? '') ? 'vi' : 'en';
}

function fill(template: string, params?: Params): string {
  if (!params) return template;
  // Function replacer: a name containing "$&" must not be interpreted as a replacement pattern.
  return template.replace(/\{(\w+)\}/g, (whole, name: string) =>
    name in params ? String(params[name]) : whole,
  );
}

export function t(key: MessageKey, params?: Params): string {
  return fill(tables[current][key], params);
}

/** A string in a specific language, whatever the interface language is (for bilingual notices). */
export function tIn(lang: Lang, key: MessageKey, params?: Params): string {
  return fill(tables[lang][key], params);
}

/** English distinguishes 1 from the rest; Vietnamese has no plural (its two forms are equal). */
export function pluralForm(lang: Lang, n: number): 'one' | 'other' {
  return lang === 'en' && n === 1 ? 'one' : 'other';
}

export function tp(base: PluralKey, n: number, params?: Params): string {
  const key = `${base}.${pluralForm(current, n)}` as MessageKey;
  return fill(tables[current][key], { n, ...params });
}

export function formatDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat(current, { dateStyle: 'medium' }).format(date);
}

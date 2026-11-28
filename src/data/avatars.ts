/**
 * The 12 built-in avatars (SPEC section 13). `glyph` is a plain emoji for now; names live in the
 * i18n table under `avatar.<id>` so they can be shown in both languages.
 */
export const AVATARS = [
  { id: 'owl', glyph: '🦉' },
  { id: 'fox', glyph: '🦊' },
  { id: 'cat', glyph: '🐱' },
  { id: 'dog', glyph: '🐶' },
  { id: 'panda', glyph: '🐼' },
  { id: 'rabbit', glyph: '🐰' },
  { id: 'penguin', glyph: '🐧' },
  { id: 'tiger', glyph: '🐯' },
  { id: 'koala', glyph: '🐨' },
  { id: 'frog', glyph: '🐸' },
  { id: 'lion', glyph: '🦁' },
  { id: 'bear', glyph: '🐻' },
] as const;

export type AvatarId = (typeof AVATARS)[number]['id'];

export const AVATAR_IDS: readonly string[] = AVATARS.map((a) => a.id);
export const DEFAULT_AVATAR_ID: AvatarId = 'owl';

export function isAvatarId(value: unknown): value is AvatarId {
  return typeof value === 'string' && AVATAR_IDS.includes(value);
}

export function avatarGlyph(id: string): string {
  return AVATARS.find((a) => a.id === id)?.glyph ?? AVATARS[0].glyph;
}

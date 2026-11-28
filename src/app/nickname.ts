import type { AvatarId } from '../data/avatars';
import { LIMITS } from '../storage/schema';
import { getLang, t, type MessageKey } from '../i18n';

const ADJECTIVES: readonly MessageKey[] = [
  'nick.swift',
  'nick.brave',
  'nick.happy',
  'nick.clever',
  'nick.lucky',
  'nick.sunny',
  'nick.speedy',
  'nick.cheerful',
];

function titleCase(text: string): string {
  return text
    .split(' ')
    .map((w) => (w === '' ? w : w.charAt(0).toUpperCase() + w.slice(1)))
    .join(' ');
}

/**
 * A friendly suggestion: adjective + animal in English, animal + adjective in Vietnamese. `random` returns [0, 1) and is passed in
 * so tests are deterministic. The result always fits the 16-character nickname limit.
 */
export function suggestNickname(avatarId: AvatarId, random: () => number): string {
  const animal = titleCase(t(`avatar.${avatarId}` as const));
  const start = Math.floor(random() * ADJECTIVES.length);
  for (let i = 0; i < ADJECTIVES.length; i++) {
    const adjective = t(ADJECTIVES[(start + i) % ADJECTIVES.length]!);
    const name = getLang() === 'vi' ? `${animal} ${adjective}` : `${adjective} ${animal}`;
    if (Array.from(name).length <= LIMITS.nameMax) return name;
  }
  return Array.from(animal).slice(0, LIMITS.nameMax).join('');
}

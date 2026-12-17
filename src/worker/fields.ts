import type { AvatarId } from '../shared/protocol';

export const VALID_AVATARS = new Set<AvatarId>(['cat', 'rabbit', 'bear', 'cloud', 'star', 'teacup']);

export function clampText(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

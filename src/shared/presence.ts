import type { PresenceState } from './protocol';

export const IDLE_PRESENCE_MS = 3 * 60 * 1000;

export interface ExplicitPresence {
  state: 'active' | 'idle';
  at: number;
}

/**
 * Honest 3-tier presence resolver so leaving a background tab open never creates
 * the painful "shows online, why aren't they responding?" illusion.
 */
export function resolvePresenceState(
  online: boolean,
  explicit: ExplicitPresence | undefined,
  lastActiveAt: number | undefined,
  lastSeenAt: number,
  now: number
): PresenceState {
  if (!online) return 'offline';
  if (explicit?.state === 'idle') return 'idle';
  if (explicit?.state === 'active') {
    return now - explicit.at <= IDLE_PRESENCE_MS ? 'active' : 'idle';
  }
  const latest = Math.max(lastActiveAt ?? 0, lastSeenAt || 0);
  return now - latest <= IDLE_PRESENCE_MS ? 'active' : 'idle';
}

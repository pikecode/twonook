import type { VaultRoomEntry } from './protocol';

export const PERSONAL_ROOM_LIMIT = 100;
export const SEAT_BATCH = 16;
export const isSession = (value?: string | null): value is `K.${string}` =>
  !!value && /^K\.[0-9a-f]{16}\.[0-9a-f]{64}$/.test(value);

export function normalizeRecovery(value: string) {
  const raw = value.replace(/[-\s]/g, '').toLowerCase();
  return /^[a-f0-9]{48}$/.test(raw) ? raw : '';
}

export function personalName(value: string) {
  const name = typeof value === 'string' ? value.normalize('NFKC').trim() : '';
  return /^[\p{L}\p{N}_-]{2,24}$/u.test(name) ? name : '';
}

export function validPassword(name: string, password: string) {
  if (typeof password !== 'string' || password.length > 256) return false;
  const chars = Array.from(password);
  const simple = password.normalize('NFKC').trim().toLowerCase();
  return (
    chars.length >= 12 &&
    chars.length <= 128 &&
    /[^\s0-9]/u.test(simple) &&
    new Set(simple).size >= 4 &&
    simple !== name.toLowerCase() &&
    !['password1234', 'password12345', 'qwerty123456', '123456abcdef'].includes(simple)
  );
}

export type DeviceSummary = {
  id: string;
  label: string;
  lastSeen: number;
  current: boolean;
  revoked: boolean;
};
export interface KeyResult {
  ok: boolean;
  error?: string;
  name?: string;
  hasRecovery?: boolean;
  recovery?: string;
  session?: string;
  ticket?: string;
  replaceDevice?: { id: string; label: string; lastSeen: number };
  count?: number;
  ids?: string[];
  removed?: string[];
  devices?: DeviceSummary[];
  passkeys?: { id: string; createdAt: number }[];
  rooms?: VaultRoomEntry[];
  failed?: string[];
  conflicts?: string[];
  pending?: number;
}

// A missing index is an incomplete response, never proof that a nook is absent.
export function personalSeatStatus(data: KeyResult, roomId: string): import('./protocol').VaultSeatStatus {
  if (data.conflicts?.includes(roomId)) return 'conflict';
  if (data.failed?.includes(roomId)) return 'unchecked';
  if (!Array.isArray(data.ids)) return 'unchecked';
  if (!data.ids.includes(roomId)) return 'missing';
  return data.rooms?.some((r) => r.roomId === roomId && r.seatToken) ? 'verified' : 'unchecked';
}

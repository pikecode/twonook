import { SEAT_BATCH, type KeyResult } from '@shared/personalKey';
import type { VaultRoomEntry } from '@shared/protocol';
import {
  applyVaultEntriesLocally,
  clearRoomProfile,
  clearVaultCode,
  collectLocalVaultEntries,
  loadRoomProfile,
  loadVaultCode,
  pendingSeatKey,
  removeRecentRoom,
  saveVaultCode,
} from './storage';

export async function keyRequest<T extends object = object>(action: string, payload: object = {}) {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 22000);
  try {
    const response = await fetch('/api/key/' + action, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    const result = (await response.json()) as KeyResult & T;
    if (!response.ok || !result.ok) throw new Error(result.error || 'RETRY');
    return result;
  } finally {
    window.clearTimeout(timer);
  }
}

type Mode = {
  check?: string;
  importAll?: boolean;
  eligible?: string[];
  restore?: boolean;
  roomId?: string;
  remove?: string;
  refresh?: boolean;
};
const cacheKey = (session: string) => 'twonook:linked:' + session.split('.')[1];
export function linkedSeats(session: string): string[] {
  try {
    return JSON.parse(localStorage.getItem(cacheKey(session)) || '[]');
  } catch {
    return [];
  }
}
export function exitPersonal(session: string) {
  if (loadVaultCode() !== session) return;
  clearVaultCode();
  for (const roomId of linkedSeats(session)) {
    clearRoomProfile(roomId);
    removeRecentRoom(roomId);
    localStorage.removeItem(pendingSeatKey(session, roomId));
  }
  localStorage.removeItem(cacheKey(session));
  window.dispatchEvent(new CustomEvent('twonook:vault-updated'));
}
export function bindPersonal(session: string, before: string | null) {
  if (loadVaultCode() !== before) throw new Error('CHANGED');
  saveVaultCode(session);
  if (loadVaultCode() !== session) throw new Error('LOCAL_STORAGE');
  window.dispatchEvent(new CustomEvent('twonook:vault-updated'));
}

// Do not let a late background pull replace a seat renewed by a foreground action.
let chain: Promise<unknown> = Promise.resolve();
export function syncPersonal(session: string, mode: Mode = {}) {
  const work = chain.then(() => syncBatch(session, mode));
  chain = work.catch(() => {});
  return work;
}

async function syncBatch(session: string, mode: Mode): Promise<KeyResult> {
  const current = () => {
    if (loadVaultCode() !== session) throw new Error('CHANGED');
  };
  current();
  const local = collectLocalVaultEntries().filter(
    (r) => !mode.eligible || mode.eligible.includes(r.roomId)
  );
  const byId = new Map(local.map((r) => [r.roomId, r]));
  if (mode.importAll) {
    for (const entry of local)
      if (entry.seatToken) localStorage.setItem(pendingSeatKey(session, entry.roomId), 'import');
  }
  const pending = new Map(
    local.map((r) => [r.roomId, localStorage.getItem(pendingSeatKey(session, r.roomId))])
  );
  let data = await keyRequest(mode.remove ? 'remove' : 'status', { session, remove: mode.remove });
  current();
  const known = new Set(data.ids ?? []);
  const linked = new Set(linkedSeats(session).filter((id) => known.has(id)));
  const failed = new Set<string>();
  const conflicts: string[] = [];
  const rooms: VaultRoomEntry[] = [];
  const push = local.filter(
    (r) =>
      !mode.restore &&
      !mode.remove &&
      (mode.importAll || r.roomId === mode.roomId || pending.get(r.roomId)) &&
      (!data.removed?.includes(r.roomId) || mode.importAll)
  );
  const attempted = new Set(push.map((r) => r.roomId));
  const pull = (data.ids ?? []).filter(
    (id) =>
      !attempted.has(id) &&
      (mode.check
        ? id === mode.check
        : mode.restore || mode.refresh || !linked.has(id) || !byId.get(id)?.seatToken)
  );
  for (const [action, items] of [
    ['link', push],
    ['pull', pull],
  ] as const) {
    for (let i = 0; i < items.length; i += SEAT_BATCH) {
      const batch = items.slice(i, i + SEAT_BATCH);
      current();
      data = await keyRequest(
        action,
        action === 'pull'
          ? { session, ids: batch }
          : { session, entries: batch, explicit: mode.importAll }
      );
      current();
      for (const id of data.failed ?? []) failed.add(id);
      const accepted: VaultRoomEntry[] = [];
      for (const entry of data.rooms ?? []) {
        const id = entry.roomId;
        const profile = loadRoomProfile(id);
        if (
          (profile?.memberId && profile.memberId !== entry.memberId) ||
          (profile?.seatToken &&
            profile.seatToken !== byId.get(id)?.seatToken &&
            profile.seatToken !== entry.seatToken)
        ) {
          conflicts.push(id);
          failed.add(id);
          continue;
        }
        accepted.push(entry);
        linked.add(id);
      }
      if (!applyVaultEntriesLocally(accepted, !!mode.restore, true)) throw new Error('LOCAL_STORAGE');
      localStorage.setItem(cacheKey(session), JSON.stringify([...linked]));
      for (const entry of accepted) {
        const key = pendingSeatKey(session, entry.roomId);
        if (pending.get(entry.roomId) === localStorage.getItem(key)) localStorage.removeItem(key);
      }
      rooms.push(...accepted);
    }
  }
  if (mode.remove) localStorage.removeItem(pendingSeatKey(session, mode.remove));
  localStorage.setItem(cacheKey(session), JSON.stringify([...linked]));
  rooms.sort((a, b) => b.lastVisitedAt - a.lastVisitedAt);
  return { ...data, rooms, failed: [...failed], conflicts };
}

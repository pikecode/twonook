import { APP_VERSION } from '@shared/changelog';
import type { AvatarId, Lang, VaultRoomEntry, VaultSyncResponse } from '@shared/protocol';

export interface LocalProfile {
  memberId: string;
  nickname: string;
  avatar: AvatarId;
}

export interface RecentRoom {
  roomId: string;
  partnerName?: string;
  customLabel?: string;
  vibe?: string;
  lastVisitedAt: number;
}

const PROFILE_KEY = 'twonook:profile:v1';
const ROOM_PROFILE_PREFIX = 'twonook:room-profile:v1:';
const ROOM_SEEN_PREFIX = 'twonook:room-seen:v1:';
const RECENT_ROOMS_KEY = 'twonook:recent-rooms:v1';
const VAULT_CODE_KEY = 'twonook:vault-code:v1';
const VAULT_ALIAS_KEY = 'twonook:vault-alias:v1';
const LANG_KEY = 'twonook:lang:v1';
const THEME_KEY = 'twonook:theme:v1';

export interface RoomSeenState {
  lastNudgeId?: string;
  lastWhisperAt?: number;
  lastWallNoteAt?: number;
}

export type ThemePreference = 'auto' | 'light' | 'dark';

export function createMemberId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID().replace(/-/g, '').slice(0, 16);
  }
  return Math.random().toString(36).slice(2, 18);
}

export function loadGlobalProfile(): LocalProfile | null {
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as LocalProfile;
    if (parsed && parsed.memberId && parsed.nickname) return parsed;
  } catch {
    // ignore
  }
  return null;
}

export function saveGlobalProfile(profile: LocalProfile): void {
  try {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
  } catch {
    // ignore
  }
}

export function getRoomProfileStorageKey(roomId: string): string {
  return `${ROOM_PROFILE_PREFIX}${roomId.toLowerCase()}`;
}

export function loadRoomProfile(roomId: string): LocalProfile | null {
  try {
    const raw = localStorage.getItem(getRoomProfileStorageKey(roomId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as LocalProfile;
    if (parsed && parsed.memberId && parsed.nickname) return parsed;
  } catch {
    // ignore
  }
  return null;
}

export function saveRoomProfile(
  roomId: string,
  profile: LocalProfile,
  options?: { syncGlobal?: boolean }
): void {
  try {
    localStorage.setItem(`${ROOM_PROFILE_PREFIX}${roomId.toLowerCase()}`, JSON.stringify(profile));
    if (options?.syncGlobal !== false) {
      // Only sync preferred nickname & avatar globally; keep memberId isolated per room!
      const existingGlobal = loadGlobalProfile();
      saveGlobalProfile({
        memberId: existingGlobal?.memberId || createMemberId(),
        nickname: profile.nickname,
        avatar: profile.avatar,
      });
    }
    scheduleBackgroundVaultSync();
  } catch {
    // ignore
  }
}

export function loadRecentRooms(): RecentRoom[] {
  try {
    const raw = localStorage.getItem(RECENT_ROOMS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as RecentRoom[];
    return Array.isArray(parsed) ? parsed.slice(0, 30) : [];
  } catch {
    return [];
  }
}

export function recordRecentRoom(
  roomId: string,
  meta?: { partnerName?: string; customLabel?: string; vibe?: string }
): void {
  try {
    const cleanId = roomId.toLowerCase();
    const existingList = loadRecentRooms();
    const prev = existingList.find((r) => r.roomId === cleanId);
    const list = existingList.filter((r) => r.roomId !== cleanId);
    list.unshift({
      roomId: cleanId,
      partnerName: meta?.partnerName ?? prev?.partnerName,
      customLabel: meta?.customLabel !== undefined ? meta.customLabel : prev?.customLabel,
      vibe: meta?.vibe ?? prev?.vibe,
      lastVisitedAt: Date.now(),
    });
    localStorage.setItem(RECENT_ROOMS_KEY, JSON.stringify(list.slice(0, 30)));
    scheduleBackgroundVaultSync();
  } catch {
    // ignore
  }
}

export function updateRecentRoomLabel(roomId: string, customLabel: string): void {
  const cleanId = roomId.toLowerCase();
  const list = loadRecentRooms().map((r) =>
    r.roomId === cleanId ? { ...r, customLabel: customLabel.trim().slice(0, 20) || undefined } : r
  );
  try {
    localStorage.setItem(RECENT_ROOMS_KEY, JSON.stringify(list));
    scheduleBackgroundVaultSync();
  } catch {
    // ignore
  }
}

export function removeRecentRoom(roomId: string): void {
  const cleanId = roomId.toLowerCase();
  const list = loadRecentRooms().filter((r) => r.roomId !== cleanId);
  try {
    localStorage.setItem(RECENT_ROOMS_KEY, JSON.stringify(list));
    scheduleBackgroundVaultSync([cleanId]);
  } catch {
    // ignore
  }
}

export function clearRoomProfile(roomId: string): void {
  try {
    const clean = roomId.toLowerCase();
    localStorage.removeItem(`${ROOM_PROFILE_PREFIX}${clean}`);
    localStorage.removeItem(`${ROOM_SEEN_PREFIX}${clean}`);
  } catch {
    // ignore
  }
}

export function loadRoomSeenState(roomId: string): RoomSeenState {
  try {
    const raw = localStorage.getItem(`${ROOM_SEEN_PREFIX}${roomId.toLowerCase()}`);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as RoomSeenState;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function saveRoomSeenState(roomId: string, next: RoomSeenState): void {
  try {
    localStorage.setItem(`${ROOM_SEEN_PREFIX}${roomId.toLowerCase()}`, JSON.stringify(next));
  } catch {
    // ignore
  }
}

export function markNudgeSeen(roomId: string, nudgeId: string): void {
  const prev = loadRoomSeenState(roomId);
  if (prev.lastNudgeId === nudgeId) return;
  saveRoomSeenState(roomId, { ...prev, lastNudgeId: nudgeId });
}

export function markWhisperSeen(roomId: string, createdAt: number): void {
  const prev = loadRoomSeenState(roomId);
  if ((prev.lastWhisperAt ?? 0) >= createdAt) return;
  saveRoomSeenState(roomId, { ...prev, lastWhisperAt: createdAt });
}

export function markWallNoteSeen(roomId: string, createdAt: number): void {
  const prev = loadRoomSeenState(roomId);
  if ((prev.lastWallNoteAt ?? 0) >= createdAt) return;
  saveRoomSeenState(roomId, { ...prev, lastWallNoteAt: createdAt });
}

export function loadRoomMemberIdMap(roomIds: string[]): Record<string, string> {
  const map: Record<string, string> = {};
  for (const id of roomIds) {
    const clean = id.toLowerCase();
    const prof = loadRoomProfile(clean);
    if (prof?.memberId) {
      map[clean] = prof.memberId;
    }
  }
  return map;
}

export function loadLang(): Lang {
  try {
    const stored = localStorage.getItem(LANG_KEY);
    if (stored === 'zh' || stored === 'en') return stored;
  } catch {
    // ignore
  }
  if (typeof navigator !== 'undefined' && navigator.language.toLowerCase().startsWith('zh')) {
    return 'zh';
  }
  return 'en';
}

export function saveLang(lang: Lang): void {
  try {
    localStorage.setItem(LANG_KEY, lang);
  } catch {
    // ignore
  }
}

export function loadThemePref(): ThemePreference {
  try {
    const stored = localStorage.getItem(THEME_KEY);
    if (stored === 'auto' || stored === 'light' || stored === 'dark') return stored;
  } catch {
    // ignore
  }
  return 'auto';
}

export function saveThemePref(pref: ThemePreference): void {
  try {
    localStorage.setItem(THEME_KEY, pref);
  } catch {
    // ignore
  }
}

export function triggerHaptic(pattern: number | number[] = 18): void {
  try {
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate(pattern);
    }
  } catch {
    // ignore
  }
}

// --- Cloud Nook Book (Zero-signup personal room list + seat credential vault) ---

export function loadVaultCode(): string | null {
  try {
    const raw = localStorage.getItem(VAULT_CODE_KEY)?.trim().toUpperCase();
    return raw && /^[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(raw) ? raw : null;
  } catch {
    return null;
  }
}

export function saveVaultCode(code: string): void {
  try {
    localStorage.setItem(VAULT_CODE_KEY, code.trim().toUpperCase());
  } catch {
    // ignore
  }
}

export function clearVaultCode(): void {
  try {
    localStorage.removeItem(VAULT_CODE_KEY);
    localStorage.removeItem(VAULT_ALIAS_KEY);
  } catch {
    // ignore
  }
}

export function loadVaultAlias(): string | null {
  try {
    const raw = localStorage.getItem(VAULT_ALIAS_KEY)?.trim();
    return raw && raw.length >= 2 ? raw : null;
  } catch {
    return null;
  }
}

export function saveVaultAlias(alias: string): void {
  try {
    localStorage.setItem(VAULT_ALIAS_KEY, alias.trim());
  } catch {
    // ignore
  }
}

export function collectLocalVaultEntries(): VaultRoomEntry[] {
  const rooms = loadRecentRooms();
  return rooms.map((r) => {
    const prof = loadRoomProfile(r.roomId);
    return {
      roomId: r.roomId,
      partnerName: r.partnerName,
      customLabel: r.customLabel,
      vibe: r.vibe,
      lastVisitedAt: r.lastVisitedAt,
      memberId: prof?.memberId,
      nickname: prof?.nickname,
      avatar: prof?.avatar,
    };
  });
}

export function applyVaultEntriesLocally(entries: VaultRoomEntry[]): RecentRoom[] {
  const nextRecent: RecentRoom[] = entries.slice(0, 30).map((e) => ({
    roomId: e.roomId.toLowerCase(),
    partnerName: e.partnerName,
    customLabel: e.customLabel,
    vibe: e.vibe,
    lastVisitedAt: e.lastVisitedAt || Date.now(),
  }));

  try {
    localStorage.setItem(RECENT_ROOMS_KEY, JSON.stringify(nextRecent));
    for (const e of entries) {
      if (e.memberId && e.nickname) {
        const cleanId = e.roomId.toLowerCase();
        const existingProf = loadRoomProfile(cleanId);
        // Restore room seat credential if missing locally (or keep existing if already set)
        if (!existingProf) {
          localStorage.setItem(
            `${ROOM_PROFILE_PREFIX}${cleanId}`,
            JSON.stringify({
              memberId: e.memberId,
              nickname: e.nickname,
              avatar: e.avatar ?? 'cat',
            } satisfies LocalProfile)
          );
        }
      }
    }
    // Restore default global nickname/avatar if this browser is completely fresh
    if (!loadGlobalProfile()) {
      const withNick = entries.find((e) => e.nickname);
      if (withNick?.nickname) {
        saveGlobalProfile({
          memberId: createMemberId(),
          nickname: withNick.nickname,
          avatar: withNick.avatar ?? 'cat',
        });
      }
    }
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('twonook:vault-updated'));
    }
  } catch {
    // ignore
  }
  return nextRecent;
}

export async function createCloudVault(): Promise<VaultSyncResponse> {
  const res = await fetch('/api/vault/create', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ rooms: collectLocalVaultEntries() }),
  });
  const data = (await res.json().catch(() => ({ ok: false, error: 'Network error' }))) as VaultSyncResponse;
  if (res.ok && data.ok && data.code) {
    saveVaultCode(data.code);
    if (Array.isArray(data.rooms)) {
      applyVaultEntriesLocally(data.rooms);
    }
  }
  return data;
}

export async function syncCloudVault(
  explicitCode?: string,
  options?: { removedRoomIds?: string[]; createIfMissing?: boolean }
): Promise<VaultSyncResponse> {
  const code = (explicitCode ?? loadVaultCode() ?? '').trim();
  if (!code) {
    return { ok: false, errorCode: 'INVALID_CODE', error: 'Missing recovery code' };
  }
  const res = await fetch('/api/vault/sync', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      code,
      rooms: collectLocalVaultEntries(),
      removedRoomIds: options?.removedRoomIds,
      createIfMissing: options?.createIfMissing,
    }),
  });
  const data = (await res.json().catch(() => ({ ok: false, error: 'Network error' }))) as VaultSyncResponse;
  if (res.ok && data.ok && data.code) {
    saveVaultCode(data.code);
    if (Array.isArray(data.rooms)) {
      applyVaultEntriesLocally(data.rooms);
    }
  }
  return data;
}

export async function bindCloudVaultAlias(alias: string, pin: string): Promise<VaultSyncResponse> {
  const res = await fetch('/api/vault/bind-alias', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      alias: alias.trim(),
      pin: pin.trim(),
      code: loadVaultCode() ?? undefined,
      rooms: collectLocalVaultEntries(),
    }),
  });
  const data = (await res.json().catch(() => ({ ok: false, error: 'Network error' }))) as VaultSyncResponse;
  if (res.ok && data.ok && data.code) {
    saveVaultCode(data.code);
    if (data.alias) saveVaultAlias(data.alias);
    if (Array.isArray(data.rooms)) {
      applyVaultEntriesLocally(data.rooms);
    }
  }
  return data;
}

export async function restoreCloudVaultByAlias(alias: string, pin: string): Promise<VaultSyncResponse> {
  const res = await fetch('/api/vault/restore-alias', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      alias: alias.trim(),
      pin: pin.trim(),
      rooms: collectLocalVaultEntries(),
    }),
  });
  const data = (await res.json().catch(() => ({ ok: false, error: 'Network error' }))) as VaultSyncResponse;
  if (res.ok && data.ok && data.code) {
    saveVaultCode(data.code);
    if (data.alias) saveVaultAlias(data.alias);
    if (Array.isArray(data.rooms)) {
      applyVaultEntriesLocally(data.rooms);
    }
  }
  return data;
}

let vaultSyncTimer: number | null = null;
let pendingRemovedIds = new Set<string>();

export function scheduleBackgroundVaultSync(removedRoomIds?: string[]): void {
  if (typeof window === 'undefined') return;
  const code = loadVaultCode();
  if (!code) return;
  if (removedRoomIds) {
    for (const id of removedRoomIds) pendingRemovedIds.add(id);
  }
  if (vaultSyncTimer !== null) {
    window.clearTimeout(vaultSyncTimer);
  }
  vaultSyncTimer = window.setTimeout(() => {
    vaultSyncTimer = null;
    const removed = Array.from(pendingRemovedIds);
    pendingRemovedIds = new Set();
    void syncCloudVault(code, { removedRoomIds: removed, createIfMissing: true }).catch(() => {});
  }, 1200);
}

const SEEN_VERSION_KEY = 'twonook:seen-version:v1';

export function hasUnreadChangelog(): boolean {
  try {
    return localStorage.getItem(SEEN_VERSION_KEY) !== APP_VERSION;
  } catch {
    return false;
  }
}

export function markChangelogSeen(): void {
  try {
    localStorage.setItem(SEEN_VERSION_KEY, APP_VERSION);
  } catch {
    // ignore storage errors
  }
}

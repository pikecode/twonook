import { isSession, PERSONAL_ROOM_LIMIT } from '@shared/personalKey';
import { APP_VERSION } from '@shared/version';
import type { AvatarId, Lang, VaultRoomEntry, VaultSyncResponse } from '@shared/protocol';

export interface LocalProfile {
  seatToken?: string;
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
const HIDDEN_KEY = 'twonook:hidden:v1';

function hiddenRooms(): Set<string> {
  try {
    return new Set<string>(JSON.parse(localStorage.getItem(HIDDEN_KEY) || '[]'));
  } catch {
    return new Set();
  }
}

const VAULT_CODE_KEY = 'twonook:vault-code:v1';
const VAULT_ALIAS_KEY = 'twonook:vault-alias:v1';
const LANG_KEY = 'twonook:lang:v1';
const THEME_KEY = 'twonook:theme:v1';

export interface RoomSeenState {
  lastNudgeId?: string;
  lastWhisperAt?: number;
  lastWallNoteAt?: number;
  lastPhotoAt?: number;
  seatReminder?: { memberId: string; remindAfter?: number };
}

export type ThemePreference = 'auto' | 'light' | 'dark';

// getRandomValues is also available in older mobile WebViews without randomUUID.
export function createPrivateId(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 15) | 64;
  bytes[8] = (bytes[8] & 63) | 128;
  return Array.from(bytes, (value, i) =>
    ([4, 6, 8, 10].includes(i) ? '-' : '') + value.toString(16).padStart(2, '0')
  ).join('');
}

export function createMemberId(): string {
  return createPrivateId().replace(/-/g, '').slice(0, 16);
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
    return Array.isArray(parsed) ? parsed.slice(0, PERSONAL_ROOM_LIMIT) : [];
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
    const hidden = hiddenRooms();
    if (hidden.delete(cleanId)) localStorage.setItem(HIDDEN_KEY, JSON.stringify([...hidden]));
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
    localStorage.setItem(RECENT_ROOMS_KEY, JSON.stringify(list.slice(0, PERSONAL_ROOM_LIMIT)));
    queueSeat(cleanId);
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
    queueSeat(cleanId);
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
    localStorage.setItem(HIDDEN_KEY, JSON.stringify([...hiddenRooms().add(cleanId)]));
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

// Store only the reminder decision. The private four digits stay out of localStorage.
export function markSeatReminder(roomId: string, memberId: string, later: boolean): void {
  const reminder = { memberId, remindAfter: later ? Date.now() + 86_400_000 : undefined };
  saveRoomSeenState(roomId, { ...loadRoomSeenState(roomId), seatReminder: reminder });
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

export function markPhotoSeen(roomId: string, createdAt: number): void {
  const prev = loadRoomSeenState(roomId);
  if ((prev.lastPhotoAt ?? 0) >= createdAt) return;
  saveRoomSeenState(roomId, { ...prev, lastPhotoAt: createdAt });
}

export function loadSeatTokens(roomIds: string[]): Record<string, string> {
  return Object.fromEntries(roomIds.map(id => [id, loadRoomProfile(id)?.seatToken ?? '']));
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
    const stored = localStorage.getItem(VAULT_CODE_KEY)?.trim();
    if (isSession(stored)) return stored;
    const raw = stored?.toUpperCase();
    return raw && /^[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(raw) ? raw : null;
  } catch {
    return null;
  }
}

export function saveVaultCode(code: string): void {
  try {
    if (code !== loadVaultCode()) localStorage.removeItem(VAULT_ALIAS_KEY);
    localStorage.setItem(VAULT_CODE_KEY, isSession(code) ? code : code.trim().toUpperCase());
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
      seatToken: prof?.seatToken,
      nickname: prof?.nickname,
      avatar: prof?.avatar,
    };
  });
}

export function applyVaultEntriesLocally(entries: VaultRoomEntry[], explicit = false, personal = false, checked?: VaultSyncResponse['seatStates']): boolean {
  const hidden = hiddenRooms();
  if (explicit) {
    for (const entry of entries) hidden.delete(entry.roomId.toLowerCase());
    try { localStorage.setItem(HIDDEN_KEY, JSON.stringify([...hidden])); } catch { /* storage unavailable */ }
  }
  entries = entries.filter(e => !hidden.has(e.roomId.toLowerCase()));
  const nextRecent: RecentRoom[] = entries.slice(0, personal ? PERSONAL_ROOM_LIMIT : 30).map((e) => ({
    roomId: e.roomId.toLowerCase(),
    partnerName: e.partnerName,
    customLabel: e.customLabel,
    vibe: e.vibe,
    lastVisitedAt: e.lastVisitedAt || Date.now(),
  }));

  if (personal) {
    const ids = new Set(nextRecent.map(r => r.roomId));
    nextRecent.push(...loadRecentRooms().filter(r => !ids.has(r.roomId)));
    nextRecent.sort((a, b) => b.lastVisitedAt - a.lastVisitedAt);
  }
  try {
    localStorage.setItem(RECENT_ROOMS_KEY, JSON.stringify(nextRecent));
    for (const e of entries) {
      if (e.memberId && e.nickname) {
        const cleanId = e.roomId.toLowerCase();
        const existingProf = loadRoomProfile(cleanId);
        const state = checked?.[cleanId];
        if (state && state !== 'verified') continue;
        if (!existingProf || ((explicit || personal || state === 'verified' || !existingProf.seatToken) && e.seatToken && existingProf.memberId === e.memberId)) {
          localStorage.setItem(
            `${ROOM_PROFILE_PREFIX}${cleanId}`,
            JSON.stringify({
              memberId: e.memberId,
              seatToken: e.seatToken,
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
    return false;
  }
  return true;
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

// Bound the wait for both response headers and the JSON body, including older WebViews.
async function requestVault(endpoint: 'sync' | 'restore-alias' | 'change-pin', payload: object): Promise<VaultSyncResponse> {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 15000);
  try {
    const res = await fetch(`/api/vault/${endpoint}`, {
      method: 'POST',
      signal: controller.signal,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = (await res.json()) as VaultSyncResponse;
    return res.ok ? data : { ...data, ok: false };
  } finally {
    window.clearTimeout(timeout);
  }
}

export async function syncCloudVault(
  explicitCode?: string,
  options?: { confirmMerge?: boolean; removeRoomId?: string; checkSeats?: boolean; targetRoomId?: string }
): Promise<VaultSyncResponse> {
  const before = loadVaultCode();
  const code = (explicitCode ?? before ?? '').trim();
  if (!code) {
    return { ok: false, errorCode: 'INVALID_CODE', error: 'Missing recovery code' };
  }
  if (!options?.confirmMerge && code !== before) return { ok: false, error: 'Confirm merge first' };
  if (isSession(code)) {
    const { syncPersonal } = await import('./personalSync');
    return syncPersonal(code, { remove: options?.removeRoomId });
  }
  const rooms = collectLocalVaultEntries();
  // An older device can still have a profile after a room fell off its recent list.
  // Only include the requested room, never scan unrelated or deliberately hidden profiles.
  const target = options?.targetRoomId?.toLowerCase();
  if (target && !rooms.some(r => r.roomId === target) && !hiddenRooms().has(target)) {
    const profile = loadRoomProfile(target);
    if (profile?.seatToken) {
      const {memberId, nickname, avatar, seatToken} = profile;
      rooms.unshift({roomId:target, lastVisitedAt: Date.now(), memberId, nickname, avatar, seatToken});
    }
  }
  const sent = new Map(rooms.map(room => [room.roomId, room.seatToken]));
  const checkSeats = !!(options?.confirmMerge || options?.checkSeats);
  const data = await requestVault('sync', {
    code,
    rooms,
    checkSeats,
    removedRoomIds: options?.removeRoomId ? [options.removeRoomId] : undefined,
  });
  if (before !== loadVaultCode()) return { ok: false, error: 'Binding changed' };
  if (data.ok && data.code) {
    saveVaultCode(data.code);
    if (loadVaultCode() !== data.code) return { ok: false, errorCode: 'LOCAL_STORAGE' };
    if (Array.isArray(data.rooms)) {
      // A local visit or recovery in another tab may have replaced the profile during verification.
      for (const entry of data.rooms) {
        const id = entry.roomId;
        const profile = loadRoomProfile(id);
        if ((!profile && sent.get(id)) || (profile && ((entry.memberId && profile.memberId !== entry.memberId) ||
            (profile.seatToken !== sent.get(id) && profile.seatToken !== entry.seatToken)))) {
          (data.seatStates ??= {})[id] = 'conflict';
        }
      }
      if (!applyVaultEntriesLocally(data.rooms, options?.confirmMerge, false, data.seatStates) && checkSeats) {
        return { ok: false, errorCode: 'LOCAL_STORAGE' };
      }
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

export function changeLegacyPin(alias: string, code: string, pin: string) {
  return requestVault('change-pin', {alias, code, pin});
}

export async function previewCloudVault(
  input: { code: string } | { alias: string; pin: string },
  targetRoomId?: string
): Promise<VaultSyncResponse> {
  return requestVault('code' in input ? 'sync' : 'restore-alias', { ...input, preview: true, targetRoomId });
}

export function pendingSeatKey(code: string, id: string) {
  return 'twonook:pending:' + code.split('.')[1] + ':' + id;
}
function queueSeat(roomId: string) {
  const code = loadVaultCode();
  if (isSession(code)) localStorage.setItem(pendingSeatKey(code, roomId), createPrivateId());
}

let vaultSyncTimer: number | null = null;

// Replace the debounced save for this visit with a sync whose result the UI can verify.
export async function backupRecoveredSeat(code: string, roomId: string, memberId: string, token: string) {
  if (loadVaultCode() !== code || loadRoomProfile(roomId)?.seatToken !== token) return false;
  if (vaultSyncTimer !== null) window.clearTimeout(vaultSyncTimer);
  vaultSyncTimer = null;
  const data = isSession(code)
    ? await (await import('./personalSync')).syncPersonal(code, { roomId })
    : await syncCloudVault(code);
  return data.ok && loadVaultCode() === code && !!data.rooms?.some(
    (room) => room.roomId === roomId && room.memberId === memberId && room.seatToken === token && room.nickname
  );
}

export function scheduleBackgroundVaultSync(): void {
  if (typeof window === 'undefined') return;
  const code = loadVaultCode();
  if (!code) return;
  if (vaultSyncTimer !== null) window.clearTimeout(vaultSyncTimer);
  vaultSyncTimer = window.setTimeout(() => {
    vaultSyncTimer = null;
    if (loadVaultCode() !== code) return;
    void syncCloudVault(code).catch(() => {});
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

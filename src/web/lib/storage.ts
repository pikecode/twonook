import type { AvatarId, Lang } from '@shared/protocol';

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
  } catch {
    // ignore
  }
}

export function loadRecentRooms(): RecentRoom[] {
  try {
    const raw = localStorage.getItem(RECENT_ROOMS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as RecentRoom[];
    return Array.isArray(parsed) ? parsed.slice(0, 12) : [];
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
    localStorage.setItem(RECENT_ROOMS_KEY, JSON.stringify(list.slice(0, 12)));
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
  } catch {
    // ignore
  }
}

export function removeRecentRoom(roomId: string): void {
  const cleanId = roomId.toLowerCase();
  const list = loadRecentRooms().filter((r) => r.roomId !== cleanId);
  try {
    localStorage.setItem(RECENT_ROOMS_KEY, JSON.stringify(list));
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

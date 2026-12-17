import type { VaultRoomEntry, VaultSeatStatus } from '../shared/protocol';
import { VALID_AVATARS, clampText } from './fields';
import { validToken } from './seat';

export interface VaultRecord {
  rooms: VaultRoomEntry[];
  updatedAt: number;
  removed?: [string, number][];
}

export function hasSeatCredential(entry: VaultRoomEntry): boolean {
  return Boolean(
    entry.nickname &&
      entry.memberId &&
      /^[a-z0-9]{8,48}$/i.test(entry.memberId) &&
      validToken(entry.seatToken)
  );
}

export function mergeVault(
  existing: VaultRecord | null,
  rooms: VaultRoomEntry[] | undefined,
  removedRoomIds: string[] | undefined,
  now: number
): VaultRecord {
  // Suppress stale copies from offline devices until a later visit to the room.
  const removed = new Map<string, number>(existing?.removed ?? []);
  const map = new Map<string, VaultRoomEntry>();
  if (existing && Array.isArray(existing.rooms)) {
    for (const r of existing.rooms) {
      if (r && typeof r.roomId === 'string' && /^[a-z0-9]{6,12}$/i.test(r.roomId)) {
        map.set(r.roomId.toLowerCase(), { ...r, roomId: r.roomId.toLowerCase() });
      }
    }
  }

  if (Array.isArray(rooms)) {
    for (const raw of rooms.slice(0, 30)) {
      if (!raw || typeof raw.roomId !== 'string' || !/^[a-z0-9]{6,12}$/i.test(raw.roomId)) {
        continue;
      }
      const cleanId = raw.roomId.toLowerCase();
      const prev = map.get(cleanId);
      const incomingVisited =
        typeof raw.lastVisitedAt === 'number' && Number.isFinite(raw.lastVisitedAt)
          ? raw.lastVisitedAt
          : now;
      if (incomingVisited <= (removed.get(cleanId) ?? 0)) continue;
      removed.delete(cleanId);
      const cleanAvatar = raw.avatar && VALID_AVATARS.has(raw.avatar) ? raw.avatar : prev?.avatar;
      const incomingIsNewer = !prev || incomingVisited >= prev.lastVisitedAt;

      const validSeat = validToken(raw.seatToken) && raw.memberId;
      const replaceSeat = validSeat && (incomingIsNewer || !prev?.seatToken);
      map.set(cleanId, {
        roomId: cleanId,
        seatToken: replaceSeat ? raw.seatToken : prev?.seatToken,
        partnerName:
          (incomingIsNewer ? clampText(raw.partnerName, 24) : prev.partnerName) ||
          prev?.partnerName ||
          clampText(raw.partnerName, 24) ||
          undefined,
        customLabel:
          raw.customLabel !== undefined && incomingIsNewer
            ? clampText(raw.customLabel, 20) || undefined
            : prev?.customLabel || clampText(raw.customLabel, 20) || undefined,
        vibe: clampText(raw.vibe, 16) || prev?.vibe || undefined,
        lastVisitedAt: Math.max(prev?.lastVisitedAt ?? 0, incomingVisited),
        memberId: replaceSeat
          ? clampText(raw.memberId, 48)
          : prev?.memberId || clampText(raw.memberId, 48) || undefined,
        nickname:
          (incomingIsNewer ? clampText(raw.nickname, 24) : prev.nickname) ||
          prev?.nickname ||
          clampText(raw.nickname, 24) ||
          undefined,
        avatar: cleanAvatar,
      });
    }
  }

  if (Array.isArray(removedRoomIds)) {
    for (const rid of removedRoomIds) {
      if (typeof rid === 'string' && /^[a-z0-9]{6,12}$/i.test(rid)) {
        const id = rid.toLowerCase();
        if (map.delete(id)) removed.set(id, now);
      }
    }
  }

  const merged = Array.from(map.values())
    .sort((a, b) => b.lastVisitedAt - a.lastVisitedAt)
    .slice(0, 30);

  return { rooms: merged, updatedAt: now, removed: [...removed].slice(-60) };
}

type CheckedSeat = { index: number; nickname?: string; linked?: boolean; migratedToken?: string };
type VerifySeat = (
  roomId: string,
  memberId: string,
  tokens: string[],
  options?: { migrateLegacy?: boolean }
) => Promise<CheckedSeat>;

// A timestamp orders visits, never proofs. Check changed credentials even during background sync.
// Only an explicit merge, upgrade or retry needs to re-check every unchanged seat.
export async function reconcileVault(
  previous: VaultRecord | null,
  incoming: VaultRoomEntry[] | undefined,
  removed: string[] | undefined,
  now: number,
  full: boolean,
  verify: VerifySeat
) {
  const old = new Map(previous?.rooms.map((r) => [r.roomId.toLowerCase(), r]));
  const local = new Map(mergeVault(null, incoming, undefined, now).rooms.map((r) => [r.roomId, r]));
  const record = mergeVault(previous, incoming, removed, now);
  const seatStates: Record<string, VaultSeatStatus> = Object.create(null);
  const linkedElsewhere: string[] = [];
  await Promise.all(
    record.rooms.map(async (room, i) => {
      const id = room.roomId;
      const saved = old.get(id);
      const offered = local.get(id);
      if (saved?.memberId && offered?.memberId && saved.memberId !== offered.memberId) {
        record.rooms[i] = saved;
        seatStates[id] = 'conflict';
        return;
      }
      const memberId = saved?.memberId || offered?.memberId;
      const tokens = [
        ...new Set(
          [offered, saved].flatMap((entry) =>
            entry?.memberId === memberId && validToken(entry?.seatToken) ? [entry.seatToken] : []
          )
        ),
      ];
      if (!memberId || !/^[a-z0-9]{8,48}$/i.test(memberId)) {
        if (full) seatStates[id] = 'needs_key';
        return;
      }
      if (!tokens.length && !full) return;
      if (!full && (!offered?.seatToken || offered.seatToken === saved?.seatToken)) return;

      // Never persist a replacement on timeout or failed verification.
      // Only a seat that ALREADY existed in the server-side pre-v2.11 vault record without a token
      // is eligible for one-time legacy token issuance — never an untrusted client-supplied room.
      const trustedLegacySeat = Boolean(saved && saved.memberId === memberId && !saved.seatToken);
      room.seatToken = saved?.seatToken;
      room.memberId = memberId;
      try {
        const result = await verify(
          id,
          memberId,
          tokens,
          !tokens.length && trustedLegacySeat ? { migrateLegacy: true } : undefined
        );
        const verifiedToken =
          result.index >= 0 && tokens[result.index]
            ? tokens[result.index]
            : !tokens.length && trustedLegacySeat && validToken(result.migratedToken)
            ? result.migratedToken
            : null;
        if (!verifiedToken) {
          seatStates[id] = tokens.length ? 'expired' : 'needs_key';
          return;
        }
        room.seatToken = verifiedToken;
        room.nickname = result.nickname || room.nickname;
        if (result.linked) linkedElsewhere.push(id);
        seatStates[id] = 'verified';
      } catch {
        seatStates[id] = 'unchecked';
      }
    })
  );
  return { record, seatStates, linkedElsewhere };
}

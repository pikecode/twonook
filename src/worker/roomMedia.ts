import type {
  FeatureMetricKey,
  RoomMember,
  RoomSnapshot,
  SillPhotoMeta,
  SillVoiceMeta,
} from '../shared/protocol';
import { WARMTH_REWARDS } from '../shared/windowsill';
import { clampText } from './fields';

const VALID_VOICE_MIMES = new Set([
  'audio/webm',
  'audio/mp4',
  'audio/m4a',
  'audio/mpeg',
  'audio/ogg',
  'audio/aac',
  'audio/x-m4a',
  'audio/wav',
]);
const VALID_PHOTO_MIMES = new Set(['image/webp', 'image/jpeg', 'image/png']);
const MAX_VOICE_B64_LEN = 260_000;
const MAX_PHOTO_B64_LEN = 240_000;
const MAX_SILL_VOICES = 3;
const MAX_SILL_PHOTOS = 4;

export function normalizeMimeType(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.split(';')[0].trim().toLowerCase();
}

export function base64ToUint8Array(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    out[i] = bin.charCodeAt(i);
  }
  return out;
}

export interface RoomMediaContext {
  sql: SqlStorage;
  getMeta: () => { roomId: string; closed?: boolean; mBothInteracted?: boolean } | null;
  getMembers: () => RoomMember[];
  verifies: (memberId: string, token: unknown) => boolean;
  getSillVoices: () => SillVoiceMeta[];
  getSillPhotos: () => SillPhotoMeta[];
  setKV: (key: string, value: unknown) => void;
  recordFeatureUse: (feature: FeatureMetricKey, now: number) => void;
  recordMemberActive: (memberId: string, now: number) => void;
  recordInteraction: (memberId: string) => void;
  addWarmth: (points: number) => void;
  touchActivity: () => void;
  bumpState: () => void;
  broadcastSnapshots: () => void;
  notifyPartnerPush: (senderId: string, tag: 'sill_voice' | 'sill_photo') => void;
  buildSnapshotFor: (viewerId: string) => RoomSnapshot | null;
}

/**
 * Handles authenticated windowsill voice vinyl & live Polaroid photo endpoints:
 * - POST /internal/media/voice
 * - POST /internal/media/photo
 * - GET / DELETE /internal/media/:mediaId
 *
 * New uploads decode Base64 once and store raw binary bytes in `data_blob` (saving ~33% SQLite space
 * and avoiding per-read Base64 decoding CPU), while transparently reading legacy `data_b64` rows.
 */
export async function handleRoomMediaRequest(
  ctx: RoomMediaContext,
  url: URL,
  request: Request
): Promise<Response | null> {
  if (
    (url.pathname === '/internal/media/voice' || url.pathname === '/internal/media/photo') &&
    request.method === 'POST'
  ) {
    const meta = ctx.getMeta();
    if (!meta || meta.closed) {
      return Response.json({ ok: false, code: 'ROOM_NOT_FOUND', message: 'Room not found' }, { status: 404 });
    }
    let body: {
      memberId?: string;
      mimeType?: string;
      dataBase64?: string;
      durationSec?: number;
      caption?: string;
    };
    try {
      body = (await request.json()) as typeof body;
    } catch {
      return Response.json({ ok: false, code: 'BAD_REQUEST', message: 'Invalid JSON' }, { status: 400 });
    }
    const memberId = clampText(body.memberId, 48);
    const member = ctx.getMembers().find((m) => m.id === memberId);
    if (!member || !ctx.verifies(memberId, request.headers.get('X-Seat-Token'))) {
      return Response.json({ ok: false, code: 'SEAT_REQUIRED', message: 'Not a member' }, { status: 403 });
    }

    const isVoice = url.pathname === '/internal/media/voice';
    const mimeType = normalizeMimeType(body.mimeType);
    if (isVoice ? !VALID_VOICE_MIMES.has(mimeType) : !VALID_PHOTO_MIMES.has(mimeType)) {
      return Response.json({ ok: false, code: 'BAD_REQUEST', message: 'Unsupported media format' }, { status: 400 });
    }
    const rawB64 =
      typeof body.dataBase64 === 'string'
        ? body.dataBase64.replace(/^data:[^;]+;base64,/, '').trim()
        : '';
    const maxLen = isVoice ? MAX_VOICE_B64_LEN : MAX_PHOTO_B64_LEN;
    if (!rawB64 || rawB64.length > maxLen || !/^[A-Za-z0-9+/=]+$/.test(rawB64)) {
      return Response.json(
        { ok: false, code: 'BAD_REQUEST', message: 'Media payload too large or invalid' },
        { status: 400 }
      );
    }

    let rawBytes: Uint8Array;
    try {
      rawBytes = base64ToUint8Array(rawB64);
    } catch {
      return Response.json(
        { ok: false, code: 'BAD_REQUEST', message: 'Invalid base64 media payload' },
        { status: 400 }
      );
    }

    const now = Date.now();
    const id = `${isVoice ? 'v' : 'p'}_${crypto.randomUUID().replace(/-/g, '').slice(0, 14)}`;
    const caption = clampText(body.caption, isVoice ? 36 : 48);
    const durationSec = isVoice ? Math.max(1, Math.min(18, Math.round(Number(body.durationSec) || 5))) : 0;

    ctx.sql.exec(
      'INSERT INTO sill_media (id, kind, author_id, mime_type, data_b64, data_blob, duration_sec, caption, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
      id,
      isVoice ? 'voice' : 'photo',
      member.id,
      mimeType,
      '',
      rawBytes.buffer.slice(rawBytes.byteOffset, rawBytes.byteOffset + rawBytes.byteLength),
      durationSec,
      caption,
      now
    );

    if (isVoice) {
      const nextMeta: SillVoiceMeta = {
        id,
        authorId: member.id,
        authorName: member.nickname,
        authorAvatar: member.avatar,
        mimeType,
        durationSec,
        caption,
        createdAt: now,
        listenedBy: [member.id],
      };
      const updated = [nextMeta, ...ctx.getSillVoices()].slice(0, MAX_SILL_VOICES);
      const keepIds = new Set(updated.map((x) => x.id));
      ctx.setKV('sill_voices_meta', updated);
      for (const row of ctx.sql.exec<{ id: string }>("SELECT id FROM sill_media WHERE kind = 'voice'")) {
        if (!keepIds.has(row.id)) ctx.sql.exec('DELETE FROM sill_media WHERE id = ?', row.id);
      }
      ctx.recordFeatureUse('sill_voice', now);
    } else {
      const nextMeta: SillPhotoMeta = {
        id,
        authorId: member.id,
        authorName: member.nickname,
        authorAvatar: member.avatar,
        mimeType,
        caption,
        createdAt: now,
        likedBy: [],
      };
      const updated = [nextMeta, ...ctx.getSillPhotos()].slice(0, MAX_SILL_PHOTOS);
      const keepIds = new Set(updated.map((x) => x.id));
      ctx.setKV('sill_photos_meta', updated);
      for (const row of ctx.sql.exec<{ id: string }>("SELECT id FROM sill_media WHERE kind = 'photo'")) {
        if (!keepIds.has(row.id)) ctx.sql.exec('DELETE FROM sill_media WHERE id = ?', row.id);
      }
      ctx.recordFeatureUse('sill_photo', now);
    }

    ctx.bumpState();
    ctx.recordMemberActive(member.id, now);
    if (!meta.mBothInteracted) ctx.recordInteraction(member.id);
    ctx.setKV('allow_seat_correction', false);
    ctx.addWarmth(WARMTH_REWARDS.note);
    ctx.touchActivity();
    ctx.broadcastSnapshots();
    ctx.notifyPartnerPush(member.id, isVoice ? 'sill_voice' : 'sill_photo');
    const snapshot = ctx.buildSnapshotFor(member.id);
    return Response.json({ ok: true, id, snapshot, selfId: member.id });
  }

  const mediaMatch = url.pathname.match(/^\/internal\/media\/([a-z0-9_-]{8,64})$/i);
  if (mediaMatch && (request.method === 'GET' || request.method === 'DELETE')) {
    const meta = ctx.getMeta();
    if (!meta) {
      return Response.json({ ok: false, code: 'ROOM_NOT_FOUND', message: 'Room not found' }, { status: 404 });
    }
    const memberId = clampText(url.searchParams.get('memberId'), 48);
    if (
      !memberId ||
      !ctx.verifies(memberId, request.headers.get('X-Seat-Token')) ||
      !ctx.getMembers().some((m) => m.id === memberId)
    ) {
      return Response.json({ ok: false, code: 'SEAT_REQUIRED', message: 'Not a member' }, { status: 403 });
    }
    const mediaId = mediaMatch[1];
    const rows = [
      ...ctx.sql.exec<{
        id: string;
        kind: string;
        author_id: string;
        mime_type: string;
        data_b64: string;
        data_blob: ArrayBuffer | null;
      }>('SELECT id, kind, author_id, mime_type, data_b64, data_blob FROM sill_media WHERE id = ?', mediaId),
    ];
    if (rows.length === 0) {
      return Response.json({ ok: false, code: 'NOT_FOUND', message: 'Media not found' }, { status: 404 });
    }
    const item = rows[0];
    if (request.method === 'DELETE') {
      if (item.author_id !== memberId) {
        return Response.json(
          { ok: false, code: 'FORBIDDEN', message: 'Can only remove your own item' },
          { status: 403 }
        );
      }
      ctx.sql.exec('DELETE FROM sill_media WHERE id = ?', mediaId);
      if (item.kind === 'voice') {
        ctx.setKV(
          'sill_voices_meta',
          ctx.getSillVoices().filter((v) => v.id !== mediaId)
        );
      } else {
        ctx.setKV(
          'sill_photos_meta',
          ctx.getSillPhotos().filter((p) => p.id !== mediaId)
        );
      }
      ctx.bumpState();
      ctx.broadcastSnapshots();
      const snapshot = ctx.buildSnapshotFor(memberId);
      return Response.json({ ok: true, snapshot, selfId: memberId });
    }
    try {
      const bytes =
        item.data_blob && item.data_blob.byteLength > 0
          ? new Uint8Array(item.data_blob)
          : base64ToUint8Array(item.data_b64);
      return new Response(bytes, {
        status: 200,
        headers: {
          'Content-Type': item.mime_type,
          'Cache-Control': 'private, max-age=3600',
        },
      });
    } catch {
      return Response.json({ ok: false, code: 'BAD_REQUEST', message: 'Corrupt media data' }, { status: 500 });
    }
  }

  return null;
}

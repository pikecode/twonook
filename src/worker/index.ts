import type { CreateRoomRequest, CreateRoomResponse, RoomMetaResponse } from '../shared/protocol';
import { NookRoom } from './NookRoom';

export { NookRoom };

export interface Env {
  NOOK_ROOMS: DurableObjectNamespace<NookRoom>;
  ASSETS: Fetcher;
}

const ROOM_ID_ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789';

function generateRoomId(length = 8): string {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  let id = '';
  for (let i = 0; i < length; i++) {
    id += ROOM_ID_ALPHABET[bytes[i] % ROOM_ID_ALPHABET.length];
  }
  return id;
}

function isValidRoomId(roomId: string): boolean {
  return /^[a-z0-9]{6,12}$/i.test(roomId);
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    // Health check
    if (url.pathname === '/api/health') {
      return Response.json({ ok: true, service: 'twonook' });
    }

    // Create a new TwoNook room
    if (url.pathname === '/api/rooms' && request.method === 'POST') {
      let body: CreateRoomRequest;
      try {
        body = (await request.json()) as CreateRoomRequest;
      } catch {
        return Response.json({ error: 'Invalid JSON body' }, { status: 400 });
      }

      const nickname = (body.nickname ?? '').trim().slice(0, 24);
      if (!nickname) {
        return Response.json({ error: 'Nickname is required' }, { status: 400 });
      }

      const roomId = generateRoomId(8);
      const memberId = crypto.randomUUID().replace(/-/g, '').slice(0, 16);

      const id = env.NOOK_ROOMS.idFromName(roomId);
      const stub = env.NOOK_ROOMS.get(id);

      const initRes = await stub.fetch('https://nook.internal/internal/init', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          roomId,
          memberId,
          nickname,
          avatar: body.avatar ?? 'cat',
          vibe: body.vibe ?? 'justus',
          passcode: body.passcode ?? '',
        }),
      });

      if (!initRes.ok) {
        return Response.json({ error: 'Failed to create room' }, { status: 500 });
      }

      const payload: CreateRoomResponse = { roomId, memberId };
      return Response.json(payload, { status: 201 });
    }

    // Batch room status lookup for multi-nook switcher & homepage badges
    if (url.pathname === '/api/rooms/status' && request.method === 'POST') {
      let body: { roomIds?: string[]; memberIds?: Record<string, string> };
      try {
        body = (await request.json()) as { roomIds?: string[]; memberIds?: Record<string, string> };
      } catch {
        return Response.json({ error: 'Invalid JSON body' }, { status: 400 });
      }
      const uniqueIds = Array.from(
        new Set(
          (Array.isArray(body.roomIds) ? body.roomIds : [])
            .map((id) => (typeof id === 'string' ? id.trim().toLowerCase() : ''))
            .filter((id) => isValidRoomId(id))
        )
      ).slice(0, 12);

      const memberMap = body.memberIds && typeof body.memberIds === 'object' ? body.memberIds : {};

      const results = await Promise.all(
        uniqueIds.map(async (roomId) => {
          try {
            const id = env.NOOK_ROOMS.idFromName(roomId);
            const stub = env.NOOK_ROOMS.get(id);
            const viewerId = typeof memberMap[roomId] === 'string' ? memberMap[roomId] : '';
            const res = await stub.fetch(
              `https://nook.internal/internal/meta?roomId=${encodeURIComponent(roomId)}&viewerId=${encodeURIComponent(viewerId)}`
            );
            return (await res.json()) as RoomMetaResponse;
          } catch {
            return { exists: false, roomId } satisfies RoomMetaResponse;
          }
        })
      );

      return Response.json(
        { rooms: results },
        { headers: { 'Cache-Control': 'no-store' } }
      );
    }

    // HTTPS Fallback: Join room over HTTP/2 (works cleanly in WeChat even if wss:// stalls!)
    const joinMatch = url.pathname.match(/^\/api\/rooms\/([a-z0-9]{6,12})\/join$/i);
    if (joinMatch && request.method === 'POST') {
      const roomId = joinMatch[1].toLowerCase();
      const id = env.NOOK_ROOMS.idFromName(roomId);
      const stub = env.NOOK_ROOMS.get(id);
      const res = await stub.fetch('https://nook.internal/internal/join', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: await request.text(),
      });
      return new Response(res.body, {
        status: res.status,
        headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
      });
    }

    // HTTPS Fallback: Poll snapshot + heartbeat
    const snapMatch = url.pathname.match(/^\/api\/rooms\/([a-z0-9]{6,12})\/snapshot$/i);
    if (snapMatch && request.method === 'GET') {
      const roomId = snapMatch[1].toLowerCase();
      const memberId = url.searchParams.get('memberId') ?? '';
      const id = env.NOOK_ROOMS.idFromName(roomId);
      const stub = env.NOOK_ROOMS.get(id);
      const res = await stub.fetch(
        `https://nook.internal/internal/snapshot?memberId=${encodeURIComponent(memberId)}`
      );
      return new Response(res.body, {
        status: res.status,
        headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
      });
    }

    // HTTPS Fallback: Send room action over HTTP/2 POST
    const actionMatch = url.pathname.match(/^\/api\/rooms\/([a-z0-9]{6,12})\/action$/i);
    if (actionMatch && request.method === 'POST') {
      const roomId = actionMatch[1].toLowerCase();
      const id = env.NOOK_ROOMS.idFromName(roomId);
      const stub = env.NOOK_ROOMS.get(id);
      const res = await stub.fetch('https://nook.internal/internal/action', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: await request.text(),
      });
      return new Response(res.body, {
        status: res.status,
        headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
      });
    }

    // Check room metadata before joining
    const metaMatch = url.pathname.match(/^\/api\/rooms\/([a-z0-9]{6,12})$/i);
    if (metaMatch && request.method === 'GET') {
      const roomId = metaMatch[1].toLowerCase();
      const id = env.NOOK_ROOMS.idFromName(roomId);
      const stub = env.NOOK_ROOMS.get(id);
      const res = await stub.fetch(`https://nook.internal/internal/meta?roomId=${encodeURIComponent(roomId)}`);
      const data = (await res.json()) as RoomMetaResponse;
      return Response.json(data, {
        headers: { 'Cache-Control': 'no-store' },
      });
    }

    // WebSocket connection to NookRoom Durable Object
    const wsMatch = url.pathname.match(/^\/ws\/([a-z0-9]{6,12})$/i);
    if (wsMatch) {
      const roomId = wsMatch[1].toLowerCase();
      if (!isValidRoomId(roomId)) {
        return new Response('Invalid room ID', { status: 400 });
      }
      const id = env.NOOK_ROOMS.idFromName(roomId);
      const stub = env.NOOK_ROOMS.get(id);
      return stub.fetch(request);
    }

    // Fall back to static SPA assets
    if (env.ASSETS) {
      return env.ASSETS.fetch(request);
    }
    return new Response('Not Found', { status: 404 });
  },
} satisfies ExportedHandler<Env>;

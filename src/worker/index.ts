import type {
  AvatarId,
  CreateRoomRequest,
  CreateRoomResponse,
  HallwayIntent,
  HallwayWindow,
  PromptPackId,
  RoomMetaResponse,
  SoundTrackId,
} from '../shared/protocol';
import { APP_VERSION } from '../shared/version';
import { checkHallwayTextSafety } from '../shared/safety';
import { handleKeyRequest } from './personalKey';
import { NookRoom } from './NookRoom';

export { NookRoom };

export interface Env {
  NOOK_ROOMS: DurableObjectNamespace<NookRoom>;
  ASSETS: Fetcher;
  FEEDBACK_ADMIN_KEY?: string;
  RESEND_API_KEY?: string;
  EMAIL_FROM?: string;
  EMAIL_OTP_TEST_MODE?: string;
  VAPID_PUBLIC_KEY?: string;
  VAPID_PRIVATE_KEY?: string;
  VAPID_SUBJECT?: string;
}

const FEEDBACK_DO_NAME = '__feedback_inbox__';
const HALLWAY_DO_NAME = '__hallway_registry__';

const MAX_JSON_BODY_BYTES = 64 * 1024;
const MAX_ACTION_BODY_BYTES = 128 * 1024;
const MAX_MEDIA_BODY_BYTES = 320 * 1024;

async function readTextLimited(request: Request, maxBytes: number): Promise<string | null> {
  const declared = Number(request.headers.get('Content-Length') || '0');
  if (Number.isFinite(declared) && declared > maxBytes) return null;
  const text = await request.text();
  if (text.length > maxBytes) return null;
  return text;
}

function payloadTooLarge(): Response {
  return Response.json(
    { ok: false, code: 'PAYLOAD_TOO_LARGE', error: 'Request payload is too large' },
    { status: 413, headers: { 'Cache-Control': 'no-store' } }
  );
}

function withNoStoreIfHtml(res: Response): Response {
  const ct = (res.headers.get('content-type') || '').toLowerCase();
  if (!ct.includes('text/html')) return res;
  const headers = new Headers(res.headers);
  headers.set('Cache-Control', 'no-cache, no-store, must-revalidate');
  headers.set('X-Content-Type-Options', 'nosniff');
  headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  headers.set('X-Frame-Options', 'DENY');
  return new Response(res.body, {
    status: res.status,
    statusText: res.statusText,
    headers,
  });
}

function isLinkPreviewCrawler(ua: string): boolean {
  return /MicroMessenger|QQ\/|Weibo|Twitterbot|facebookexternalhit|Facebot|Slackbot|TelegramBot|Discordbot|WhatsApp|LinkedInBot|Applebot|Lark|Feishu|DingTalk|Googlebot|bingbot|YisouSpider|Sogou|Baiduspider|curl|bot|crawler|spider|preview/i.test(
    ua
  );
}

// Note: WeChat's in-app webview UA also contains MicroMessenger, so distinguish
// actual preview bots or non-browser link scrapers from normal interactive browser loads:
function shouldInjectDynamicOg(request: Request): boolean {
  const ua = request.headers.get('User-Agent') ?? '';
  // Real interactive browsers (mobile, tablet, and desktop WeChat/Safari/Chrome) send Sec-Fetch-Mode: navigate
  const secFetchMode = request.headers.get('Sec-Fetch-Mode') ?? '';
  if (secFetchMode === 'navigate') {
    return false;
  }
  return isLinkPreviewCrawler(ua);
}
function detectDeviceHint(ua: string): string {
  const s = ua || '';
  const isWeChat = /MicroMessenger/i.test(s);
  const isIOS = /iPhone|iPad|iPod/i.test(s);
  const isAndroid = /Android/i.test(s);
  const isMac = /Macintosh/i.test(s);
  const isWin = /Windows/i.test(s);
  const os = isIOS ? 'iOS' : isAndroid ? 'Android' : isMac ? 'macOS' : isWin ? 'Windows' : 'Other';
  const browser = isWeChat
    ? '微信'
    : /Edg\//i.test(s)
    ? 'Edge'
    : /Chrome\//i.test(s)
    ? 'Chrome'
    : /Safari\//i.test(s)
    ? 'Safari'
    : /Firefox\//i.test(s)
    ? 'Firefox'
    : 'Web';
  return `${os} · ${browser}`;
}

async function sha256Hex(input: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input));
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function getAnonymizedClientHash(request: Request): Promise<string> {
  const ip = (request.headers.get('CF-Connecting-IP') ?? '').trim();
  if (!ip || ip === '127.0.0.1' || ip === '::1') return '';
  return (await sha256Hex(`twonook-ip:${ip}`)).slice(0, 16);
}

async function isAuthorizedAdmin(request: Request, env: Env): Promise<boolean> {
  const auth = request.headers.get('Authorization') ?? '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  const expected = env.FEEDBACK_ADMIN_KEY?.trim() ?? '';
  if (!token || !expected) return false;
  const [a, b] = await Promise.all([sha256Hex(token), sha256Hex(expected)]);
  return a === b;
}

const ROOM_ID_ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789';
const VAULT_CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

function generateVaultCode(): string {
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  let raw = '';
  for (let i = 0; i < 8; i++) {
    raw += VAULT_CODE_ALPHABET[bytes[i] % VAULT_CODE_ALPHABET.length];
  }
  return `${raw.slice(0, 4)}-${raw.slice(4)}`;
}

function normalizeVaultCode(input: string): string | null {
  const cleaned = input.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (cleaned.length !== 8) return null;
  if (!/^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{8}$/.test(cleaned)) return null;
  return `${cleaned.slice(0, 4)}-${cleaned.slice(4)}`;
}

function normalizeVaultAlias(input: string): string | null {
  const trimmed = input.trim().replace(/\s+/g, ' ');
  if (trimmed.length < 2 || trimmed.length > 24) return null;
  return trimmed;
}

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

    // Note: Do NOT 301-redirect /api/* or /ws/* on www.twonook.com — browsers block cross-origin
    // POST redirects (Failed to fetch). Instead, www serves API/WS natively so existing www users
    // never break or lose localStorage, while empty www visitors canonicalize client-side before boot.

    if (url.pathname.startsWith('/api/key/')) {
      const isLocal = url.hostname === '127.0.0.1' || url.hostname === 'localhost';
      return handleKeyRequest(
        request,
        env.NOOK_ROOMS,
        detectDeviceHint(request.headers.get('User-Agent') ?? ''),
        {
          apiKey: env.RESEND_API_KEY?.trim() || undefined,
          from: env.EMAIL_FROM?.trim() || undefined,
          testMode: isLocal && env.EMAIL_OTP_TEST_MODE === '1',
        }
      );
    }

    // Health check & public runtime capability flags
    if (url.pathname === '/api/health') {
      const isLocal = url.hostname === '127.0.0.1' || url.hostname === 'localhost';
      const emailOtp = Boolean(
        env.RESEND_API_KEY?.trim() || (isLocal && env.EMAIL_OTP_TEST_MODE === '1')
      );
      const webPush = Boolean(env.VAPID_PUBLIC_KEY?.trim() && env.VAPID_PRIVATE_KEY?.trim());
      return Response.json(
        { ok: true, service: 'twonook', version: APP_VERSION, emailOtp, webPush },
        { headers: { 'Cache-Control': 'no-store' } }
      );
    }

    // Public Web Push VAPID configuration (public key only — safe to expose)
    if (url.pathname === '/api/push/config' && request.method === 'GET') {
      const pub = env.VAPID_PUBLIC_KEY?.trim() || '';
      const priv = env.VAPID_PRIVATE_KEY?.trim() || '';
      const enabled = Boolean(pub && priv);
      return Response.json(
        { enabled, publicKey: enabled ? pub : null },
        { headers: { 'Cache-Control': 'no-store' } }
      );
    }

    // Cloud Nook Book: create a new zero-signup personal backup vault (returns 8-char recovery code)
    if (url.pathname === '/api/vault/create' && request.method === 'POST') {
      let body: { rooms?: unknown[] } = {};
      try {
        body = (await request.json()) as { rooms?: unknown[] };
      } catch {
        // allow empty initial vault
      }
      const code = generateVaultCode();
      const hash = await sha256Hex(`twonook-vault:${code}`);
      const stub = env.NOOK_ROOMS.get(env.NOOK_ROOMS.idFromName(`__vault_${hash.slice(0, 24)}`));
      const res = await stub.fetch('https://nook.internal/internal/vault/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          rooms: Array.isArray(body.rooms) ? body.rooms : [],
          createIfMissing: true,
        }),
      });
      const data = (await res.json()) as Record<string, unknown>;
      return Response.json(
        { ...data, code },
        { status: res.ok ? 201 : res.status, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    // Cloud Nook Book: merge/sync or restore using an 8-char recovery code (XXXX-XXXX)
    if (url.pathname === '/api/vault/sync' && request.method === 'POST') {
      let body: {
        code?: string;
        rooms?: unknown[];
        removedRoomIds?: string[];
        preview?: boolean;
        targetRoomId?: string;
        checkSeats?: boolean;
      };
      try {
        body = (await request.json()) as {
          code?: string;
          rooms?: unknown[];
          removedRoomIds?: string[];
          preview?: boolean;
          targetRoomId?: string;
          checkSeats?: boolean;
        };
      } catch {
        return Response.json({ ok: false, errorCode: 'INVALID_CODE', error: 'Invalid JSON' }, { status: 400 });
      }
      const formatted = typeof body.code === 'string' ? normalizeVaultCode(body.code) : null;
      if (!formatted) {
        return Response.json(
          { ok: false, errorCode: 'INVALID_CODE', error: 'Recovery code must be 8 valid characters (XXXX-XXXX)' },
          { status: 400 }
        );
      }
      const hash = await sha256Hex(`twonook-vault:${formatted}`);
      const stub = env.NOOK_ROOMS.get(env.NOOK_ROOMS.idFromName(`__vault_${hash.slice(0, 24)}`));
      const res = await stub.fetch('https://nook.internal/internal/vault/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          rooms: Array.isArray(body.rooms) ? body.rooms : [],
          removedRoomIds: Array.isArray(body.removedRoomIds) ? body.removedRoomIds : [],
          createIfMissing: false,
          preview: body.preview === true,
          targetRoomId: body.targetRoomId,
          checkSeats: body.checkSeats === true,
        }),
      });
      const data = (await res.json()) as Record<string, unknown>;
      return Response.json(
        { ...data, code: formatted },
        { status: res.status, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    // Cloud Nook Book: bind a memorable alias + 4-6 digit PIN (creates or links to recovery code)
    if ((url.pathname === '/api/vault/bind-alias' || url.pathname === '/api/vault/change-pin') && request.method === 'POST') {
      const changeOnly = url.pathname === '/api/vault/change-pin';
      let body: { alias?: string; pin?: string; code?: string; rooms?: unknown[] };
      try {
        body = (await request.json()) as { alias?: string; pin?: string; code?: string; rooms?: unknown[] };
      } catch {
        return Response.json({ ok: false, errorCode: 'INVALID_ALIAS', error: 'Invalid JSON' }, { status: 400 });
      }
      const alias = typeof body.alias === 'string' ? normalizeVaultAlias(body.alias) : null;
      if (!alias) {
        return Response.json(
          { ok: false, errorCode: 'INVALID_ALIAS', error: 'Name must be 2–24 characters' },
          { status: 400 }
        );
      }
      const pin = typeof body.pin === 'string' ? body.pin.trim() : '';
      if (!/^\d{4,6}$/.test(pin)) {
        return Response.json(
          { ok: false, errorCode: 'INVALID_PIN', error: 'PIN must be 4–6 digits' },
          { status: 400 }
        );
      }
      const linkedCode = typeof body.code === 'string' ? normalizeVaultCode(body.code) : null;
      if (changeOnly && !linkedCode) {
        return Response.json({ok:false, errorCode:'INVALID_CODE'}, {status:400});
      }
      const candidateCode = linkedCode || generateVaultCode();
      const aliasHash = await sha256Hex(`twonook-vault-alias:${alias.toLowerCase()}`);
      const aliasStub = env.NOOK_ROOMS.get(
        env.NOOK_ROOMS.idFromName(`__vault_alias_${aliasHash.slice(0, 24)}`)
      );
      const bindRes = await aliasStub.fetch('https://nook.internal/internal/vault-alias/bind', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ alias, pin, recoveryCode: candidateCode, changeOnly }),
      });
      const bindData = (await bindRes.json()) as {
        ok?: boolean;
        alias?: string;
        recoveryCode?: string;
        errorCode?: string;
        error?: string;
      };
      // A PIN-only change must neither create a book nor upload any device data.
      if (changeOnly) {
        return Response.json({ok: bindRes.ok && !!bindData.ok, errorCode:bindData.errorCode},
          {status:bindRes.status, headers:{'Cache-Control':'no-store'}});
      }
      if (!bindRes.ok || !bindData.ok || !bindData.recoveryCode) {
        return Response.json(bindData, {
          status: bindRes.status,
          headers: { 'Cache-Control': 'no-store' },
        });
      }

      const vaultHash = await sha256Hex(`twonook-vault:${bindData.recoveryCode}`);
      const vaultStub = env.NOOK_ROOMS.get(
        env.NOOK_ROOMS.idFromName(`__vault_${vaultHash.slice(0, 24)}`)
      );
      const syncRes = await vaultStub.fetch('https://nook.internal/internal/vault/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          rooms: Array.isArray(body.rooms) ? body.rooms : [],
          createIfMissing: true,
        }),
      });
      const syncData = (await syncRes.json()) as Record<string, unknown>;
      return Response.json(
        { ...syncData, code: bindData.recoveryCode, alias: bindData.alias ?? alias },
        { status: syncRes.ok ? 200 : syncRes.status, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    // Cloud Nook Book: preview recovery using memorable alias + 4-6 digit PIN
    if (url.pathname === '/api/vault/restore-alias' && request.method === 'POST') {
      let body: { alias?: string; pin?: string; preview?: boolean; targetRoomId?: string };
      try {
        body = (await request.json()) as { alias?: string; pin?: string; preview?: boolean; targetRoomId?: string };
      } catch {
        return Response.json({ ok: false, errorCode: 'INVALID_ALIAS', error: 'Invalid JSON' }, { status: 400 });
      }
      const alias = typeof body.alias === 'string' ? normalizeVaultAlias(body.alias) : null;
      if (!alias) {
        return Response.json(
          { ok: false, errorCode: 'INVALID_ALIAS', error: 'Name must be 2–24 characters' },
          { status: 400 }
        );
      }
      const pin = typeof body.pin === 'string' ? body.pin.trim() : '';
      if (!/^\d{4,6}$/.test(pin)) {
        return Response.json(
          { ok: false, errorCode: 'INVALID_PIN', error: 'PIN must be 4–6 digits' },
          { status: 400 }
        );
      }
      const aliasHash = await sha256Hex(`twonook-vault-alias:${alias.toLowerCase()}`);
      const aliasStub = env.NOOK_ROOMS.get(
        env.NOOK_ROOMS.idFromName(`__vault_alias_${aliasHash.slice(0, 24)}`)
      );
      const resolveRes = await aliasStub.fetch('https://nook.internal/internal/vault-alias/resolve', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pin }),
      });
      const resolveData = (await resolveRes.json()) as {
        ok?: boolean;
        alias?: string;
        recoveryCode?: string;
        errorCode?: string;
        error?: string;
      };
      if (!resolveRes.ok || !resolveData.ok || !resolveData.recoveryCode) {
        return Response.json(resolveData, {
          status: resolveRes.status,
          headers: { 'Cache-Control': 'no-store' },
        });
      }

      const vaultHash = await sha256Hex(`twonook-vault:${resolveData.recoveryCode}`);
      const vaultStub = env.NOOK_ROOMS.get(
        env.NOOK_ROOMS.idFromName(`__vault_${vaultHash.slice(0, 24)}`)
      );
      const syncRes = await vaultStub.fetch('https://nook.internal/internal/vault/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          preview: true,
          targetRoomId: body.targetRoomId,
          createIfMissing: false,
        }),
      });
      const syncData = (await syncRes.json()) as Record<string, unknown>;
      return Response.json(
        { ...syncData, code: resolveData.recoveryCode, alias: resolveData.alias ?? alias },
        { status: syncRes.status, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    // Lit Windows Hallway: list open 1-person windows waiting for async stranger serendipity
    if (url.pathname === '/api/hallway' && request.method === 'GET') {
      const stub = env.NOOK_ROOMS.get(env.NOOK_ROOMS.idFromName(HALLWAY_DO_NAME));
      const res = await stub.fetch('https://nook.internal/internal/hallway');
      return new Response(res.body, {
        status: res.status,
        headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
      });
    }

    // Lit Windows Hallway: create a room & light it up in the public hallway
    if (url.pathname === '/api/hallway' && request.method === 'POST') {
      let body: {
        nickname?: string;
        avatar?: AvatarId;
        intent?: HallwayIntent;
        teaser?: string;
        promptPackId?: PromptPackId;
        promptId?: string;
        promptQuestion?: string;
        promptAnswer?: string;
        soundTrack?: SoundTrackId;
      };
      try {
        body = (await request.json()) as typeof body;
      } catch {
        return Response.json({ ok: false, error: 'Invalid JSON body' }, { status: 400 });
      }

      const nickname = (body.nickname ?? '').trim().slice(0, 24);
      const teaser = (body.teaser ?? '').trim().slice(0, 80);
      const promptAnswer = (body.promptAnswer ?? '').trim().slice(0, 400);
      if (!nickname || teaser.length < 2) {
        return Response.json({ ok: false, error: '请填写昵称和一句开场白' }, { status: 400 });
      }

      for (const field of [nickname, teaser, promptAnswer]) {
        const check = checkHallwayTextSafety(field);
        if (!check.ok) {
          return Response.json({ ok: false, error: check.reasonZh, code: 'UNSAFE_TEXT' }, { status: 400 });
        }
      }

      const clientHash = await getAnonymizedClientHash(request);
      const hallStub = env.NOOK_ROOMS.get(env.NOOK_ROOMS.idFromName(HALLWAY_DO_NAME));
      if (clientHash) {
        const precheck = await hallStub.fetch('https://nook.internal/internal/hallway/check', {
          method: 'POST',
          headers: { 'X-Client-Hash': clientHash },
        });
        if (!precheck.ok) {
          return new Response(precheck.body, {
            status: precheck.status,
            headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
          });
        }
      }

      const roomId = generateRoomId(8);
      const seatToken = crypto.randomUUID();
      const memberId = crypto.randomUUID().replace(/-/g, '').slice(0, 16);
      const intent: HallwayIntent = body.intent ?? 'quiet';
      const vibe = intent === 'rain' ? 'study' : 'icebreaker';

      const roomStub = env.NOOK_ROOMS.get(env.NOOK_ROOMS.idFromName(roomId));
      const initRes = await roomStub.fetch('https://nook.internal/internal/init', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          roomId,
          memberId,
          seatToken,
          nickname,
          avatar: body.avatar ?? 'cat',
          vibe,
          isPublicHallway: true,
          initialSoundTrack: intent === 'rain' ? body.soundTrack ?? 'rain' : undefined,
          initialPrompt:
            intent === 'prompt' && body.promptId && promptAnswer
              ? { packId: body.promptPackId ?? 'icebreaker', promptId: body.promptId, answer: promptAnswer }
              : undefined,
          initialWhisper: intent !== 'prompt' ? teaser : undefined,
        }),
      });

      if (!initRes.ok) {
        return Response.json({ ok: false, error: 'Failed to open window' }, { status: 500 });
      }

      const hallPayload: Partial<HallwayWindow> = {
        roomId,
        hostName: nickname,
        hostAvatar: body.avatar ?? 'cat',
        intent,
        teaser,
        promptQuestion: intent === 'prompt' ? body.promptQuestion : undefined,
        soundTrack: intent === 'rain' ? body.soundTrack ?? 'rain' : undefined,
      };
      const hallRes = await hallStub.fetch('https://nook.internal/internal/hallway', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(clientHash ? { 'X-Client-Hash': clientHash } : {}),
        },
        body: JSON.stringify(hallPayload),
      });
      if (hallRes.status === 429) {
        return new Response(hallRes.body, {
          status: 429,
          headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
        });
      }

      const response: CreateRoomResponse = { roomId, memberId, seatToken };
      return Response.json(response, { status: 201, headers: { 'Cache-Control': 'no-store' } });
    }

    // Submit user feedback (public, zero external dependencies)
    if (url.pathname === '/api/feedback' && request.method === 'POST') {
      let body: Record<string, unknown>;
      try {
        body = (await request.json()) as Record<string, unknown>;
      } catch {
        return Response.json({ ok: false, error: 'Invalid JSON body' }, { status: 400 });
      }
      const clientHash = await getAnonymizedClientHash(request);
      const stub = env.NOOK_ROOMS.get(env.NOOK_ROOMS.idFromName(FEEDBACK_DO_NAME));
      const res = await stub.fetch('https://nook.internal/internal/feedback', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(clientHash ? { 'X-Client-Hash': clientHash } : {}),
        },
        body: JSON.stringify({
          category: body.category,
          content: body.content,
          contact: body.contact,
          page: body.page,
          lang: body.lang,
          device: detectDeviceHint(request.headers.get('User-Agent') ?? ''),
        }),
      });
      return new Response(res.body, {
        status: res.status,
        headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
      });
    }

    // Admin: read privacy-first anonymous daily funnel counters
    if (url.pathname === '/api/admin/metrics' && request.method === 'GET') {
      if (!(await isAuthorizedAdmin(request, env))) {
        return Response.json({ ok: false, error: 'Unauthorized' }, { status: 401 });
      }
      const stub = env.NOOK_ROOMS.get(env.NOOK_ROOMS.idFromName(FEEDBACK_DO_NAME));
      const res = await stub.fetch('https://nook.internal/internal/metrics');
      return new Response(res.body, {
        status: res.status,
        headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
      });
    }

    // Admin: list all feedback items
    if (url.pathname === '/api/feedback' && request.method === 'GET') {
      if (!(await isAuthorizedAdmin(request, env))) {
        return Response.json({ ok: false, error: 'Unauthorized' }, { status: 401 });
      }
      const stub = env.NOOK_ROOMS.get(env.NOOK_ROOMS.idFromName(FEEDBACK_DO_NAME));
      const res = await stub.fetch('https://nook.internal/internal/feedback');
      return new Response(res.body, {
        status: res.status,
        headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
      });
    }

    // Admin: delete a feedback item
    const fbDelMatch = url.pathname.match(/^\/api\/feedback\/([a-z0-9-]+)$/i);
    if (fbDelMatch && request.method === 'DELETE') {
      if (!(await isAuthorizedAdmin(request, env))) {
        return Response.json({ ok: false, error: 'Unauthorized' }, { status: 401 });
      }
      const stub = env.NOOK_ROOMS.get(env.NOOK_ROOMS.idFromName(FEEDBACK_DO_NAME));
      const res = await stub.fetch(
        `https://nook.internal/internal/feedback?id=${encodeURIComponent(fbDelMatch[1])}`,
        { method: 'DELETE' }
      );
      return new Response(res.body, {
        status: res.status,
        headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
      });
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
      const seatToken = crypto.randomUUID();
      const memberId = crypto.randomUUID().replace(/-/g, '').slice(0, 16);

      const id = env.NOOK_ROOMS.idFromName(roomId);
      const stub = env.NOOK_ROOMS.get(id);

      const initRes = await stub.fetch('https://nook.internal/internal/init', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          roomId,
          memberId,
          seatToken,
          nickname,
          avatar: body.avatar ?? 'cat',
          vibe: body.vibe ?? 'justus',
          passcode: body.passcode ?? '',
          initialMode: body.initialMode,
        }),
      });

      if (!initRes.ok) {
        return Response.json({ error: 'Failed to create room' }, { status: 500 });
      }

      const payload: CreateRoomResponse = { roomId, memberId, seatToken };
      return Response.json(payload, { status: 201, headers: { 'Cache-Control': 'no-store' } });
    }

    // Batch room status lookup for multi-nook switcher & homepage badges
    if (url.pathname === '/api/rooms/status' && request.method === 'POST') {
      let body: { roomIds?: string[]; memberIds?: Record<string, string>; seatTokens?: Record<string, string> };
      try {
        body = (await request.json()) as { roomIds?: string[]; memberIds?: Record<string, string>; seatTokens?: Record<string, string> };
      } catch {
        return Response.json({ error: 'Invalid JSON body' }, { status: 400 });
      }
      const uniqueIds = Array.from(
        new Set(
          (Array.isArray(body.roomIds) ? body.roomIds : [])
            .map((id) => (typeof id === 'string' ? id.trim().toLowerCase() : ''))
            .filter((id) => isValidRoomId(id))
        )
      ).slice(0, 30);

      const memberMap = body.memberIds && typeof body.memberIds === 'object' ? body.memberIds : {};

      const results = await Promise.all(
        uniqueIds.map(async (roomId) => {
          try {
            const id = env.NOOK_ROOMS.idFromName(roomId);
            const stub = env.NOOK_ROOMS.get(id);
            const viewerId = typeof memberMap[roomId] === 'string' ? memberMap[roomId] : '';
            const res = await stub.fetch(
              `https://nook.internal/internal/meta?roomId=${encodeURIComponent(roomId)}&viewerId=${encodeURIComponent(viewerId)}`,
              {
                headers: { 'X-Seat-Token': body.seatTokens?.[roomId] ?? '' },
                signal: AbortSignal.timeout(4000),
              }
            );
            return (await res.json()) as RoomMetaResponse;
          } catch {
            return null;
          }
        })
      );

      return Response.json(
        { rooms: results.filter(Boolean) },
        { headers: { 'Cache-Control': 'no-store' } }
      );
    }

    // Reclaim an existing seat (personal seat code + optional room passcode)
    const reclaimMatch = url.pathname.match(/^\/api\/rooms\/([a-z0-9]{6,12})\/reclaim$/i);
    if (reclaimMatch && request.method === 'POST') {
      const rawBody = await readTextLimited(request, MAX_JSON_BODY_BYTES);
      if (rawBody === null) return payloadTooLarge();
      const roomId = reclaimMatch[1].toLowerCase();
      const id = env.NOOK_ROOMS.idFromName(roomId);
      const stub = env.NOOK_ROOMS.get(id);
      const res = await stub.fetch('https://nook.internal/internal/reclaim', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: rawBody,
      });
      return new Response(res.body, {
        status: res.status,
        headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
      });
    }

    // Partner Seat-Return Invite (7-day one-time mutual-trust link with optional issuer approval)
    const rejoinMatch = url.pathname.match(
      /^\/api\/rooms\/([a-z0-9]{6,12})\/rejoin-(create|revoke|preview|accept|decide)$/i
    );
    if (rejoinMatch && request.method === 'POST') {
      const rawBody = await readTextLimited(request, MAX_JSON_BODY_BYTES);
      if (rawBody === null) return payloadTooLarge();
      const roomId = rejoinMatch[1].toLowerCase();
      const op = rejoinMatch[2].toLowerCase();
      const id = env.NOOK_ROOMS.idFromName(roomId);
      const stub = env.NOOK_ROOMS.get(id);
      const res = await stub.fetch(`https://nook.internal/internal/rejoin-${op}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Seat-Token': request.headers.get('X-Seat-Token') ?? '',
          'X-Device-Hint': detectDeviceHint(request.headers.get('User-Agent') ?? ''),
        },
        body: rawBody,
      });
      return new Response(res.body, {
        status: res.status,
        headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
      });
    }

    // Reverse Knock-to-Rejoin (partner outside knocks -> member inside approves in 1 tap)
    const knockMatch = url.pathname.match(
      /^\/api\/rooms\/([a-z0-9]{6,12})\/knock-(request|poll|decide)$/i
    );
    if (knockMatch && request.method === 'POST') {
      const rawBody = await readTextLimited(request, MAX_JSON_BODY_BYTES);
      if (rawBody === null) return payloadTooLarge();
      const roomId = knockMatch[1].toLowerCase();
      const op = knockMatch[2].toLowerCase();
      const id = env.NOOK_ROOMS.idFromName(roomId);
      const stub = env.NOOK_ROOMS.get(id);
      const res = await stub.fetch(`https://nook.internal/internal/knock-${op}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Seat-Token': request.headers.get('X-Seat-Token') ?? '',
          'X-Device-Hint': detectDeviceHint(request.headers.get('User-Agent') ?? ''),
        },
        body: rawBody,
      });
      return new Response(res.body, {
        status: res.status,
        headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
      });
    }

    // Self Cross-Browser Seat Carry (5-min single-use link to bring own seat to WeChat/Safari/PC without kicking old device)
    const carryMatch = url.pathname.match(
      /^\/api\/rooms\/([a-z0-9]{6,12})\/carry-(create|accept)$/i
    );
    if (carryMatch && request.method === 'POST') {
      const rawBody = await readTextLimited(request, MAX_JSON_BODY_BYTES);
      if (rawBody === null) return payloadTooLarge();
      const roomId = carryMatch[1].toLowerCase();
      const op = carryMatch[2].toLowerCase();
      const id = env.NOOK_ROOMS.idFromName(roomId);
      const stub = env.NOOK_ROOMS.get(id);
      const res = await stub.fetch(`https://nook.internal/internal/carry-${op}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Seat-Token': request.headers.get('X-Seat-Token') ?? '',
          'X-Device-Hint': detectDeviceHint(request.headers.get('User-Agent') ?? ''),
        },
        body: rawBody,
      });
      return new Response(res.body, {
        status: res.status,
        headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
      });
    }

    // Explicitly revoke all other coexisting environments for the caller's own seat
    const revokeOthersMatch = url.pathname.match(
      /^\/api\/rooms\/([a-z0-9]{6,12})\/seat-devices\/revoke-others$/i
    );
    if (revokeOthersMatch && request.method === 'POST') {
      const rawBody = await readTextLimited(request, MAX_JSON_BODY_BYTES);
      if (rawBody === null) return payloadTooLarge();
      const roomId = revokeOthersMatch[1].toLowerCase();
      const id = env.NOOK_ROOMS.idFromName(roomId);
      const stub = env.NOOK_ROOMS.get(id);
      const res = await stub.fetch('https://nook.internal/internal/seat-devices/revoke-others', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Seat-Token': request.headers.get('X-Seat-Token') ?? '',
        },
        body: rawBody,
      });
      return new Response(res.body, {
        status: res.status,
        headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
      });
    }

    // HTTPS Fallback: Join room over HTTP/2 (works cleanly in WeChat even if wss:// stalls!)
    const joinMatch = url.pathname.match(/^\/api\/rooms\/([a-z0-9]{6,12})\/join$/i);
    if (joinMatch && request.method === 'POST') {
      const rawBody = await readTextLimited(request, MAX_JSON_BODY_BYTES);
      if (rawBody === null) return payloadTooLarge();
      const roomId = joinMatch[1].toLowerCase();
      const id = env.NOOK_ROOMS.idFromName(roomId);
      const stub = env.NOOK_ROOMS.get(id);
      const res = await stub.fetch('https://nook.internal/internal/join', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: rawBody,
      });
      return new Response(res.body, {
        status: res.status,
        headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
      });
    }

    // HTTPS Fallback: Poll snapshot + heartbeat (supports incremental ?since= unchanged short-circuit!)
    const snapMatch = url.pathname.match(/^\/api\/rooms\/([a-z0-9]{6,12})\/snapshot$/i);
    if (snapMatch && request.method === 'GET') {
      const roomId = snapMatch[1].toLowerCase();
      const memberId = url.searchParams.get('memberId') ?? '';
      const since = url.searchParams.get('since') ?? '';
      const id = env.NOOK_ROOMS.idFromName(roomId);
      const stub = env.NOOK_ROOMS.get(id);
      const res = await stub.fetch(
        `https://nook.internal/internal/snapshot?memberId=${encodeURIComponent(memberId)}&since=${encodeURIComponent(since)}`,
        { headers: { 'X-Seat-Token': request.headers.get('X-Seat-Token') ?? '' } }
      );
      return new Response(res.body, {
        status: res.status,
        headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
      });
    }

    // Authenticated Web Push subscription management for a specific nook
    const pushMatch = url.pathname.match(/^\/api\/rooms\/([a-z0-9]{6,12})\/push\/(subscribe|unsubscribe|status)$/i);
    if (pushMatch && request.method === 'POST') {
      const rawBody = await readTextLimited(request, MAX_JSON_BODY_BYTES);
      if (rawBody === null) return payloadTooLarge();
      const roomId = pushMatch[1].toLowerCase();
      const op = pushMatch[2].toLowerCase();
      const id = env.NOOK_ROOMS.idFromName(roomId);
      const stub = env.NOOK_ROOMS.get(id);
      const res = await stub.fetch(`https://nook.internal/internal/push/${op}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Seat-Token': request.headers.get('X-Seat-Token') ?? '',
        },
        body: rawBody,
      });
      return new Response(res.body, {
        status: res.status,
        headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
      });
    }

    // Authenticated Sill Media: upload voice vinyl / live Polaroid photo, fetch binary, or delete own item
    const mediaUploadMatch = url.pathname.match(/^\/api\/rooms\/([a-z0-9]{6,12})\/media\/(voice|photo)$/i);
    if (mediaUploadMatch && request.method === 'POST') {
      const rawBody = await readTextLimited(request, MAX_MEDIA_BODY_BYTES);
      if (rawBody === null) return payloadTooLarge();
      const roomId = mediaUploadMatch[1].toLowerCase();
      const kind = mediaUploadMatch[2].toLowerCase();
      const id = env.NOOK_ROOMS.idFromName(roomId);
      const stub = env.NOOK_ROOMS.get(id);
      const res = await stub.fetch(`https://nook.internal/internal/media/${kind}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Seat-Token': request.headers.get('X-Seat-Token') ?? '',
        },
        body: rawBody,
      });
      return new Response(res.body, {
        status: res.status,
        headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
      });
    }

    const mediaItemMatch = url.pathname.match(/^\/api\/rooms\/([a-z0-9]{6,12})\/media\/([a-z0-9_-]{8,64})$/i);
    if (mediaItemMatch && (request.method === 'GET' || request.method === 'DELETE')) {
      const roomId = mediaItemMatch[1].toLowerCase();
      const mediaId = mediaItemMatch[2];
      const id = env.NOOK_ROOMS.idFromName(roomId);
      const stub = env.NOOK_ROOMS.get(id);
      const res = await stub.fetch(
        `https://nook.internal/internal/media/${encodeURIComponent(mediaId)}${url.search}`,
        {
          method: request.method,
          headers: { 'X-Seat-Token': request.headers.get('X-Seat-Token') ?? '' },
        }
      );
      const headers = new Headers();
      headers.set('Content-Type', res.headers.get('Content-Type') ?? 'application/octet-stream');
      headers.set('X-Content-Type-Options', 'nosniff');
      if (request.method === 'GET' && res.ok) {
        headers.set('Content-Security-Policy', "default-src 'none'; sandbox");
      }
      headers.set(
        'Cache-Control',
        request.method === 'GET' && res.ok ? 'private, max-age=3600' : 'no-store'
      );
      return new Response(res.body, { status: res.status, headers });
    }

    // Authenticated paginated wall-note / Polaroid archive history
    const wallNotesMatch = url.pathname.match(/^\/api\/rooms\/([a-z0-9]{6,12})\/wall-notes$/i);
    if (wallNotesMatch && request.method === 'GET') {
      const roomId = wallNotesMatch[1].toLowerCase();
      const id = env.NOOK_ROOMS.idFromName(roomId);
      const stub = env.NOOK_ROOMS.get(id);
      const res = await stub.fetch(
        `https://nook.internal/internal/wall-notes${url.search}`,
        { headers: { 'X-Seat-Token': request.headers.get('X-Seat-Token') ?? '' } }
      );
      return new Response(res.body, {
        status: res.status,
        headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
      });
    }

    // HTTPS Fallback: Send room action over HTTP/2 POST
    const actionMatch = url.pathname.match(/^\/api\/rooms\/([a-z0-9]{6,12})\/action$/i);
    if (actionMatch && request.method === 'POST') {
      const rawBody = await readTextLimited(request, MAX_ACTION_BODY_BYTES);
      if (rawBody === null) return payloadTooLarge();
      const roomId = actionMatch[1].toLowerCase();
      const id = env.NOOK_ROOMS.idFromName(roomId);
      const stub = env.NOOK_ROOMS.get(id);
      const res = await stub.fetch('https://nook.internal/internal/action', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Seat-Token': request.headers.get('X-Seat-Token') ?? '' },
        body: rawBody,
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

    // Dynamic OG meta tags for /r/:roomId invite links — only query DO for link preview crawlers
    // so real human mobile browsers receive static SPA HTML with zero extra DO roundtrip!
    const roomPageMatch = url.pathname.match(/^\/r\/([a-z0-9]{6,12})\/?$/i);
    if (roomPageMatch && request.method === 'GET' && env.ASSETS) {
      const roomId = roomPageMatch[1].toLowerCase();
      const rawAssetRes = await env.ASSETS.fetch(new Request(new URL('/', url.origin), request));
      const assetRes = withNoStoreIfHtml(rawAssetRes);
      if (!shouldInjectDynamicOg(request)) {
        return assetRes;
      }
      try {
        const stub = env.NOOK_ROOMS.get(env.NOOK_ROOMS.idFromName(roomId));
        const metaRes = await stub.fetch(
          `https://nook.internal/internal/meta?roomId=${encodeURIComponent(roomId)}&source=og`,
          { signal: AbortSignal.timeout(1500) }
        );
        const meta = (await metaRes.json()) as RoomMetaResponse;
        if (meta.exists && meta.memberNames && meta.memberNames.length > 0) {
          const host = meta.memberNames[0];
          const ua = request.headers.get('User-Agent') ?? '';
          const acceptLang = request.headers.get('Accept-Language') ?? '';
          const preferZh =
            /[\u4e00-\u9fff]/.test(host) ||
            /MicroMessenger|QQ\/|Weibo|Lark|Feishu|DingTalk/i.test(ua) ||
            /^zh/i.test(acceptLang);
          const isIcebreaker = meta.vibe === 'icebreaker';
          const isPendingQuiz = meta.activeChallenge === 'quiz';
          const isPendingPic = meta.activeChallenge === 'pictionary';
          const ogTitle = preferZh
            ? isPendingQuiz
              ? isIcebreaker
                ? `✨ ${host} 已答好 5 道破冰题，30 秒测咱俩合拍度 · TwoNook`
                : `✨ ${host} 已答好 5 道默契题，等你 30 秒揭晓合拍度 · TwoNook`
              : isPendingPic
              ? `🎨 ${host} 刚画好一幅画等你来猜 · TwoNook`
              : meta.hasPendingPrompt
              ? `${host} 偷偷锁好了一道盲答题，等你翻牌 · TwoNook`
              : isIcebreaker
              ? `👋 ${host} 邀你 30 秒破冰不尬聊 · TwoNook`
              : meta.soundscapeActive
              ? `${host} 点开了窗外雨声，进来一起听会儿吧 · TwoNook`
              : `${host} 在安静角落里等你 · TwoNook`
            : isPendingQuiz
            ? isIcebreaker
              ? `✨ ${host} sealed 5 icebreaker picks — see how well you match · TwoNook`
              : `✨ ${host} sealed a 5-Q sync quiz — unlock your match in 30s · TwoNook`
            : isPendingPic
            ? `🎨 ${host} sketched something for you to guess · TwoNook`
            : meta.hasPendingPrompt
            ? `${host} locked in a blind prompt — answer to flip both · TwoNook`
            : isIcebreaker
            ? `👋 ${host} invited you to a 30s no-awkwardness icebreaker · TwoNook`
            : meta.soundscapeActive
            ? `${host} turned on rain by the window — come listen · TwoNook`
            : `${host} is waiting in a quiet nook for two · TwoNook`;
          const ogDesc = preferZh
            ? isPendingQuiz
              ? '纯网页小测试 · 免下载免注册，点开 30 秒选完就能当场揭晓彼此答案与合拍度 →'
              : isPendingPic
              ? '免下载免注册，点开猜猜对方画的是什么，顺便开启轻松破冰 →'
              : meta.hasPendingPrompt
              ? '不用下载，点进来写完你的答案就能同时翻开彼此的心思 →'
              : isIcebreaker
              ? '告别「在干嘛/吃了吗」尬聊，免下载免注册，30 秒合拍 5 连测 + 3 阶破冰话题 →'
              : '不用下载、不用注册，3 秒推门进来同听细雨、轻碰抱抱、翻两张默契卡。'
            : isPendingQuiz
            ? 'No app, no signup — answer 5 quick picks to reveal both answers & your match score →'
            : isPendingPic
            ? 'No download or account — tap to guess what they drew and jump right in →'
            : meta.hasPendingPrompt
            ? 'No download needed — write your answer to flip both cards at once →'
            : isIcebreaker
            ? 'Skip awkward small talk — no app or signup, just a 30-second 5-Q sync quiz & cozy prompts →'
            : 'No download, no signup, no streak anxiety — step in to listen to rain, doodle live, and play async Gomoku.';
          const ogOrigin = url.hostname === 'www.twonook.com' ? 'https://twonook.com' : url.origin;
          const ogUrl = `${ogOrigin}/r/${roomId}`;

          return new HTMLRewriter()
            .on('title', {
              element(el) {
                el.setInnerContent(ogTitle);
              },
            })
            .on('meta[property="og:title"], meta[name="twitter:title"]', {
              element(el) {
                el.setAttribute('content', ogTitle);
              },
            })
            .on('meta[property="og:description"], meta[name="twitter:description"], meta[name="description"]', {
              element(el) {
                el.setAttribute('content', ogDesc);
              },
            })
            .on('meta[property="og:url"]', {
              element(el) {
                el.setAttribute('content', ogUrl);
              },
            })
            .transform(assetRes);
        }
      } catch {
        // Fall through to default SPA HTML cleanly
      }
      return assetRes;
    }

    // Never serve SPA HTML (or immutable cache headers!) for missing/retired hashed assets.
    if (url.pathname.startsWith('/assets/')) {
      return new Response('Asset not found', {
        status: 404,
        headers: {
          'Cache-Control': 'no-store',
          'X-Content-Type-Options': 'nosniff',
        },
      });
    }

    // Fall back to static SPA assets (or SPA index.html for client-side routes like /admin/feedback)
    if (env.ASSETS) {
      const assetRes = await env.ASSETS.fetch(request);
      if (assetRes.status !== 404) {
        return withNoStoreIfHtml(assetRes);
      }
      if (
        (request.method === 'GET' || request.method === 'HEAD') &&
        !url.pathname.startsWith('/api/') &&
        !url.pathname.startsWith('/ws/') &&
        !/\.[a-z0-9]{1,8}$/i.test(url.pathname)
      ) {
        return withNoStoreIfHtml(await env.ASSETS.fetch(new Request(new URL('/', url.origin), request)));
      }
      return new Response('Not Found', {
        status: 404,
        headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' },
      });
    }
    return new Response('Not Found', { status: 404 });
  },
} satisfies ExportedHandler<Env>;

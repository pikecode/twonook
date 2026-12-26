import type {
  AvatarId,
  FeatureMetricKey,
  FeedbackCategory,
  FeedbackItem,
  HallwayIntent,
  HallwayWindow,
  RelationshipVibe,
  SoundTrackId,
} from '../shared/protocol';
import { getTodayKey } from '../shared/dailyContent';
import { VALID_AVATARS, clampText } from './fields';

export type FunnelField =
  | 'created'
  | 'invite_opened'
  | 'second_joined'
  | 'both_interacted'
  | 'next_day_return'
  | 'day7_return';

const VALID_FUNNEL_FIELDS = new Set<FunnelField>([
  'created',
  'invite_opened',
  'second_joined',
  'both_interacted',
  'next_day_return',
  'day7_return',
]);
const VALID_VIBE_FUNNEL_FIELDS = new Set<FunnelField>([
  'created',
  'second_joined',
  'next_day_return',
  'day7_return',
]);
const VALID_VIBES = new Set<RelationshipVibe>([
  'couple',
  'besties',
  'study',
  'justus',
  'icebreaker',
  'family',
]);
const VALID_FEATURES = new Set<FeatureMetricKey>([
  'nudge',
  'whisper',
  'soundscape',
  'quiz',
  'prompt',
  'pictionary',
  'gomoku',
  'doodle',
  'capsule',
  'wellness',
  'care',
  'sill_echo',
  'chime',
  'gifts',
  'love36',
  'sill_voice',
  'sill_photo',
  'daily_exchange',
]);
const VALID_INTENTS = new Set<HallwayIntent>(['prompt', 'rain', 'doodle', 'quiet']);
const VALID_TRACKS = new Set<SoundTrackId>([
  'rain',
  'ocean',
  'fireplace',
  'stream',
  'bowl',
  'wind',
  'pink',
  'christmas',
  'jog_beat',
  'cardio_rhythm',
]);
const VALID_FEEDBACK_CATEGORIES = new Set<FeedbackCategory>(['idea', 'bug', 'love', 'report']);
const TWENTY_FOUR_HOURS_MS = 24 * 60 * 60 * 1000;
const THROTTLE_WINDOW_MS = 10 * 60 * 1000;
const FEEDBACK_MAX_PER_WINDOW = 5;
const HALLWAY_MAX_PER_WINDOW = 4;
const FEEDBACK_DEDUP_MS = 5 * 60 * 1000;

export interface RateWindowState {
  hits: number[];
  lastContent?: string;
  lastContentAt?: number;
}

export function evaluateThrottle(
  prev: RateWindowState | null,
  now: number,
  maxHits: number,
  windowMs = THROTTLE_WINDOW_MS
): { allowed: boolean; next: RateWindowState } {
  const recent = (prev?.hits ?? []).filter((ts) => now - ts < windowMs);
  if (recent.length >= maxHits) {
    return { allowed: false, next: { ...prev, hits: recent } };
  }
  return { allowed: true, next: { ...prev, hits: [...recent, now] } };
}

export interface SingletonStore {
  sql: SqlStorage;
  getKV: <T>(key: string) => T | null;
  setKV: (key: string, value: unknown) => void;
}

export async function handleHallwayOrFeedbackRequest(
  store: SingletonStore,
  url: URL,
  request: Request
): Promise<Response | null> {
  const clientHash = clampText(request.headers.get('X-Client-Hash') ?? '', 32);

  // Internal feedback inbox endpoints (only invoked on singleton '__feedback_inbox__' DO)
  if (url.pathname === '/internal/feedback' && request.method === 'POST') {
    let body: {
      category?: string;
      content?: string;
      contact?: string;
      page?: string;
      lang?: string;
      device?: string;
    };
    try {
      body = (await request.json()) as typeof body;
    } catch {
      return Response.json({ ok: false, error: 'Invalid JSON' }, { status: 400 });
    }
    const content = clampText(body.content, 600);
    if (content.length < 2) {
      return Response.json({ ok: false, error: 'Feedback is too short' }, { status: 400 });
    }
    const now = Date.now();
    if (clientHash) {
      const rateKey = `rl:fb:${clientHash}`;
      const prev = store.getKV<RateWindowState>(rateKey);
      if (
        prev?.lastContent === content &&
        prev.lastContentAt &&
        now - prev.lastContentAt < FEEDBACK_DEDUP_MS
      ) {
        return Response.json({ ok: true, deduplicated: true }, { status: 200 });
      }
      const check = evaluateThrottle(prev, now, FEEDBACK_MAX_PER_WINDOW);
      if (!check.allowed) {
        store.setKV(rateKey, check.next);
        return Response.json(
          { ok: false, code: 'RATE_LIMITED', error: 'Too many submissions, please try again later' },
          { status: 429 }
        );
      }
      store.setKV(rateKey, { ...check.next, lastContent: content, lastContentAt: now });
    }

    const category: FeedbackCategory = VALID_FEEDBACK_CATEGORIES.has(body.category as FeedbackCategory)
      ? (body.category as FeedbackCategory)
      : 'idea';
    const item: FeedbackItem = {
      id: crypto.randomUUID().slice(0, 12),
      category,
      content,
      contact: clampText(body.contact, 80) || undefined,
      page: clampText(body.page, 40) || undefined,
      lang: body.lang === 'en' ? 'en' : 'zh',
      device: clampText(body.device, 60) || undefined,
      createdAt: now,
    };
    store.sql.exec(
      'INSERT INTO feedback_items (id, data, created_at) VALUES (?, ?, ?)',
      item.id,
      JSON.stringify(item),
      now
    );
    store.sql.exec(
      'DELETE FROM feedback_items WHERE id NOT IN (SELECT id FROM feedback_items ORDER BY created_at DESC LIMIT 500)'
    );
    return Response.json({ ok: true, id: item.id }, { status: 201 });
  }

  if (url.pathname === '/internal/feedback' && request.method === 'GET') {
    const rows = [
      ...store.sql.exec<{ data: string }>(
        'SELECT data FROM feedback_items ORDER BY created_at DESC LIMIT 200'
      ),
    ];
    const items = rows
      .map((r) => {
        try {
          return JSON.parse(r.data) as FeedbackItem;
        } catch {
          return null;
        }
      })
      .filter((x): x is FeedbackItem => x !== null);
    return Response.json({ ok: true, items, total: items.length });
  }

  if (url.pathname === '/internal/feedback' && request.method === 'DELETE') {
    const id = clampText(url.searchParams.get('id'), 48);
    if (!id) {
      return Response.json({ ok: false, error: 'Missing id' }, { status: 400 });
    }
    store.sql.exec('DELETE FROM feedback_items WHERE id = ?', id);
    return Response.json({ ok: true });
  }

  // Privacy-first anonymous daily funnel counters (stored on singleton '__feedback_inbox__' DO; zero PII)
  if (url.pathname === '/internal/metrics/hit' && request.method === 'POST') {
    let body: { day?: string; field?: FunnelField; vibe?: RelationshipVibe };
    try {
      body = (await request.json()) as { day?: string; field?: FunnelField; vibe?: RelationshipVibe };
    } catch {
      return Response.json({ ok: false }, { status: 400 });
    }
    const day = typeof body.day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.day) ? body.day : null;
    const field = body.field && VALID_FUNNEL_FIELDS.has(body.field) ? body.field : null;
    if (!day || !field) return Response.json({ ok: false }, { status: 400 });
    store.sql.exec(
      `INSERT INTO daily_metrics (day, ${field}) VALUES (?, 1) ON CONFLICT(day) DO UPDATE SET ${field} = ${field} + 1`,
      day
    );
    store.sql.exec(
      'DELETE FROM daily_metrics WHERE day NOT IN (SELECT day FROM daily_metrics ORDER BY day DESC LIMIT 60)'
    );
    if (body.vibe && VALID_VIBES.has(body.vibe) && VALID_VIBE_FUNNEL_FIELDS.has(field)) {
      store.sql.exec(
        `INSERT INTO vibe_metrics (day, vibe, ${field}) VALUES (?, ?, 1) ON CONFLICT(day, vibe) DO UPDATE SET ${field} = ${field} + 1`,
        day,
        body.vibe
      );
      const cutoffDay = getTodayKey(Date.now() - 60 * 86_400_000);
      store.sql.exec('DELETE FROM vibe_metrics WHERE day < ?', cutoffDay);
    }
    return Response.json({ ok: true });
  }

  // Anonymous unique room-day feature usage counter (zero PII)
  if (url.pathname === '/internal/metrics/feature' && request.method === 'POST') {
    let body: { day?: string; feature?: FeatureMetricKey };
    try {
      body = (await request.json()) as { day?: string; feature?: FeatureMetricKey };
    } catch {
      return Response.json({ ok: false }, { status: 400 });
    }
    const day = typeof body.day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.day) ? body.day : null;
    const feature = body.feature && VALID_FEATURES.has(body.feature) ? body.feature : null;
    if (!day || !feature) return Response.json({ ok: false }, { status: 400 });
    store.sql.exec(
      'INSERT INTO feature_metrics (day, feature, count) VALUES (?, ?, 1) ON CONFLICT(day, feature) DO UPDATE SET count = count + 1',
      day,
      feature
    );
    const cutoffDay = getTodayKey(Date.now() - 60 * 86_400_000);
    store.sql.exec('DELETE FROM feature_metrics WHERE day < ?', cutoffDay);
    return Response.json({ ok: true });
  }

  if (url.pathname === '/internal/metrics' && request.method === 'GET') {
    const rows = [
      ...store.sql.exec<{
        day: string;
        created: number;
        invite_opened: number;
        second_joined: number;
        both_interacted: number;
        next_day_return: number;
        day7_return: number;
      }>(
        'SELECT day, created, invite_opened, second_joined, both_interacted, next_day_return, day7_return FROM daily_metrics ORDER BY day DESC LIMIT 30'
      ),
    ].map((r) => ({
      day: r.day,
      created: r.created,
      inviteOpened: r.invite_opened,
      secondJoined: r.second_joined,
      bothInteracted: r.both_interacted,
      nextDayReturn: r.next_day_return,
      day7Return: r.day7_return ?? 0,
    }));
    const since14 = getTodayKey(Date.now() - 13 * 86_400_000);
    const features = [
      ...store.sql.exec<{ feature: FeatureMetricKey; total: number }>(
        'SELECT feature, SUM(count) as total FROM feature_metrics WHERE day >= ? GROUP BY feature ORDER BY total DESC',
        since14
      ),
    ].map((r) => ({ feature: r.feature, count: r.total }));
    const vibes = [
      ...store.sql.exec<{
        vibe: RelationshipVibe;
        created: number;
        second_joined: number;
        next_day_return: number;
        day7_return: number;
      }>(
        'SELECT vibe, SUM(created) as created, SUM(second_joined) as second_joined, SUM(next_day_return) as next_day_return, SUM(day7_return) as day7_return FROM vibe_metrics WHERE day >= ? GROUP BY vibe ORDER BY created DESC',
        since14
      ),
    ].map((r) => ({
      vibe: r.vibe,
      created: r.created,
      secondJoined: r.second_joined,
      nextDayReturn: r.next_day_return,
      day7Return: r.day7_return,
    }));
    return Response.json({ ok: true, days: rows, features, vibes });
  }

  // Pre-check hallway post rate limit before spawning a room DO
  if (url.pathname === '/internal/hallway/check' && request.method === 'POST') {
    if (!clientHash) return Response.json({ ok: true });
    const now = Date.now();
    const rateKey = `rl:hw:${clientHash}`;
    const prev = store.getKV<RateWindowState>(rateKey);
    const recent = (prev?.hits ?? []).filter((ts) => now - ts < THROTTLE_WINDOW_MS);
    if (recent.length >= HALLWAY_MAX_PER_WINDOW) {
      return Response.json(
        { ok: false, code: 'RATE_LIMITED', error: '点亮窗台太频繁了，请稍等几分钟再试' },
        { status: 429 }
      );
    }
    return Response.json({ ok: true });
  }

  // Internal hallway registry endpoints (only invoked on singleton '__hallway_registry__' DO)
  if (url.pathname === '/internal/hallway' && request.method === 'POST') {
    let body: Partial<HallwayWindow>;
    try {
      body = (await request.json()) as Partial<HallwayWindow>;
    } catch {
      return Response.json({ ok: false, error: 'Invalid JSON' }, { status: 400 });
    }
    const roomId = clampText(body.roomId, 16).toLowerCase();
    const hostName = clampText(body.hostName, 24);
    const teaser = clampText(body.teaser, 80);
    if (!roomId || !hostName || !teaser) {
      return Response.json({ ok: false, error: 'Missing required hallway fields' }, { status: 400 });
    }
    const now = Date.now();
    if (clientHash) {
      const rateKey = `rl:hw:${clientHash}`;
      const prev = store.getKV<RateWindowState>(rateKey);
      const check = evaluateThrottle(prev, now, HALLWAY_MAX_PER_WINDOW);
      store.setKV(rateKey, check.next);
      if (!check.allowed) {
        return Response.json(
          { ok: false, code: 'RATE_LIMITED', error: '点亮窗台太频繁了，请稍等几分钟再试' },
          { status: 429 }
        );
      }
    }
    const win: HallwayWindow = {
      roomId,
      hostName,
      hostAvatar: VALID_AVATARS.has(body.hostAvatar as AvatarId) ? (body.hostAvatar as AvatarId) : 'cat',
      intent: VALID_INTENTS.has(body.intent as HallwayIntent) ? (body.intent as HallwayIntent) : 'quiet',
      teaser,
      promptQuestion: clampText(body.promptQuestion, 140) || undefined,
      soundTrack: body.soundTrack && VALID_TRACKS.has(body.soundTrack) ? body.soundTrack : undefined,
      createdAt: now,
    };
    store.sql.exec(
      'INSERT OR REPLACE INTO hallway_windows (room_id, data, created_at) VALUES (?, ?, ?)',
      win.roomId,
      JSON.stringify(win),
      now
    );
    store.sql.exec('DELETE FROM hallway_windows WHERE created_at < ?', now - TWENTY_FOUR_HOURS_MS);
    store.sql.exec(
      'DELETE FROM hallway_windows WHERE room_id NOT IN (SELECT room_id FROM hallway_windows ORDER BY created_at DESC LIMIT 24)'
    );
    return Response.json({ ok: true, window: win }, { status: 201 });
  }

  if (url.pathname === '/internal/hallway' && request.method === 'GET') {
    const now = Date.now();
    store.sql.exec('DELETE FROM hallway_windows WHERE created_at < ?', now - TWENTY_FOUR_HOURS_MS);
    const rows = [
      ...store.sql.exec<{ data: string }>(
        'SELECT data FROM hallway_windows ORDER BY created_at DESC LIMIT 20'
      ),
    ];
    const windows = rows
      .map((r) => {
        try {
          return JSON.parse(r.data) as HallwayWindow;
        } catch {
          return null;
        }
      })
      .filter((x): x is HallwayWindow => x !== null);
    return Response.json({ ok: true, windows });
  }

  if (url.pathname === '/internal/hallway' && request.method === 'DELETE') {
    const roomId = clampText(url.searchParams.get('roomId'), 16).toLowerCase();
    if (roomId) {
      store.sql.exec('DELETE FROM hallway_windows WHERE room_id = ?', roomId);
    }
    return Response.json({ ok: true });
  }

  return null;
}

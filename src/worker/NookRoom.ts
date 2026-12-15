import { DurableObject } from 'cloudflare:workers';
import type {
  AvatarId,
  CatPetEvent,
  ClientMessage,
  DoodleStroke,
  DoodleTemplateId,
  FeedbackCategory,
  FeedbackItem,
  FestiveThemeId,
  FocusState,
  HallwayIntent,
  HallwayWindow,
  MoodId,
  NudgeEvent,
  PromptHistoryItem,
  PromptPackId,
  PromptRoundState,
  RelationshipVibe,
  RoomMember,
  RoomMetaResponse,
  RoomSnapshot,
  ServerMessage,
  SillPokeEvent,
  SillPokeTarget,
  SoundscapeState,
  SoundTrackId,
  TimeCapsule,
  VaultRoomEntry,
  WallNote,
  WhisperNote,
  WindowSceneId,
} from '../shared/protocol';
import { WARMTH_REWARDS } from '../shared/windowsill';

interface RoomMetaStored {
  roomId: string;
  vibe: RelationshipVibe;
  createdAt: number;
  lastActivityAt?: number;
  passcodeHash: string | null;
  locked: boolean;
  isPublicHallway?: boolean;
  warmthPoints: number;
  lastNudgePointAt: number;
  lastSoundPointAt: number;
  lastWhisperPointAt?: number;
  lampOn?: boolean;
  windowScene?: WindowSceneId;
  festiveTheme?: FestiveThemeId;
}

interface WsAttachment {
  memberId: string | null;
}

const VALID_AVATARS = new Set<AvatarId>(['cat', 'rabbit', 'bear', 'cloud', 'star', 'teacup']);
const VALID_VIBES = new Set<RelationshipVibe>(['couple', 'besties', 'study', 'justus']);
const VALID_MOODS = new Set<MoodId>(['busy', 'slacking', 'rain', 'sleepy', 'none']);
const VALID_TRACKS = new Set<SoundTrackId>([
  'rain',
  'fireplace',
  'stream',
  'bowl',
  'wind',
  'pink',
  'christmas',
]);
const VALID_PACKS = new Set<PromptPackId>([
  'christmas',
  'quickpick',
  'couple',
  'besties',
  'icebreaker',
  'daily',
  'latenight',
  'custom',
]);
const VALID_DOODLE_TEMPLATES = new Set<DoodleTemplateId>(['blank', 'tictactoe', 'comic4', 'split']);
const VALID_SCENES = new Set<WindowSceneId>(['hills', 'city', 'coast']);
const VALID_FESTIVE = new Set<FestiveThemeId>(['none', 'christmas']);
const VALID_SILL_TARGETS = new Set<SillPokeTarget>(['lamp', 'tea', 'chime', 'aroma', 'vinyl', 'tree']);
const NINETY_DAYS_MS = 90 * 24 * 60 * 60 * 1000;
const TWENTY_FOUR_HOURS_MS = 24 * 60 * 60 * 1000;
const HALLWAY_DO_NAME = '__hallway_registry__';
const VALID_REACTIONS = new Set(['heart', 'leaf', 'sparkle', 'laugh']);
const VALID_INTENTS = new Set<HallwayIntent>(['prompt', 'rain', 'doodle', 'quiet']);

function clampText(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

async function hashPasscode(code: string): Promise<string> {
  const data = new TextEncoder().encode(`twonook:v1:${code}`);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export class NookRoom extends DurableObject<{ NOOK_ROOMS?: DurableObjectNamespace<NookRoom> }> {
  private sql: SqlStorage;
  private activeStrokes = new Map<string, DoodleStroke>();
  private httpHeartbeats = new Map<string, number>();
  private stateSeq = Math.floor(Date.now() % 1_000_000_000);

  constructor(ctx: DurableObjectState, env: { NOOK_ROOMS?: DurableObjectNamespace<NookRoom> }) {
    super(ctx, env);
    this.sql = ctx.storage.sql;

    ctx.blockConcurrencyWhile(async () => {
      this.sql.exec(`
        CREATE TABLE IF NOT EXISTS kv (
          key TEXT PRIMARY KEY,
          value TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS members (
          id TEXT PRIMARY KEY,
          nickname TEXT NOT NULL,
          avatar TEXT NOT NULL,
          mood TEXT NOT NULL DEFAULT 'none',
          joined_at INTEGER NOT NULL,
          last_seen_at INTEGER NOT NULL
        );
        CREATE TABLE IF NOT EXISTS prompt_history (
          round_id TEXT PRIMARY KEY,
          data TEXT NOT NULL,
          revealed_at INTEGER NOT NULL
        );
        CREATE TABLE IF NOT EXISTS doodle_strokes (
          id TEXT PRIMARY KEY,
          seq INTEGER NOT NULL,
          data TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS wall_notes (
          id TEXT PRIMARY KEY,
          data TEXT NOT NULL,
          created_at INTEGER NOT NULL
        );
        CREATE TABLE IF NOT EXISTS whisper_notes (
          id TEXT PRIMARY KEY,
          data TEXT NOT NULL,
          created_at INTEGER NOT NULL
        );
        CREATE TABLE IF NOT EXISTS feedback_items (
          id TEXT PRIMARY KEY,
          data TEXT NOT NULL,
          created_at INTEGER NOT NULL
        );
        CREATE TABLE IF NOT EXISTS hallway_windows (
          room_id TEXT PRIMARY KEY,
          data TEXT NOT NULL,
          created_at INTEGER NOT NULL
        );
        CREATE TABLE IF NOT EXISTS time_capsules (
          id TEXT PRIMARY KEY,
          data TEXT NOT NULL,
          created_at INTEGER NOT NULL
        );
      `);
      try {
        this.sql.exec("ALTER TABLE members ADD COLUMN seat_code TEXT NOT NULL DEFAULT ''");
      } catch {
        // Column already exists
      }
    });
  }

  private generateSeatCode(avoid: Set<string>): string {
    for (let attempt = 0; attempt < 24; attempt++) {
      const bytes = new Uint16Array(1);
      crypto.getRandomValues(bytes);
      const num = 1000 + (bytes[0] % 9000);
      const code = String(num);
      if (!avoid.has(code)) return code;
    }
    return String(1000 + Math.floor(Math.random() * 9000));
  }

  private unlistFromHallway(roomId: string): void {
    const ns = this.env?.NOOK_ROOMS;
    if (!ns) return;
    const stub = ns.get(ns.idFromName(HALLWAY_DO_NAME));
    this.ctx.waitUntil(
      stub
        .fetch(`https://nook.internal/internal/hallway?roomId=${encodeURIComponent(roomId)}`, {
          method: 'DELETE',
        })
        .catch(() => {})
    );
  }

  private getKV<T>(key: string): T | null {
    const rows = [...this.sql.exec<{ value: string }>('SELECT value FROM kv WHERE key = ?', key)];
    if (rows.length === 0) return null;
    try {
      return JSON.parse(rows[0].value) as T;
    } catch {
      return null;
    }
  }

  private setKV(key: string, value: unknown): void {
    this.sql.exec(
      'INSERT INTO kv (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
      key,
      JSON.stringify(value)
    );
  }

  private getMeta(): RoomMetaStored | null {
    return this.getKV<RoomMetaStored>('meta');
  }

  private getSoundscape(): SoundscapeState {
    return (
      this.getKV<SoundscapeState>('soundscape') ?? {
        active: false,
        track: 'rain',
        startedBy: null,
        startedAt: null,
      }
    );
  }

  private getFocus(): FocusState {
    const state = this.getKV<FocusState>('focus') ?? {
      active: false,
      durationSec: 25 * 60,
      endsAt: null,
      label: '',
      startedBy: null,
      rewarded: false,
    };
    if (state.active && state.endsAt && Date.now() >= state.endsAt) {
      if (!state.rewarded) {
        this.addWarmth(WARMTH_REWARDS.focus);
      }
      const finished: FocusState = { ...state, active: false, endsAt: null, rewarded: true };
      this.setKV('focus', finished);
      return finished;
    }
    return state;
  }

  private getPromptRound(): PromptRoundState | null {
    return this.getKV<PromptRoundState>('prompt_round');
  }

  private getRecentNudge(): NudgeEvent | null {
    return this.getKV<NudgeEvent>('recent_nudge');
  }

  private getRecentCatPet(): CatPetEvent | null {
    return this.getKV<CatPetEvent>('recent_cat_pet');
  }

  private getRecentSillPoke(): SillPokeEvent | null {
    return this.getKV<SillPokeEvent>('recent_sill_poke');
  }

  private getDoodleTemplate(): DoodleTemplateId {
    const raw = this.getKV<DoodleTemplateId>('doodle_template');
    return raw && VALID_DOODLE_TEMPLATES.has(raw) ? raw : 'blank';
  }

  private getTimeCapsulesFor(viewerId: string, now: number): TimeCapsule[] {
    const rows = [
      ...this.sql.exec<{ data: string }>(
        'SELECT data FROM time_capsules ORDER BY created_at DESC LIMIT 8'
      ),
    ];
    return rows
      .map((r) => {
        try {
          const raw = JSON.parse(r.data) as TimeCapsule;
          const unlocked = now >= raw.unlockAt;
          if (unlocked) {
            return { ...raw, unlocked: true };
          }
          // Strictly mask partner's letter until unlockAt arrives!
          const ownLetters: Record<string, string> = {};
          if (raw.letters[viewerId] !== undefined) {
            ownLetters[viewerId] = raw.letters[viewerId];
          }
          return {
            ...raw,
            unlocked: false,
            letters: ownLetters,
          };
        } catch {
          return null;
        }
      })
      .filter((x): x is TimeCapsule => x !== null);
  }

  private getOnlineMemberIds(): Set<string> {
    const set = new Set<string>();
    for (const ws of this.ctx.getWebSockets()) {
      const att = ws.deserializeAttachment() as WsAttachment | null;
      if (att?.memberId) {
        set.add(att.memberId);
      }
    }
    return set;
  }

  private getMemberActiveMap(): Record<string, number> {
    return this.getKV<Record<string, number>>('member_active') ?? {};
  }

  private recordMemberActive(memberId: string, now: number): void {
    const map = this.getMemberActiveMap();
    // Throttle persistent KV writes to at most once every 3s per member (keeps stroke_append cheap)
    if (now - (map[memberId] ?? 0) < 3000) return;
    map[memberId] = now;
    this.setKV('member_active', map);
  }

  private getMemberRowsWithCodes(): Array<{ member: RoomMember; seatCode: string }> {
    const onlineIds = this.getOnlineMemberIds();
    const activeMap = this.getMemberActiveMap();
    const now = Date.now();
    const rows = [
      ...this.sql.exec<{
        id: string;
        nickname: string;
        avatar: string;
        mood: string;
        joined_at: number;
        last_seen_at: number;
        seat_code: string;
      }>(
        'SELECT id, nickname, avatar, mood, joined_at, last_seen_at, seat_code FROM members ORDER BY joined_at ASC'
      ),
    ];
    const usedCodes = new Set<string>(
      rows.map((r) => r.seat_code).filter((c) => /^\d{4}$/.test(c))
    );
    return rows.map((r) => {
      let seatCode = /^\d{4}$/.test(r.seat_code) ? r.seat_code : '';
      if (!seatCode) {
        seatCode = this.generateSeatCode(usedCodes);
        usedCodes.add(seatCode);
        this.sql.exec('UPDATE members SET seat_code = ? WHERE id = ?', seatCode, r.id);
      }
      const httpSeen = this.httpHeartbeats.get(r.id) ?? 0;
      const isHttpOnline = now - httpSeen < 15_000;
      return {
        seatCode,
        member: {
          id: r.id,
          nickname: r.nickname,
          avatar: (VALID_AVATARS.has(r.avatar as AvatarId) ? r.avatar : 'cat') as AvatarId,
          mood: (VALID_MOODS.has(r.mood as MoodId) ? r.mood : 'none') as MoodId,
          online: onlineIds.has(r.id) || isHttpOnline,
          joinedAt: r.joined_at,
          lastSeenAt: Math.max(r.last_seen_at, httpSeen),
          lastActiveAt: activeMap[r.id],
        },
      };
    });
  }

  private getMembers(): RoomMember[] {
    return this.getMemberRowsWithCodes().map((x) => x.member);
  }

  private getPromptHistory(): PromptHistoryItem[] {
    const rows = [
      ...this.sql.exec<{ data: string }>(
        'SELECT data FROM prompt_history ORDER BY revealed_at DESC LIMIT 24'
      ),
    ];
    return rows
      .map((r) => {
        try {
          return JSON.parse(r.data) as PromptHistoryItem;
        } catch {
          return null;
        }
      })
      .filter((x): x is PromptHistoryItem => x !== null);
  }

  private getDoodleStrokes(): DoodleStroke[] {
    const rows = [
      ...this.sql.exec<{ data: string }>('SELECT data FROM doodle_strokes ORDER BY seq ASC'),
    ];
    const stored = rows
      .map((r) => {
        try {
          return JSON.parse(r.data) as DoodleStroke;
        } catch {
          return null;
        }
      })
      .filter((x): x is DoodleStroke => x !== null);

    // Include any in-flight live strokes not yet flushed
    const ids = new Set(stored.map((s) => s.id));
    for (const stroke of this.activeStrokes.values()) {
      if (!ids.has(stroke.id)) {
        stored.push(stroke);
      }
    }
    return stored;
  }

  private getWallNotes(): WallNote[] {
    const rows = [
      ...this.sql.exec<{ data: string }>(
        'SELECT data FROM wall_notes ORDER BY created_at DESC LIMIT 12'
      ),
    ];
    return rows
      .map((r) => {
        try {
          return JSON.parse(r.data) as WallNote;
        } catch {
          return null;
        }
      })
      .filter((x): x is WallNote => x !== null);
  }

  private getWhispers(): WhisperNote[] {
    const rows = [
      ...this.sql.exec<{ data: string }>(
        'SELECT data FROM whisper_notes ORDER BY created_at DESC LIMIT 12'
      ),
    ];
    return rows
      .map((r) => {
        try {
          return JSON.parse(r.data) as WhisperNote;
        } catch {
          return null;
        }
      })
      .filter((x): x is WhisperNote => x !== null);
  }

  private computeRev(members: RoomMember[], focus: FocusState, unlockedCapsules = 0): string {
    const onlineKey = members
      .filter((m) => m.online)
      .map((m) => m.id)
      .sort()
      .join(',');
    return `${this.stateSeq}:${onlineKey}:${focus.active ? 1 : 0}:${unlockedCapsules}`;
  }

  private buildSnapshotFor(viewerId: string): RoomSnapshot | null {
    const meta = this.getMeta();
    if (!meta) return null;

    const now = Date.now();
    const memberRows = this.getMemberRowsWithCodes();
    const members: RoomMember[] = memberRows.map(({ member, seatCode }) =>
      member.id === viewerId ? { ...member, seatCode } : member
    );
    const focus = this.getFocus();
    const timeCapsules = this.getTimeCapsulesFor(viewerId, now);
    const unlockedCount = timeCapsules.filter((c) => c.unlocked).length;
    const rev = this.computeRev(members, focus, unlockedCount);

    const rawRound = this.getPromptRound();
    let promptRound: PromptRoundState | null = null;
    if (rawRound) {
      if (rawRound.revealed) {
        promptRound = rawRound;
      } else {
        // Strictly mask partner's answer before both submit!
        const ownAnswers: Record<string, string> = {};
        if (rawRound.answers[viewerId] !== undefined) {
          ownAnswers[viewerId] = rawRound.answers[viewerId];
        }
        promptRound = {
          ...rawRound,
          answers: ownAnswers,
        };
      }
    }

    return {
      roomId: meta.roomId,
      vibe: meta.vibe,
      createdAt: meta.createdAt,
      rev,
      serverNow: Date.now(),
      hasPasscode: Boolean(meta.passcodeHash),
      locked: meta.locked,
      isPublicHallway: Boolean(meta.isPublicHallway),
      warmthPoints: meta.warmthPoints,
      members,
      soundscape: this.getSoundscape(),
      focus,
      promptRound,
      promptHistory: this.getPromptHistory(),
      doodleStrokes: this.getDoodleStrokes(),
      doodleTemplate: this.getDoodleTemplate(),
      wallNotes: this.getWallNotes(),
      whispers: this.getWhispers(),
      timeCapsules,
      lampOn: meta.lampOn ?? true,
      windowScene: meta.windowScene && VALID_SCENES.has(meta.windowScene) ? meta.windowScene : 'hills',
      festiveTheme:
        meta.festiveTheme && VALID_FESTIVE.has(meta.festiveTheme)
          ? meta.festiveTheme
          : new Date(now).getUTCMonth() === 11
          ? 'christmas'
          : 'none',
      recentNudge: this.getRecentNudge(),
      recentCatPet: this.getRecentCatPet(),
      recentSillPoke: this.getRecentSillPoke(),
    };
  }

  private sendTo(ws: WebSocket, msg: ServerMessage): void {
    try {
      ws.send(JSON.stringify(msg));
    } catch {
      // Socket already closed
    }
  }

  private broadcastSnapshots(): void {
    for (const ws of this.ctx.getWebSockets()) {
      const att = ws.deserializeAttachment() as WsAttachment | null;
      if (!att?.memberId) continue;
      const snapshot = this.buildSnapshotFor(att.memberId);
      if (snapshot) {
        this.sendTo(ws, { type: 'snapshot', snapshot, selfId: att.memberId });
      }
    }
  }

  private broadcastToAll(msg: ServerMessage, excludeWs?: WebSocket): void {
    const serialized = JSON.stringify(msg);
    for (const ws of this.ctx.getWebSockets()) {
      if (excludeWs && ws === excludeWs) continue;
      const att = ws.deserializeAttachment() as WsAttachment | null;
      if (!att?.memberId) continue;
      try {
        ws.send(serialized);
      } catch {
        // Ignore dead socket
      }
    }
  }

  private addWarmth(points: number): number {
    const meta = this.getMeta();
    if (!meta) return 0;
    meta.warmthPoints = Math.max(0, meta.warmthPoints + points);
    meta.lastActivityAt = Date.now();
    this.setKV('meta', meta);
    return meta.warmthPoints;
  }

  private async touchActivityAndScheduleCleanup(): Promise<void> {
    const meta = this.getMeta();
    if (!meta) return;
    const now = Date.now();
    const prev = meta.lastActivityAt ?? meta.createdAt;
    // Throttle alarm writes to at most once every 30 minutes
    if (now - prev > 30 * 60 * 1000 || !meta.lastActivityAt) {
      meta.lastActivityAt = now;
      this.setKV('meta', meta);
      await this.ctx.storage.setAlarm(now + NINETY_DAYS_MS);
    }
  }

  async alarm(): Promise<void> {
    const meta = this.getMeta();
    if (!meta) return;
    if (this.ctx.getWebSockets().length > 0) {
      await this.ctx.storage.setAlarm(Date.now() + NINETY_DAYS_MS);
      return;
    }
    const lastActive = meta.lastActivityAt ?? meta.createdAt;
    if (Date.now() - lastActive >= NINETY_DAYS_MS - 60_000) {
      this.activeStrokes.clear();
      this.sql.exec('DELETE FROM kv');
      this.sql.exec('DELETE FROM members');
      this.sql.exec('DELETE FROM prompt_history');
      this.sql.exec('DELETE FROM doodle_strokes');
      this.sql.exec('DELETE FROM wall_notes');
      this.sql.exec('DELETE FROM whisper_notes');
      this.sql.exec('DELETE FROM time_capsules');
    } else {
      await this.ctx.storage.setAlarm(lastActive + NINETY_DAYS_MS);
    }
  }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);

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
      const validCategories = new Set<FeedbackCategory>(['idea', 'bug', 'love']);
      const category: FeedbackCategory = validCategories.has(body.category as FeedbackCategory)
        ? (body.category as FeedbackCategory)
        : 'idea';
      const now = Date.now();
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
      this.sql.exec(
        'INSERT INTO feedback_items (id, data, created_at) VALUES (?, ?, ?)',
        item.id,
        JSON.stringify(item),
        now
      );
      this.sql.exec(
        'DELETE FROM feedback_items WHERE id NOT IN (SELECT id FROM feedback_items ORDER BY created_at DESC LIMIT 500)'
      );
      return Response.json({ ok: true, id: item.id }, { status: 201 });
    }

    if (url.pathname === '/internal/feedback' && request.method === 'GET') {
      const rows = [
        ...this.sql.exec<{ data: string }>(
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
      this.sql.exec('DELETE FROM feedback_items WHERE id = ?', id);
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
      this.sql.exec(
        'INSERT OR REPLACE INTO hallway_windows (room_id, data, created_at) VALUES (?, ?, ?)',
        win.roomId,
        JSON.stringify(win),
        now
      );
      this.sql.exec('DELETE FROM hallway_windows WHERE created_at < ?', now - TWENTY_FOUR_HOURS_MS);
      this.sql.exec(
        'DELETE FROM hallway_windows WHERE room_id NOT IN (SELECT room_id FROM hallway_windows ORDER BY created_at DESC LIMIT 24)'
      );
      return Response.json({ ok: true, window: win }, { status: 201 });
    }

    if (url.pathname === '/internal/hallway' && request.method === 'GET') {
      const now = Date.now();
      this.sql.exec('DELETE FROM hallway_windows WHERE created_at < ?', now - TWENTY_FOUR_HOURS_MS);
      const rows = [
        ...this.sql.exec<{ data: string }>(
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
        this.sql.exec('DELETE FROM hallway_windows WHERE room_id = ?', roomId);
      }
      return Response.json({ ok: true });
    }

    // Cloud Nook Book (Zero-signup personal room list + seat credential vault)
    if (url.pathname === '/internal/vault/sync' && request.method === 'POST') {
      let body: {
        rooms?: VaultRoomEntry[];
        removedRoomIds?: string[];
        createIfMissing?: boolean;
      };
      try {
        body = (await request.json()) as {
          rooms?: VaultRoomEntry[];
          removedRoomIds?: string[];
          createIfMissing?: boolean;
        };
      } catch {
        return Response.json({ ok: false, error: 'Invalid JSON' }, { status: 400 });
      }

      const existing = this.getKV<{ rooms: VaultRoomEntry[]; updatedAt: number }>('vault');
      if (!existing && !body.createIfMissing) {
        return Response.json(
          { ok: false, errorCode: 'VAULT_NOT_FOUND', error: 'Recovery code not found' },
          { status: 404 }
        );
      }

      const now = Date.now();
      const map = new Map<string, VaultRoomEntry>();
      if (existing && Array.isArray(existing.rooms)) {
        for (const r of existing.rooms) {
          if (r && typeof r.roomId === 'string' && /^[a-z0-9]{6,12}$/i.test(r.roomId)) {
            map.set(r.roomId.toLowerCase(), { ...r, roomId: r.roomId.toLowerCase() });
          }
        }
      }

      if (Array.isArray(body.rooms)) {
        for (const raw of body.rooms.slice(0, 30)) {
          if (!raw || typeof raw.roomId !== 'string' || !/^[a-z0-9]{6,12}$/i.test(raw.roomId)) {
            continue;
          }
          const cleanId = raw.roomId.toLowerCase();
          const prev = map.get(cleanId);
          const incomingVisited =
            typeof raw.lastVisitedAt === 'number' && Number.isFinite(raw.lastVisitedAt)
              ? raw.lastVisitedAt
              : now;
          const cleanAvatar =
            raw.avatar && VALID_AVATARS.has(raw.avatar) ? raw.avatar : prev?.avatar;
          const incomingIsNewer = !prev || incomingVisited >= prev.lastVisitedAt;

          map.set(cleanId, {
            roomId: cleanId,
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
            memberId:
              (incomingIsNewer ? clampText(raw.memberId, 48) : prev.memberId) ||
              prev?.memberId ||
              clampText(raw.memberId, 48) ||
              undefined,
            nickname:
              (incomingIsNewer ? clampText(raw.nickname, 24) : prev.nickname) ||
              prev?.nickname ||
              clampText(raw.nickname, 24) ||
              undefined,
            avatar: cleanAvatar,
          });
        }
      }

      if (Array.isArray(body.removedRoomIds)) {
        for (const rid of body.removedRoomIds) {
          if (typeof rid === 'string') {
            map.delete(rid.trim().toLowerCase());
          }
        }
      }

      const merged = Array.from(map.values())
        .sort((a, b) => b.lastVisitedAt - a.lastVisitedAt)
        .slice(0, 30);

      this.setKV('vault', { rooms: merged, updatedAt: now });
      // Keep personal nook book alive for 180 days from last sync
      await this.ctx.storage.setAlarm(now + NINETY_DAYS_MS * 2);

      return Response.json({ ok: true, rooms: merged, updatedAt: now });
    }

    // Cloud Nook Book Memorable Alias + PIN pointer (rate-limited against brute force)
    if (url.pathname === '/internal/vault-alias/bind' && request.method === 'POST') {
      let body: { alias?: string; pin?: string; recoveryCode?: string };
      try {
        body = (await request.json()) as { alias?: string; pin?: string; recoveryCode?: string };
      } catch {
        return Response.json({ ok: false, error: 'Invalid JSON' }, { status: 400 });
      }
      const alias = clampText(body.alias, 24);
      const pin = clampText(body.pin, 6);
      const recoveryCode = clampText(body.recoveryCode, 12).toUpperCase();
      if (alias.length < 2 || !/^\d{4,6}$/.test(pin) || !recoveryCode) {
        return Response.json({ ok: false, errorCode: 'INVALID_PIN', error: 'Invalid alias or PIN' }, { status: 400 });
      }

      type AliasRecord = {
        alias: string;
        pinSalt: string;
        pinHash: string;
        recoveryCode: string;
        failCount: number;
        lockedUntil: number;
        updatedAt: number;
      };
      const now = Date.now();
      const existing = this.getKV<AliasRecord>('vault_alias');
      if (existing) {
        if (existing.recoveryCode === recoveryCode) {
          const pinSalt = crypto.randomUUID().replace(/-/g, '').slice(0, 16);
          const pinHash = await hashPasscode(`${pinSalt}:${pin}`);
          this.setKV('vault_alias', {
            alias,
            pinSalt,
            pinHash,
            recoveryCode,
            failCount: 0,
            lockedUntil: 0,
            updatedAt: now,
          } satisfies AliasRecord);
          await this.ctx.storage.setAlarm(now + NINETY_DAYS_MS * 2);
          return Response.json({ ok: true, alias, recoveryCode, updated: true });
        }
        if (existing.lockedUntil > now) {
          return Response.json(
            { ok: false, errorCode: 'RATE_LIMITED', error: 'Too many attempts, please wait 15 minutes' },
            { status: 429 }
          );
        }
        const checkHash = await hashPasscode(`${existing.pinSalt}:${pin}`);
        if (checkHash === existing.pinHash) {
          this.setKV('vault_alias', { ...existing, failCount: 0, lockedUntil: 0, updatedAt: now });
          await this.ctx.storage.setAlarm(now + NINETY_DAYS_MS * 2);
          return Response.json({
            ok: true,
            alias: existing.alias,
            recoveryCode: existing.recoveryCode,
            matchedExisting: true,
          });
        }
        const nextFail = (existing.failCount ?? 0) + 1;
        this.setKV('vault_alias', {
          ...existing,
          failCount: nextFail >= 5 ? 0 : nextFail,
          lockedUntil: nextFail >= 5 ? now + 15 * 60 * 1000 : 0,
        });
        return Response.json(
          { ok: false, errorCode: 'ALIAS_TAKEN', error: 'Alias already claimed with a different PIN' },
          { status: 409 }
        );
      }

      const pinSalt = crypto.randomUUID().replace(/-/g, '').slice(0, 16);
      const pinHash = await hashPasscode(`${pinSalt}:${pin}`);
      this.setKV('vault_alias', {
        alias,
        pinSalt,
        pinHash,
        recoveryCode,
        failCount: 0,
        lockedUntil: 0,
        updatedAt: now,
      } satisfies AliasRecord);
      await this.ctx.storage.setAlarm(now + NINETY_DAYS_MS * 2);
      return Response.json({ ok: true, alias, recoveryCode, created: true }, { status: 201 });
    }

    if (url.pathname === '/internal/vault-alias/resolve' && request.method === 'POST') {
      let body: { pin?: string };
      try {
        body = (await request.json()) as { pin?: string };
      } catch {
        return Response.json({ ok: false, error: 'Invalid JSON' }, { status: 400 });
      }
      const pin = clampText(body.pin, 6);
      if (!/^\d{4,6}$/.test(pin)) {
        return Response.json({ ok: false, errorCode: 'INVALID_PIN', error: 'PIN must be 4–6 digits' }, { status: 400 });
      }
      type AliasRecord = {
        alias: string;
        pinSalt: string;
        pinHash: string;
        recoveryCode: string;
        failCount: number;
        lockedUntil: number;
        updatedAt: number;
      };
      const now = Date.now();
      const existing = this.getKV<AliasRecord>('vault_alias');
      if (!existing) {
        return Response.json(
          { ok: false, errorCode: 'ALIAS_NOT_FOUND', error: 'No Cloud Nook Book found for this name' },
          { status: 404 }
        );
      }
      if (existing.lockedUntil > now) {
        return Response.json(
          { ok: false, errorCode: 'RATE_LIMITED', error: 'Too many wrong attempts, please wait 15 minutes' },
          { status: 429 }
        );
      }
      const checkHash = await hashPasscode(`${existing.pinSalt}:${pin}`);
      if (checkHash !== existing.pinHash) {
        const nextFail = (existing.failCount ?? 0) + 1;
        this.setKV('vault_alias', {
          ...existing,
          failCount: nextFail >= 5 ? 0 : nextFail,
          lockedUntil: nextFail >= 5 ? now + 15 * 60 * 1000 : 0,
        });
        return Response.json(
          {
            ok: false,
            errorCode: nextFail >= 5 ? 'RATE_LIMITED' : 'PIN_INVALID',
            error: nextFail >= 5 ? 'Too many wrong attempts, locked for 15 minutes' : 'Incorrect PIN',
          },
          { status: nextFail >= 5 ? 429 : 403 }
        );
      }
      this.setKV('vault_alias', { ...existing, failCount: 0, lockedUntil: 0, updatedAt: now });
      await this.ctx.storage.setAlarm(now + NINETY_DAYS_MS * 2);
      return Response.json({
        ok: true,
        alias: existing.alias,
        recoveryCode: existing.recoveryCode,
      });
    }

    // Internal init endpoint called by Worker when creating a room
    if (url.pathname === '/internal/init' && request.method === 'POST') {
      const body = (await request.json()) as {
        roomId: string;
        memberId: string;
        nickname: string;
        avatar: AvatarId;
        vibe: RelationshipVibe;
        passcode?: string;
        isPublicHallway?: boolean;
        initialSoundTrack?: SoundTrackId;
        initialPrompt?: { packId: PromptPackId; promptId: string; answer: string };
        initialWhisper?: string;
      };

      const existing = this.getMeta();
      if (existing) {
        return Response.json({ ok: true, roomId: existing.roomId });
      }

      const now = Date.now();
      const cleanPasscode = clampText(body.passcode, 4);
      const passcodeHash =
        /^\d{4}$/.test(cleanPasscode) ? await hashPasscode(cleanPasscode) : null;

      const meta: RoomMetaStored = {
        roomId: body.roomId,
        vibe: VALID_VIBES.has(body.vibe) ? body.vibe : 'justus',
        createdAt: now,
        lastActivityAt: now,
        passcodeHash,
        locked: false,
        isPublicHallway: Boolean(body.isPublicHallway),
        warmthPoints: 0,
        lastNudgePointAt: 0,
        lastSoundPointAt: 0,
      };
      this.setKV('meta', meta);
      await this.ctx.storage.setAlarm(now + NINETY_DAYS_MS);

      const nickname = clampText(body.nickname, 24) || 'Guest';
      const avatar = VALID_AVATARS.has(body.avatar) ? body.avatar : 'cat';

      const creatorSeatCode = this.generateSeatCode(new Set());
      this.sql.exec(
        'INSERT OR REPLACE INTO members (id, nickname, avatar, mood, joined_at, last_seen_at, seat_code) VALUES (?, ?, ?, ?, ?, ?, ?)',
        body.memberId,
        nickname,
        avatar,
        'none',
        now,
        now,
        creatorSeatCode
      );

      if (body.initialSoundTrack && VALID_TRACKS.has(body.initialSoundTrack)) {
        this.setKV('soundscape', {
          active: true,
          track: body.initialSoundTrack,
          startedBy: body.memberId,
          startedAt: now,
        } satisfies SoundscapeState);
      }

      if (body.initialPrompt?.promptId && clampText(body.initialPrompt.answer, 400)) {
        const packId = VALID_PACKS.has(body.initialPrompt.packId)
          ? body.initialPrompt.packId
          : 'icebreaker';
        const round: PromptRoundState = {
          roundId: crypto.randomUUID().slice(0, 10),
          packId,
          promptId: clampText(body.initialPrompt.promptId, 32),
          startedBy: body.memberId,
          createdAt: now,
          submittedIds: [body.memberId],
          typingIds: [],
          answers: { [body.memberId]: clampText(body.initialPrompt.answer, 400) },
          revealed: false,
          revealedAt: null,
          reactions: {},
        };
        this.setKV('prompt_round', round);
      }

      if (body.initialWhisper) {
        const cleanW = clampText(body.initialWhisper, 160);
        if (cleanW) {
          const w: WhisperNote = {
            id: crypto.randomUUID().slice(0, 10),
            authorId: body.memberId,
            authorName: nickname,
            authorAvatar: avatar,
            text: cleanW,
            createdAt: now,
          };
          this.sql.exec(
            'INSERT INTO whisper_notes (id, data, created_at) VALUES (?, ?, ?)',
            w.id,
            JSON.stringify(w),
            now
          );
        }
      }

      return Response.json({ ok: true, roomId: meta.roomId, memberId: body.memberId });
    }

    // Internal metadata inspection for join screen
    if (url.pathname === '/internal/meta' && request.method === 'GET') {
      const meta = this.getMeta();
      if (!meta) {
        const res: RoomMetaResponse = { exists: false, roomId: url.searchParams.get('roomId') ?? '' };
        return Response.json(res);
      }
      const members = this.getMembers();
      const onlineCount = members.filter((m) => m.online).length;
      const viewerId = clampText(url.searchParams.get('viewerId'), 48);
      const isMemberViewer = Boolean(viewerId && members.some((m) => m.id === viewerId));
      const partnerMember = isMemberViewer ? members.find((m) => m.id !== viewerId) ?? null : null;
      const partnerOnline =
        members.length >= 2 &&
        members.some((m) => m.online && (!viewerId || m.id !== viewerId));
      const round = this.getPromptRound();
      const hasPendingPrompt = Boolean(round && !round.revealed && round.submittedIds.length > 0);
      const promptWaitingOnMe = Boolean(
        isMemberViewer &&
          round &&
          !round.revealed &&
          round.submittedIds.length > 0 &&
          !round.submittedIds.includes(viewerId)
      );
      const now = Date.now();
      const capsules = isMemberViewer ? this.getTimeCapsulesFor(viewerId, now) : [];
      const capsuleNeedsAttention = Boolean(
        isMemberViewer &&
          capsules.some(
            (c) =>
              c.unlocked ||
              (!c.sealedIds.includes(viewerId) && c.sealedIds.length > 0)
          )
      );
      const soundscape = this.getSoundscape();
      const latestW = this.getWhispers()[0] ?? null;
      const recentNudge = isMemberViewer ? this.getRecentNudge() : null;
      const res: RoomMetaResponse = {
        exists: true,
        roomId: meta.roomId,
        vibe: meta.vibe,
        hasPasscode: Boolean(meta.passcodeHash),
        locked: meta.locked,
        memberCount: members.length,
        onlineCount,
        partnerOnline,
        partnerSummary: partnerMember
          ? {
              nickname: partnerMember.nickname,
              avatar: partnerMember.avatar,
              mood: partnerMember.mood,
              online: partnerMember.online,
              lastSeenAt: partnerMember.lastSeenAt,
              lastActiveAt: partnerMember.lastActiveAt,
            }
          : null,
        memberNames: members.map((m) => m.nickname),
        memberPreviews: members.map((m, idx) => ({
          seatIndex: idx,
          nickname: m.nickname,
          avatar: m.avatar,
          online: m.online,
          lastSeenAt: m.lastSeenAt,
        })),
        warmthPoints: meta.warmthPoints,
        hasPendingPrompt,
        promptWaitingOnMe,
        capsuleNeedsAttention,
        lastActivityAt: meta.lastActivityAt ?? meta.createdAt,
        soundscapeActive: soundscape.active,
        soundscapeTrack: soundscape.track,
        latestNudge: recentNudge
          ? {
              id: recentNudge.id,
              nudgeId: recentNudge.nudgeId,
              fromId: recentNudge.fromId,
              fromName: recentNudge.fromName,
              createdAt: recentNudge.createdAt,
            }
          : null,
        latestWhisper: latestW
          ? {
              id: latestW.id,
              authorId: latestW.authorId,
              authorName: latestW.authorName,
              text: isMemberViewer ? latestW.text.slice(0, 60) : undefined,
              createdAt: latestW.createdAt,
            }
          : null,
      };
      return Response.json(res);
    }

    // Reclaim an existing seat when switching browsers / clearing cache
    if (url.pathname === '/internal/reclaim' && request.method === 'POST') {
      const meta = this.getMeta();
      if (!meta) {
        return Response.json({ ok: false, code: 'ROOM_NOT_FOUND', message: 'Room not found' }, { status: 404 });
      }
      let body: {
        seatCode?: string;
        seatIndex?: number;
        nickname?: string;
        passcode?: string;
        confirmedSelf?: boolean;
      };
      try {
        body = (await request.json()) as {
          seatCode?: string;
          seatIndex?: number;
          nickname?: string;
          passcode?: string;
          confirmedSelf?: boolean;
        };
      } catch {
        return Response.json({ ok: false, code: 'BAD_REQUEST', message: 'Invalid JSON' }, { status: 400 });
      }

      if (meta.passcodeHash) {
        const provided = clampText(body.passcode, 4);
        if (!provided) {
          return Response.json({ ok: false, code: 'PASSCODE_REQUIRED', message: 'Passcode required' }, { status: 403 });
        }
        const providedHash = await hashPasscode(provided);
        if (providedHash !== meta.passcodeHash) {
          return Response.json({ ok: false, code: 'PASSCODE_INVALID', message: 'Incorrect 4-digit passcode' }, { status: 403 });
        }
      }

      const memberRows = this.getMemberRowsWithCodes();

      // Path 1: Exact personal 4-digit seat code (works even if locked or duplicate names!)
      const providedSeatCode = clampText(body.seatCode, 4);
      if (providedSeatCode) {
        if (!/^\d{4}$/.test(providedSeatCode)) {
          return Response.json({ ok: false, code: 'SEAT_CODE_INVALID', message: 'Seat code must be 4 digits' }, { status: 400 });
        }
        const byCode = memberRows.find((r) => r.seatCode === providedSeatCode);
        if (!byCode) {
          return Response.json({ ok: false, code: 'SEAT_CODE_INVALID', message: 'Personal seat code does not match' }, { status: 403 });
        }
        return Response.json({
          ok: true,
          memberId: byCode.member.id,
          nickname: byCode.member.nickname,
          avatar: byCode.member.avatar,
        });
      }

      // Path 2: Offline seat selection (blocked when locked without passcode, and NEVER allowed to hijack an online seat)
      if (!meta.passcodeHash && meta.locked) {
        return Response.json(
          { ok: false, code: 'ROOM_LOCKED', message: 'This nook is locked; use your 4-digit seat code or personal return link' },
          { status: 403 }
        );
      }

      let matchedRow: { member: RoomMember; seatCode: string } | undefined;
      if (typeof body.seatIndex === 'number' && Number.isInteger(body.seatIndex)) {
        matchedRow = memberRows[body.seatIndex];
      } else {
        const targetName = clampText(body.nickname, 24).toLowerCase();
        if (!targetName) {
          return Response.json({ ok: false, code: 'BAD_REQUEST', message: 'Please pick your seat' }, { status: 400 });
        }
        matchedRow = memberRows.find((r) => r.member.nickname.trim().toLowerCase() === targetName);
      }

      if (!matchedRow) {
        return Response.json({ ok: false, code: 'MEMBER_NOT_FOUND', message: 'No matching seat found' }, { status: 404 });
      }

      if (matchedRow.member.online) {
        return Response.json(
          {
            ok: false,
            code: 'SEAT_CURRENTLY_ONLINE',
            message: 'This seat is currently active online — use your 4-digit personal seat code or return link instead',
          },
          { status: 409 }
        );
      }

      if (body.confirmedSelf !== true) {
        return Response.json(
          { ok: false, code: 'CONFIRMATION_REQUIRED', message: 'Please confirm this is your own seat' },
          { status: 400 }
        );
      }

      return Response.json({
        ok: true,
        memberId: matchedRow.member.id,
        nickname: matchedRow.member.nickname,
        avatar: matchedRow.member.avatar,
      });
    }

    // HTTPS Fallback: Join room and immediately return snapshot (works on HTTP/2 even if wss:// is blocked!)
    if (url.pathname === '/internal/join' && request.method === 'POST') {
      const meta = this.getMeta();
      if (!meta) {
        return Response.json({ ok: false, code: 'ROOM_NOT_FOUND', message: 'Room not found' }, { status: 404 });
      }
      let msg: Extract<ClientMessage, { type: 'join' }>;
      try {
        msg = (await request.json()) as Extract<ClientMessage, { type: 'join' }>;
      } catch {
        return Response.json({ ok: false, code: 'BAD_REQUEST', message: 'Invalid JSON' }, { status: 400 });
      }
      const res = await this.validateAndJoin(meta, msg);
      if (!res.ok) {
        return Response.json(res, { status: 403 });
      }
      this.httpHeartbeats.set(res.memberId, Date.now());
      this.broadcastSnapshots();
      const snapshot = this.buildSnapshotFor(res.memberId);
      return Response.json({ ok: true, snapshot, selfId: res.memberId });
    }

    // HTTPS Fallback: Poll snapshot + heartbeat
    if (url.pathname === '/internal/snapshot' && request.method === 'GET') {
      const meta = this.getMeta();
      if (!meta) {
        return Response.json({ ok: false, code: 'ROOM_NOT_FOUND', message: 'Room not found' }, { status: 404 });
      }
      const memberId = clampText(url.searchParams.get('memberId'), 48);
      if (!memberId) {
        return Response.json({ ok: false, code: 'BAD_REQUEST', message: 'Missing memberId' }, { status: 400 });
      }
      const exists = this.getMembers().some((m) => m.id === memberId);
      if (!exists) {
        return Response.json({ ok: false, code: 'BAD_REQUEST', message: 'Not a member' }, { status: 403 });
      }
      const prevSeen = this.httpHeartbeats.get(memberId) ?? 0;
      const now = Date.now();
      this.httpHeartbeats.set(memberId, now);
      if (now - prevSeen >= 13_500) {
        this.stateSeq++;
        this.broadcastSnapshots();
      }
      const members = this.getMembers();
      const focus = this.getFocus();
      const unlockedCount = this.getTimeCapsulesFor(memberId, now).filter((c) => c.unlocked).length;
      const currentRev = this.computeRev(members, focus, unlockedCount);
      const since = clampText(url.searchParams.get('since'), 120);
      if (since && since === currentRev) {
        return Response.json({ ok: true, unchanged: true, rev: currentRev, serverNow: now });
      }
      const snapshot = this.buildSnapshotFor(memberId);
      return Response.json({ ok: true, snapshot, selfId: memberId });
    }

    // HTTPS Fallback: Apply any ClientMessage over HTTP/2 POST
    if (url.pathname === '/internal/action' && request.method === 'POST') {
      const meta = this.getMeta();
      if (!meta) {
        return Response.json({ ok: false, code: 'ROOM_NOT_FOUND', message: 'Room not found' }, { status: 404 });
      }
      let body: { memberId?: string; message?: ClientMessage };
      try {
        body = (await request.json()) as { memberId?: string; message?: ClientMessage };
      } catch {
        return Response.json({ ok: false, code: 'BAD_REQUEST', message: 'Invalid JSON' }, { status: 400 });
      }
      const memberId = clampText(body.memberId, 48);
      const msg = body.message;
      if (!memberId || !msg || msg.type === 'join' || msg.type === 'ping') {
        return Response.json({ ok: false, code: 'BAD_REQUEST', message: 'Invalid action' }, { status: 400 });
      }
      const isMember = this.getMembers().some((m) => m.id === memberId);
      if (!isMember) {
        return Response.json({ ok: false, code: 'BAD_REQUEST', message: 'Must join first' }, { status: 403 });
      }
      this.httpHeartbeats.set(memberId, Date.now());
      const outcome = await this.applyMemberAction(meta, memberId, msg);
      const snapshot = this.buildSnapshotFor(memberId);
      return Response.json({
        ok: true,
        snapshot,
        selfId: memberId,
        nudgeEvent: outcome.nudgeEvent ?? null,
        catPetted: outcome.catPetted ?? null,
        sillPoked: outcome.sillPoked ?? null,
      });
    }

    // WebSocket upgrade
    if (request.headers.get('Upgrade')?.toLowerCase() === 'websocket') {
      const meta = this.getMeta();
      if (!meta) {
        return new Response('Room not found', { status: 404 });
      }
      const pair = new WebSocketPair();
      const [client, server] = Object.values(pair);
      this.ctx.acceptWebSocket(server);
      server.serializeAttachment({ memberId: null } satisfies WsAttachment);
      return new Response(null, { status: 101, webSocket: client });
    }

    return new Response('Not found', { status: 404 });
  }

  async webSocketMessage(ws: WebSocket, rawMessage: string | ArrayBuffer): Promise<void> {
    if (typeof rawMessage !== 'string') return;
    let msg: ClientMessage;
    try {
      msg = JSON.parse(rawMessage) as ClientMessage;
    } catch {
      this.sendTo(ws, { type: 'error', code: 'BAD_REQUEST', message: 'Invalid JSON' });
      return;
    }

    if (msg.type === 'ping') {
      this.sendTo(ws, { type: 'pong' });
      return;
    }

    const meta = this.getMeta();
    if (!meta) {
      this.sendTo(ws, { type: 'error', code: 'BAD_REQUEST', message: 'Room not initialized' });
      return;
    }

    if (msg.type === 'join') {
      const res = await this.validateAndJoin(meta, msg);
      if (!res.ok) {
        this.sendTo(ws, { type: 'error', code: res.code, message: res.message });
        return;
      }
      ws.serializeAttachment({ memberId: res.memberId } satisfies WsAttachment);
      this.broadcastSnapshots();
      return;
    }

    const att = ws.deserializeAttachment() as WsAttachment | null;
    const memberId = att?.memberId;
    if (!memberId) {
      this.sendTo(ws, { type: 'error', code: 'BAD_REQUEST', message: 'Must join first' });
      return;
    }

    await this.applyMemberAction(meta, memberId, msg, ws);
  }

  private async applyMemberAction(
    meta: RoomMetaStored,
    memberId: string,
    msg: Exclude<ClientMessage, { type: 'join' } | { type: 'ping' }>,
    ws?: WebSocket
  ): Promise<{
    nudgeEvent?: NudgeEvent;
    catPetted?: { byId: string; byName: string; at: number };
    sillPoked?: SillPokeEvent;
  }> {
    const now = Date.now();
    this.stateSeq++;
    this.sql.exec('UPDATE members SET last_seen_at = ? WHERE id = ?', now, memberId);
    if (msg.type !== 'update_room_settings') {
      this.recordMemberActive(memberId, now);
    }
    void this.touchActivityAndScheduleCleanup();
    let nudgeEvent: NudgeEvent | undefined;
    let catPetted: { byId: string; byName: string; at: number } | undefined;
    let sillPoked: SillPokeEvent | undefined;

    switch (msg.type) {
      case 'update_profile': {
        const nickname = clampText(msg.nickname, 24);
        const avatar = VALID_AVATARS.has(msg.avatar) ? msg.avatar : 'cat';
        if (nickname) {
          this.sql.exec(
            'UPDATE members SET nickname = ?, avatar = ?, last_seen_at = ? WHERE id = ?',
            nickname,
            avatar,
            now,
            memberId
          );
          this.broadcastSnapshots();
        }
        break;
      }

      case 'set_mood': {
        const mood = VALID_MOODS.has(msg.mood) ? msg.mood : 'none';
        this.sql.exec('UPDATE members SET mood = ?, last_seen_at = ? WHERE id = ?', mood, now, memberId);
        this.broadcastSnapshots();
        break;
      }

      case 'send_nudge': {
        const members = this.getMembers();
        const sender = members.find((m) => m.id === memberId);
        if (!sender) break;

        let warmthPoints = meta.warmthPoints;
        if (now - meta.lastNudgePointAt >= 4000) {
          meta.lastNudgePointAt = now;
          meta.warmthPoints += WARMTH_REWARDS.nudge;
          warmthPoints = meta.warmthPoints;
          this.setKV('meta', meta);
        }

        const event: NudgeEvent = {
          id: crypto.randomUUID().slice(0, 10),
          nudgeId: msg.nudgeId,
          fromId: sender.id,
          fromName: sender.nickname,
          fromAvatar: sender.avatar,
          createdAt: now,
        };
        nudgeEvent = event;
        this.setKV('recent_nudge', event);
        this.broadcastToAll({ type: 'nudge', event, warmthPoints });
        break;
      }

      case 'pet_cat': {
        const members = this.getMembers();
        const sender = members.find((m) => m.id === memberId);
        if (!sender) break;
        catPetted = {
          byId: sender.id,
          byName: sender.nickname,
          at: now,
        };
        this.setKV('recent_cat_pet', catPetted);
        this.broadcastToAll({
          type: 'cat_petted',
          ...catPetted,
        });
        break;
      }

      case 'poke_sill': {
        if (!VALID_SILL_TARGETS.has(msg.target)) break;
        const members = this.getMembers();
        const sender = members.find((m) => m.id === memberId);
        if (!sender) break;
        let nextLampOn: boolean | undefined;
        if (msg.target === 'lamp') {
          nextLampOn = !(meta.lampOn ?? true);
          meta.lampOn = nextLampOn;
          this.setKV('meta', meta);
        }
        const event: SillPokeEvent = {
          id: crypto.randomUUID().slice(0, 10),
          target: msg.target,
          byId: sender.id,
          byName: sender.nickname,
          at: now,
          lampOn: nextLampOn,
        };
        sillPoked = event;
        this.setKV('recent_sill_poke', event);
        this.broadcastToAll({ type: 'sill_poked', event });
        if (msg.target === 'lamp') {
          this.broadcastSnapshots();
        }
        break;
      }

      case 'set_window_scene': {
        if (!VALID_SCENES.has(msg.scene)) break;
        meta.windowScene = msg.scene;
        this.setKV('meta', meta);
        this.broadcastSnapshots();
        break;
      }

      case 'set_festive_theme': {
        if (!VALID_FESTIVE.has(msg.festiveTheme)) break;
        meta.festiveTheme = msg.festiveTheme;
        this.setKV('meta', meta);
        this.broadcastSnapshots();
        break;
      }

      case 'set_soundscape': {
        const track: SoundTrackId = VALID_TRACKS.has(msg.track) ? msg.track : 'rain';
        const rawSec = msg.secondaryTrack;
        const secondaryTrack: SoundTrackId | null =
          rawSec && VALID_TRACKS.has(rawSec) && rawSec !== track ? rawSec : null;
        const next: SoundscapeState = {
          active: Boolean(msg.active),
          track,
          secondaryTrack: msg.active ? secondaryTrack : null,
          startedBy: msg.active ? memberId : null,
          startedAt: msg.active ? now : null,
        };
        this.setKV('soundscape', next);
        if (msg.active && now - meta.lastSoundPointAt >= 60_000) {
          meta.lastSoundPointAt = now;
          meta.warmthPoints += WARMTH_REWARDS.soundscape;
          this.setKV('meta', meta);
        }
        this.broadcastSnapshots();
        break;
      }

      case 'set_focus': {
        const prev = this.getFocus();
        if (msg.action === 'start') {
          const durationSec = Math.min(Math.max(Number(msg.durationSec) || 1500, 60), 7200);
          const label = clampText(msg.label, 40);
          const next: FocusState = {
            active: true,
            durationSec,
            endsAt: now + durationSec * 1000,
            label,
            startedBy: memberId,
            rewarded: false,
          };
          this.setKV('focus', next);
        } else if (msg.action === 'stop') {
          this.setKV('focus', {
            ...prev,
            active: false,
            endsAt: null,
          } satisfies FocusState);
        } else if (msg.action === 'complete') {
          if (prev.active && !prev.rewarded) {
            this.addWarmth(WARMTH_REWARDS.focus);
          }
          this.setKV('focus', {
            ...prev,
            active: false,
            endsAt: null,
            rewarded: true,
          } satisfies FocusState);
        }
        this.broadcastSnapshots();
        break;
      }

      case 'draw_prompt': {
        const packId = VALID_PACKS.has(msg.packId) ? msg.packId : 'couple';
        const customQuestion =
          packId === 'custom' ? clampText(msg.customQuestion, 140) : undefined;
        const promptId =
          packId === 'custom'
            ? `custom-${crypto.randomUUID().slice(0, 6)}`
            : clampText(msg.promptId, 16);
        if (!promptId || (packId === 'custom' && !customQuestion)) break;
        const round: PromptRoundState = {
          roundId: crypto.randomUUID().slice(0, 10),
          packId,
          promptId,
          customQuestion,
          startedBy: memberId,
          createdAt: now,
          submittedIds: [],
          typingIds: [],
          revealed: false,
          revealedAt: null,
          answers: {},
          reactions: {},
        };
        this.setKV('prompt_round', round);
        this.broadcastSnapshots();
        break;
      }

      case 'prompt_typing': {
        const round = this.getPromptRound();
        if (!round || round.revealed) break;
        const typing = new Set(round.typingIds);
        if (msg.isTyping) typing.add(memberId);
        else typing.delete(memberId);
        round.typingIds = [...typing];
        this.setKV('prompt_round', round);
        this.broadcastSnapshots();
        break;
      }

      case 'submit_prompt': {
        const round = this.getPromptRound();
        if (!round || round.roundId !== msg.roundId || round.revealed) break;
        const answer = clampText(msg.answer, 400);
        if (!answer) break;

        round.answers[memberId] = answer;
        if (!round.submittedIds.includes(memberId)) {
          round.submittedIds.push(memberId);
        }
        round.typingIds = round.typingIds.filter((id) => id !== memberId);

        if (round.submittedIds.length >= 2) {
          round.revealed = true;
          round.revealedAt = now;
          this.addWarmth(WARMTH_REWARDS.prompt);

          const members = this.getMembers();
          const memberSnapshots: Record<string, { nickname: string; avatar: AvatarId }> = {};
          for (const m of members) {
            memberSnapshots[m.id] = { nickname: m.nickname, avatar: m.avatar };
          }
          const historyItem: PromptHistoryItem = {
            roundId: round.roundId,
            packId: round.packId,
            promptId: round.promptId,
            customQuestion: round.customQuestion,
            revealedAt: now,
            answers: { ...round.answers },
            reactions: { ...round.reactions },
            memberSnapshots,
          };
          this.sql.exec(
            'INSERT OR REPLACE INTO prompt_history (round_id, data, revealed_at) VALUES (?, ?, ?)',
            historyItem.roundId,
            JSON.stringify(historyItem),
            now
          );
          this.sql.exec(
            'DELETE FROM prompt_history WHERE round_id NOT IN (SELECT round_id FROM prompt_history ORDER BY revealed_at DESC LIMIT 24)'
          );
        }

        this.setKV('prompt_round', round);
        this.broadcastSnapshots();
        break;
      }

      case 'react_prompt': {
        if (!VALID_REACTIONS.has(msg.reaction)) break;
        const round = this.getPromptRound();
        if (round && round.roundId === msg.roundId && round.revealed) {
          if (round.reactions[msg.targetMemberId] === msg.reaction) {
            delete round.reactions[msg.targetMemberId];
          } else {
            round.reactions[msg.targetMemberId] = msg.reaction;
          }
          this.setKV('prompt_round', round);

          const existingHistory = [
            ...this.sql.exec<{ data: string }>(
              'SELECT data FROM prompt_history WHERE round_id = ?',
              round.roundId
            ),
          ];
          if (existingHistory.length > 0) {
            const parsed = JSON.parse(existingHistory[0].data) as PromptHistoryItem;
            if (round.reactions[msg.targetMemberId]) {
              parsed.reactions[msg.targetMemberId] = round.reactions[msg.targetMemberId];
            } else {
              delete parsed.reactions[msg.targetMemberId];
            }
            this.sql.exec(
              'UPDATE prompt_history SET data = ? WHERE round_id = ?',
              JSON.stringify(parsed),
              round.roundId
            );
          }
          this.broadcastSnapshots();
        }
        break;
      }

      case 'stroke_start': {
        const stroke: DoodleStroke = {
          id: clampText(msg.stroke.id, 32) || crypto.randomUUID().slice(0, 10),
          authorId: memberId,
          color: clampText(msg.stroke.color, 20) || '#2D2F2D',
          width: Math.min(Math.max(Number(msg.stroke.width) || 3, 1), 24),
          isEraser: Boolean(msg.stroke.isEraser),
          points: Array.isArray(msg.stroke.points)
            ? msg.stroke.points.slice(0, 1500).map((p) => ({
                x: Math.min(Math.max(Number(p.x) || 0, 0), 1),
                y: Math.min(Math.max(Number(p.y) || 0, 0), 1),
              }))
            : [],
        };
        this.activeStrokes.set(stroke.id, stroke);
        this.broadcastToAll({ type: 'stroke_start', stroke }, ws);
        break;
      }

      case 'stroke_append': {
        const stroke = this.activeStrokes.get(msg.strokeId);
        if (!stroke || stroke.authorId !== memberId) break;
        const cleanPoints = Array.isArray(msg.points)
          ? msg.points.slice(0, 200).map((p) => ({
              x: Math.min(Math.max(Number(p.x) || 0, 0), 1),
              y: Math.min(Math.max(Number(p.y) || 0, 0), 1),
            }))
          : [];
        if (cleanPoints.length === 0) break;
        if (stroke.points.length < 1500) {
          stroke.points.push(...cleanPoints);
        }
        this.broadcastToAll(
          { type: 'stroke_append', strokeId: stroke.id, points: cleanPoints },
          ws
        );
        break;
      }

      case 'stroke_end': {
        const stroke = this.activeStrokes.get(msg.strokeId);
        if (stroke && stroke.authorId === memberId) {
          this.persistStroke(stroke);
          this.activeStrokes.delete(msg.strokeId);
          this.broadcastToAll({ type: 'stroke_end', strokeId: stroke.id }, ws);
        }
        break;
      }

      case 'stroke_commit': {
        const stroke: DoodleStroke = {
          id: clampText(msg.stroke.id, 32) || crypto.randomUUID().slice(0, 10),
          authorId: memberId,
          color: clampText(msg.stroke.color, 20) || '#2D2F2D',
          width: Math.min(Math.max(Number(msg.stroke.width) || 3, 1), 24),
          isEraser: Boolean(msg.stroke.isEraser),
          points: Array.isArray(msg.stroke.points)
            ? msg.stroke.points.slice(0, 1500).map((p) => ({
                x: Math.min(Math.max(Number(p.x) || 0, 0), 1),
                y: Math.min(Math.max(Number(p.y) || 0, 0), 1),
              }))
            : [],
        };
        if (stroke.points.length > 0) {
          this.persistStroke(stroke);
          this.broadcastSnapshots();
        }
        break;
      }

      case 'doodle_undo': {
        const strokes = this.getDoodleStrokes();
        let targetId: string | null = null;
        for (let i = strokes.length - 1; i >= 0; i--) {
          if (strokes[i].authorId === memberId) {
            targetId = strokes[i].id;
            break;
          }
        }
        if (targetId) {
          this.activeStrokes.delete(targetId);
          this.sql.exec('DELETE FROM doodle_strokes WHERE id = ?', targetId);
          this.broadcastSnapshots();
        }
        break;
      }

      case 'doodle_clear': {
        this.activeStrokes.clear();
        this.sql.exec('DELETE FROM doodle_strokes');
        this.broadcastSnapshots();
        break;
      }

      case 'set_doodle_template': {
        if (!VALID_DOODLE_TEMPLATES.has(msg.template)) break;
        this.setKV('doodle_template', msg.template);
        this.broadcastSnapshots();
        break;
      }

      case 'pin_note': {
        const strokes = this.getDoodleStrokes();
        const caption = clampText(msg.caption, 120);
        if (strokes.length === 0 && !caption) break;
        const members = this.getMembers();
        const sender = members.find((m) => m.id === memberId);
        if (!sender) break;

        const note: WallNote = {
          id: crypto.randomUUID().slice(0, 10),
          authorId: sender.id,
          authorName: sender.nickname,
          authorAvatar: sender.avatar,
          caption,
          template: this.getDoodleTemplate(),
          strokes: strokes.slice(-160),
          createdAt: now,
        };
        this.sql.exec(
          'INSERT INTO wall_notes (id, data, created_at) VALUES (?, ?, ?)',
          note.id,
          JSON.stringify(note),
          now
        );
        this.sql.exec(
          'DELETE FROM wall_notes WHERE id NOT IN (SELECT id FROM wall_notes ORDER BY created_at DESC LIMIT 12)'
        );
        this.addWarmth(WARMTH_REWARDS.note);
        this.broadcastSnapshots();
        break;
      }

      case 'delete_note': {
        this.sql.exec('DELETE FROM wall_notes WHERE id = ?', msg.noteId);
        this.broadcastSnapshots();
        break;
      }

      case 'send_whisper': {
        const text = clampText(msg.text, 160);
        if (!text) break;
        const members = this.getMembers();
        const sender = members.find((m) => m.id === memberId);
        if (!sender) break;

        const whisper: WhisperNote = {
          id: crypto.randomUUID().slice(0, 10),
          authorId: sender.id,
          authorName: sender.nickname,
          authorAvatar: sender.avatar,
          text,
          createdAt: now,
        };
        this.sql.exec(
          'INSERT INTO whisper_notes (id, data, created_at) VALUES (?, ?, ?)',
          whisper.id,
          JSON.stringify(whisper),
          now
        );
        this.sql.exec(
          'DELETE FROM whisper_notes WHERE id NOT IN (SELECT id FROM whisper_notes ORDER BY created_at DESC LIMIT 12)'
        );
        if (now - (meta.lastWhisperPointAt ?? 0) > 10 * 60 * 1000) {
          meta.lastWhisperPointAt = now;
          this.setKV('meta', meta);
          this.addWarmth(WARMTH_REWARDS.nudge);
        }
        this.broadcastSnapshots();
        break;
      }

      case 'delete_whisper': {
        const rows = [
          ...this.sql.exec<{ data: string }>(
            'SELECT data FROM whisper_notes WHERE id = ?',
            msg.whisperId
          ),
        ];
        if (rows.length > 0) {
          try {
            const parsed = JSON.parse(rows[0].data) as WhisperNote;
            if (parsed.authorId === memberId) {
              this.sql.exec('DELETE FROM whisper_notes WHERE id = ?', msg.whisperId);
              this.broadcastSnapshots();
            }
          } catch {
            // ignore corrupted row
          }
        }
        break;
      }

      case 'toggle_whisper_like': {
        const rows = [
          ...this.sql.exec<{ data: string }>(
            'SELECT data FROM whisper_notes WHERE id = ?',
            msg.whisperId
          ),
        ];
        if (rows.length > 0) {
          try {
            const parsed = JSON.parse(rows[0].data) as WhisperNote;
            const liked = new Set(parsed.likedBy ?? []);
            if (liked.has(memberId)) {
              liked.delete(memberId);
            } else {
              liked.add(memberId);
            }
            const updated: WhisperNote = { ...parsed, likedBy: [...liked] };
            this.sql.exec(
              'UPDATE whisper_notes SET data = ? WHERE id = ?',
              JSON.stringify(updated),
              msg.whisperId
            );
            this.broadcastSnapshots();
          } catch {
            // ignore corrupted row
          }
        }
        break;
      }

      case 'create_capsule': {
        const title = clampText(msg.title, 48);
        const letter = clampText(msg.letter, 600);
        if (!title || !letter) break;
        const minUnlock = now + 60 * 60 * 1000; // at least 1 hour ahead
        const maxUnlock = now + 365 * 24 * 60 * 60 * 1000;
        const unlockAt = Math.min(Math.max(Number(msg.unlockAt) || now + 7 * 24 * 3600 * 1000, minUnlock), maxUnlock);
        const members = this.getMembers();
        const memberSnapshots: Record<string, { nickname: string; avatar: AvatarId }> = {};
        for (const m of members) {
          memberSnapshots[m.id] = { nickname: m.nickname, avatar: m.avatar };
        }
        const capsule: TimeCapsule = {
          id: crypto.randomUUID().slice(0, 10),
          title,
          createdBy: memberId,
          createdAt: now,
          unlockAt,
          sealedIds: [memberId],
          letters: { [memberId]: letter },
          unlocked: false,
          memberSnapshots,
        };
        this.sql.exec(
          'INSERT INTO time_capsules (id, data, created_at) VALUES (?, ?, ?)',
          capsule.id,
          JSON.stringify(capsule),
          now
        );
        this.sql.exec(
          'DELETE FROM time_capsules WHERE id NOT IN (SELECT id FROM time_capsules ORDER BY created_at DESC LIMIT 8)'
        );
        this.addWarmth(WARMTH_REWARDS.note);
        this.broadcastSnapshots();
        break;
      }

      case 'seal_capsule': {
        const letter = clampText(msg.letter, 600);
        if (!letter) break;
        const rows = [
          ...this.sql.exec<{ data: string }>(
            'SELECT data FROM time_capsules WHERE id = ?',
            msg.capsuleId
          ),
        ];
        if (rows.length === 0) break;
        try {
          const capsule = JSON.parse(rows[0].data) as TimeCapsule;
          if (now >= capsule.unlockAt) break; // already unlocked
          const wasUnsealed = !capsule.sealedIds.includes(memberId);
          capsule.letters[memberId] = letter;
          if (wasUnsealed) {
            capsule.sealedIds.push(memberId);
          }
          const members = this.getMembers();
          const sender = members.find((m) => m.id === memberId);
          if (sender) {
            capsule.memberSnapshots[sender.id] = { nickname: sender.nickname, avatar: sender.avatar };
          }
          this.sql.exec(
            'UPDATE time_capsules SET data = ? WHERE id = ?',
            JSON.stringify(capsule),
            capsule.id
          );
          if (wasUnsealed) {
            this.addWarmth(WARMTH_REWARDS.prompt);
          }
          this.broadcastSnapshots();
        } catch {
          // ignore corrupted row
        }
        break;
      }

      case 'delete_capsule': {
        const rows = [
          ...this.sql.exec<{ data: string }>(
            'SELECT data FROM time_capsules WHERE id = ?',
            msg.capsuleId
          ),
        ];
        if (rows.length > 0) {
          try {
            const parsed = JSON.parse(rows[0].data) as TimeCapsule;
            if (parsed.createdBy === memberId || now >= parsed.unlockAt) {
              this.sql.exec('DELETE FROM time_capsules WHERE id = ?', msg.capsuleId);
              this.broadcastSnapshots();
            }
          } catch {
            // ignore corrupted row
          }
        }
        break;
      }

      case 'update_room_settings': {
        if (typeof msg.locked === 'boolean') {
          meta.locked = msg.locked;
          if (msg.locked && meta.isPublicHallway) {
            meta.isPublicHallway = false;
            this.unlistFromHallway(meta.roomId);
          }
        }
        if (msg.unlistHallway && meta.isPublicHallway) {
          meta.isPublicHallway = false;
          this.unlistFromHallway(meta.roomId);
        }
        if (msg.vibe && VALID_VIBES.has(msg.vibe)) {
          meta.vibe = msg.vibe;
        }
        if (typeof msg.passcode === 'string') {
          const clean = msg.passcode.trim();
          if (clean === '') {
            meta.passcodeHash = null;
          } else if (/^\d{4}$/.test(clean)) {
            meta.passcodeHash = await hashPasscode(clean);
          }
        }
        this.setKV('meta', meta);
        this.broadcastSnapshots();
        break;
      }

      case 'release_partner_seat': {
        const members = this.getMembers();
        if (members.length < 2) break;
        const partner = members.find((m) => m.id !== memberId);
        if (!partner || partner.online) break;
        this.sql.exec('DELETE FROM members WHERE id = ?', partner.id);
        this.httpHeartbeats.delete(partner.id);
        if (meta.locked) {
          meta.locked = false;
          this.setKV('meta', meta);
        }
        this.stateSeq++;
        this.broadcastSnapshots();
        break;
      }
    }

    return { nudgeEvent, catPetted, sillPoked };
  }

  private persistStroke(stroke: DoodleStroke): void {
    const seqRow = [
      ...this.sql.exec<{ maxSeq: number | null }>('SELECT MAX(seq) as maxSeq FROM doodle_strokes'),
    ];
    const nextSeq = (seqRow[0]?.maxSeq ?? 0) + 1;
    this.sql.exec(
      'INSERT OR REPLACE INTO doodle_strokes (id, seq, data) VALUES (?, ?, ?)',
      stroke.id,
      nextSeq,
      JSON.stringify(stroke)
    );
    this.sql.exec(
      'DELETE FROM doodle_strokes WHERE id NOT IN (SELECT id FROM doodle_strokes ORDER BY seq DESC LIMIT 220)'
    );
  }

  private async validateAndJoin(
    meta: RoomMetaStored,
    msg: Extract<ClientMessage, { type: 'join' }>
  ): Promise<
    | { ok: true; memberId: string }
    | {
        ok: false;
        code:
          | 'PASSCODE_REQUIRED'
          | 'PASSCODE_INVALID'
          | 'ROOM_LOCKED'
          | 'ROOM_FULL'
          | 'DUPLICATE_NICKNAME'
          | 'BAD_REQUEST';
        message: string;
      }
  > {
    const memberId = clampText(msg.memberId, 48);
    const nickname = clampText(msg.nickname, 24);
    const avatar = VALID_AVATARS.has(msg.avatar) ? msg.avatar : 'cat';

    if (!memberId || !nickname) {
      return { ok: false, code: 'BAD_REQUEST', message: 'Missing nickname or memberId' };
    }

    const existingRows = this.getMemberRowsWithCodes();
    const existingMembers = existingRows.map((x) => x.member);
    const isReturning = existingMembers.some((m) => m.id === memberId);

    if (!isReturning) {
      if (meta.locked) {
        return { ok: false, code: 'ROOM_LOCKED', message: 'This nook is locked to its two members' };
      }
      if (existingMembers.length >= 2) {
        return { ok: false, code: 'ROOM_FULL', message: 'This nook already has two members' };
      }
      if (
        existingMembers.length === 1 &&
        !msg.allowDuplicateName &&
        existingMembers[0].nickname.trim().toLowerCase() === nickname.trim().toLowerCase()
      ) {
        return {
          ok: false,
          code: 'DUPLICATE_NICKNAME',
          message: 'This nickname is already sitting in this nook — are you the host returning on another browser?',
        };
      }
      if (meta.passcodeHash) {
        const provided = clampText(msg.passcode, 4);
        if (!provided) {
          return { ok: false, code: 'PASSCODE_REQUIRED', message: 'Passcode required' };
        }
        const providedHash = await hashPasscode(provided);
        if (providedHash !== meta.passcodeHash) {
          return { ok: false, code: 'PASSCODE_INVALID', message: 'Incorrect 4-digit passcode' };
        }
      }
    }

    const now = Date.now();
    if (isReturning) {
      if (msg.reclaim) {
        this.sql.exec('UPDATE members SET last_seen_at = ? WHERE id = ?', now, memberId);
      } else {
        this.sql.exec(
          'UPDATE members SET nickname = ?, avatar = ?, last_seen_at = ? WHERE id = ?',
          nickname,
          avatar,
          now,
          memberId
        );
      }
    } else {
      const usedCodes = new Set(existingRows.map((r) => r.seatCode));
      const newSeatCode = this.generateSeatCode(usedCodes);
      this.sql.exec(
        'INSERT INTO members (id, nickname, avatar, mood, joined_at, last_seen_at, seat_code) VALUES (?, ?, ?, ?, ?, ?, ?)',
        memberId,
        nickname,
        avatar,
        'none',
        now,
        now,
        newSeatCode
      );
      // As soon as the 2nd person steps in, atomically unlist from the public Hallway!
      if (meta.isPublicHallway) {
        meta.isPublicHallway = false;
        this.setKV('meta', meta);
        this.unlistFromHallway(meta.roomId);
      }
    }

    this.stateSeq++;
    return { ok: true, memberId };
  }

  async webSocketClose(ws: WebSocket): Promise<void> {
    const att = ws.deserializeAttachment() as WsAttachment | null;
    if (att?.memberId) {
      // Flush any in-flight stroke owned by disconnecting user
      for (const [id, stroke] of this.activeStrokes.entries()) {
        if (stroke.authorId === att.memberId) {
          this.persistStroke(stroke);
          this.activeStrokes.delete(id);
        }
      }
      // Update last_seen_at & clear bootstrap HTTP heartbeat on disconnect so departure reflects immediately
      this.sql.exec('UPDATE members SET last_seen_at = ? WHERE id = ?', Date.now(), att.memberId);
      this.httpHeartbeats.delete(att.memberId);
      ws.serializeAttachment({ memberId: null } satisfies WsAttachment);
      this.stateSeq++;
      this.broadcastSnapshots();
    }
  }

  async webSocketError(ws: WebSocket): Promise<void> {
    await this.webSocketClose(ws);
  }
}

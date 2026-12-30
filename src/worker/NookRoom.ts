import { inSeason, roomTheme, seasonalSound, seasonFor } from '../shared/season';
import { activeSubscriptions, lockScreenMessage, pushOwner, withoutSubscription } from './roomPush';
import {advanceTogether, emptyCare, updateCare, type CareState, type TogetherDay} from '../shared/care';
import {
  countUnlockedCapsuleEntries,
  hasCapsuleNeedingAttention,
} from '../shared/capsule';
import {
  getDailyExchangePrompt,
  getDailyExchangePromptById,
  maskDailyExchangesForViewer,
} from '../shared/dailyExchange';
import {
  computeCompanionMilestones,
  evaluateAnniversaries,
  isValidIsoDate,
} from '../shared/milestones';
import { isDay7ReturnInWindow, isReturnInWindow } from '../shared/returnWindow';
import { resolvePresenceState, type ExplicitPresence } from '../shared/presence';
import { VALID_AVATARS, clampText } from './fields';
import { nameRequest, challengeRequest, personalAlarm, personalRequest } from './personalKey';
import { emailOtpRequest } from './emailOtp';
import {
  isValidPushSubscription,
  sendWebPush,
  type StoredPushSubscription,
  type VapidConfig,
} from './webPush';
import { validToken } from './seat';
import { GOMOKU_PRIZES, GOMOKU_SIZE, clampWallNoteStrokes, detectGomokuWin } from './roomGames';
import { resolveGomokuReset } from '../shared/gomoku';
import {
  appendCoexistingDevice,
  countTrustedEnvironments,
  type CoexistingSeatDevice,
} from '../shared/seatDevices';
import { handleHallwayOrFeedbackRequest, type FunnelField } from './hallwayFeedback';
import { handleRoomMediaRequest } from './roomMedia';
import { handleRoomVaultRequest } from './roomVault';
import { DurableObject } from 'cloudflare:workers';
import type {
  AnniversaryItem,
  AnniversaryKind,
  AvatarId,
  BucketItem,
  CapsuleReply,
  CatAccessoryId,
  CatCompanionState,
  CatPetEvent,
  ChristmasAppleState,
  ClientMessage,
  DailyExchangeDay,
  DailyExchangeMoodId,
  DailyFortuneState,
  DoodleBoardId,
  DoodlePoint,
  DoodleStroke,
  DoodleTemplateId,
  FeatureMetricKey,
  FestiveThemeId,
  FocusState,
  FogStrokeEvent,
  FogTouchEvent,
  GiftExchangeState,
  GiftWishItem,
  GomokuState,
  KnockRejoinRequestInfo,
  Love36State,
  MealCheerId,
  MealLogItem,
  MealTagId,
  MealTypeId,
  MoodId,
  NudgeEvent,
  NudgeId,
  PartnerRejoinEvent,
  PartnerRejoinInviteInfo,
  PictionaryState,
  PromptHistoryItem,
  PromptPackId,
  PromptRoundState,
  QuizHistoryItem,
  QuizRoundState,
  ReactionId,
  RelationshipVibe,
  RoomMember,
  RoomMetaResponse,
  RoomSnapshot,
  ServerMessage,
  SillPhotoMeta,
  SillPokeEvent,
  SillPokeTarget,
  SillVoiceMeta,
  SoundscapeState,
  SoundTrackId,
  SyncBurstEffect,
  SyncHoldState,
  TimeCapsule,
  VibeChangeEvent,
  WallNote,
  WhisperNote,
  WindowSceneId,
  WorkoutActivityId,
  WorkoutLogItem,
  WorkoutSessionState,
} from '../shared/protocol';
import { getTodayKey } from '../shared/dailyContent';
import {
  getPictionaryWordById,
  isGuessCorrect,
  pickRandomPictionaryWord,
} from '../shared/pictionaryWords';
import {
  getQuizPackById,
  pickRandomUnseenQuizQuestionIds,
  RANDOM_QUIZ_PACK_ID,
  resolveQuizPack,
} from '../shared/quizzes';
import { WARMTH_REWARDS } from '../shared/windowsill';

interface RoomMetaStored {
  createdVibe?: RelationshipVibe;
  roomId: string;
  vibe: RelationshipVibe;
  createdAt: number;
  lastActivityAt?: number;
  passcodeHash: string | null;
  locked: boolean;
  closed?: boolean;
  closedAt?: number;
  isPublicHallway?: boolean;
  warmthPoints: number;
  lastNudgePointAt: number;
  lastSoundPointAt: number;
  lastWhisperPointAt?: number;
  lampOn?: boolean;
  windowScene?: WindowSceneId;
  festiveTheme?: FestiveThemeId;
  mInviteOpened?: boolean;
  mSecondJoined?: boolean;
  mBothInteracted?: boolean;
  mNextDayReturn?: boolean;
  mDay7Return?: boolean;
}

interface SeatAccess {
  grant: string;
  devices: Record<string, string>;
}

interface WsAttachment {
  seatToken?: string;
  memberId: string | null;
  verified?: true;
}

const VALID_CAT_ACCESSORIES = new Set<CatAccessoryId>(['none', 'scarf', 'bow', 'glasses', 'santa']);
const VALID_VIBES = new Set<RelationshipVibe>(['couple', 'besties', 'study', 'justus', 'icebreaker', 'family']);
const VALID_MOODS = new Set<MoodId>([
  'busy',
  'slacking',
  'rain',
  'sleepy',
  'home',
  'commuting',
  'low_battery',
  'resting',
  'none',
]);
const VALID_NUDGES = new Set<NudgeId>([
  'missing',
  'hug',
  'kiss',
  'massage',
  'pat',
  'water',
  'breath',
  'milktea',
  'gossip',
  'highfive',
  'coffee',
  'cheer',
  'wave',
  'apple',
]);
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
const VALID_WORKOUT_ACTIVITIES = new Set<WorkoutActivityId>([
  'walk',
  'run',
  'aerobics',
  'cycling',
  'stretch',
  'meditate',
  'custom',
]);
const VALID_SYNC_EFFECTS = new Set<SyncBurstEffect>(['fireworks', 'meteors', 'snow']);
const VALID_MEAL_TYPES = new Set<MealTypeId>(['breakfast', 'lunch', 'dinner', 'snack']);
const VALID_MEAL_TAGS = new Set<MealTagId>(['healthy', 'balanced', 'treat']);
const VALID_MEAL_CHEERS = new Set<MealCheerId>(['healthy_praise', 'drink_water']);
const VALID_PACKS = new Set<PromptPackId>([
  'newyear',
  'christmas',
  'quickpick',
  'couple',
  'besties',
  'icebreaker',
  'family',
  'daily',
  'latenight',
  'custom',
]);
const VALID_DOODLE_TEMPLATES = new Set<DoodleTemplateId>(['blank', 'tictactoe', 'comic4', 'split']);
const VALID_SCENES = new Set<WindowSceneId>(['hills', 'sunset', 'moonlake', 'meteors', 'city', 'coast']);
const VALID_FESTIVE = new Set<FestiveThemeId>(['none', 'christmas', 'newyear']);
const VALID_SILL_TARGETS = new Set<SillPokeTarget>([
  'lamp',
  'tea',
  'chime',
  'aroma',
  'vinyl',
  'tree',
  'apple',
  'echo',
  'chime_note',
]);
const NINETY_DAYS_MS = 90 * 24 * 60 * 60 * 1000;
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;
const HALLWAY_DO_NAME = '__hallway_registry__';
const FEEDBACK_DO_NAME = '__feedback_inbox__';
const VALID_REACTIONS = new Set<ReactionId>(['heart', 'leaf', 'sparkle', 'laugh']);
const VALID_EXCHANGE_MOODS = new Set<DailyExchangeMoodId>(['warm', 'tired', 'grateful', 'miss', 'proud']);

async function hashPasscode(code: string): Promise<string> {
  const data = new TextEncoder().encode(`twonook:v1:${code}`);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

interface StoredPartnerRejoinInvite {
  tokenHash: string;
  targetMemberId: string;
  targetNickname: string;
  targetAvatar: AvatarId;
  issuedById: string;
  issuedByName: string;
  createdAt: number;
  expiresAt: number;
  requireApproval?: boolean;
  pendingRequest?: {
    requestIdHash: string;
    requestedAt: number;
    deviceHint?: string;
  } | null;
}

interface StoredPartnerRejoinApproved {
  tokenHash: string;
  requestIdHash: string;
  memberId: string;
  seatToken: string;
  nickname: string;
  avatar: AvatarId;
  expiresAt: number;
}

interface StoredPartnerRejoinRejected {
  tokenHash: string;
  expiresAt: number;
}

const PARTNER_REJOIN_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const PARTNER_REJOIN_APPROVAL_PICKUP_MS = 3 * 60 * 1000;
const KNOCK_REQUEST_TTL_MS = 5 * 60 * 1000;
const KNOCK_PICKUP_TTL_MS = 2 * 60 * 1000;
const KNOCK_RATE_WINDOW_MS = 10 * 60 * 1000;
const KNOCK_RATE_MAX = 5;
const CARRY_SEAT_TTL_MS = 5 * 60 * 1000;

interface StoredKnockRequest {
  id: string;
  secretHash: string;
  note?: string;
  deviceHint?: string;
  requestedAt: number;
  expiresAt: number;
  status: 'pending' | 'approved' | 'rejected';
  approvedMemberId?: string;
  approvedSeatToken?: string;
  approvedNickname?: string;
  approvedAvatar?: AvatarId;
}

interface StoredCarrySeatToken {
  tokenHash: string;
  createdAt: number;
  expiresAt: number;
}

interface NookRoomEnv {
  NOOK_ROOMS?: DurableObjectNamespace<NookRoom>;
  VAPID_PUBLIC_KEY?: string;
  VAPID_PRIVATE_KEY?: string;
  VAPID_SUBJECT?: string;
}

export class NookRoom extends DurableObject<NookRoomEnv> {
  private sql: SqlStorage;
  private activeStrokes = new Map<string, { board: DoodleBoardId; stroke: DoodleStroke }>();
  private syncHolders = new Map<string, number>();
  private httpHeartbeats = new Map<string, number>();
  private memberPresence = new Map<string, ExplicitPresence>();
  private lastPushByKey = new Map<string, number>();
  private stateSeq = 0;
  private lastBroadcastRev?: string;
  private kvRawCache: Map<string, string> | null = null;

  // Allocate a fresh monotonically ordered epoch once per wake, without a write per stroke.
  private get revision(): number {
    if (!this.epoch) {
      this.epoch = (this.getKV<number>('revision_epoch') ?? 0) + 1;
      this.setKV('revision_epoch', this.epoch);
    }
    return this.epoch * 1_000_000_000 + this.stateSeq;
  }

  private epoch = 0;

  private verifies(id: string, token: unknown): boolean {
    if (!validToken(token)) return false;
    const primary = this.getKV<string>(`seat:${id}`);
    if (primary === token) return true;
    if (
      primary === 'linked' &&
      Object.values(this.getKV<SeatAccess>(`access:${id}`)?.devices ?? {}).includes(token)
    ) {
      return true;
    }
    if (primary && primary !== 'released') {
      const extras = this.getKV<CoexistingSeatDevice[]>(`seat_devices:${id}`);
      if (Array.isArray(extras) && extras.some((d) => d.token === token)) {
        return true;
      }
    }
    return false;
  }

  private getCoexistingDeviceCount(id: string): number {
    const primary = this.getKV<string>(`seat:${id}`);
    const access = primary === 'linked' ? this.getKV<SeatAccess>(`access:${id}`) : null;
    const extras = this.getKV<CoexistingSeatDevice[]>(`seat_devices:${id}`);
    return countTrustedEnvironments({
      primary,
      linkedDeviceCount: access ? Object.keys(access.devices).length : 0,
      extraDeviceCount: Array.isArray(extras) ? extras.length : 0,
    });
  }

  /**
   * Registers a new authenticated browser/app environment for an existing seat
   * WITHOUT invalidating previous devices (eliminates the WeChat <-> Safari kick loop).
   */
  private addDeviceToken(id: string, token: string, hint?: string): void {
    const primary = this.getKV<string>(`seat:${id}`);
    if (!primary || primary === 'released') {
      this.deleteKV(`seat_devices:${id}`);
      this.setKV(`seat:${id}`, token);
      return;
    }
    const existing = this.getKV<CoexistingSeatDevice[]>(`seat_devices:${id}`);
    const { next, evictedTokens } = appendCoexistingDevice(existing, {
      id: crypto.randomUUID().slice(0, 8),
      token,
      hint,
      addedAt: Date.now(),
    });
    this.setKV(`seat_devices:${id}`, next);
    if (evictedTokens.length > 0) {
      const evictedSet = new Set(evictedTokens);
      for (const ws of this.ctx.getWebSockets()) {
        const att = ws.deserializeAttachment() as WsAttachment | null;
        if (att?.memberId === id && att.seatToken && evictedSet.has(att.seatToken)) {
          ws.serializeAttachment({ memberId: null });
          ws.close(4001, 'Device limit reached');
        }
      }
    }
  }

  /**
   * Explicit user security action: sign out every other browser/device for this seat
   * while keeping the caller's current token active.
   */
  private revokeOtherDeviceTokens(id: string, keepToken: string): void {
    this.deleteKV(`seat_devices:${id}`);
    const primary = this.getKV<string>(`seat:${id}`);
    if (primary === 'linked') {
      const access = this.getKV<SeatAccess>(`access:${id}`);
      const matchedEntry = access
        ? Object.entries(access.devices).find(([, tok]) => tok === keepToken)
        : null;
      if (access && matchedEntry) {
        access.devices = { [matchedEntry[0]]: matchedEntry[1] };
        this.setKV(`access:${id}`, access);
        this.prunePush(id, access.devices);
      } else {
        this.deleteKV(`access:${id}`);
        this.setKV(`seat:${id}`, keepToken);
        this.prunePush(id);
      }
    } else {
      this.setKV(`seat:${id}`, keepToken);
    }
    for (const ws of this.ctx.getWebSockets()) {
      const att = ws.deserializeAttachment() as WsAttachment | null;
      if (att?.memberId === id && att.seatToken !== keepToken) {
        ws.serializeAttachment({ memberId: null });
        ws.close(4001, 'Other devices signed out');
      }
    }
  }

  private prunePush(id: string, devices?: Record<string, string>): void {
    const subs = this.getPushSubscriptions();
    if (!subs[id]) return;
    const keep = devices ? activeSubscriptions(subs[id], devices) : [];
    if (keep.length) subs[id] = keep;
    else delete subs[id];
    this.setKV('push_subs', subs);
  }

  private issueToken(id: string, token: string): void {
    this.prunePush(id);
    this.deleteKV(`access:${id}`);
    this.deleteKV(`seat_devices:${id}`);
    this.deleteKV(`legacy_vault_claim:${id}`);
    this.setKV(`seat:${id}`, token);
    for (const ws of this.ctx.getWebSockets()) {
      const att = ws.deserializeAttachment() as WsAttachment | null;
      if (att?.memberId === id) {
        ws.serializeAttachment({ memberId: null });
        ws.close(4001, 'Seat renewed');
      }
    }
  }

  constructor(ctx: DurableObjectState, env: NookRoomEnv) {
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
        CREATE INDEX IF NOT EXISTS wall_notes_recent ON wall_notes(created_at DESC, id DESC);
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
        CREATE TABLE IF NOT EXISTS daily_metrics (
          day TEXT PRIMARY KEY,
          created INTEGER NOT NULL DEFAULT 0,
          invite_opened INTEGER NOT NULL DEFAULT 0,
          second_joined INTEGER NOT NULL DEFAULT 0,
          both_interacted INTEGER NOT NULL DEFAULT 0,
          next_day_return INTEGER NOT NULL DEFAULT 0,
          day7_return INTEGER NOT NULL DEFAULT 0
        );
        CREATE TABLE IF NOT EXISTS feature_metrics (
          day TEXT NOT NULL,
          feature TEXT NOT NULL,
          count INTEGER NOT NULL DEFAULT 0,
          PRIMARY KEY (day, feature)
        );
        CREATE TABLE IF NOT EXISTS vibe_metrics (
          day TEXT NOT NULL,
          vibe TEXT NOT NULL,
          created INTEGER NOT NULL DEFAULT 0,
          second_joined INTEGER NOT NULL DEFAULT 0,
          next_day_return INTEGER NOT NULL DEFAULT 0,
          day7_return INTEGER NOT NULL DEFAULT 0,
          PRIMARY KEY (day, vibe)
        );
        CREATE TABLE IF NOT EXISTS sill_media (
          id TEXT PRIMARY KEY,
          kind TEXT NOT NULL,
          author_id TEXT NOT NULL,
          mime_type TEXT NOT NULL,
          data_b64 TEXT NOT NULL,
          duration_sec INTEGER NOT NULL DEFAULT 0,
          caption TEXT NOT NULL DEFAULT '',
          created_at INTEGER NOT NULL
        );
      `);
      try {
        this.sql.exec('ALTER TABLE daily_metrics ADD COLUMN day7_return INTEGER NOT NULL DEFAULT 0');
      } catch {
        // Column already exists
      }
      try {
        this.sql.exec("ALTER TABLE members ADD COLUMN seat_code TEXT NOT NULL DEFAULT ''");
      } catch {
        // Column already exists
      }
      try {
        this.sql.exec('ALTER TABLE sill_media ADD COLUMN data_blob BLOB');
      } catch {
        // Column already exists
      }
      // Repair a pre-v2.15.2 alarm that was deferred by an open end screen.
      const room = this.getMeta();
      if (room?.closed && room.closedAt) {
        const deadline = room.closedAt + SEVEN_DAYS_MS;
        if (deadline > Date.now()) {
          const alarm = await ctx.storage.getAlarm();
          if (alarm === null || alarm > deadline) await ctx.storage.setAlarm(deadline);
        } else {
          this.clearExpiredRoom();
        }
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

  private recordFunnelHit(createdAt: number, field: FunnelField, vibe?: RelationshipVibe): void {
    const ns = this.env?.NOOK_ROOMS;
    if (!ns) return;
    const day = getTodayKey(createdAt);
    const stub = ns.get(ns.idFromName(FEEDBACK_DO_NAME));
    this.ctx.waitUntil(
      stub
        .fetch('https://nook.internal/internal/metrics/hit', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ day, field, vibe }),
        })
        .catch(() => {})
    );
  }

  private recordInteraction(memberId: string) {
    // Presence and typing do not count as completed interactions.
    const first = this.getKV<string>('first_interaction');
    if (!first) {
      this.setKV('first_interaction', memberId);
      return;
    }
    if (first === memberId) return;
    const current = this.getMeta();
    if (!current || current.mBothInteracted || !this.getMembers().some(m => m.id === first)) return;
    current.mBothInteracted = true;
    this.setKV('meta', current);
    this.recordFunnelHit(current.createdAt, 'both_interacted');
  }

  private recordFeatureUse(feature: FeatureMetricKey, now: number): void {
    const ns = this.env?.NOOK_ROOMS;
    if (!ns) return;
    const day = getTodayKey(now);
    const seen = this.getKV<{ day: string; features: string[] }>('feature_seen');
    const list = seen?.day === day && Array.isArray(seen.features) ? seen.features : [];
    if (list.includes(feature)) return;
    this.setKV('feature_seen', { day, features: [...list, feature] });
    const stub = ns.get(ns.idFromName(FEEDBACK_DO_NAME));
    this.ctx.waitUntil(
      stub
        .fetch('https://nook.internal/internal/metrics/feature', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ day, feature }),
        })
        .catch(() => {})
    );
  }

  private ensureKvCache(): Map<string, string> {
    if (!this.kvRawCache) {
      const cache = new Map<string, string>();
      for (const row of this.sql.exec<{ key: string; value: string }>('SELECT key, value FROM kv')) {
        cache.set(row.key, row.value);
      }
      this.kvRawCache = cache;
    }
    return this.kvRawCache;
  }

  private getKV<T>(key: string): T | null {
    const raw = this.ensureKvCache().get(key);
    if (raw === undefined) return null;
    try {
      return JSON.parse(raw) as T;
    } catch {
      return null;
    }
  }

  // Older alarms did not clean up objects without room metadata.
  private getVaultRecord<T extends { updatedAt: number }>(key: 'vault' | 'vault_alias'): T | null {
    const record = this.getKV<T>(key);
    if (record && record.updatedAt + NINETY_DAYS_MS * 2 <= Date.now()) {
      this.deleteKV(key);
      return null;
    }
    return record;
  }

  private setKV(key: string, value: unknown): void {
    const json = JSON.stringify(value);
    this.sql.exec(
      'INSERT INTO kv (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
      key,
      json
    );
    if (this.kvRawCache) this.kvRawCache.set(key, json);
  }

  private deleteKV(key: string): void {
    this.sql.exec('DELETE FROM kv WHERE key = ?', key);
    if (this.kvRawCache) this.kvRawCache.delete(key);
  }

  private getMeta(): RoomMetaStored | null {
    return this.getKV<RoomMetaStored>('meta');
  }

  private getSoundscape(now = Date.now()): SoundscapeState {
    return seasonalSound(
      this.getKV<SoundscapeState>('soundscape') ?? {
        active: false,
        track: 'rain',
        startedBy: null,
        startedAt: null,
      },
      now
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

  private getRecentNudge(now: number): NudgeEvent | null {
    const event = this.getKV<NudgeEvent>('recent_nudge');
    return event?.nudgeId === 'apple' && seasonFor(now).season !== 'christmas' ? null : event;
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

  private getTimeCapsulesFor(
    viewerId: string,
    now: number,
    preloadedRows?: { data: string }[]
  ): TimeCapsule[] {
    const rows =
      preloadedRows ?? [
        ...this.sql.exec<{ data: string }>(
          'SELECT data FROM time_capsules ORDER BY created_at DESC LIMIT 12'
        ),
      ];
    return rows
      .map((r): TimeCapsule | null => {
        try {
          const raw = JSON.parse(r.data) as TimeCapsule;
          const unlocked = now >= raw.unlockAt;
          if (!unlocked) {
            // Strictly mask partner's letter until unlockAt arrives!
            const ownLetters: Record<string, string> = {};
            if (raw.letters[viewerId] !== undefined) {
              ownLetters[viewerId] = raw.letters[viewerId];
            }
            return {
              ...raw,
              unlocked: false,
              letters: ownLetters,
              replies: [],
            };
          }
          // Strictly mask in-transit slow-mail replies from partner until their unlockAt arrives!
          const replies: CapsuleReply[] = (raw.replies ?? []).map((rep) => {
            const repUnlocked = now >= rep.unlockAt;
            if (repUnlocked) {
              return { ...rep, unlocked: true };
            }
            if (rep.authorId === viewerId) {
              return { ...rep, unlocked: false };
            }
            return { ...rep, unlocked: false, text: '' };
          });
          return { ...raw, unlocked: true, replies };
        } catch {
          return null;
        }
      })
      .filter((x): x is TimeCapsule => x !== null)
      .sort((a, b) => {
        const aTime = Math.max(a.lastActivityAt ?? a.createdAt, a.unlocked ? a.unlockAt : 0);
        const bTime = Math.max(b.lastActivityAt ?? b.createdAt, b.unlocked ? b.unlockAt : 0);
        return bTime - aTime;
      });
  }

  private getOnlineMemberIds(): Set<string> {
    const set = new Set<string>();
    for (const ws of this.ctx.getWebSockets()) {
      const att = ws.deserializeAttachment() as WsAttachment | null;
      if (att?.verified && att.memberId) {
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
      const isOnline = onlineIds.has(r.id) || isHttpOnline;
      const lastSeenAt = Math.max(r.last_seen_at, httpSeen);
      return {
        seatCode,
        member: {
          id: r.id,
          nickname: r.nickname,
          avatar: (VALID_AVATARS.has(r.avatar as AvatarId) ? r.avatar : 'cat') as AvatarId,
          mood: (VALID_MOODS.has(r.mood as MoodId) ? r.mood : 'none') as MoodId,
          online: isOnline,
          presence: resolvePresenceState(
            isOnline,
            this.memberPresence.get(r.id),
            activeMap[r.id],
            lastSeenAt,
            now
          ),
          joinedAt: r.joined_at,
          lastSeenAt,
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

    // Include any in-flight live strokes not yet flushed for the free board
    const ids = new Set(stored.map((s) => s.id));
    for (const entry of this.activeStrokes.values()) {
      if (entry.board === 'free' && !ids.has(entry.stroke.id)) {
        stored.push(entry.stroke);
      }
    }
    return stored;
  }

  private getPictionaryStrokes(): DoodleStroke[] {
    const raw = this.getKV<DoodleStroke[]>('pictionary_strokes');
    const stored = Array.isArray(raw) ? [...raw] : [];
    const ids = new Set(stored.map((s) => s.id));
    for (const entry of this.activeStrokes.values()) {
      if (entry.board === 'pictionary' && !ids.has(entry.stroke.id)) {
        stored.push(entry.stroke);
      }
    }
    return stored;
  }

  private persistPictionaryStroke(stroke: DoodleStroke): void {
    const existing = this.getKV<DoodleStroke[]>('pictionary_strokes');
    const list = Array.isArray(existing) ? existing.filter((s) => s.id !== stroke.id) : [];
    list.push(stroke);
    const trimmed = list.slice(-180);
    this.setKV('pictionary_strokes', trimmed);
  }

  private canDrawOnPictionary(memberId: string): boolean {
    const pic = this.getKV<PictionaryState>('pictionary');
    return Boolean(pic && pic.active && !pic.solved && pic.drawerId === memberId);
  }

  private getWallNotes(limit = 16): WallNote[] {
    const rows = [
      ...this.sql.exec<{ data: string }>(
        'SELECT data FROM wall_notes ORDER BY created_at DESC, id DESC LIMIT ?',
        limit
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

  private markWallChanged(): void {
    this.setKV('wall_version', (this.getKV<number>('wall_version') ?? 0) + 1);
  }

  private getWallNoteCount(): number {
    const rows = [...this.sql.exec<{ cnt: number }>('SELECT COUNT(*) as cnt FROM wall_notes')];
    return Number(rows[0]?.cnt ?? 0);
  }

  private getWallNotesPage(
    limit: number,
    beforeCreatedAt?: number | null,
    beforeId?: string | null
  ): { notes: WallNote[]; total: number; hasMore: boolean } {
    const safeLimit = Math.min(Math.max(Math.floor(limit) || 20, 1), 40);
    const total = this.getWallNoteCount();
    const fetchCount = safeLimit + 1;
    const rows =
      typeof beforeCreatedAt === 'number' && Number.isFinite(beforeCreatedAt)
        ? beforeId
          ? [
              ...this.sql.exec<{ data: string }>(
                'SELECT data FROM wall_notes WHERE created_at < ? OR (created_at = ? AND id < ?) ORDER BY created_at DESC, id DESC LIMIT ?',
                beforeCreatedAt,
                beforeCreatedAt,
                beforeId,
                fetchCount
              ),
            ]
          : [
              ...this.sql.exec<{ data: string }>(
                'SELECT data FROM wall_notes WHERE created_at < ? ORDER BY created_at DESC, id DESC LIMIT ?',
                beforeCreatedAt,
                fetchCount
              ),
            ]
        : [
            ...this.sql.exec<{ data: string }>(
              'SELECT data FROM wall_notes ORDER BY created_at DESC, id DESC LIMIT ?',
              fetchCount
            ),
          ];
    const hasMore = rows.length > safeLimit;
    const notes = rows
      .slice(0, safeLimit)
      .map((r) => {
        try {
          return JSON.parse(r.data) as WallNote;
        } catch {
          return null;
        }
      })
      .filter((x): x is WallNote => x !== null);
    return { notes, total, hasMore };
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

  private getBucketList(): BucketItem[] {
    const raw = this.getKV<BucketItem[]>('bucket_list');
    return Array.isArray(raw) ? raw : [];
  }

  private getWorkoutSession(now = Date.now()): WorkoutSessionState | null {
    const raw = this.getKV<WorkoutSessionState>('workout_session');
    if (!raw) return null;
    if (raw.active && raw.endsAt && now >= raw.endsAt + 120_000) {
      return { ...raw, active: false };
    }
    return raw;
  }

  private getWorkoutLogs(): WorkoutLogItem[] {
    const raw = this.getKV<WorkoutLogItem[]>('workout_logs');
    return Array.isArray(raw) ? raw : [];
  }

  private getMealLogs(): MealLogItem[] {
    const raw = this.getKV<MealLogItem[]>('meal_logs');
    return Array.isArray(raw) ? raw : [];
  }

  private getQuizHistory(): QuizHistoryItem[] {
    const raw = this.getKV<QuizHistoryItem[]>('quiz_history');
    return Array.isArray(raw) ? raw : [];
  }

  private archiveQuizRoundIfRevealed(quiz: QuizRoundState | null, members: RoomMember[], now: number): void {
    if (!quiz || !quiz.revealed) return;
    const prevHist = this.getQuizHistory();
    if (prevHist.some((h) => h.roundId === quiz.roundId)) return;
    const pack = resolveQuizPack(quiz.quizId, quiz.questionIds);
    if (!pack) return;
    const memberSnapshots: Record<string, { nickname: string; avatar: AvatarId }> = {};
    for (const m of members) {
      memberSnapshots[m.id] = { nickname: m.nickname, avatar: m.avatar };
    }
    const idList = Object.keys(quiz.answers);
    const picksA = (idList[0] && quiz.answers[idList[0]]) || [];
    const picksB = (idList[1] && quiz.answers[idList[1]]) || [];
    let matchCount = 0;
    pack.questions.forEach((_, idx) => {
      if (picksA[idx] && picksA[idx] === picksB[idx]) matchCount++;
    });
    const historyItem: QuizHistoryItem = {
      roundId: quiz.roundId,
      quizId: quiz.quizId,
      questionIds: quiz.questionIds,
      revealedAt: quiz.revealedAt ?? now,
      matchCount,
      totalCount: pack.questions.length,
      answers: { ...quiz.answers },
      memberSnapshots,
    };
    this.setKV('quiz_history', [historyItem, ...prevHist].slice(0, 36));
    const seenSet = new Set(this.getSeenQuizQuestionIds());
    for (const q of pack.questions) seenSet.add(q.id);
    this.setKV('seen_quiz_question_ids', Array.from(seenSet));
  }

  private getSeenQuizQuestionIds(): string[] {
    const raw = this.getKV<string[]>('seen_quiz_question_ids');
    return Array.isArray(raw) ? raw : [];
  }

  private getSeenPromptIds(history?: PromptHistoryItem[]): string[] {
    const raw = this.getKV<string[]>('seen_prompt_ids');
    const set = new Set<string>(Array.isArray(raw) ? raw : []);
    for (const h of history ?? this.getPromptHistory()) {
      if (h.packId !== 'custom' && h.promptId) set.add(h.promptId);
    }
    return Array.from(set);
  }

  private getSyncHoldState(now = Date.now()): SyncHoldState {
    for (const [id, ts] of this.syncHolders.entries()) {
      if (now - ts > 8000) this.syncHolders.delete(id);
    }
    const meta = this.getKV<{
      lastBurstAt: number | null;
      burstCount: number;
      effect?: SyncBurstEffect;
    }>('sync_hold_meta') ?? {
      lastBurstAt: null,
      burstCount: 0,
      effect: 'fireworks',
    };
    return {
      holderIds: Array.from(this.syncHolders.keys()),
      lastBurstAt: meta.lastBurstAt,
      burstCount: meta.burstCount,
      effect: meta.effect && VALID_SYNC_EFFECTS.has(meta.effect) ? meta.effect : 'fireworks',
    };
  }

  private todayTogether(members: RoomMember[], now: number) {
    const dateKey = getTodayKey(now);
    const previous = this.getKV<TogetherDay>('today_together');
    const both = members.length === 2 && members.every(m=>m.online);
    const next = advanceTogether(previous, dateKey, both, now);
    if(next !== previous) this.setKV('today_together',next);
    return {dateKey,seconds:Math.floor(next.seconds)};
  }

  private computeRev(members: RoomMember[], focus: FocusState, unlockedCapsules = 0): string {
    const onlineKey = members
      .filter((m) => m.online)
      .map((m) => `${m.id}:${m.presence ?? 'active'}`)
      .sort()
      .join(',');
    const holdKey = this.getSyncHoldState().holderIds.sort().join(',');
    const workout = this.getWorkoutSession()?.active ? 1 : 0;
    const today = this.todayTogether(members, Date.now());
    return `${this.revision}:${onlineKey}:${focus.active ? 1 : 0}:${unlockedCapsules}:${holdKey}:${workout}:${today.dateKey}:${Math.floor(today.seconds/60)}`;
  }

  private buildSharedSnapshotBase(now: number) {
    const meta = this.getMeta();
    if (!meta) return null;
    const memberRows = this.getMemberRowsWithCodes();
    const focus = this.getFocus();
    const capsuleRows = [
      ...this.sql.exec<{ data: string }>(
        'SELECT data FROM time_capsules ORDER BY created_at DESC LIMIT 12'
      ),
    ];
    const promptHistory = this.getPromptHistory();
    const seenPromptIds = this.getSeenPromptIds(promptHistory);
    const festiveTheme = roomTheme(seasonFor(now).season, meta.festiveTheme);
    const storedCat = this.getKV<CatCompanionState>('cat_companion');
    const catCompanion: CatCompanionState = storedCat ?? {
      name: '年糕',
      accessory: festiveTheme === 'christmas' ? 'santa' : 'none',
      treatCount: 0,
    };
    if (festiveTheme !== 'christmas' && catCompanion.accessory === 'santa') {
      catCompanion.accessory = 'none';
    }
    const todayKey = getTodayKey(now);
    const storedFortune = this.getKV<DailyFortuneState>('daily_fortune');
    const dailyFortune: DailyFortuneState =
      storedFortune && storedFortune.dateKey === todayKey
        ? storedFortune
        : { dateKey: todayKey, drawnByIds: [] };
    const plainMembers = memberRows.map(({ member }) => member);

    return {
      meta,
      now,
      memberRows,
      focus,
      capsuleRows,
      rawRound: this.getPromptRound(),
      rawQuiz: this.getKV<QuizRoundState>('quiz_round'),
      rawPic: this.getKV<PictionaryState>('pictionary'),
      gomoku: this.getKV<GomokuState>('gomoku'),
      festiveTheme,
      catCompanion,
      dailyFortune,
      promptHistory,
      seenPromptIds,
      metDate: this.getKV<string>('met_date') ?? null,
      rawGifts: this.getGiftWishlist(),
      rawLove36: this.getLove36(),
      allowSeatCorrection: this.getKV<boolean>('allow_seat_correction') === true,
      soundscape: this.getSoundscape(now),
      doodleStrokes: this.getDoodleStrokes(),
      pictionaryStrokes: this.getPictionaryStrokes(),
      doodleTemplate: this.getDoodleTemplate(),
      wallNotes: this.getWallNotes(16),
      wallNoteTotalCount: this.getWallNoteCount(),
      wallVersion: this.getKV<number>('wall_version') ?? 0,
      whispers: this.getWhispers(),
      recentNudge: this.getRecentNudge(now),
      recentCatPet: this.getRecentCatPet(),
      recentSillPoke: this.getRecentSillPoke(),
      christmasApple: festiveTheme === 'christmas' ? this.getKV<ChristmasAppleState>('christmas_apple') : null,
      quizHistory: this.getQuizHistory(),
      seenQuizQuestionIds: this.getSeenQuizQuestionIds(),
      care: this.getKV<CareState>('care') ?? emptyCare(),
      todayTogether: this.todayTogether(plainMembers, now),
      bucketList: this.getBucketList(),
      syncHold: this.getSyncHoldState(now),
      workoutSession: this.getWorkoutSession(now),
      workoutLogs: this.getWorkoutLogs(),
      mealLogs: this.getMealLogs(),
      anniversaries: this.getAnniversaries(),
      giftExchange: this.getGiftExchange(),
      sillVoices: this.getSillVoices(),
      sillPhotos: this.getSillPhotos(),
      rawDailyExchanges: this.getDailyExchanges(),
      vibeHistory: this.getVibeHistory(),
      partnerRejoinInvite: this.getPartnerRejoinInvite(now),
      pendingKnockRequest: this.getPendingKnockRequest(now),
      lastRejoinEvent: this.getLastRejoinEvent(),
    };
  }

  private buildSnapshotFor(
    viewerId: string,
    preloaded?: ReturnType<NookRoom['buildSharedSnapshotBase']>
  ): RoomSnapshot | null {
    const base = preloaded ?? this.buildSharedSnapshotBase(Date.now());
    if (!base) return null;

    const {
      meta,
      now,
      memberRows,
      focus,
      capsuleRows,
      rawRound,
      rawQuiz,
      rawPic,
      gomoku,
      festiveTheme,
      catCompanion,
      dailyFortune,
      promptHistory,
      seenPromptIds,
      metDate,
      rawGifts,
      rawLove36,
      allowSeatCorrection,
      soundscape,
      doodleStrokes,
      pictionaryStrokes,
      doodleTemplate,
      wallNotes,
      wallNoteTotalCount,
      wallVersion,
      whispers,
      recentNudge,
      recentCatPet,
      recentSillPoke,
      christmasApple,
      quizHistory,
      seenQuizQuestionIds,
      care,
      todayTogether,
      bucketList,
      syncHold,
      workoutSession,
      workoutLogs,
      mealLogs,
      anniversaries,
      giftExchange,
      sillVoices,
      sillPhotos,
      rawDailyExchanges,
      vibeHistory,
      partnerRejoinInvite,
      pendingKnockRequest,
      lastRejoinEvent,
    } = base;

    const members: RoomMember[] = memberRows.map(({ member, seatCode }) =>
      member.id === viewerId ? { ...member, seatCode } : member
    );
    const timeCapsules = this.getTimeCapsulesFor(viewerId, now, capsuleRows);
    const unlockedCount = countUnlockedCapsuleEntries(timeCapsules);
    const rev = this.computeRev(members, focus, unlockedCount);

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

    // Strictly mask 5-round quiz picks before both members finish!
    let quizRound: QuizRoundState | null = null;
    if (rawQuiz) {
      if (rawQuiz.revealed) {
        quizRound = rawQuiz;
      } else {
        const ownQuiz: Record<string, string[]> = {};
        if (rawQuiz.answers[viewerId]) {
          ownQuiz[viewerId] = rawQuiz.answers[viewerId];
        }
        quizRound = {
          ...rawQuiz,
          answers: ownQuiz,
        };
      }
    }

    // Strictly mask Pictionary secret word from the guesser until solved!
    let pictionary: PictionaryState | null = null;
    if (rawPic) {
      const canSeeWord = rawPic.drawerId === viewerId || rawPic.solved || !rawPic.active;
      pictionary = {
        ...rawPic,
        wordZh: canSeeWord ? rawPic.wordZh : undefined,
        wordEn: canSeeWord ? rawPic.wordEn : undefined,
        firstCharZh: canSeeWord || rawPic.hintRevealed ? rawPic.firstCharZh : undefined,
        firstCharEn: canSeeWord || rawPic.hintRevealed ? rawPic.firstCharEn : undefined,
      };
    }

    // Strictly mask partner's hidden gifts before draw or mutual gift-exchange reveal!
    const giftWishlist: GiftWishItem[] = rawGifts.map((item) => {
      if (item.ownerId !== viewerId && item.status === 'hidden') {
        return {
          ...item,
          title: '',
          note: undefined,
          masked: true,
        };
      }
      return { ...item, masked: false };
    });

    const revealed36Set = new Set(rawLove36.revealedIds);
    // Strictly mask partner's Love36 answer for each question until both members answer!
    const maskedLove36Answers: Record<string, Record<string, string>> = {};
    for (const [qKey, byMember] of Object.entries(rawLove36.answers)) {
      const qNum = Number(qKey);
      if (revealed36Set.has(qNum)) {
        maskedLove36Answers[qKey] = byMember;
      } else if (byMember && byMember[viewerId] !== undefined) {
        maskedLove36Answers[qKey] = { [viewerId]: byMember[viewerId] };
      }
    }
    const love36: Love36State = {
      revealedIds: rawLove36.revealedIds,
      submittedBy: rawLove36.submittedBy,
      answers: maskedLove36Answers,
      updatedAt: rawLove36.updatedAt,
    };

    return {
      roomId: meta.roomId,
      vibe: meta.vibe,
      createdAt: meta.createdAt,
      rev,
      revision: this.revision,
      canReleaseSeat: members.length === 2 && members[0].id === viewerId && allowSeatCorrection,
      serverNow: now,
      hasPasscode: Boolean(meta.passcodeHash),
      locked: meta.locked,
      closed: Boolean(meta.closed),
      closedAt: meta.closedAt,
      isPublicHallway: Boolean(meta.isPublicHallway),
      warmthPoints: meta.warmthPoints,
      members,
      soundscape,
      focus,
      promptRound,
      promptHistory,
      seenPromptIds,
      doodleStrokes,
      pictionaryStrokes,
      doodleTemplate,
      wallNotes,
      wallNoteTotalCount,
      wallVersion,
      whispers,
      timeCapsules,
      lampOn: meta.lampOn ?? true,
      windowScene: meta.windowScene && VALID_SCENES.has(meta.windowScene) ? meta.windowScene : 'hills',
      festiveTheme,
      recentNudge,
      recentCatPet,
      recentSillPoke,
      christmasApple,
      quizRound,
      quizHistory,
      seenQuizQuestionIds,
      pictionary,
      gomoku,
      catCompanion,
      dailyFortune,
      care,
      todayTogether,
      bucketList,
      syncHold,
      workoutSession,
      workoutLogs,
      mealLogs,
      metDate,
      giftWishlist,
      anniversaries,
      giftExchange,
      love36,
      sillVoices,
      sillPhotos,
      dailyExchanges: maskDailyExchangesForViewer(rawDailyExchanges, viewerId),
      vibeHistory,
      partnerRejoinInvite,
      pendingKnockRequest,
      lastRejoinEvent,
      coexistingDeviceCount: this.getCoexistingDeviceCount(viewerId),
    };
  }

  private getPushSubscriptions(): Record<string, StoredPushSubscription[]> {
    const raw = this.getKV<Record<string, StoredPushSubscription[]>>('push_subs');
    return raw && typeof raw === 'object' ? raw : {};
  }

  private getVapidConfig(): VapidConfig | null {
    const publicKey = this.env.VAPID_PUBLIC_KEY?.trim() || '';
    const privateKey = this.env.VAPID_PRIVATE_KEY?.trim() || '';
    if (!publicKey || !privateKey) return null;
    return {
      publicKey,
      privateKey,
      subject: this.env.VAPID_SUBJECT?.trim() || 'mailto:hello@twonook.com',
    };
  }

  /**
   * Sends a gentle, zero-KPI, privacy-masked Web Push notification ONLY to partners
   * who have explicitly opted in AND are currently offline or idle (never disturbs active viewers).
   */
  private notifyPartnerPush(
    meta: RoomMetaStored,
    senderId: string,
    tag: string
  ): void {
    const vapid = this.getVapidConfig();
    if (!vapid || meta.closed) return;
    const members = this.getMembers();
    const partners = members.filter((m) => m.id !== senderId);
    if (partners.length === 0) return;

    const allSubs = this.getPushSubscriptions();
    const now = Date.now();
    const targets: { memberId: string; sub: StoredPushSubscription }[] = [];

    for (const partner of partners) {
      // Never disturb a partner actively looking at the windowsill right now
      if (partner.online && partner.presence === 'active') continue;
      const memberSubs = activeSubscriptions(
        allSubs[partner.id] ?? [], this.getKV<SeatAccess>(`access:${partner.id}`)?.devices
      );
      if (memberSubs.length === 0) continue;
      const throttleKey = `${partner.id}:${tag}`;
      if (now - (this.lastPushByKey.get(throttleKey) ?? 0) < 25_000) continue;
      this.lastPushByKey.set(throttleKey, now);
      for (const sub of memberSubs) {
        targets.push({ memberId: partner.id, sub });
      }
    }
    if (targets.length === 0) return;

    const url = `/r/${meta.roomId}`;
    this.ctx.waitUntil(
      Promise.all(
        targets.map(async ({ memberId, sub }) => {
          const res = await sendWebPush(sub, { ...lockScreenMessage(sub.lang), url, tag: meta.roomId + '-' + tag, badge: 1 }, vapid);
          if (res.gone) {
            const latest = this.getPushSubscriptions();
            const remaining = (latest[memberId] ?? []).filter((s) => s.id !== sub.id);
            if (remaining.length === 0) delete latest[memberId];
            else latest[memberId] = remaining;
            this.setKV('push_subs', latest);
          }
        })
      ).catch(() => {
        // Ignore transient push gateway failures
      })
    );
  }

  private getSillVoices(): SillVoiceMeta[] {
    const raw = this.getKV<SillVoiceMeta[]>('sill_voices_meta');
    return Array.isArray(raw) ? raw : [];
  }

  private getSillPhotos(): SillPhotoMeta[] {
    const raw = this.getKV<SillPhotoMeta[]>('sill_photos_meta');
    return Array.isArray(raw) ? raw : [];
  }

  private getDailyExchanges(): DailyExchangeDay[] {
    const raw = this.getKV<DailyExchangeDay[]>('daily_exchanges');
    return Array.isArray(raw) ? raw : [];
  }

  private getVibeHistory(): VibeChangeEvent[] {
    const raw = this.getKV<VibeChangeEvent[]>('vibe_history');
    return Array.isArray(raw) ? raw : [];
  }

  private getPartnerRejoinInvite(now: number): PartnerRejoinInviteInfo | null {
    const raw = this.getKV<StoredPartnerRejoinInvite>('partner_rejoin_invite');
    if (!raw || !raw.tokenHash || raw.expiresAt <= now) return null;
    return {
      targetMemberId: raw.targetMemberId,
      targetNickname: raw.targetNickname,
      issuedById: raw.issuedById,
      issuedByName: raw.issuedByName,
      expiresAt: raw.expiresAt,
      requireApproval: Boolean(raw.requireApproval),
      pendingRequest: raw.pendingRequest
        ? {
            requestedAt: raw.pendingRequest.requestedAt,
            deviceHint: raw.pendingRequest.deviceHint,
          }
        : null,
    };
  }

  private getPendingKnockRequest(now: number): KnockRejoinRequestInfo | null {
    const raw = this.getKV<StoredKnockRequest>('knock_rejoin_request');
    if (!raw || raw.status !== 'pending' || raw.expiresAt <= now) return null;
    return {
      id: raw.id,
      note: raw.note,
      deviceHint: raw.deviceHint,
      requestedAt: raw.requestedAt,
      expiresAt: raw.expiresAt,
    };
  }

  private getLastRejoinEvent(): PartnerRejoinEvent | null {
    const raw = this.getKV<PartnerRejoinEvent>('last_rejoin_event');
    return raw && raw.id ? raw : null;
  }

  private getGiftWishlist(): GiftWishItem[] {
    const raw = this.getKV<GiftWishItem[]>('gift_wishlist');
    return Array.isArray(raw) ? raw : [];
  }

  private getAnniversaries(): AnniversaryItem[] {
    const raw = this.getKV<AnniversaryItem[]>('anniversaries');
    return Array.isArray(raw) ? raw : [];
  }

  private getGiftExchange(): GiftExchangeState {
    const raw = this.getKV<GiftExchangeState>('gift_exchange');
    if (raw && Array.isArray(raw.readyIds)) return raw;
    return { readyIds: [], revealedAt: null, exchangedAt: null };
  }

  private getLove36(): Love36State {
    const raw = this.getKV<Love36State>('love36');
    if (raw && Array.isArray(raw.revealedIds) && raw.submittedBy && raw.answers) {
      return raw;
    }
    return { revealedIds: [], submittedBy: {}, answers: {}, updatedAt: 0 };
  }

  private sendTo(ws: WebSocket, msg: ServerMessage): void {
    try {
      ws.send(JSON.stringify(msg));
    } catch {
      // Socket already closed
    }
  }

  private broadcastSnapshots(): void {
    const targets: { ws: WebSocket; memberId: string }[] = [];
    for (const ws of this.ctx.getWebSockets()) {
      const att = ws.deserializeAttachment() as WsAttachment | null;
      if (!att?.verified || !att.memberId) continue;
      targets.push({ ws, memberId: att.memberId });
    }
    if (targets.length === 0) return;

    const sharedBase = this.buildSharedSnapshotBase(Date.now());
    if (!sharedBase) return;

    const snapshots = new Map<string, RoomSnapshot>();
    for (const { ws, memberId } of targets) {
      const snapshot = snapshots.get(memberId) ?? this.buildSnapshotFor(memberId, sharedBase);
      if (snapshot) {
        snapshots.set(memberId, snapshot);
        this.lastBroadcastRev = snapshot.rev;
        this.sendTo(ws, { type: 'snapshot', snapshot, selfId: memberId });
      }
    }
  }

  private broadcastToAll(msg: ServerMessage, excludeWs?: WebSocket): void {
    const serialized = JSON.stringify(msg);
    for (const ws of this.ctx.getWebSockets()) {
      if (excludeWs && ws === excludeWs) continue;
      const att = ws.deserializeAttachment() as WsAttachment | null;
      if (!att?.verified || !att.memberId) continue;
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
    if (!meta) {
      await this.ctx.blockConcurrencyWhile(() => personalAlarm(this.ctx.storage, this.env.NOOK_ROOMS!));
      await this.ctx.storage.delete('deadline');
      for (const key of ['vault', 'vault_alias']) {
        const record = this.getKV<{ updatedAt: number }>(key);
        if (!record) continue;
        const expiry = record.updatedAt + NINETY_DAYS_MS * 2;
        if (expiry <= Date.now()) this.deleteKV(key);
        else await this.ctx.storage.setAlarm(expiry);
      }
      return;
    }
    const now = Date.now();
    const lastActive = meta.lastActivityAt ?? meta.createdAt;
    const deadline = meta.closed
      ? (meta.closedAt ?? lastActive) + SEVEN_DAYS_MS
      : lastActive + NINETY_DAYS_MS;
    if (!meta.closed && this.ctx.getWebSockets().length > 0) {
      await this.ctx.storage.setAlarm(now + NINETY_DAYS_MS);
      return;
    }
    if (now >= deadline) {
      this.clearExpiredRoom();
    } else {
      await this.ctx.storage.setAlarm(deadline);
    }
  }

  private clearExpiredRoom(): void {
    this.disconnectClosedRoom();
    this.httpHeartbeats.clear();
    this.memberPresence.clear();
    this.syncHolders.clear();
    this.activeStrokes.clear();
    this.sql.exec('DELETE FROM kv');
    this.kvRawCache?.clear();
    this.sql.exec('DELETE FROM members');
    this.sql.exec('DELETE FROM prompt_history');
    this.sql.exec('DELETE FROM doodle_strokes');
    this.sql.exec('DELETE FROM wall_notes');
    this.sql.exec('DELETE FROM whisper_notes');
    this.sql.exec('DELETE FROM time_capsules');
    this.sql.exec('DELETE FROM sill_media');
  }

  private disconnectClosedRoom(): void {
    for (const socket of this.ctx.getWebSockets()) {
      try {
        socket.close(1000, 'Room closed');
      } catch {
        // A concurrent disconnect must not block cleanup.
      }
    }
  }

  private manageSeat(input: {
    op: 'link' | 'pull' | 'remove' | 'revoke';
    memberId: string; grant: string; device: string; token?: string;
  }): Response {
    const { op, memberId, grant, device, token } = input;
    const key = `access:${memberId}`;
    let access = this.getKV<SeatAccess>(key);
    const reject = () => Response.json({ ok: false });
    if (op === 'remove' || op === 'revoke') {
      if (access?.grant !== grant) return Response.json({ ok: true });
      const lost = op === 'remove'
        ? Object.entries(access.devices).filter(([id]) => id !== device).map(([, value]) => value)
        : [access.devices[device]];
      if (op === 'remove') {
        this.setKV(`seat:${memberId}`, access.devices[device] ?? 'released');
        this.deleteKV(key);
      } else {
        delete access.devices[device];
        this.setKV(key, access);
      }
      this.prunePush(memberId, op === 'remove' ? undefined : access.devices);
      for (const ws of this.ctx.getWebSockets()) {
        const att = ws.deserializeAttachment() as WsAttachment | null;
        if (att?.memberId === memberId && (!att.seatToken || lost.includes(att.seatToken))) {
          ws.serializeAttachment({ memberId: null });
          ws.close(4001, 'Device removed');
        }
      }
      return Response.json({ ok: true });
    }
    const meta = this.getMeta();
    if (!meta || (access && access.grant !== grant)) return reject();
    const members = this.getMembers();
    const self = members.find(m => m.id === memberId);
    if (!self) return reject();
    if (op === 'link') {
      if (!validToken(token) || !this.verifies(memberId, token)) return reject();
      if (access && access.devices[device] !== token) return reject();
      if (!access) {
        access = { grant, devices: { [device]: token } };
        // An old standalone seat could have been used by several browsers.
        this.prunePush(memberId);
        this.deleteKV(`legacy_vault_claim:${memberId}`);
        this.setKV(`seat:${memberId}`, 'linked');
        this.setKV(key, access);
      }
    }
    if (!access) return reject();
    if (!access.devices[device]) {
      access.devices[device] = crypto.randomUUID();
      this.setKV(key, access);
    }
    return Response.json({ ok: true, entry: {
      memberId, seatToken: access.devices[device], nickname: self.nickname, avatar: self.avatar,
      partnerName: members.find(m => m.id !== memberId)?.nickname, vibe: meta.vibe,
    } });
  }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);

    if (
      url.pathname === '/internal/key-name' ||
      url.pathname === '/internal/key-email' ||
      url.pathname === '/internal/personal-key' ||
      url.pathname === '/internal/key-challenge'
    ) {
      // Serialize one identity's bounded batch, including WebAuthn verification and revocations.
      return this.ctx.blockConcurrencyWhile(async () => {
        try {
          if (url.pathname === '/internal/key-name') return await nameRequest(this.ctx.storage, request);
          if (url.pathname === '/internal/key-email') return await emailOtpRequest(this.ctx.storage, request);
          return url.pathname === '/internal/key-challenge'
            ? await challengeRequest(this.ctx.storage, request)
            : await personalRequest(this.ctx.storage, this.env.NOOK_ROOMS!, request);
        } catch (err) {
          console.error('[NookRoom] personal key request failed:', url.pathname, err);
          return Response.json({ ok: false, error: 'INVALID' }, { status: 400, headers: { 'Cache-Control': 'no-store' } });
        }
      });
    }
    if (url.pathname === '/internal/key-seat' && request.method === 'POST') {
      return this.manageSeat(await request.json());
    }

    const singletonRes = await handleHallwayOrFeedbackRequest(
      {
        sql: this.sql,
        getKV: (key) => this.getKV(key),
        setKV: (key, value) => this.setKV(key, value),
      },
      url,
      request
    );
    if (singletonRes) return singletonRes;

    // Internal only. Checking a backup must not join, refresh presence or extend room lifetime.
    if (url.pathname === '/internal/seat/check' && request.method === 'POST') {
      const { memberId, seatToken, tokens, resumeClaim, vaultClaimId } = await request.json<{
        memberId: string;
        seatToken?: string;
        tokens?: string[];
        resumeClaim?: boolean;
        vaultClaimId?: string;
      }>();
      const member = this.getMeta() && this.getMembers().find(m => m.id === memberId);
      const candidates = tokens ?? (seatToken ? [seatToken] : []);
      const index = member ? candidates.findIndex(token => this.verifies(memberId, token)) : -1;
      if (index >= 0 && member) {
        return Response.json({
          verified: true, index, nickname: member.nickname,
          linked: this.getKV<string>(`seat:${memberId}`) === 'linked',
        });
      }
      // Only finish an already-issued, room-bound v2.15.1 receipt after a dropped response.
      // An old book may contain client-supplied identities. Its presence never mints a token.
      if (
        resumeClaim === true &&
        typeof vaultClaimId === 'string' &&
        vaultClaimId.length >= 16 &&
        member &&
        candidates.length === 0
      ) {
        const now = Date.now();
        const claim = this.getKV<{ vaultClaimId: string; token: string; issuedAt: number }>(
          `legacy_vault_claim:${memberId}`
        );
        if (
          claim &&
          claim.vaultClaimId === vaultClaimId &&
          claim.issuedAt <= now && now - claim.issuedAt <= 10 * 60 * 1000 &&
          this.verifies(memberId, claim.token)
        ) {
          return Response.json({
            verified: true,
            index: -1,
            migratedToken: claim.token,
            nickname: member.nickname,
            linked: false,
          });
        }
      }
      return Response.json({ verified: false, index: -1 });
    }

    // Cloud Nook Book (Zero-signup personal room list + seat credential vault & alias pointer)
    const vaultRes = await handleRoomVaultRequest(
      {
        doId: this.ctx.id.toString(),
        roomsNamespace: this.env.NOOK_ROOMS,
        blockConcurrencyWhile: (fn) => this.ctx.blockConcurrencyWhile(fn),
        getVaultRecord: (key) => this.getVaultRecord(key),
        setKV: (key, value) => this.setKV(key, value),
        setAlarm: (at) => this.ctx.storage.setAlarm(at),
        hashPasscode,
      },
      url,
      request
    );
    if (vaultRes) return vaultRes;

    // Internal init endpoint called by Worker when creating a room
    if (url.pathname === '/internal/init' && request.method === 'POST') {
      const body = (await request.json()) as {
        roomId: string;
        memberId: string;
        seatToken: string;
        nickname: string;
        avatar: AvatarId;
        vibe: RelationshipVibe;
        passcode?: string;
        isPublicHallway?: boolean;
        initialSoundTrack?: SoundTrackId;
        initialPrompt?: { packId: PromptPackId; promptId: string; answer: string };
        initialWhisper?: string;
        initialMode?: 'quiz' | 'pictionary';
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
      meta.createdVibe = meta.vibe;
      this.setKV('meta', meta);
      await this.ctx.storage.setAlarm(now + NINETY_DAYS_MS);
      this.recordFunnelHit(now, 'created', meta.vibe);

      const nickname = clampText(body.nickname, 24) || 'Guest';
      const avatar = VALID_AVATARS.has(body.avatar) ? body.avatar : 'cat';

      this.issueToken(body.memberId, body.seatToken);
      this.setKV('allow_seat_correction', !body.isPublicHallway && !body.initialPrompt && !body.initialWhisper);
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

      const { season } = seasonFor(now);
      if (body.initialSoundTrack && VALID_TRACKS.has(body.initialSoundTrack) && inSeason(body.initialSoundTrack, season)) {
        this.setKV('soundscape', {
          active: true,
          track: body.initialSoundTrack,
          startedBy: body.memberId,
          startedAt: now,
        } satisfies SoundscapeState);
      }

      if (body.initialPrompt?.promptId && inSeason(body.initialPrompt.packId, season) && clampText(body.initialPrompt.answer, 400)) {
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

      if (body.initialMode === 'quiz') {
        const defaultQuizId =
          meta.vibe === 'icebreaker'
            ? 'icebreaker_quiz'
            : meta.vibe === 'family'
            ? 'family_sync'
            : meta.vibe === 'besties'
            ? 'bestie_quiz'
            : meta.vibe === 'couple'
            ? 'heart_quiz'
            : season === 'newyear'
            ? 'newyear_quiz'
            : season === 'christmas'
            ? 'christmas_quiz'
            : 'lifestyle_quiz';
        const qr: QuizRoundState = {
          roundId: crypto.randomUUID().slice(0, 10),
          quizId: defaultQuizId,
          startedBy: body.memberId,
          createdAt: now,
          submittedIds: [],
          answers: {},
          revealed: false,
          revealedAt: null,
        };
        this.setKV('quiz_round', qr);
      } else if (body.initialMode === 'pictionary') {
        const picked = pickRandomPictionaryWord(undefined, season);
        const pic: PictionaryState = {
          roundId: crypto.randomUUID().slice(0, 10),
          active: true,
          drawerId: body.memberId,
          wordId: picked.id,
          wordZh: picked.zh,
          wordEn: picked.en,
          categoryZh: picked.categoryZh,
          categoryEn: picked.categoryEn,
          wordLengthZh: Array.from(picked.zh).length,
          hintRevealed: false,
          firstCharZh: Array.from(picked.zh)[0] ?? '',
          firstCharEn: picked.en.slice(0, 1).toUpperCase(),
          solved: false,
          guesses: [],
          streakCount: 0,
          createdAt: now,
        };
        this.setKV('pictionary', pic);
        this.setKV('pictionary_strokes', []);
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
      const isMemberViewer = Boolean(viewerId && this.verifies(viewerId, request.headers.get('X-Seat-Token')) && members.some((m) => m.id === viewerId));
      const isOgPreviewCrawler = url.searchParams.get('source') === 'og';
      if (!isMemberViewer && !isOgPreviewCrawler && !meta.closed && members.length === 1 && !meta.mInviteOpened) {
        meta.mInviteOpened = true;
        this.setKV('meta', meta);
        this.recordFunnelHit(meta.createdAt, 'invite_opened');
      }
      const partnerMember = isMemberViewer ? members.find((m) => m.id !== viewerId) ?? null : null;
      const partnerOnline =
        members.length >= 2 &&
        members.some((m) => m.online && (!viewerId || m.id !== viewerId));
      const round = this.getPromptRound();
      const quiz = this.getKV<QuizRoundState>('quiz_round');
      const pic = this.getKV<PictionaryState>('pictionary');
      const picStrokes = this.getPictionaryStrokes();
      const gomoku = this.getKV<GomokuState>('gomoku');
      const activeChallenge: 'quiz' | 'pictionary' | null =
        quiz && !quiz.revealed && quiz.submittedIds.length > 0
          ? 'quiz'
          : pic && pic.active && !pic.solved && picStrokes.length > 0
          ? 'pictionary'
          : null;
      const hasPendingPrompt = Boolean(
        (round && !round.revealed && round.submittedIds.length > 0) ||
          (quiz && !quiz.revealed && quiz.submittedIds.length > 0)
      );
      const gomokuMyTurn = Boolean(
        isMemberViewer &&
          gomoku &&
          gomoku.winner === 0 &&
          gomoku.moveCount > 0 &&
          ((gomoku.turn === 1 && gomoku.player1Id === viewerId) ||
            (gomoku.turn === 2 &&
              (gomoku.player2Id === viewerId ||
                (!gomoku.player2Id && gomoku.player1Id !== viewerId))) ||
            Boolean(gomoku.resetProposal && gomoku.resetProposal.byId !== viewerId))
      );
      const promptWaitingOnMe = Boolean(
        isMemberViewer &&
          ((round &&
            !round.revealed &&
            round.submittedIds.length > 0 &&
            !round.submittedIds.includes(viewerId)) ||
            (quiz &&
              !quiz.revealed &&
              quiz.submittedIds.length > 0 &&
              !quiz.submittedIds.includes(viewerId)) ||
            gomokuMyTurn)
      );
      const now = Date.now();
      const capsules = isMemberViewer ? this.getTimeCapsulesFor(viewerId, now) : [];
      const capsuleNeedsAttention = Boolean(
        isMemberViewer && hasCapsuleNeedingAttention(capsules, viewerId)
      );
      const soundscape = this.getSoundscape(now);
      const latestW = isMemberViewer ? this.getWhispers()[0] ?? null : null;
      const latestV = isMemberViewer ? this.getSillVoices()[0] ?? null : null;
      const latestP = isMemberViewer ? this.getSillPhotos()[0] ?? null : null;
      const recentNudge = isMemberViewer ? this.getRecentNudge(now) : null;
      const isPrivateSealed = !isMemberViewer && (members.length >= 2 || meta.locked);
      const res: RoomMetaResponse = {
        exists: true,
        roomId: meta.roomId,
        vibe: meta.vibe,
        hasPasscode: Boolean(meta.passcodeHash),
        locked: meta.locked,
        closed: Boolean(meta.closed),
        closedAt: meta.closedAt,
        memberCount: members.length,
        onlineCount: isPrivateSealed ? 0 : onlineCount,
        partnerOnline: isPrivateSealed ? false : partnerOnline,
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
        memberNames: isPrivateSealed ? [] : members.map((m) => m.nickname),
        memberPreviews: isPrivateSealed
          ? []
          : members.map((m, idx) => ({
              seatIndex: idx,
              nickname: m.nickname,
              avatar: m.avatar,
              online: m.online,
              lastSeenAt: m.lastSeenAt,
            })),
        warmthPoints: meta.warmthPoints,
        hasPendingPrompt: isPrivateSealed ? false : hasPendingPrompt,
        activeChallenge: isPrivateSealed ? null : activeChallenge,
        promptWaitingOnMe,
        capsuleNeedsAttention,
        lastActivityAt: meta.lastActivityAt ?? meta.createdAt,
        soundscapeActive: isPrivateSealed ? false : soundscape.active,
        soundscapeTrack: isPrivateSealed ? undefined : soundscape.track,
        latestNudge: recentNudge
          ? {
              id: recentNudge.id,
              nudgeId: recentNudge.nudgeId,
              fromId: recentNudge.fromId,
              fromName: recentNudge.fromName,
              createdAt: recentNudge.createdAt,
            }
          : null,
        latestWhisper:
          latestW && isMemberViewer
            ? {
                id: latestW.id,
                authorId: latestW.authorId,
                authorName: latestW.authorName,
                text: latestW.text.slice(0, 60),
                createdAt: latestW.createdAt,
              }
            : null,
        latestVoice:
          latestV && isMemberViewer
            ? {
                id: latestV.id,
                authorId: latestV.authorId,
                authorName: latestV.authorName,
                durationSec: latestV.durationSec,
                listened: latestV.listenedBy.includes(viewerId),
                createdAt: latestV.createdAt,
              }
            : null,
        latestPhoto:
          latestP && isMemberViewer
            ? {
                id: latestP.id,
                authorId: latestP.authorId,
                authorName: latestP.authorName,
                caption: latestP.caption ? latestP.caption.slice(0, 36) : undefined,
                createdAt: latestP.createdAt,
              }
            : null,
      };
      return Response.json(res);
    }

    // Strict verified seat reclaim — ONLY accepts personal 4-digit seatCode (rate-limited against brute force).
    // Unauthenticated offline seat picking is permanently disabled so strangers can NEVER hijack an offline seat.
    if (url.pathname === '/internal/reclaim' && request.method === 'POST') {
      const meta = this.getMeta();
      if (!meta) {
        return Response.json({ ok: false, code: 'ROOM_NOT_FOUND', message: 'Room not found' }, { status: 404 });
      }
      let body: { seatCode?: string; passcode?: string };
      try {
        body = (await request.json()) as { seatCode?: string; passcode?: string };
      } catch {
        return Response.json({ ok: false, code: 'BAD_REQUEST', message: 'Invalid JSON' }, { status: 400 });
      }

      const now = Date.now();
      const guard = this.getKV<{ failCount: number; lockedUntil: number }>('reclaim_guard') ?? {
        failCount: 0,
        lockedUntil: 0,
      };
      if (guard.lockedUntil > now) {
        return Response.json(
          {
            ok: false,
            code: 'RATE_LIMITED',
            message: 'Too many failed seat-code attempts — temporarily locked for 15 minutes',
          },
          { status: 429 }
        );
      }

      const recordFail = (code: string, message: string, status = 403) => {
        const nextFail = (guard.failCount ?? 0) + 1;
        const locked = nextFail >= 5;
        this.setKV('reclaim_guard', {
          failCount: locked ? 0 : nextFail,
          lockedUntil: locked ? now + 15 * 60 * 1000 : 0,
        });
        return Response.json(
          {
            ok: false,
            code: locked ? 'RATE_LIMITED' : code,
            message: locked ? 'Too many failed attempts — locked for 15 minutes' : message,
          },
          { status: locked ? 429 : status }
        );
      };

      if (meta.passcodeHash) {
        const provided = clampText(body.passcode, 4);
        if (!provided) {
          return Response.json({ ok: false, code: 'PASSCODE_REQUIRED', message: 'Passcode required' }, { status: 403 });
        }
        const providedHash = await hashPasscode(provided);
        if (providedHash !== meta.passcodeHash) {
          return recordFail('PASSCODE_INVALID', 'Incorrect 4-digit room passcode');
        }
      }

      const providedSeatCode = clampText(body.seatCode, 4);
      if (!/^\d{4}$/.test(providedSeatCode)) {
        return Response.json(
          {
            ok: false,
            code: 'SEAT_CODE_REQUIRED',
            message: 'Personal 4-digit seat code is required to reclaim a seat',
          },
          { status: 400 }
        );
      }

      const currentRoom = this.getMeta();
      if (!currentRoom || currentRoom.closed || currentRoom.passcodeHash !== meta.passcodeHash) {
        return Response.json({ ok: false, code: 'ROOM_LOCKED' }, { status: 403 });
      }
      const memberRows = this.getMemberRowsWithCodes();
      const byCode = memberRows.find((r) => r.seatCode === providedSeatCode);
      if (!byCode) {
        return recordFail('SEAT_CODE_INVALID', 'Personal seat code does not match');
      }

      const seatToken = crypto.randomUUID();
      this.issueToken(byCode.member.id, seatToken);
      this.setKV('reclaim_guard', { failCount: 0, lockedUntil: 0 });
      return Response.json({
        ok: true,
        seatToken,
        memberId: byCode.member.id,
        nickname: byCode.member.nickname,
        avatar: byCode.member.avatar,
      });
    }

    // Partner Seat-Return Invite: authenticated room member creates a 7-day one-time link for partner's seat
    if (url.pathname === '/internal/rejoin-create' && request.method === 'POST') {
      const meta = this.getMeta();
      if (!meta || meta.closed) {
        return Response.json({ ok: false, code: 'ROOM_LOCKED' }, { status: 404 });
      }
      let body: { memberId?: string; requireApproval?: boolean };
      try {
        body = (await request.json()) as { memberId?: string; requireApproval?: boolean };
      } catch {
        return Response.json({ ok: false, code: 'BAD_REQUEST' }, { status: 400 });
      }
      const memberId = clampText(body.memberId, 48);
      if (!memberId || !this.verifies(memberId, request.headers.get('X-Seat-Token'))) {
        return Response.json({ ok: false, code: 'SEAT_REQUIRED' }, { status: 403 });
      }
      const members = this.getMembers();
      const issuer = members.find((m) => m.id === memberId);
      const partner = members.find((m) => m.id !== memberId);
      if (!issuer || !partner) {
        return Response.json({ ok: false, code: 'NO_PARTNER' }, { status: 400 });
      }
      const token = crypto.randomUUID().replace(/-/g, '');
      const tokenHash = await hashPasscode(`rejoin:${token}`);
      const now = Date.now();
      const expiresAt = now + PARTNER_REJOIN_TTL_MS;
      const requireApproval = body.requireApproval === true;
      const stored: StoredPartnerRejoinInvite = {
        tokenHash,
        targetMemberId: partner.id,
        targetNickname: partner.nickname,
        targetAvatar: partner.avatar,
        issuedById: issuer.id,
        issuedByName: issuer.nickname,
        createdAt: now,
        expiresAt,
        requireApproval,
        pendingRequest: null,
      };
      this.setKV('partner_rejoin_invite', stored);
      this.deleteKV('partner_rejoin_approved');
      this.deleteKV('partner_rejoin_rejected');
      this.stateSeq++;
      this.broadcastSnapshots();
      return Response.json({
        ok: true,
        token,
        expiresAt,
        requireApproval,
        targetMemberId: partner.id,
        targetNickname: partner.nickname,
        snapshot: this.buildSnapshotFor(memberId),
      });
    }

    // Partner Seat-Return Invite: authenticated room member revokes an active link anytime
    if (url.pathname === '/internal/rejoin-revoke' && request.method === 'POST') {
      const meta = this.getMeta();
      if (!meta || meta.closed) {
        return Response.json({ ok: false, code: 'ROOM_LOCKED' }, { status: 404 });
      }
      let body: { memberId?: string };
      try {
        body = (await request.json()) as { memberId?: string };
      } catch {
        return Response.json({ ok: false, code: 'BAD_REQUEST' }, { status: 400 });
      }
      const memberId = clampText(body.memberId, 48);
      if (!memberId || !this.verifies(memberId, request.headers.get('X-Seat-Token'))) {
        return Response.json({ ok: false, code: 'SEAT_REQUIRED' }, { status: 403 });
      }
      this.deleteKV('partner_rejoin_invite');
      this.deleteKV('partner_rejoin_approved');
      this.deleteKV('partner_rejoin_rejected');
      this.stateSeq++;
      this.broadcastSnapshots();
      return Response.json({
        ok: true,
        snapshot: this.buildSnapshotFor(memberId),
      });
    }

    // Partner Seat-Return Invite: issuer approves or rejects a pending seat-return request
    if (url.pathname === '/internal/rejoin-decide' && request.method === 'POST') {
      const meta = this.getMeta();
      if (!meta || meta.closed) {
        return Response.json({ ok: false, code: 'ROOM_LOCKED' }, { status: 404 });
      }
      let body: { memberId?: string; decision?: 'approve' | 'reject' };
      try {
        body = (await request.json()) as { memberId?: string; decision?: 'approve' | 'reject' };
      } catch {
        return Response.json({ ok: false, code: 'BAD_REQUEST' }, { status: 400 });
      }
      const memberId = clampText(body.memberId, 48);
      if (!memberId || !this.verifies(memberId, request.headers.get('X-Seat-Token'))) {
        return Response.json({ ok: false, code: 'SEAT_REQUIRED' }, { status: 403 });
      }
      const now = Date.now();
      const stored = this.getKV<StoredPartnerRejoinInvite>('partner_rejoin_invite');
      if (!stored || stored.expiresAt <= now || !stored.pendingRequest) {
        return Response.json({ ok: false, code: 'NO_PENDING_REQUEST' }, { status: 404 });
      }
      if (stored.issuedById !== memberId) {
        return Response.json({ ok: false, code: 'ISSUER_ONLY' }, { status: 403 });
      }
      if (body.decision === 'reject') {
        this.deleteKV('partner_rejoin_invite');
        this.deleteKV('partner_rejoin_approved');
        this.setKV('partner_rejoin_rejected', {
          tokenHash: stored.tokenHash,
          expiresAt: now + PARTNER_REJOIN_APPROVAL_PICKUP_MS,
        } satisfies StoredPartnerRejoinRejected);
        this.stateSeq++;
        this.broadcastSnapshots();
        return Response.json({ ok: true, decision: 'reject', snapshot: this.buildSnapshotFor(memberId) });
      }
      if (body.decision !== 'approve') {
        return Response.json({ ok: false, code: 'BAD_REQUEST' }, { status: 400 });
      }
      const members = this.getMembers();
      const target = members.find((m) => m.id === stored.targetMemberId);
      const issuer = members.find((m) => m.id === stored.issuedById);
      if (!target) {
        this.deleteKV('partner_rejoin_invite');
        return Response.json({ ok: false, code: 'REJOIN_EXPIRED' }, { status: 410 });
      }
      this.deleteKV('partner_rejoin_invite');
      this.deleteKV('partner_rejoin_rejected');
      const seatToken = crypto.randomUUID();
      this.addDeviceToken(target.id, seatToken, stored.pendingRequest.deviceHint);
      this.setKV('reclaim_guard', { failCount: 0, lockedUntil: 0 });
      this.setKV('partner_rejoin_approved', {
        tokenHash: stored.tokenHash,
        requestIdHash: stored.pendingRequest.requestIdHash,
        memberId: target.id,
        seatToken,
        nickname: target.nickname,
        avatar: target.avatar,
        expiresAt: now + PARTNER_REJOIN_APPROVAL_PICKUP_MS,
      } satisfies StoredPartnerRejoinApproved);
      const ev: PartnerRejoinEvent = {
        id: crypto.randomUUID().slice(0, 10),
        memberId: target.id,
        nickname: target.nickname,
        byId: stored.issuedById,
        byName: issuer?.nickname ?? stored.issuedByName,
        at: now,
      };
      this.setKV('last_rejoin_event', ev);
      this.stateSeq++;
      this.broadcastSnapshots();
      return Response.json({ ok: true, decision: 'approve', snapshot: this.buildSnapshotFor(memberId) });
    }

    // Partner Seat-Return Invite: preview or atomically accept / request approval for a 7-day one-time link
    if ((url.pathname === '/internal/rejoin-preview' || url.pathname === '/internal/rejoin-accept') && request.method === 'POST') {
      const accept = url.pathname === '/internal/rejoin-accept';
      const meta = this.getMeta();
      if (!meta) {
        return Response.json({ ok: false, code: 'ROOM_NOT_FOUND' }, { status: 404 });
      }
      if (meta.closed) {
        return Response.json({ ok: false, code: 'ROOM_LOCKED' }, { status: 403 });
      }
      let body: { token?: string; requestId?: string };
      try {
        body = (await request.json()) as { token?: string; requestId?: string };
      } catch {
        return Response.json({ ok: false, code: 'BAD_REQUEST' }, { status: 400 });
      }
      const now = Date.now();
      const guard = this.getKV<{ failCount: number; lockedUntil: number }>('reclaim_guard') ?? {
        failCount: 0,
        lockedUntil: 0,
      };
      if (guard.lockedUntil > now) {
        return Response.json({ ok: false, code: 'RATE_LIMITED' }, { status: 429 });
      }
      const token = typeof body.token === 'string' ? body.token.trim() : '';
      if (!/^[a-f0-9]{24,64}$/i.test(token)) {
        return Response.json({ ok: false, code: 'REJOIN_INVALID' }, { status: 400 });
      }
      const candidateHash = await hashPasscode(`rejoin:${token}`);
      const providedRequestId = typeof body.requestId === 'string' ? body.requestId.trim() : '';
      const providedRequestHash =
        accept && /^[a-f0-9]{24,64}$/i.test(providedRequestId)
          ? await hashPasscode(`rejoin-req:${providedRequestId}`)
          : null;

      const currentMeta = this.getMeta();
      if (!currentMeta || currentMeta.closed) {
        return Response.json({ ok: false, code: 'ROOM_LOCKED' }, { status: 403 });
      }

      // Check if an approval pickup or explicit rejection is waiting for this polling applicant
      if (accept && providedRequestHash) {
        const approved = this.getKV<StoredPartnerRejoinApproved>('partner_rejoin_approved');
        if (approved) {
          if (approved.expiresAt <= now) {
            this.deleteKV('partner_rejoin_approved');
          } else if (approved.tokenHash === candidateHash && approved.requestIdHash === providedRequestHash) {
            this.deleteKV('partner_rejoin_approved');
            return Response.json({
              ok: true,
              status: 'accepted',
              seatToken: approved.seatToken,
              memberId: approved.memberId,
              nickname: approved.nickname,
              avatar: approved.avatar,
            });
          }
        }
        const rejected = this.getKV<StoredPartnerRejoinRejected>('partner_rejoin_rejected');
        if (rejected) {
          if (rejected.expiresAt <= now) {
            this.deleteKV('partner_rejoin_rejected');
          } else if (rejected.tokenHash === candidateHash) {
            return Response.json({ ok: false, code: 'REJOIN_REJECTED' }, { status: 403 });
          }
        }
      }

      const stored = this.getKV<StoredPartnerRejoinInvite>('partner_rejoin_invite');
      if (!stored || stored.expiresAt <= now) {
        if (stored) this.deleteKV('partner_rejoin_invite');
        return Response.json({ ok: false, code: 'REJOIN_EXPIRED' }, { status: 410 });
      }
      if (stored.tokenHash !== candidateHash) {
        const nextFail = (guard.failCount ?? 0) + 1;
        const locked = nextFail >= 5;
        this.setKV('reclaim_guard', {
          failCount: locked ? 0 : nextFail,
          lockedUntil: locked ? now + 15 * 60 * 1000 : 0,
        });
        return Response.json(
          { ok: false, code: locked ? 'RATE_LIMITED' : 'REJOIN_INVALID' },
          { status: locked ? 429 : 403 }
        );
      }
      const members = this.getMembers();
      const target = members.find((m) => m.id === stored.targetMemberId);
      const issuer = members.find((m) => m.id === stored.issuedById);
      if (!target) {
        this.deleteKV('partner_rejoin_invite');
        return Response.json({ ok: false, code: 'REJOIN_EXPIRED' }, { status: 410 });
      }
      if (!accept) {
        return Response.json({
          ok: true,
          roomId: currentMeta.roomId,
          vibe: currentMeta.vibe,
          targetMemberId: target.id,
          targetNickname: target.nickname,
          targetAvatar: target.avatar,
          issuedById: stored.issuedById,
          issuedByName: issuer?.nickname ?? stored.issuedByName,
          expiresAt: stored.expiresAt,
          requireApproval: Boolean(stored.requireApproval),
        });
      }
      // If issuer enabled two-step approval, record/poll pending request instead of immediately issuing seatToken
      if (stored.requireApproval) {
        if (providedRequestHash && stored.pendingRequest?.requestIdHash === providedRequestHash) {
          return Response.json(
            { ok: true, status: 'pending_approval', requestId: providedRequestId },
            { status: 202 }
          );
        }
        const requestId = crypto.randomUUID().replace(/-/g, '');
        const requestIdHash = await hashPasscode(`rejoin-req:${requestId}`);
        const deviceHint = clampText(request.headers.get('X-Device-Hint') ?? '', 40) || undefined;
        const latestStored = this.getKV<StoredPartnerRejoinInvite>('partner_rejoin_invite');
        if (!latestStored || latestStored.tokenHash !== candidateHash || latestStored.expiresAt <= now) {
          return Response.json({ ok: false, code: 'REJOIN_EXPIRED' }, { status: 410 });
        }
        latestStored.pendingRequest = {
          requestIdHash,
          requestedAt: now,
          deviceHint,
        };
        this.setKV('partner_rejoin_invite', latestStored);
        this.stateSeq++;
        this.broadcastSnapshots();
        this.notifyPartnerPush(currentMeta, target.id, 'rejoin');
        return Response.json(
          { ok: true, status: 'pending_approval', requestId },
          { status: 202 }
        );
      }

      // Direct mode: atomic single-use consumption + add coexisting seatToken (keeps old environments signed in!)
      this.deleteKV('partner_rejoin_invite');
      const seatToken = crypto.randomUUID();
      const deviceHint = clampText(request.headers.get('X-Device-Hint') ?? '', 40) || undefined;
      this.addDeviceToken(target.id, seatToken, deviceHint);
      this.setKV('reclaim_guard', { failCount: 0, lockedUntil: 0 });
      const ev: PartnerRejoinEvent = {
        id: crypto.randomUUID().slice(0, 10),
        memberId: target.id,
        nickname: target.nickname,
        byId: stored.issuedById,
        byName: issuer?.nickname ?? stored.issuedByName,
        at: now,
      };
      this.setKV('last_rejoin_event', ev);
      this.stateSeq++;
      this.broadcastSnapshots();
      return Response.json({
        ok: true,
        status: 'accepted',
        seatToken,
        memberId: target.id,
        nickname: target.nickname,
        avatar: target.avatar,
      });
    }

    // Reverse Knock-to-Rejoin: partner on a new browser knocks; member inside approves in 1 tap
    if (url.pathname === '/internal/knock-request' && request.method === 'POST') {
      const meta = this.getMeta();
      if (!meta) {
        return Response.json({ ok: false, code: 'ROOM_NOT_FOUND' }, { status: 404 });
      }
      if (meta.closed) {
        return Response.json({ ok: false, code: 'ROOM_LOCKED' }, { status: 403 });
      }
      const members = this.getMembers();
      if (members.length < 2) {
        return Response.json({ ok: false, code: 'NOT_FULL_ROOM' }, { status: 400 });
      }
      let body: { note?: string };
      try {
        body = (await request.json()) as { note?: string };
      } catch {
        body = {};
      }
      const now = Date.now();
      const guard = this.getKV<{ windowStart: number; count: number }>('knock_guard') ?? {
        windowStart: now,
        count: 0,
      };
      const withinWindow = now - guard.windowStart < KNOCK_RATE_WINDOW_MS;
      const nextCount = withinWindow ? guard.count + 1 : 1;
      if (withinWindow && guard.count >= KNOCK_RATE_MAX) {
        return Response.json({ ok: false, code: 'RATE_LIMITED' }, { status: 429 });
      }
      this.setKV('knock_guard', {
        windowStart: withinWindow ? guard.windowStart : now,
        count: nextCount,
      });

      const knockId = crypto.randomUUID().replace(/-/g, '').slice(0, 16);
      const secret = crypto.randomUUID().replace(/-/g, '');
      const secretHash = await hashPasscode(`knock:${knockId}:${secret}`);
      const note = clampText(body.note, 40) || undefined;
      const deviceHint = clampText(request.headers.get('X-Device-Hint') ?? '', 40) || undefined;
      const stored: StoredKnockRequest = {
        id: knockId,
        secretHash,
        note,
        deviceHint,
        requestedAt: now,
        expiresAt: now + KNOCK_REQUEST_TTL_MS,
        status: 'pending',
      };
      this.setKV('knock_rejoin_request', stored);
      this.stateSeq++;
      this.broadcastSnapshots();
      this.notifyPartnerPush(meta, '', 'knock');
      return Response.json({
        ok: true,
        knockId,
        secret,
        expiresAt: stored.expiresAt,
      });
    }

    if (url.pathname === '/internal/knock-poll' && request.method === 'POST') {
      const meta = this.getMeta();
      if (!meta || meta.closed) {
        return Response.json({ ok: false, code: 'ROOM_LOCKED' }, { status: 403 });
      }
      let body: { knockId?: string; secret?: string };
      try {
        body = (await request.json()) as { knockId?: string; secret?: string };
      } catch {
        return Response.json({ ok: false, code: 'BAD_REQUEST' }, { status: 400 });
      }
      const knockId = typeof body.knockId === 'string' ? body.knockId.trim() : '';
      const secret = typeof body.secret === 'string' ? body.secret.trim() : '';
      if (!/^[a-f0-9]{12,32}$/i.test(knockId) || !/^[a-f0-9]{24,64}$/i.test(secret)) {
        return Response.json({ ok: false, code: 'KNOCK_INVALID' }, { status: 400 });
      }
      const candidateHash = await hashPasscode(`knock:${knockId}:${secret}`);
      const now = Date.now();
      const stored = this.getKV<StoredKnockRequest>('knock_rejoin_request');
      if (!stored || stored.id !== knockId || stored.expiresAt <= now) {
        if (stored && stored.expiresAt <= now) this.deleteKV('knock_rejoin_request');
        return Response.json({ ok: false, code: 'KNOCK_EXPIRED' }, { status: 410 });
      }
      if (stored.secretHash !== candidateHash) {
        return Response.json({ ok: false, code: 'KNOCK_INVALID' }, { status: 403 });
      }
      if (stored.status === 'rejected') {
        this.deleteKV('knock_rejoin_request');
        return Response.json({ ok: false, code: 'KNOCK_REJECTED' }, { status: 403 });
      }
      if (stored.status === 'approved' && stored.approvedMemberId && stored.approvedSeatToken && stored.approvedNickname) {
        this.deleteKV('knock_rejoin_request');
        return Response.json({
          ok: true,
          status: 'approved',
          memberId: stored.approvedMemberId,
          seatToken: stored.approvedSeatToken,
          nickname: stored.approvedNickname,
          avatar: stored.approvedAvatar ?? 'rabbit',
        });
      }
      return Response.json({ ok: true, status: 'pending', expiresAt: stored.expiresAt }, { status: 202 });
    }

    if (url.pathname === '/internal/knock-decide' && request.method === 'POST') {
      const meta = this.getMeta();
      if (!meta || meta.closed) {
        return Response.json({ ok: false, code: 'ROOM_LOCKED' }, { status: 404 });
      }
      let body: { memberId?: string; knockId?: string; decision?: 'approve' | 'reject' };
      try {
        body = (await request.json()) as { memberId?: string; knockId?: string; decision?: 'approve' | 'reject' };
      } catch {
        return Response.json({ ok: false, code: 'BAD_REQUEST' }, { status: 400 });
      }
      const memberId = clampText(body.memberId, 48);
      if (!memberId || !this.verifies(memberId, request.headers.get('X-Seat-Token'))) {
        return Response.json({ ok: false, code: 'SEAT_REQUIRED' }, { status: 403 });
      }
      const now = Date.now();
      const stored = this.getKV<StoredKnockRequest>('knock_rejoin_request');
      if (
        !stored ||
        stored.status !== 'pending' ||
        stored.expiresAt <= now ||
        (body.knockId && stored.id !== body.knockId)
      ) {
        return Response.json({ ok: false, code: 'NO_PENDING_KNOCK' }, { status: 404 });
      }
      if (body.decision === 'reject') {
        stored.status = 'rejected';
        stored.expiresAt = now + KNOCK_PICKUP_TTL_MS;
        this.setKV('knock_rejoin_request', stored);
        this.stateSeq++;
        this.broadcastSnapshots();
        return Response.json({ ok: true, decision: 'reject', snapshot: this.buildSnapshotFor(memberId) });
      }
      if (body.decision !== 'approve') {
        return Response.json({ ok: false, code: 'BAD_REQUEST' }, { status: 400 });
      }
      const members = this.getMembers();
      const approver = members.find((m) => m.id === memberId);
      const target = members.find((m) => m.id !== memberId);
      if (!approver || !target) {
        this.deleteKV('knock_rejoin_request');
        return Response.json({ ok: false, code: 'NO_PARTNER' }, { status: 400 });
      }
      const seatToken = crypto.randomUUID();
      this.addDeviceToken(target.id, seatToken, stored.deviceHint);
      stored.status = 'approved';
      stored.expiresAt = now + KNOCK_PICKUP_TTL_MS;
      stored.approvedMemberId = target.id;
      stored.approvedSeatToken = seatToken;
      stored.approvedNickname = target.nickname;
      stored.approvedAvatar = target.avatar;
      this.setKV('knock_rejoin_request', stored);
      const ev: PartnerRejoinEvent = {
        id: crypto.randomUUID().slice(0, 10),
        memberId: target.id,
        nickname: target.nickname,
        byId: approver.id,
        byName: approver.nickname,
        at: now,
      };
      this.setKV('last_rejoin_event', ev);
      this.stateSeq++;
      this.broadcastSnapshots();
      return Response.json({ ok: true, decision: 'approve', snapshot: this.buildSnapshotFor(memberId) });
    }

    // Self Cross-Browser Seat Carry: authenticated member brings their OWN seat to another browser/app
    if (url.pathname === '/internal/carry-create' && request.method === 'POST') {
      const meta = this.getMeta();
      if (!meta || meta.closed) {
        return Response.json({ ok: false, code: 'ROOM_LOCKED' }, { status: 404 });
      }
      let body: { memberId?: string };
      try {
        body = (await request.json()) as { memberId?: string };
      } catch {
        return Response.json({ ok: false, code: 'BAD_REQUEST' }, { status: 400 });
      }
      const memberId = clampText(body.memberId, 48);
      if (!memberId || !this.verifies(memberId, request.headers.get('X-Seat-Token'))) {
        return Response.json({ ok: false, code: 'SEAT_REQUIRED' }, { status: 403 });
      }
      const self = this.getMembers().find((m) => m.id === memberId);
      if (!self) {
        return Response.json({ ok: false, code: 'SEAT_REQUIRED' }, { status: 403 });
      }
      const token = crypto.randomUUID().replace(/-/g, '');
      const tokenHash = await hashPasscode(`carry:${token}`);
      const now = Date.now();
      const expiresAt = now + CARRY_SEAT_TTL_MS;
      this.setKV(`carry_seat:${memberId}`, {
        tokenHash,
        createdAt: now,
        expiresAt,
      } satisfies StoredCarrySeatToken);
      return Response.json({
        ok: true,
        token,
        expiresAt,
        memberId: self.id,
        nickname: self.nickname,
      });
    }

    if (url.pathname === '/internal/carry-accept' && request.method === 'POST') {
      const meta = this.getMeta();
      if (!meta) {
        return Response.json({ ok: false, code: 'ROOM_NOT_FOUND' }, { status: 404 });
      }
      if (meta.closed) {
        return Response.json({ ok: false, code: 'ROOM_LOCKED' }, { status: 403 });
      }
      let body: { token?: string };
      try {
        body = (await request.json()) as { token?: string };
      } catch {
        return Response.json({ ok: false, code: 'BAD_REQUEST' }, { status: 400 });
      }
      const token = typeof body.token === 'string' ? body.token.trim() : '';
      if (!/^[a-f0-9]{24,64}$/i.test(token)) {
        return Response.json({ ok: false, code: 'CARRY_INVALID' }, { status: 400 });
      }
      const now = Date.now();
      const guard = this.getKV<{ failCount: number; lockedUntil: number }>('reclaim_guard') ?? {
        failCount: 0,
        lockedUntil: 0,
      };
      if (guard.lockedUntil > now) {
        return Response.json({ ok: false, code: 'RATE_LIMITED' }, { status: 429 });
      }
      const candidateHash = await hashPasscode(`carry:${token}`);
      const members = this.getMembers();
      let matched: RoomMember | null = null;
      for (const m of members) {
        const stored = this.getKV<StoredCarrySeatToken>(`carry_seat:${m.id}`);
        if (!stored) continue;
        if (stored.expiresAt <= now) {
          this.deleteKV(`carry_seat:${m.id}`);
          continue;
        }
        if (stored.tokenHash === candidateHash) {
          matched = m;
          this.deleteKV(`carry_seat:${m.id}`);
          break;
        }
      }
      if (!matched) {
        const nextFail = (guard.failCount ?? 0) + 1;
        const locked = nextFail >= 5;
        this.setKV('reclaim_guard', {
          failCount: locked ? 0 : nextFail,
          lockedUntil: locked ? now + 15 * 60 * 1000 : 0,
        });
        return Response.json(
          { ok: false, code: locked ? 'RATE_LIMITED' : 'CARRY_EXPIRED' },
          { status: locked ? 429 : 410 }
        );
      }
      const seatToken = crypto.randomUUID();
      const deviceHint = clampText(request.headers.get('X-Device-Hint') ?? '', 40) || undefined;
      this.addDeviceToken(matched.id, seatToken, deviceHint);
      this.setKV('reclaim_guard', { failCount: 0, lockedUntil: 0 });
      this.stateSeq++;
      this.broadcastSnapshots();
      return Response.json({
        ok: true,
        memberId: matched.id,
        seatToken,
        nickname: matched.nickname,
        avatar: matched.avatar,
      });
    }

    // Explicitly revoke all other coexisting environments for the caller's own seat
    if (url.pathname === '/internal/seat-devices/revoke-others' && request.method === 'POST') {
      const meta = this.getMeta();
      if (!meta || meta.closed) {
        return Response.json({ ok: false, code: 'ROOM_LOCKED' }, { status: 404 });
      }
      let body: { memberId?: string };
      try {
        body = (await request.json()) as { memberId?: string };
      } catch {
        return Response.json({ ok: false, code: 'BAD_REQUEST' }, { status: 400 });
      }
      const memberId = clampText(body.memberId, 48);
      const callerToken = request.headers.get('X-Seat-Token') ?? '';
      if (!memberId || !this.verifies(memberId, callerToken)) {
        return Response.json({ ok: false, code: 'SEAT_REQUIRED' }, { status: 403 });
      }
      this.revokeOtherDeviceTokens(memberId, callerToken);
      this.stateSeq++;
      this.broadcastSnapshots();
      return Response.json({
        ok: true,
        coexistingDeviceCount: this.getCoexistingDeviceCount(memberId),
        snapshot: this.buildSnapshotFor(memberId),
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
        return Response.json(res, { status: res.code === 'RATE_LIMITED' ? 429 : 403 });
      }
      this.httpHeartbeats.set(res.memberId, Date.now());
      this.broadcastSnapshots();
      const snapshot = this.buildSnapshotFor(res.memberId);
      return Response.json({
        ok: true,
        snapshot,
        selfId: res.memberId,
      });
    }

    // Authenticated Web Push subscribe / unsubscribe per member seat
    if (
      (url.pathname === '/internal/push/subscribe' || url.pathname === '/internal/push/unsubscribe' || url.pathname === '/internal/push/status') &&
      request.method === 'POST'
    ) {
      const meta = this.getMeta();
      if (!meta || meta.closed) {
        return Response.json({ ok: false, code: 'ROOM_NOT_FOUND', message: 'Room not found' }, { status: 404 });
      }
      let body: { memberId?: string; subscription?: unknown; endpoint?: string; scope?: string; lang?: string };
      try {
        body = (await request.json()) as typeof body;
      } catch {
        return Response.json({ ok: false, code: 'BAD_REQUEST', message: 'Invalid JSON' }, { status: 400 });
      }
      const memberId = clampText(body.memberId, 48);
      if (
        !memberId ||
        !this.verifies(memberId, request.headers.get('X-Seat-Token')) ||
        !this.getMembers().some((m) => m.id === memberId)
      ) {
        return Response.json({ ok: false, code: 'SEAT_REQUIRED', message: 'Not a member' }, { status: 403 });
      }
      const subs = this.getPushSubscriptions();
      const devices = this.getKV<SeatAccess>(`access:${memberId}`)?.devices;
      const owner = pushOwner(devices, request.headers.get('X-Seat-Token')!);
      if (!owner) return Response.json({ ok: false }, { status: 403 });
      const previous = subs[memberId] ?? [];
      const existing = activeSubscriptions(previous, devices);
      const endpoint = typeof body.endpoint === 'string' ? body.endpoint.trim() : '';
      const matches = (sub: StoredPushSubscription) => sub.endpoint === endpoint && sub.owner === owner;
      if (url.pathname === '/internal/push/status') {
        return Response.json({
          ok: true, subscribed: existing.some(matches),
          needsRenewal: previous.some(s => s.endpoint === endpoint) && !existing.some(matches),
          hasAny: previous.length > 0,
        });
      }

      if (url.pathname === '/internal/push/subscribe') {
        if (!isValidPushSubscription(body.subscription)) {
          return Response.json({ ok: false, code: 'BAD_REQUEST', message: 'Invalid push subscription' }, { status: 400 });
        }
        const entry: StoredPushSubscription = {
          id: crypto.randomUUID().slice(0, 10),
          endpoint: body.subscription.endpoint,
          keys: {
            p256dh: body.subscription.keys.p256dh,
            auth: body.subscription.keys.auth,
          },
          createdAt: Date.now(),
          owner,
          lang: body.lang === 'en' ? 'en' : 'zh',
        };
        subs[memberId] = [entry, ...existing.filter((s) => s.endpoint !== entry.endpoint)].slice(0, 3);
      } else {
        if (body.scope !== 'all' && !endpoint) {
          return Response.json({ ok: false, code: 'ENDPOINT_REQUIRED' }, { status: 400 });
        }
        const remaining = body.scope === 'all' ? [] : withoutSubscription(previous, owner, endpoint);
        if (remaining.length === 0) delete subs[memberId];
        else subs[memberId] = remaining;
      }

      this.setKV('push_subs', subs);
      this.stateSeq++;
      const subscribed = url.pathname === '/internal/push/subscribe';
      const snapshot = this.buildSnapshotFor(memberId);
      if (snapshot) snapshot.pushSubscribed = subscribed;
      return Response.json({
        ok: true,
        subscribed,
        snapshot,
        selfId: memberId,
      });
    }

    // Authenticated Sill Media: voice vinyl & live Polaroid photo upload / binary read / delete
    const mediaRes = await handleRoomMediaRequest(
      {
        sql: this.sql,
        getMeta: () => this.getMeta(),
        getMembers: () => this.getMembers(),
        verifies: (memberId, token) => this.verifies(memberId, token),
        getSillVoices: () => this.getSillVoices(),
        getSillPhotos: () => this.getSillPhotos(),
        setKV: (key, value) => this.setKV(key, value),
        recordFeatureUse: (feature, now) => this.recordFeatureUse(feature, now),
        recordMemberActive: (memberId, now) => this.recordMemberActive(memberId, now),
        recordInteraction: (memberId) => this.recordInteraction(memberId),
        addWarmth: (points) => this.addWarmth(points),
        touchActivity: () => {
          void this.touchActivityAndScheduleCleanup();
        },
        bumpState: () => {
          this.stateSeq++;
        },
        broadcastSnapshots: () => this.broadcastSnapshots(),
        notifyPartnerPush: (senderId, tag) => {
          const meta = this.getMeta();
          if (meta) this.notifyPartnerPush(meta, senderId, tag);
        },
        buildSnapshotFor: (viewerId) => this.buildSnapshotFor(viewerId),
      },
      url,
      request
    );
    if (mediaRes) return mediaRes;

    // Authenticated paginated Polaroid / Wall Notes history (keeps initial snapshot fast while preserving every saved work!)
    if (url.pathname === '/internal/wall-notes' && request.method === 'GET') {
      const meta = this.getMeta();
      if (!meta) {
        return Response.json({ ok: false, code: 'ROOM_NOT_FOUND', message: 'Room not found' }, { status: 404 });
      }
      const memberId = clampText(url.searchParams.get('memberId'), 48);
      if (!memberId) {
        return Response.json({ ok: false, code: 'BAD_REQUEST', message: 'Missing memberId' }, { status: 400 });
      }
      const exists =
        this.verifies(memberId, request.headers.get('X-Seat-Token')) &&
        this.getMembers().some((m) => m.id === memberId);
      if (!exists) {
        return Response.json({ ok: false, code: 'SEAT_REQUIRED', message: 'Not a member' }, { status: 403 });
      }
      const limit = Number(url.searchParams.get('limit') ?? '20');
      const beforeRaw = url.searchParams.get('before');
      const beforeCreatedAt = beforeRaw !== null && beforeRaw !== '' ? Number(beforeRaw) : null;
      const beforeId = clampText(url.searchParams.get('beforeId'), 64) || null;
      const page = this.getWallNotesPage(limit, beforeCreatedAt, beforeId);
      return Response.json({ ok: true, ...page, wallVersion: this.getKV<number>('wall_version') ?? 0 });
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
      const exists = this.verifies(memberId, request.headers.get('X-Seat-Token')) && this.getMembers().some((m) => m.id === memberId);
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
      const unlockedCount = countUnlockedCapsuleEntries(
        this.getTimeCapsulesFor(memberId, now)
      );
      const currentRev = this.computeRev(members, focus, unlockedCount);
      const since = clampText(url.searchParams.get('since'), 512);
      if (since && since === currentRev) {
        return Response.json({ ok: true, unchanged: true, rev: currentRev, serverNow: now });
      }
      const snapshot = this.buildSnapshotFor(memberId);
      return Response.json({ ok: true, snapshot, selfId: memberId });
    }

    // HTTPS Fallback: Apply any ClientMessage over HTTP/2 POST
    if (url.pathname === '/internal/action' && request.method === 'POST') {
      let body: { memberId?: string; message?: ClientMessage };
      try {
        body = (await request.json()) as { memberId?: string; message?: ClientMessage };
      } catch {
        return Response.json({ ok: false, code: 'BAD_REQUEST', message: 'Invalid JSON' }, { status: 400 });
      }
      const meta = this.getMeta();
      if (!meta) {
        return Response.json({ ok: false, code: 'ROOM_NOT_FOUND', message: 'Room not found' }, { status: 404 });
      }
      const memberId = clampText(body.memberId, 48);
      const msg = body.message;
      if (!memberId || !msg || msg.type === 'join' || msg.type === 'ping') {
        return Response.json({ ok: false, code: 'BAD_REQUEST', message: 'Invalid action' }, { status: 400 });
      }
      const isMember = this.verifies(memberId, request.headers.get('X-Seat-Token')) && this.getMembers().some((m) => m.id === memberId);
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
      if (meta.closed) return new Response('Room closed', { status: 410 });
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
      const attachment = ws.deserializeAttachment() as WsAttachment | null;
      if (attachment?.verified && attachment.memberId && this.verifies(attachment.memberId, attachment.seatToken)) {
        // Unlock counts are viewer-independent. Never reuse the actual masked contents across members.
        const unlocked = countUnlockedCapsuleEntries(this.getTimeCapsulesFor(attachment.memberId, Date.now()));
        const rev = this.computeRev(this.getMembers(), this.getFocus(), unlocked);
        if (rev !== this.lastBroadcastRev) this.broadcastSnapshots();
      }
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
      ws.serializeAttachment({ memberId: res.memberId, verified: true, seatToken: msg.seatToken } satisfies WsAttachment);
      this.broadcastSnapshots();
      return;
    }

    const att = ws.deserializeAttachment() as WsAttachment | null;
    const memberId = att?.memberId;
    if (!att?.verified || !memberId) {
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
    if (meta.closed) {
      return {};
    }
    const now = Date.now();
    // Lightweight in-memory focus/idle presence update: zero SQLite writes, zero warmth/funnel mutation
    if (msg.type === 'presence_state') {
      const nextState: 'active' | 'idle' = msg.state === 'idle' ? 'idle' : 'active';
      const prev = this.memberPresence.get(memberId);
      this.memberPresence.set(memberId, { state: nextState, at: now });
      if (prev?.state !== nextState) {
        this.broadcastSnapshots();
      }
      return {};
    }
    if (msg.type === 'fog_touch') {
      const sender = this.getMembers().find((m) => m.id === memberId);
      if (sender) {
        const event: FogTouchEvent = {
          byId: sender.id,
          byName: sender.nickname,
          active: Boolean(msg.active),
          x: Math.max(0, Math.min(1, Number(msg.x) || 0)),
          y: Math.max(0, Math.min(1, Number(msg.y) || 0)),
          at: now,
        };
        this.broadcastToAll({ type: 'fog_touch', event }, ws);
      }
      return {};
    }
    if (msg.type === 'fog_stroke') {
      const sender = this.getMembers().find((m) => m.id === memberId);
      const strokeId = clampText(msg.strokeId, 64);
      const rawPoints = Array.isArray(msg.points) ? msg.points.slice(0, 36) : [];
      if (sender && strokeId && rawPoints.length > 0) {
        const points: DoodlePoint[] = rawPoints.map((pt) => ({
          x: Math.max(0, Math.min(1, Number(pt.x) || 0)),
          y: Math.max(0, Math.min(1, Number(pt.y) || 0)),
        }));
        const event: FogStrokeEvent = {
          strokeId,
          byId: sender.id,
          byName: sender.nickname,
          points,
          at: now,
        };
        this.broadcastToAll({ type: 'fog_stroke', event }, ws);
      }
      return {};
    }
    this.memberPresence.set(memberId, { state: 'active', at: now });
    // Bound replay state per member. Keep IDs across WebSocket/HTTP changes and DO sleep.
    if ((msg.type === 'bucket_toggle' || msg.type === 'toggle_whisper_like' ||
         msg.type === 'workout_cheer' || msg.type === 'meal_cheer' ||
         msg.type === 'pin_note' || msg.type === 'bucket_add' || msg.type === 'meal_add' ||
         msg.type === 'workout_action' || msg.type === 'gift_add' ||
         msg.type === 'gift_draw_for_bucket' || msg.type === 'anniversary_add' ||
         msg.type === 'create_capsule' || msg.type === 'reply_capsule' ||
         msg.type === 'daily_exchange_submit') && validToken(msg.requestId)) {
      const key = `recent_actions:${memberId}`;
      const ids = this.getKV<string[]>(key) ?? [];
      const id = msg.type + ':' + msg.requestId;
      if (ids.includes(id)) {
        this.broadcastSnapshots();
        return {};
      }
      this.setKV(key, [id, ...ids.slice(0, 127)]);
    }
    this.stateSeq++;
    this.sql.exec('UPDATE members SET last_seen_at = ? WHERE id = ?', now, memberId);
    if (msg.type !== 'update_room_settings' && msg.type !== 'close_room') {
      this.recordMemberActive(memberId, now);
      const elapsed = now - meta.createdAt;
      if (!meta.mNextDayReturn && isReturnInWindow(elapsed)) {
        meta.mNextDayReturn = true;
        this.setKV('meta', meta);
        this.recordFunnelHit(meta.createdAt, 'next_day_return', meta.createdVibe);
      }
      if (!meta.mDay7Return && isDay7ReturnInWindow(elapsed)) {
        meta.mDay7Return = true;
        this.setKV('meta', meta);
        this.recordFunnelHit(meta.createdAt, 'day7_return', meta.createdVibe);
      }
    }
    if (msg.type !== 'close_room') void this.touchActivityAndScheduleCleanup();
    let nudgeEvent: NudgeEvent | undefined;
    let catPetted: { byId: string; byName: string; at: number } | undefined;
    let sillPoked: SillPokeEvent | undefined;

    const { season } = seasonFor(now);
    const festive = roomTheme(season, meta.festiveTheme);
    let interacted = false;
    const accepted = (feature: FeatureMetricKey) => {
      interacted = true;
      this.recordFeatureUse(feature, now);
    };
    // Correction is available only for untouched new rooms. Existing rooms default closed.
    if (msg.type !== 'release_partner_seat' && this.getKV<boolean>('allow_seat_correction')) {
      this.setKV('allow_seat_correction', false);
    }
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
        if (!VALID_NUDGES.has(msg.nudgeId) || (msg.nudgeId === 'apple' && festive !== 'christmas')) break;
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
        accepted('nudge');
        if (msg.nudgeId === 'apple') {
          const prevApple = this.getKV<ChristmasAppleState>('christmas_apple');
          this.setKV('christmas_apple', {
            active: true,
            bittenByIds: [],
            sentByName: sender.nickname,
            sharedCount: prevApple?.sharedCount ?? 0,
            updatedAt: now,
          } satisfies ChristmasAppleState);
          this.broadcastSnapshots();
        }
        this.broadcastToAll({ type: 'nudge', event, warmthPoints });
        this.notifyPartnerPush(meta, sender.id, 'nudge');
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
        if ((msg.target === 'tree' || msg.target === 'apple') && festive !== 'christmas') break;
        const members = this.getMembers();
        const sender = members.find((m) => m.id === memberId);
        if (!sender) break;
        let nextLampOn: boolean | undefined;
        let appleStage: SillPokeEvent['appleStage'];
        let shouldBroadcastSnapshot = false;
        if (msg.target === 'lamp') {
          nextLampOn = !(meta.lampOn ?? true);
          meta.lampOn = nextLampOn;
          this.setKV('meta', meta);
          shouldBroadcastSnapshot = true;
        } else if (msg.target === 'apple') {
          const prevApple = this.getKV<ChristmasAppleState>('christmas_apple');
          if (!prevApple?.active) break;
          if (prevApple.bittenByIds.includes(memberId)) {
            appleStage = 'waiting_partner';
          } else {
            const nextBitten = [...prevApple.bittenByIds, memberId];
            if (nextBitten.length >= 2) {
              appleStage = 'shared_done';
              this.setKV('christmas_apple', {
                active: false,
                bittenByIds: [],
                sentByName: prevApple.sentByName,
                sharedCount: (prevApple.sharedCount ?? 0) + 1,
                updatedAt: now,
              } satisfies ChristmasAppleState);
            } else {
              appleStage = 'first_bite';
              this.setKV('christmas_apple', {
                ...prevApple,
                bittenByIds: nextBitten,
                updatedAt: now,
              } satisfies ChristmasAppleState);
            }
            shouldBroadcastSnapshot = true;
          }
        }
        const clampUnit = (v: unknown, min: number, max: number): number | undefined =>
          typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : undefined;
        const note =
          typeof msg.note === 'number' && Number.isInteger(msg.note) && msg.note >= 0 && msg.note <= 4
            ? msg.note
            : undefined;
        const event: SillPokeEvent = {
          id: crypto.randomUUID().slice(0, 10),
          target: msg.target,
          byId: sender.id,
          byName: sender.nickname,
          at: now,
          lampOn: nextLampOn,
          appleStage,
          x: msg.target === 'echo' ? clampUnit(msg.x, 0.08, 0.92) : undefined,
          y: msg.target === 'echo' ? clampUnit(msg.y, 0.08, 0.78) : undefined,
          note: msg.target === 'echo' || msg.target === 'chime_note' ? note : undefined,
        };
        sillPoked = event;
        this.setKV('recent_sill_poke', event);
        accepted(msg.target === 'chime_note' || msg.target === 'chime' ? 'chime' : 'sill_echo');
        this.broadcastToAll({ type: 'sill_poked', event });
        if (shouldBroadcastSnapshot) {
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
        if (!VALID_FESTIVE.has(msg.festiveTheme) || !inSeason(msg.festiveTheme, season)) break;
        meta.festiveTheme = msg.festiveTheme;
        this.setKV('meta', meta);
        this.broadcastSnapshots();
        break;
      }

      case 'set_soundscape': {
        if (msg.active && !inSeason(msg.track, season)) break;
        const track: SoundTrackId = VALID_TRACKS.has(msg.track) ? msg.track : 'rain';
        const rawSec = msg.secondaryTrack;
        const secondaryTrack: SoundTrackId | null =
          rawSec && VALID_TRACKS.has(rawSec) && inSeason(rawSec, season) && rawSec !== track ? rawSec : null;
        const next: SoundscapeState = {
          active: Boolean(msg.active),
          track,
          secondaryTrack: msg.active ? secondaryTrack : null,
          startedBy: msg.active ? memberId : null,
          startedAt: msg.active ? now : null,
        };
        this.setKV('soundscape', next);
        if (next.active) accepted('soundscape');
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
          accepted('focus');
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
        if (!inSeason(msg.packId, season)) break;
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
        accepted('prompt');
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
          if (round.packId !== 'custom' && round.promptId) {
            const seenSet = new Set(this.getSeenPromptIds());
            seenSet.add(round.promptId);
            this.setKV('seen_prompt_ids', Array.from(seenSet));
          }
        }

        this.setKV('prompt_round', round);
        accepted('prompt');
        this.broadcastSnapshots();
        this.notifyPartnerPush(meta, memberId, 'prompt');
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
          accepted('prompt');
          this.broadcastSnapshots();
        }
        break;
      }

      case 'stroke_start': {
        const board: DoodleBoardId = msg.board === 'pictionary' ? 'pictionary' : 'free';
        if (board === 'pictionary' && !this.canDrawOnPictionary(memberId)) break;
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
        this.activeStrokes.set(stroke.id, { board, stroke });
        this.broadcastToAll({ type: 'stroke_start', board, stroke }, ws);
        break;
      }

      case 'stroke_append': {
        const entry = this.activeStrokes.get(msg.strokeId);
        if (!entry || entry.stroke.authorId !== memberId) break;
        const { board, stroke } = entry;
        if (board === 'pictionary' && !this.canDrawOnPictionary(memberId)) break;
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
          { type: 'stroke_append', board, strokeId: stroke.id, points: cleanPoints },
          ws
        );
        break;
      }

      case 'stroke_end': {
        const entry = this.activeStrokes.get(msg.strokeId);
        if (entry && entry.stroke.authorId === memberId) {
          const { board, stroke } = entry;
          if (board === 'pictionary') {
            if (this.canDrawOnPictionary(memberId)) {
              this.persistPictionaryStroke(stroke);
            }
          } else {
            this.persistStroke(stroke);
            accepted('doodle');
          }
          this.activeStrokes.delete(msg.strokeId);
          this.broadcastToAll({ type: 'stroke_end', board, strokeId: stroke.id }, ws);
        }
        break;
      }

      case 'stroke_commit': {
        const board: DoodleBoardId = msg.board === 'pictionary' ? 'pictionary' : 'free';
        if (board === 'pictionary' && !this.canDrawOnPictionary(memberId)) break;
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
          if (board === 'pictionary') {
            this.persistPictionaryStroke(stroke);
          } else {
            this.persistStroke(stroke);
            accepted('doodle');
          }
          this.broadcastSnapshots();
        }
        break;
      }

      case 'doodle_undo': {
        const board: DoodleBoardId = msg.board === 'pictionary' ? 'pictionary' : 'free';
        if (board === 'pictionary') {
          if (!this.canDrawOnPictionary(memberId)) break;
          const strokes = this.getPictionaryStrokes();
          let targetId: string | null = null;
          for (let i = strokes.length - 1; i >= 0; i--) {
            if (strokes[i].authorId === memberId) {
              targetId = strokes[i].id;
              break;
            }
          }
          if (targetId) {
            this.activeStrokes.delete(targetId);
            const raw = this.getKV<DoodleStroke[]>('pictionary_strokes') ?? [];
            this.setKV(
              'pictionary_strokes',
              raw.filter((s) => s.id !== targetId)
            );
            this.broadcastSnapshots();
          }
          break;
        }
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
        const board: DoodleBoardId = msg.board === 'pictionary' ? 'pictionary' : 'free';
        if (board === 'pictionary') {
          if (!this.canDrawOnPictionary(memberId)) break;
          for (const [id, entry] of this.activeStrokes.entries()) {
            if (entry.board === 'pictionary') this.activeStrokes.delete(id);
          }
          this.setKV('pictionary_strokes', []);
          this.broadcastSnapshots();
          break;
        }
        for (const [id, entry] of this.activeStrokes.entries()) {
          if (entry.board === 'free') this.activeStrokes.delete(id);
        }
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
          strokes: clampWallNoteStrokes(strokes),
          createdAt: now,
        };
        this.sql.exec(
          'INSERT INTO wall_notes (id, data, created_at) VALUES (?, ?, ?)',
          note.id,
          JSON.stringify(note),
          now
        );
        this.markWallChanged();
        this.addWarmth(WARMTH_REWARDS.note);
        accepted('doodle');
        this.broadcastSnapshots();
        break;
      }

      case 'delete_note': {
        const deleted = this.sql.exec('DELETE FROM wall_notes WHERE id = ?', msg.noteId);
        if (deleted.rowsWritten) this.markWallChanged();
        this.broadcastSnapshots();
        break;
      }

      case 'send_whisper': {
        const text = clampText(msg.text, 160);
        if (!text) break;
        const members = this.getMembers();
        const sender = members.find((m) => m.id === memberId);
        if (!sender) break;

        const noteId = validToken(msg.requestId) ? `${memberId}:${msg.requestId}` : crypto.randomUUID().slice(0, 10);
        if ([...this.sql.exec('SELECT id FROM whisper_notes WHERE id = ?', noteId)].length) {
          this.broadcastSnapshots();
          break;
        }
        const whisper: WhisperNote = {
          id: noteId,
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
        accepted('whisper');
        this.broadcastSnapshots();
        this.notifyPartnerPush(meta, sender.id, 'whisper');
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
            if (typeof msg.active === 'boolean' ? !msg.active : liked.has(memberId)) {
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
            accepted('whisper');
            this.broadcastSnapshots();
          } catch {
            // ignore corrupted row
          }
        }
        break;
      }

      case 'create_capsule': {
        const title = clampText(msg.title, 48);
        const letter = clampText(msg.letter, 1000);
        if (!title || !letter) break;
        const isImmediate = msg.immediate === true;
        const minUnlock = now + 60 * 60 * 1000; // at least 1 hour ahead for slow-mail
        const maxUnlock = now + 365 * 24 * 60 * 60 * 1000;
        const unlockAt = isImmediate
          ? now
          : Math.min(Math.max(Number(msg.unlockAt) || now + 7 * 24 * 3600 * 1000, minUnlock), maxUnlock);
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
          unlocked: isImmediate,
          memberSnapshots,
          replies: [],
          lastActivityAt: now,
        };
        this.sql.exec(
          'INSERT INTO time_capsules (id, data, created_at) VALUES (?, ?, ?)',
          capsule.id,
          JSON.stringify(capsule),
          now
        );
        this.sql.exec(
          'DELETE FROM time_capsules WHERE id NOT IN (SELECT id FROM time_capsules ORDER BY created_at DESC LIMIT 12)'
        );
        this.addWarmth(WARMTH_REWARDS.note);
        accepted('capsule');
        this.broadcastSnapshots();
        const capSender = members.find((m) => m.id === memberId);
        if (capSender) {
          this.notifyPartnerPush(meta, memberId, 'capsule');
        }
        break;
      }

      case 'seal_capsule': {
        const letter = clampText(msg.letter, 1000);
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
          capsule.lastActivityAt = now;
          this.sql.exec(
            'UPDATE time_capsules SET data = ?, created_at = ? WHERE id = ?',
            JSON.stringify(capsule),
            now,
            capsule.id
          );
          if (wasUnsealed) {
            this.addWarmth(WARMTH_REWARDS.prompt);
          }
          accepted('capsule');
          this.broadcastSnapshots();
        } catch {
          // ignore corrupted row
        }
        break;
      }

      case 'reply_capsule': {
        const letter = clampText(msg.letter, 1000);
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
          // Replies are only allowed after the original letter has arrived/unlocked.
          if (now < capsule.unlockAt) break;
          const existingReplies = Array.isArray(capsule.replies) ? capsule.replies : [];
          if (existingReplies.length >= 30) break;
          const rawUnlock = Number(msg.unlockAt);
          const isImmediate =
            msg.immediate === true || !Number.isFinite(rawUnlock) || rawUnlock <= now;
          const minUnlock = now + 15 * 60 * 1000; // at least 15 minutes for slow reply
          const maxUnlock = now + 365 * 24 * 60 * 60 * 1000;
          const replyUnlockAt = isImmediate
            ? now
            : Math.min(Math.max(rawUnlock, minUnlock), maxUnlock);
          const members = this.getMembers();
          const sender = members.find((m) => m.id === memberId);
          const authorName = sender?.nickname ?? 'Member';
          const authorAvatar: AvatarId = sender?.avatar ?? 'cat';
          if (sender) {
            capsule.memberSnapshots[sender.id] = { nickname: sender.nickname, avatar: sender.avatar };
          }
          const reply: CapsuleReply = {
            id: crypto.randomUUID().slice(0, 10),
            authorId: memberId,
            authorName,
            authorAvatar,
            text: letter,
            createdAt: now,
            unlockAt: replyUnlockAt,
            unlocked: isImmediate,
          };
          capsule.replies = [...existingReplies, reply];
          capsule.lastActivityAt = now;
          this.sql.exec(
            'UPDATE time_capsules SET data = ?, created_at = ? WHERE id = ?',
            JSON.stringify(capsule),
            now,
            capsule.id
          );
          this.addWarmth(WARMTH_REWARDS.note);
          accepted('capsule');
          this.broadcastSnapshots();
          if (sender && isImmediate) {
            this.notifyPartnerPush(meta, memberId, 'capsule');
          }
        } catch {
          // ignore corrupted row
        }
        break;
      }

      case 'delete_capsule_reply': {
        const rows = [
          ...this.sql.exec<{ data: string }>(
            'SELECT data FROM time_capsules WHERE id = ?',
            msg.capsuleId
          ),
        ];
        if (rows.length === 0) break;
        try {
          const capsule = JSON.parse(rows[0].data) as TimeCapsule;
          const existingReplies = Array.isArray(capsule.replies) ? capsule.replies : [];
          const target = existingReplies.find((r) => r.id === msg.replyId);
          if (!target || target.authorId !== memberId) break;
          capsule.replies = existingReplies.filter((r) => r.id !== msg.replyId);
          this.sql.exec(
            'UPDATE time_capsules SET data = ? WHERE id = ?',
            JSON.stringify(capsule),
            capsule.id
          );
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
        const clean = typeof msg.passcode === 'string' ? msg.passcode.trim() : undefined;
        if (clean !== undefined && /^\d{4}$/.test(clean)) {
          const hash = await hashPasscode(clean);
          const latest = this.getMeta();
          if (!latest || latest.closed) break;
          meta = latest;
          meta.passcodeHash = hash;
        } else if (clean === '') {
          meta.passcodeHash = null;
        }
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
        if (msg.vibe && VALID_VIBES.has(msg.vibe) && msg.vibe !== meta.vibe) {
          const prevVibe = meta.vibe;
          meta.vibe = msg.vibe;
          const actor = this.getMembers().find((m) => m.id === memberId);
          const ev: VibeChangeEvent = {
            id: crypto.randomUUID().slice(0, 12),
            fromVibe: prevVibe,
            toVibe: msg.vibe,
            byId: memberId,
            byName: actor?.nickname ?? '',
            at: Date.now(),
          };
          this.setKV('vibe_history', [ev, ...this.getVibeHistory()].slice(0, 12));
        }
        this.setKV('meta', meta);
        this.broadcastSnapshots();
        break;
      }

      case 'release_partner_seat': {
        const members = this.getMembers();
        if (members.length !== 2 || members[0].id !== memberId ||
            !this.getKV<boolean>('allow_seat_correction')) break;
        const partner = members.find((m) => m.id !== memberId);
        if (!partner || partner.online) break;
        this.sql.exec('DELETE FROM members WHERE id = ?', partner.id);
        this.issueToken(partner.id, 'released');
        this.httpHeartbeats.delete(partner.id);
        if (meta.locked) {
          meta.locked = false;
          this.setKV('meta', meta);
        }
        this.stateSeq++;
        this.broadcastSnapshots();
        break;
      }

      case 'close_room': {
        meta.closed = true;
        meta.closedAt = now;
        meta.locked = true;
        if (meta.isPublicHallway) {
          meta.isPublicHallway = false;
          this.unlistFromHallway(meta.roomId);
        }
        this.setKV('meta', meta);
        const curSound = this.getSoundscape();
        if (curSound.active) {
          this.setKV('soundscape', { ...curSound, active: false, startedBy: null, startedAt: null });
        }
        const curFocus = this.getFocus();
        if (curFocus.active) {
          this.setKV('focus', { ...curFocus, active: false, endsAt: null });
        }
        const curWorkout = this.getWorkoutSession(now);
        if (curWorkout?.active) {
          this.setKV('workout_session', { ...curWorkout, active: false });
        }
        this.syncHolders.clear();
        this.activeStrokes.clear();
        await this.ctx.storage.setAlarm(now + SEVEN_DAYS_MS);
        this.stateSeq++;
        this.broadcastSnapshots();
        this.disconnectClosedRoom();
        break;
      }

      case 'start_quiz': {
        if (!inSeason(msg.quizId, season)) break;
        // Safety net: archive any previously revealed round before switching packs so no past answers are ever lost!
        const prevQuiz = this.getKV<QuizRoundState>('quiz_round');
        if (prevQuiz?.revealed) {
          this.archiveQuizRoundIfRevealed(prevQuiz, this.getMembers(), now);
        }

        if (msg.quizId === RANDOM_QUIZ_PACK_ID) {
          const seenIds = this.getSeenQuizQuestionIds();
          const recentIds: string[] = [];
          const collectIds = (quizId: string, qIds?: string[]) => {
            const resolved = resolveQuizPack(quizId, qIds);
            if (!resolved) return;
            for (const q of resolved.questions) recentIds.push(q.id);
          };
          if (prevQuiz) collectIds(prevQuiz.quizId, prevQuiz.questionIds);
          for (const h of this.getQuizHistory().slice(0, 3)) {
            collectIds(h.quizId, h.questionIds);
          }
          const drawnIds = pickRandomUnseenQuizQuestionIds(seenIds, 5, season, meta.vibe, recentIds);
          const nextQuiz: QuizRoundState = {
            roundId: crypto.randomUUID().slice(0, 10),
            quizId: RANDOM_QUIZ_PACK_ID,
            questionIds: drawnIds,
            startedBy: memberId,
            createdAt: now,
            submittedIds: [],
            answers: {},
            revealed: false,
            revealedAt: null,
          };
          this.setKV('quiz_round', nextQuiz);
          accepted('quiz');
          this.broadcastSnapshots();
          break;
        }
        const pack = getQuizPackById(msg.quizId);
        if (!pack) break;
        const nextQuiz: QuizRoundState = {
          roundId: crypto.randomUUID().slice(0, 10),
          quizId: pack.id,
          startedBy: memberId,
          createdAt: now,
          submittedIds: [],
          answers: {},
          revealed: false,
          revealedAt: null,
        };
        this.setKV('quiz_round', nextQuiz);
        accepted('quiz');
        this.broadcastSnapshots();
        break;
      }

      case 'submit_quiz': {
        const quiz = this.getKV<QuizRoundState>('quiz_round');
        if (!quiz || quiz.roundId !== msg.roundId) break;
        const pack = resolveQuizPack(quiz.quizId, quiz.questionIds);
        if (!pack) break;
        if (quiz.revealed || quiz.submittedIds.includes(memberId)) break;
        const cleanPicks = Array.isArray(msg.picks)
          ? msg.picks.slice(0, pack.questions.length).map((p) => clampText(p, 8))
          : [];
        if (pack.questions.some((q, i) => !q.options.some(o => o.id === cleanPicks[i]))) break;

        quiz.answers[memberId] = cleanPicks;
        if (!quiz.submittedIds.includes(memberId)) {
          quiz.submittedIds.push(memberId);
        }
        const members = this.getMembers();
        const bothDone =
          members.length >= 2 && members.every((m) => quiz.submittedIds.includes(m.id));
        if (bothDone && !quiz.revealed) {
          quiz.revealed = true;
          quiz.revealedAt = now;
          this.addWarmth(WARMTH_REWARDS.prompt);
          this.archiveQuizRoundIfRevealed(quiz, members, now);
        }
        this.setKV('quiz_round', quiz);
        accepted('quiz');
        this.broadcastSnapshots();
        const quizSender = members.find((m) => m.id === memberId);
        if (quizSender) {
          this.notifyPartnerPush(meta, memberId, 'quiz');
        }
        break;
      }

      case 'pictionary_start': {
        const prev = this.getKV<PictionaryState>('pictionary');
        const requested = msg.wordId ? getPictionaryWordById(msg.wordId) : undefined;
        const picked = requested && (!requested.season || requested.season === season)
          ? requested
          : pickRandomPictionaryWord(prev?.wordId, season);
        if (msg.clearCanvas !== false) {
          for (const [id, entry] of this.activeStrokes.entries()) {
            if (entry.board === 'pictionary') this.activeStrokes.delete(id);
          }
          this.setKV('pictionary_strokes', []);
        }
        const nextPic: PictionaryState = {
          roundId: crypto.randomUUID().slice(0, 10),
          active: true,
          drawerId: memberId,
          wordId: picked.id,
          wordZh: picked.zh,
          wordEn: picked.en,
          categoryZh: picked.categoryZh,
          categoryEn: picked.categoryEn,
          wordLengthZh: Array.from(picked.zh).length,
          hintRevealed: false,
          firstCharZh: Array.from(picked.zh)[0] ?? '',
          firstCharEn: picked.en.slice(0, 1).toUpperCase(),
          solved: false,
          guesses: [],
          streakCount: prev?.solved ? (prev.streakCount ?? 0) : 0,
          createdAt: now,
        };
        this.setKV('pictionary', nextPic);
        accepted('pictionary');
        this.broadcastSnapshots();
        break;
      }

      case 'pictionary_hint': {
        const pic = this.getKV<PictionaryState>('pictionary');
        if (!pic || !pic.active || pic.roundId !== msg.roundId || pic.solved) break;
        pic.hintRevealed = true;
        this.setKV('pictionary', pic);
        this.broadcastSnapshots();
        break;
      }

      case 'pictionary_guess': {
        const pic = this.getKV<PictionaryState>('pictionary');
        if (!pic || !pic.active || pic.roundId !== msg.roundId || pic.solved) break;
        if (pic.drawerId === memberId) break; // drawer cannot guess own word
        const text = clampText(msg.text, 32);
        if (!text) break;
        const word = getPictionaryWordById(pic.wordId);
        if (!word) break;
        const sender = this.getMembers().find((m) => m.id === memberId);
        const correct = isGuessCorrect(text, word);
        const guess = {
          id: crypto.randomUUID().slice(0, 8),
          authorId: memberId,
          authorName: sender?.nickname ?? 'Guest',
          text,
          correct,
          createdAt: now,
        };
        pic.guesses = [...pic.guesses.slice(-14), guess];
        if (correct) {
          pic.solved = true;
          pic.solvedBy = memberId;
          pic.solvedByName = sender?.nickname ?? 'Guest';
          pic.streakCount = (pic.streakCount ?? 0) + 1;
          const strokes = this.getPictionaryStrokes();
          const id = 'pictionary-' + pic.roundId;
          const drawer = this.getMembers().find(m=>m.id===pic.drawerId);
          const work: WallNote = {
            id,authorId:pic.drawerId,authorName:drawer?.nickname??'Artist',
            authorAvatar:drawer?.avatar??'cat',createdAt:now,
            caption: '猜中啦 · ' + pic.wordZh + ' / ' + pic.wordEn,
            strokes:strokes.slice(-160),
          };
          const saved = this.sql.exec('INSERT OR IGNORE INTO wall_notes(id,data,created_at) VALUES (?,?,?)',id,JSON.stringify(work),now);
          if(saved.rowsWritten) this.markWallChanged();

          this.addWarmth(WARMTH_REWARDS.note);
        }
        this.setKV('pictionary', pic);
        accepted('pictionary');
        this.broadcastSnapshots();
        break;
      }

      case 'pictionary_stop': {
        const pic = this.getKV<PictionaryState>('pictionary');
        if (pic && (!msg.roundId || pic.roundId === msg.roundId)) {
          pic.active = false;
          this.setKV('pictionary', pic);
          this.broadcastSnapshots();
        }
        break;
      }

      case 'gomoku_move': {
        const idx = msg.index;
        if (!Number.isInteger(idx) || idx < 0 || idx >= GOMOKU_SIZE * GOMOKU_SIZE) break;
        const members = this.getMembers();
        let game = this.getKV<GomokuState>('gomoku');
        if (!game) {
          const other = members.find((m) => m.id !== memberId);
          game = {
            gameId: crypto.randomUUID().slice(0, 8),
            board: Array(GOMOKU_SIZE * GOMOKU_SIZE).fill(0),
            player1Id: memberId,
            player2Id: other?.id ?? null,
            turn: 1,
            lastMove: null,
            winner: 0,
            winningLine: [],
            moveCount: 0,
            scores: {},
            updatedAt: now,
          };
        }
        if (game.winner !== 0) break;
        if (game.board[idx] !== 0) break;

        // Empty board (move 0): either member can open freely without being locked out!
        if (game.moveCount === 0) {
          game.player1Id = memberId;
          game.player2Id = members.find((m) => m.id !== memberId)?.id ?? null;
          game.turn = 1;
        } else if (!game.player2Id && memberId !== game.player1Id) {
          // Auto-seat 2nd member if player2Id was empty when host made move 1
          game.player2Id = memberId;
        }
        const myStone: 1 | 2 | null =
          memberId === game.player1Id
            ? 1
            : memberId === game.player2Id
            ? 2
            : null;
        if (!myStone || myStone !== game.turn) break;

        game.board[idx] = myStone;
        game.lastMove = idx;
        game.moveCount += 1;
        game.resetProposal = null;
        game.updatedAt = now;

        const winLine = detectGomokuWin(game.board, idx, myStone);
        if (winLine.length >= 5) {
          game.winner = myStone;
          game.winningLine = winLine;
          game.scores = {
            ...(game.scores ?? {}),
            [memberId]: ((game.scores ?? {})[memberId] ?? 0) + 1,
          };
          const totalWins = Object.values(game.scores).reduce((sum, v) => sum + v, 0);
          const prize = GOMOKU_PRIZES[(totalWins - 1) % GOMOKU_PRIZES.length];
          const winnerMember = members.find((m) => m.id === memberId);
          const p1Score = game.scores[game.player1Id] ?? 0;
          const p2Score = game.player2Id ? game.scores[game.player2Id] ?? 0 : 0;
          const scoreText = `${p1Score} : ${p2Score}`;
          const noteId = `gm-${crypto.randomUUID().slice(0, 8)}`;

          game.lastPrize = {
            medalEmoji: prize.medalEmoji,
            prizeZh: prize.prizeZh,
            prizeEn: prize.prizeEn,
            winNumber: totalWins,
            pinnedNoteId: noteId,
          };

          // Automatically pin the Gomoku victory medal & winning board snapshot onto the Note Wall!
          if (winnerMember) {
            const trophyNote: WallNote = {
              id: noteId,
              authorId: winnerMember.id,
              authorName: winnerMember.nickname,
              authorAvatar: winnerMember.avatar,
              caption: `${prize.medalEmoji} ${winnerMember.nickname} 赢下第 ${totalWins} 局五子棋 · 获得「${prize.prizeZh}」`,
              strokes: [],
              trophy: {
                kind: 'gomoku',
                winnerId: winnerMember.id,
                winnerName: winnerMember.nickname,
                winnerAvatar: winnerMember.avatar,
                medalEmoji: prize.medalEmoji,
                prizeZh: prize.prizeZh,
                prizeEn: prize.prizeEn,
                winNumber: totalWins,
                scoreText,
                board: [...game.board],
                winningLine: [...winLine],
              },
              createdAt: now,
            };
            this.sql.exec(
              'INSERT INTO wall_notes (id, data, created_at) VALUES (?, ?, ?)',
              trophyNote.id,
              JSON.stringify(trophyNote),
              now
            );
            this.markWallChanged();
          }
          this.addWarmth(WARMTH_REWARDS.prompt);
        } else if (game.moveCount >= GOMOKU_SIZE * GOMOKU_SIZE) {
          game.winner = 3;
        } else {
          game.turn = myStone === 1 ? 2 : 1;
        }
        this.setKV('gomoku', game);
        accepted('gomoku');
        this.broadcastSnapshots();
        break;
      }

      case 'gomoku_reset': {
        const prev = this.getKV<GomokuState>('gomoku');
        const members = this.getMembers();
        const sender = members.find((m) => m.id === memberId);
        const result = resolveGomokuReset({
          prev,
          memberId,
          memberName: sender?.nickname ?? '',
          memberIds: members.map((m) => m.id),
          swapFirst: msg.swapFirst,
          action: msg.action,
          now,
          nextGameId: crypto.randomUUID().slice(0, 8),
        });
        if (result.kind === 'noop') break;
        this.setKV('gomoku', result.next);
        this.broadcastSnapshots();
        break;
      }

      case 'cat_interact': {
        const sender = this.getMembers().find((m) => m.id === memberId);
        if (msg.action === 'dress' && msg.accessory === 'santa' && festive !== 'christmas') break;
        const cur: CatCompanionState = this.getKV<CatCompanionState>('cat_companion') ?? {
          name: '年糕',
          accessory: 'none',
          treatCount: 0,
        };
        if (msg.action === 'feed') {
          cur.treatCount = (cur.treatCount ?? 0) + 1;
          this.addWarmth(WARMTH_REWARDS.nudge);
        } else if (msg.action === 'dress' && msg.accessory && VALID_CAT_ACCESSORIES.has(msg.accessory)) {
          cur.accessory = msg.accessory;
        } else if (msg.action === 'rename') {
          const cleanName = clampText(msg.name, 12);
          if (cleanName) cur.name = cleanName;
        }
        cur.lastAction = {
          type: msg.action,
          byId: memberId,
          byName: sender?.nickname ?? 'Guest',
          at: now,
        };
        this.setKV('cat_companion', cur);
        if (msg.action === 'pet' || msg.action === 'feed') {
          catPetted = { byId: memberId, byName: sender?.nickname ?? 'Guest', at: now };
          this.setKV('recent_cat_pet', catPetted);
          this.broadcastToAll({ type: 'cat_petted', ...catPetted });
        }
        this.broadcastSnapshots();
        break;
      }

      case 'care_action': {
        if (!validToken(msg.requestId)) break;
        const current = this.getKV<CareState>('care') ?? emptyCare();
        const next = updateCare(current, memberId, msg.action, clampText(msg.text,240), msg.requestId, now);
        if (next === current) break;
        const changed = next.joined.length !== current.joined.length ||
          [next.ideas, next.happy, next.praise, next.wishes].some(list => list.some(entry => entry.id === msg.requestId));
        if (!changed) break;
        this.setKV('care',next);
        accepted('reconnect');
        this.broadcastSnapshots();
        break;
      }

      case 'invite_daily_fortune': {
        const todayKey = getTodayKey(now);
        const old = this.getKV<DailyFortuneState>('daily_fortune');
        const cur = old?.dateKey===todayKey ? old : {dateKey:todayKey,drawnByIds:[]};
        const partner = this.getMembers().find(m => m.id !== memberId);
        if (!partner || cur.drawnByIds.includes(partner.id)) break;
        if (cur.invitedAt && now-cur.invitedAt < 30000) break;
        this.setKV('daily_fortune',{...cur,invitedBy:memberId,invitedAt:now});
        accepted('fortune_invite');
        this.broadcastSnapshots();
        break;
      }

      case 'draw_daily_fortune': {
        const todayKey = getTodayKey(now);
        const stored = this.getKV<DailyFortuneState>('daily_fortune');
        const cur: DailyFortuneState =
          stored && stored.dateKey === todayKey
            ? stored
            : { dateKey: todayKey, drawnByIds: [] };
        if (!cur.drawnByIds.includes(memberId)) {
          cur.drawnByIds.push(memberId);
          if (cur.drawnByIds.length === 2) accepted('fortune_both');
          this.setKV('daily_fortune', cur);
          this.broadcastSnapshots();
        }
        break;
      }

      case 'sync_hold': {
        const chosenEffect: SyncBurstEffect | undefined =
          msg.effect && VALID_SYNC_EFFECTS.has(msg.effect) ? msg.effect : undefined;
        if (chosenEffect) {
          const prevMeta = this.getKV<{
            lastBurstAt: number | null;
            burstCount: number;
            effect?: SyncBurstEffect;
          }>('sync_hold_meta') ?? { lastBurstAt: null, burstCount: 0 };
          if (prevMeta.effect !== chosenEffect) {
            this.setKV('sync_hold_meta', { ...prevMeta, effect: chosenEffect });
          }
        }
        if (msg.holding) {
          this.syncHolders.set(memberId, now);
        } else {
          this.syncHolders.delete(memberId);
        }
        const curState = this.getSyncHoldState(now);
        if (msg.burst && curState.holderIds.length >= 2) {
          const prevMeta = this.getKV<{
            lastBurstAt: number | null;
            burstCount: number;
            effect?: SyncBurstEffect;
          }>('sync_hold_meta') ?? { lastBurstAt: null, burstCount: 0 };
          if (!prevMeta.lastBurstAt || now - prevMeta.lastBurstAt > 3500) {
            const effect = chosenEffect ?? prevMeta.effect ?? 'fireworks';
            const nextMeta = {
              lastBurstAt: now,
              burstCount: prevMeta.burstCount + 1,
              effect,
            };
            this.setKV('sync_hold_meta', nextMeta);
            this.syncHolders.clear();
            this.addWarmth(WARMTH_REWARDS.nudge);
            this.broadcastToAll({
              type: 'sync_hold',
              state: {
                holderIds: [],
                lastBurstAt: nextMeta.lastBurstAt,
                burstCount: nextMeta.burstCount,
                effect,
              },
            });
            this.broadcastSnapshots();
            break;
          }
        }
        this.broadcastToAll({ type: 'sync_hold', state: curState });
        break;
      }

      case 'bucket_add': {
        const text = clampText(msg.text, 60);
        if (!text) break;
        const list = this.getBucketList();
        const itemId = validToken(msg.requestId)
          ? `${memberId}:${msg.requestId}`
          : crypto.randomUUID().slice(0, 10);
        if (list.some((i) => i.id === itemId)) {
          this.broadcastSnapshots();
          break;
        }
        if (list.length >= 30) break;
        const sender = this.getMembers().find((m) => m.id === memberId);
        const item: BucketItem = {
          id: itemId,
          text,
          createdBy: memberId,
          createdByName: sender?.nickname ?? 'Guest',
          createdAt: now,
          done: false,
        };
        this.setKV('bucket_list', [item, ...list]);
        accepted('bucket');
        this.broadcastSnapshots();
        break;
      }

      case 'bucket_toggle': {
        const list = this.getBucketList();
        const target = list.find((i) => i.id === msg.itemId);
        if (!target) break;
        const sender = this.getMembers().find((m) => m.id === memberId);
        const nextDone = typeof msg.done === 'boolean' ? msg.done : !target.done;
        const version = target.version ?? 0;
        if (nextDone === target.done ||
            (msg.expectedVersion !== undefined && msg.expectedVersion !== version)) {
          this.broadcastSnapshots();
          break;
        }
        target.version = version + 1;
        target.done = nextDone;
        if (nextDone) {
          target.doneAt = now;
          target.doneByName = sender?.nickname ?? 'Guest';
          const note = clampText(msg.memoryNote, 80);
          if (note) target.memoryNote = note;
          this.addWarmth(WARMTH_REWARDS.note);
        } else {
          delete target.doneAt;
          delete target.doneByName;
          delete target.memoryNote;
        }
        this.setKV('bucket_list', list);
        accepted('bucket');
        this.broadcastSnapshots();
        break;
      }

      case 'bucket_delete': {
        const list = this.getBucketList();
        const next = list.filter((i) => i.id !== msg.itemId);
        if (next.length !== list.length) {
          this.setKV('bucket_list', next);
          this.broadcastSnapshots();
        }
        break;
      }

      case 'workout_action': {
        const sender = this.getMembers().find((m) => m.id === memberId);
        if (!sender) break;
        const activity: WorkoutActivityId =
          msg.activity && VALID_WORKOUT_ACTIVITIES.has(msg.activity) ? msg.activity : 'walk';
        const customLabel =
          activity === 'custom' ? clampText(msg.customLabel, 20) || undefined : undefined;

        if (msg.action === 'start') {
          const durationSec = Math.min(Math.max(Number(msg.durationSec) || 900, 300), 10800);
          const session: WorkoutSessionState = {
            active: true,
            activity,
            customLabel,
            durationSec,
            startedAt: now,
            endsAt: now + durationSec * 1000,
            startedBy: memberId,
            startedByName: sender.nickname,
          };
          this.setKV('workout_session', session);
          accepted('workout');
          this.broadcastSnapshots();
        } else if (msg.action === 'stop') {
          const prev = this.getWorkoutSession(now);
          if (prev) {
            this.setKV('workout_session', { ...prev, active: false });
            this.broadcastSnapshots();
          }
        } else if (msg.action === 'complete' || msg.action === 'log') {
          const prev = this.getWorkoutSession(now);
          let durMin = Math.round((Number(msg.durationSec) || 900) / 60);
          let finalAct: WorkoutActivityId = activity;
          let finalCustomLabel = customLabel;
          if (msg.action === 'complete' && !prev?.active) break;
          if (msg.action === 'complete' && prev) {
            finalAct = prev.activity;
            finalCustomLabel = prev.customLabel;
            if (prev.startedAt) {
              const elapsedMin = Math.max(1, Math.round((now - prev.startedAt) / 60_000));
              durMin = Math.min(Math.max(elapsedMin, 1), Math.round(prev.durationSec / 60));
            } else {
              durMin = Math.max(1, Math.round(prev.durationSec / 60));
            }
            this.setKV('workout_session', { ...prev, active: false });
          } else {
            durMin = Math.min(Math.max(durMin, 5), 180);
          }
          const logId = validToken(msg.requestId)
            ? `${memberId}:${msg.requestId}`
            : crypto.randomUUID().slice(0, 10);
          const logs = this.getWorkoutLogs();
          if (logs.some((l) => l.id === logId)) {
            this.broadcastSnapshots();
            break;
          }
          const logItem: WorkoutLogItem = {
            id: logId,
            activity: finalAct,
            customLabel: finalCustomLabel,
            durationMin: durMin,
            note: clampText(msg.note, 60) || undefined,
            authorId: sender.id,
            authorName: sender.nickname,
            authorAvatar: sender.avatar,
            cheeredBy: [],
            createdAt: now,
          };
          this.setKV('workout_logs', [logItem, ...logs].slice(0, 18));
          this.addWarmth(WARMTH_REWARDS.focus);
          accepted('workout');
          this.broadcastSnapshots();
        }
        break;
      }

      case 'workout_cheer': {
        const logs = this.getWorkoutLogs();
        const target = logs.find((l) => l.id === msg.logId);
        if (!target) break;
        const set = new Set(target.cheeredBy ?? []);
        if (typeof msg.active === 'boolean' ? !msg.active : set.has(memberId)) {
          set.delete(memberId);
        } else {
          set.add(memberId);
        }
        target.cheeredBy = Array.from(set);
        this.setKV('workout_logs', logs);
        this.broadcastSnapshots();
        break;
      }

      case 'meal_add': {
        const sender = this.getMembers().find((m) => m.id === memberId);
        if (!sender) break;
        const text = clampText(msg.text, 80);
        if (!text) break;
        const mealType: MealTypeId = VALID_MEAL_TYPES.has(msg.mealType) ? msg.mealType : 'lunch';
        const tag: MealTagId = VALID_MEAL_TAGS.has(msg.tag) ? msg.tag : 'balanced';
        const mealId = validToken(msg.requestId)
          ? `${memberId}:${msg.requestId}`
          : crypto.randomUUID().slice(0, 10);
        const logs = this.getMealLogs();
        if (logs.some((l) => l.id === mealId)) {
          this.broadcastSnapshots();
          break;
        }
        const item: MealLogItem = {
          id: mealId,
          mealType,
          tag,
          text,
          authorId: sender.id,
          authorName: sender.nickname,
          authorAvatar: sender.avatar,
          cheers: {},
          createdAt: now,
        };
        this.setKV('meal_logs', [item, ...logs].slice(0, 24));
        this.addWarmth(WARMTH_REWARDS.note);
        accepted('meal');
        this.broadcastSnapshots();
        break;
      }

      case 'meal_cheer': {
        if (!VALID_MEAL_CHEERS.has(msg.cheer)) break;
        const logs = this.getMealLogs();
        const target = logs.find((m) => m.id === msg.mealId);
        if (!target) break;
        target.cheers = { ...(target.cheers ?? {}) };
        if (typeof msg.active === 'boolean' ? !msg.active : target.cheers[memberId] === msg.cheer) {
          delete target.cheers[memberId];
        } else {
          target.cheers[memberId] = msg.cheer;
        }
        this.setKV('meal_logs', logs);
        this.broadcastSnapshots();
        break;
      }

      case 'meal_delete': {
        const logs = this.getMealLogs();
        const next = logs.filter((m) => !(m.id === msg.mealId && m.authorId === memberId));
        if (next.length !== logs.length) {
          this.setKV('meal_logs', next);
          this.broadcastSnapshots();
        }
        break;
      }

      case 'set_met_date': {
        if (msg.date === null || msg.date === '') {
          this.deleteKV('met_date');
          this.broadcastSnapshots();
          break;
        }
        if (!isValidIsoDate(msg.date)) break;
        this.setKV('met_date', msg.date);
        this.broadcastSnapshots();
        break;
      }

      case 'gift_add': {
        const title = clampText(msg.title, 60);
        if (!title) break;
        const metDate = this.getKV<string>('met_date') ?? null;
        const milestones = computeCompanionMilestones({
          createdAt: meta.createdAt,
          metDate,
          nowMs: now,
          answered36Count: this.getLove36().revealedIds.length,
        });
        if (!milestones.giftsUnlocked) break;
        const list = this.getGiftWishlist();
        if (list.length >= 40) break;
        const sender = this.getMembers().find((m) => m.id === memberId);
        const item: GiftWishItem = {
          id: crypto.randomUUID().slice(0, 10),
          ownerId: memberId,
          ownerName: sender?.nickname ?? 'Guest',
          title,
          note: clampText(msg.note, 120) || undefined,
          status: 'hidden',
          createdAt: now,
        };
        this.setKV('gift_wishlist', [item, ...list]);
        accepted('gifts');
        this.broadcastSnapshots();
        break;
      }

      case 'gift_delete': {
        const list = this.getGiftWishlist();
        const next = list.filter((g) => !(g.id === msg.giftId && g.ownerId === memberId));
        if (next.length !== list.length) {
          this.setKV('gift_wishlist', next);
          this.broadcastSnapshots();
        }
        break;
      }

      case 'gift_mark_exchanged': {
        const list = this.getGiftWishlist();
        const target = list.find((g) => g.id === msg.giftId);
        if (!target || (target.status !== 'drawn' && target.status !== 'revealed')) break;
        target.status = 'exchanged';
        target.exchangedAt = now;
        this.setKV('gift_wishlist', list);
        this.addWarmth(WARMTH_REWARDS.note);
        accepted('gifts');
        this.broadcastSnapshots();
        break;
      }

      case 'gift_draw_for_bucket': {
        const metDate = this.getKV<string>('met_date') ?? null;
        const milestones = computeCompanionMilestones({
          createdAt: meta.createdAt,
          metDate,
          nowMs: now,
          answered36Count: this.getLove36().revealedIds.length,
        });
        if (!milestones.giftsUnlocked) break;
        const bucketList = this.getBucketList();
        const bucketItem = bucketList.find((b) => b.id === msg.bucketItemId);
        if (!bucketItem || !bucketItem.done || bucketItem.drawnGiftId) break;
        const gifts = this.getGiftWishlist();
        const partnerHidden = gifts.filter((g) => g.ownerId !== memberId && g.status === 'hidden');
        if (partnerHidden.length === 0) break;
        const picked = partnerHidden[Math.floor(Math.random() * partnerHidden.length)];
        const sender = this.getMembers().find((m) => m.id === memberId);
        picked.status = 'drawn';
        picked.revealedAt = now;
        picked.drawnById = memberId;
        picked.drawnByName = sender?.nickname ?? 'Guest';
        picked.drawnReason = bucketItem.text;
        bucketItem.drawnGiftId = picked.id;
        bucketItem.drawnGiftTitle = picked.title;
        this.setKV('gift_wishlist', gifts);
        this.setKV('bucket_list', bucketList);
        this.addWarmth(WARMTH_REWARDS.prompt);
        accepted('gifts');
        this.broadcastSnapshots();
        break;
      }

      case 'gift_exchange_ready': {
        const metDate = this.getKV<string>('met_date') ?? null;
        const anniversaries = this.getAnniversaries();
        const milestones = computeCompanionMilestones({
          createdAt: meta.createdAt,
          metDate,
          nowMs: now,
          answered36Count: this.getLove36().revealedIds.length,
        });
        const hasTodayCelebration = evaluateAnniversaries(anniversaries, metDate, now).today.length > 0;
        if (!milestones.exchangeUnlocked && !hasTodayCelebration) break;
        const exchange = this.getGiftExchange();
        if (exchange.revealedAt && !exchange.exchangedAt) {
          this.broadcastSnapshots();
          break;
        }
        const baseReadyIds = exchange.exchangedAt ? [] : exchange.readyIds;
        const wantReady = typeof msg.ready === 'boolean' ? msg.ready : !baseReadyIds.includes(memberId);
        let readyIds = baseReadyIds.filter((id) => id !== memberId);
        if (wantReady) readyIds = [...readyIds, memberId];
        const occasionTitle = clampText(msg.occasionTitle, 40) || exchange.occasionTitle;

        const nextExchange: GiftExchangeState = {
          readyIds,
          occasionTitle,
          revealedAt: null,
          exchangedAt: null,
        };

        // Both members confirmed in-person gift exchange -> reveal all hidden wishlist gifts!
        if (readyIds.length >= 2) {
          const gifts = this.getGiftWishlist();
          let revealedAny = false;
          for (const g of gifts) {
            if (g.status === 'hidden') {
              g.status = 'revealed';
              g.revealedAt = now;
              revealedAny = true;
            }
          }
          if (revealedAny) {
            this.setKV('gift_wishlist', gifts);
          }
          nextExchange.revealedAt = now;
          this.addWarmth(WARMTH_REWARDS.prompt);
        }
        this.setKV('gift_exchange', nextExchange);
        accepted('gifts');
        this.broadcastSnapshots();
        break;
      }

      case 'gift_exchange_complete': {
        const exchange = this.getGiftExchange();
        if (!exchange.revealedAt) break;
        const gifts = this.getGiftWishlist();
        let changed = false;
        for (const g of gifts) {
          if (g.status === 'revealed') {
            g.status = 'exchanged';
            g.exchangedAt = now;
            changed = true;
          }
        }
        if (changed) {
          this.setKV('gift_wishlist', gifts);
        }
        this.setKV('gift_exchange', {
          ...exchange,
          exchangedAt: now,
        });
        this.addWarmth(WARMTH_REWARDS.note);
        accepted('gifts');
        this.broadcastSnapshots();
        break;
      }

      case 'gift_exchange_reset': {
        this.setKV('gift_exchange', {
          readyIds: [],
          revealedAt: null,
          exchangedAt: null,
        } satisfies GiftExchangeState);
        this.broadcastSnapshots();
        break;
      }

      case 'anniversary_add': {
        const validKinds = new Set<AnniversaryKind>(['met', 'birthday', 'valentine', 'custom']);
        const kind: AnniversaryKind = validKinds.has(msg.kind) ? msg.kind : 'custom';
        const title = clampText(msg.title, 36);
        if (!title || !isValidIsoDate(msg.date)) break;
        const list = this.getAnniversaries();
        if (list.length >= 12) break;
        const item: AnniversaryItem = {
          id: crypto.randomUUID().slice(0, 10),
          kind,
          title,
          date: msg.date,
          repeatYearly: typeof msg.repeatYearly === 'boolean' ? msg.repeatYearly : true,
          createdBy: memberId,
          createdAt: now,
        };
        this.setKV('anniversaries', [item, ...list]);
        if (kind === 'met' && !this.getKV<string>('met_date')) {
          this.setKV('met_date', msg.date);
        }
        accepted('gifts');
        this.broadcastSnapshots();
        break;
      }

      case 'anniversary_delete': {
        const list = this.getAnniversaries();
        const next = list.filter((a) => a.id !== msg.anniversaryId);
        if (next.length !== list.length) {
          this.setKV('anniversaries', next);
          this.broadcastSnapshots();
        }
        break;
      }

      case 'love36_answer': {
        const qId = Math.floor(Number(msg.questionId));
        if (!Number.isInteger(qId) || qId < 1 || qId > 36) break;
        const answer = clampText(msg.answer, 320);
        if (!answer) break;
        const state = this.getLove36();
        const metDate = this.getKV<string>('met_date') ?? null;
        const milestones = computeCompanionMilestones({
          createdAt: meta.createdAt,
          metDate,
          nowMs: now,
          answered36Count: state.revealedIds.length,
        });
        const stage: 1 | 2 | 3 = qId <= 12 ? 1 : qId <= 24 ? 2 : 3;
        if (stage > milestones.love36UnlockedStage) break;

        const qKey = String(qId);
        const byMember = { ...(state.answers[qKey] ?? {}), [memberId]: answer };
        const submitted = Array.from(new Set([...(state.submittedBy[qKey] ?? []), memberId]));
        state.answers[qKey] = byMember;
        state.submittedBy[qKey] = submitted;
        state.updatedAt = now;

        const members = this.getMembers();
        const bothAnswered =
          members.length >= 2
            ? members.every((m) => Boolean(byMember[m.id]))
            : Object.keys(byMember).length >= 2;
        if (bothAnswered && !state.revealedIds.includes(qId)) {
          state.revealedIds = [...state.revealedIds, qId].sort((a, b) => a - b);
          this.addWarmth(WARMTH_REWARDS.prompt);
        }
        this.setKV('love36', state);
        accepted('love36');
        this.broadcastSnapshots();
        break;
      }

      case 'sill_voice_listened': {
        const voiceId = clampText(msg.voiceId, 64);
        if (!voiceId) break;
        const list = this.getSillVoices();
        let changed = false;
        const next = list.map((item) => {
          if (item.id !== voiceId) return item;
          if (item.listenedBy.includes(memberId)) return item;
          changed = true;
          return { ...item, listenedBy: [...item.listenedBy, memberId] };
        });
        if (changed) {
          this.setKV('sill_voices_meta', next);
          accepted('sill_voice');
          this.broadcastSnapshots();
        }
        break;
      }

      case 'sill_photo_like': {
        const photoId = clampText(msg.photoId, 64);
        if (!photoId) break;
        const list = this.getSillPhotos();
        let changed = false;
        const next = list.map((item) => {
          if (item.id !== photoId) return item;
          const has = item.likedBy.includes(memberId);
          const want = typeof msg.active === 'boolean' ? msg.active : !has;
          if (want === has) return item;
          changed = true;
          return {
            ...item,
            likedBy: want
              ? [...item.likedBy, memberId]
              : item.likedBy.filter((id) => id !== memberId),
          };
        });
        if (changed) {
          this.setKV('sill_photos_meta', next);
          accepted('sill_photo');
          this.broadcastSnapshots();
        }
        break;
      }

      case 'daily_exchange_submit': {
        const text = clampText(msg.text, 360);
        if (!text) break;
        const author = this.getMembers().find((m) => m.id === memberId);
        if (!author) break;
        const dateKey =
          typeof msg.dateKey === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(msg.dateKey)
            ? msg.dateKey
            : getTodayKey(now);
        const moodTag =
          msg.moodTag && VALID_EXCHANGE_MOODS.has(msg.moodTag) ? msg.moodTag : undefined;
        const list = this.getDailyExchanges();
        const existing = list.find((d) => d.dateKey === dateKey);
        const resolvedPrompt =
          getDailyExchangePromptById(msg.promptId)?.id ??
          existing?.promptId ??
          getDailyExchangePrompt(dateKey, meta.roomId).id;

        const nextEntries = {
          ...(existing?.entries ?? {}),
          [memberId]: {
            authorId: author.id,
            authorName: author.nickname,
            authorAvatar: author.avatar,
            text,
            moodTag,
            submittedAt: now,
          },
        };
        const members = this.getMembers();
        const bothSubmitted =
          members.length >= 2
            ? members.every((m) => Boolean(nextEntries[m.id]?.text))
            : Object.keys(nextEntries).length >= 2;
        const justRevealed = Boolean(bothSubmitted && !existing?.revealed);
        const updatedDay: DailyExchangeDay = {
          dateKey,
          promptId: resolvedPrompt,
          revealed: Boolean(existing?.revealed || bothSubmitted),
          revealedAt: existing?.revealedAt ?? (bothSubmitted ? now : null),
          entries: nextEntries,
          reactions: existing?.reactions ?? {},
        };

        const merged = [
          updatedDay,
          ...list.filter((d) => d.dateKey !== dateKey),
        ]
          .sort((a, b) => b.dateKey.localeCompare(a.dateKey))
          .slice(0, 21);

        if (justRevealed) {
          this.addWarmth(WARMTH_REWARDS.prompt);
        }
        this.setKV('daily_exchanges', merged);
        if (justRevealed) accepted('exchange_revealed');
        accepted('daily_exchange');
        this.broadcastSnapshots();
        this.notifyPartnerPush(meta, memberId, 'daily_exchange');
        break;
      }

      case 'daily_exchange_react': {
        const dateKey = clampText(msg.dateKey, 16);
        const targetId = clampText(msg.targetMemberId, 48);
        if (!dateKey || !targetId || !VALID_REACTIONS.has(msg.reaction)) break;
        const list = this.getDailyExchanges();
        let changed = false;
        const next = list.map((day) => {
          if (day.dateKey !== dateKey || !day.revealed) return day;
          const byTarget = { ...(day.reactions ?? {}) };
          const targetMap = { ...(byTarget[targetId] ?? {}) };
          if (targetMap[memberId] === msg.reaction) {
            delete targetMap[memberId];
          } else {
            targetMap[memberId] = msg.reaction;
          }
          byTarget[targetId] = targetMap;
          changed = true;
          return { ...day, reactions: byTarget };
        });
        if (changed) {
          this.setKV('daily_exchanges', next);
          accepted('daily_exchange');
          this.broadcastSnapshots();
        }
        break;
      }
    }

    if (interacted && !meta.mBothInteracted) this.recordInteraction(memberId);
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
          | 'RATE_LIMITED'
          | 'SEAT_REQUIRED'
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

    const validSeatToken = validToken(msg.seatToken) ? msg.seatToken : null;
    if (!validSeatToken || !/^[a-z0-9]{8,48}$/i.test(memberId)) {
      return { ok: false, code: 'SEAT_REQUIRED', message: 'Verify your personal seat code' };
    }
    // Read membership after awaiting crypto so concurrent HTTP and WS joins see the same seat.
    const candidateHash = meta.passcodeHash ? await hashPasscode(clampText(msg.passcode, 4)) : null;
    const current = this.getMeta();
    if (!current) return { ok: false, code: 'BAD_REQUEST', message: 'Room unavailable' };
    meta = current;
    const existingRows = this.getMemberRowsWithCodes();
    const existingMembers = existingRows.map((x) => x.member);
    const existingMember = existingMembers.find((m) => m.id === memberId) ?? null;
    const isReturning = Boolean(existingMember);

    const mayJoin = isReturning
      ? this.verifies(memberId, validSeatToken)
      : Boolean(msg.newSeat) && !this.getKV<string>(`seat:${memberId}`);
    if (!mayJoin) {
      return { ok: false, code: 'SEAT_REQUIRED', message: 'Verify your personal seat code' };
    }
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
        const nowCheck = Date.now();
        const joinGuard = this.getKV<{ failCount: number; lockedUntil: number }>(
          'join_passcode_guard'
        ) ?? { failCount: 0, lockedUntil: 0 };
        if (joinGuard.lockedUntil > nowCheck) {
          return {
            ok: false,
            code: 'RATE_LIMITED',
            message: 'Too many failed passcode attempts — temporarily locked for 15 minutes',
          };
        }
        const provided = clampText(msg.passcode, 4);
        if (!provided) {
          return { ok: false, code: 'PASSCODE_REQUIRED', message: 'Passcode required' };
        }
        if (candidateHash !== meta.passcodeHash) {
          const nextFail = (joinGuard.failCount ?? 0) + 1;
          const locked = nextFail >= 5;
          this.setKV('join_passcode_guard', {
            failCount: locked ? 0 : nextFail,
            lockedUntil: locked ? nowCheck + 15 * 60 * 1000 : 0,
          });
          return {
            ok: false,
            code: locked ? 'RATE_LIMITED' : 'PASSCODE_INVALID',
            message: locked
              ? 'Too many failed passcode attempts — locked for 15 minutes'
              : 'Incorrect 4-digit passcode',
          };
        }
        if (joinGuard.failCount > 0 || joinGuard.lockedUntil > 0) {
          this.setKV('join_passcode_guard', { failCount: 0, lockedUntil: 0 });
        }
      }
    }

    if (meta.closed) {
      return { ok: false, code: 'ROOM_LOCKED', message: 'This nook has been gently closed' };
    }
    const now = Date.now();
    if (isReturning) {
      const elapsed = now - meta.createdAt;
      if (!meta.mNextDayReturn && isReturnInWindow(elapsed)) {
        meta.mNextDayReturn = true;
        this.setKV('meta', meta);
        this.recordFunnelHit(meta.createdAt, 'next_day_return', meta.createdVibe);
      }
      if (!meta.mDay7Return && isDay7ReturnInWindow(elapsed)) {
        meta.mDay7Return = true;
        this.setKV('meta', meta);
        this.recordFunnelHit(meta.createdAt, 'day7_return', meta.createdVibe);
      }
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
      if (!validSeatToken) {
        return { ok: false, code: 'SEAT_REQUIRED', message: 'Verify your personal seat code' };
      }
      this.issueToken(memberId, validSeatToken);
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
      if (existingMembers.length === 1 && !meta.mSecondJoined) {
        meta.mSecondJoined = true;
        this.setKV('meta', meta);
        this.recordFunnelHit(meta.createdAt, 'second_joined', meta.createdVibe);
      }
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
    const meta = this.getMeta();
    if (!meta || meta.closed) return;
    const att = ws.deserializeAttachment() as WsAttachment | null;
    if (att?.memberId) {
      // Flush any in-flight stroke owned by disconnecting user
      for (const [id, entry] of this.activeStrokes.entries()) {
        if (entry.stroke.authorId === att.memberId) {
          if (entry.board === 'pictionary') {
            if (this.canDrawOnPictionary(att.memberId)) {
              this.persistPictionaryStroke(entry.stroke);
            }
          } else {
            this.persistStroke(entry.stroke);
          }
          this.activeStrokes.delete(id);
        }
      }
      // Update last_seen_at & clear bootstrap HTTP heartbeat on disconnect so departure reflects immediately
      this.sql.exec('UPDATE members SET last_seen_at = ? WHERE id = ?', Date.now(), att.memberId);
      this.httpHeartbeats.delete(att.memberId);
      this.memberPresence.delete(att.memberId);
      this.syncHolders.delete(att.memberId);
      ws.serializeAttachment({ memberId: null } satisfies WsAttachment);
      this.stateSeq++;
      this.broadcastSnapshots();
    }
  }

  async webSocketError(ws: WebSocket): Promise<void> {
    await this.webSocketClose(ws);
  }
}

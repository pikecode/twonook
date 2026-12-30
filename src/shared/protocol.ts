export type Lang = 'zh' | 'en';

export type RelationshipVibe = 'couple' | 'besties' | 'study' | 'justus' | 'icebreaker' | 'family';

export interface VibeChangeEvent {
  id: string;
  fromVibe: RelationshipVibe;
  toVibe: RelationshipVibe;
  byId: string;
  byName: string;
  at: number;
}

export type PresenceState = 'active' | 'idle' | 'offline';

export type AvatarId = 'cat' | 'rabbit' | 'bear' | 'cloud' | 'star' | 'teacup';

export type MoodId =
  | 'rain'
  | 'slacking'
  | 'busy'
  | 'sleepy'
  | 'home'
  | 'commuting'
  | 'low_battery'
  | 'resting'
  | 'none';

export type NudgeId =
  | 'missing'
  | 'hug'
  | 'kiss'
  | 'massage'
  | 'pat'
  | 'water'
  | 'breath'
  | 'milktea'
  | 'gossip'
  | 'highfive'
  | 'coffee'
  | 'cheer'
  | 'wave'
  | 'apple';

export type SoundTrackId =
  | 'rain'
  | 'ocean'
  | 'fireplace'
  | 'stream'
  | 'bowl'
  | 'wind'
  | 'pink'
  | 'christmas'
  | 'jog_beat'
  | 'cardio_rhythm';

export type WorkoutActivityId =
  | 'walk'
  | 'run'
  | 'aerobics'
  | 'cycling'
  | 'stretch'
  | 'meditate'
  | 'custom';
export type SyncBurstEffect = 'fireworks' | 'meteors' | 'snow';
export type MealTypeId = 'breakfast' | 'lunch' | 'dinner' | 'snack';
export type MealTagId = 'healthy' | 'balanced' | 'treat';
export type MealCheerId = 'healthy_praise' | 'drink_water';

export type PromptPackId =
  | 'newyear'
  | 'christmas'
  | 'quickpick'
  | 'couple'
  | 'besties'
  | 'icebreaker'
  | 'family'
  | 'daily'
  | 'latenight'
  | 'custom';

export type DoodleTemplateId = 'blank' | 'tictactoe' | 'comic4' | 'split';

export type WindowSceneId = 'hills' | 'sunset' | 'moonlake' | 'meteors' | 'city' | 'coast';

export type FestiveThemeId = 'none' | 'christmas' | 'newyear';

export type SillPokeTarget =
  | 'lamp'
  | 'tea'
  | 'chime'
  | 'aroma'
  | 'vinyl'
  | 'tree'
  | 'apple'
  | 'echo'
  | 'chime_note';

export type ReactionId = 'heart' | 'leaf' | 'sparkle' | 'laugh';

export type FeedbackCategory = 'idea' | 'bug' | 'love' | 'report';

export type HallwayIntent = 'prompt' | 'rain' | 'doodle' | 'quiet';

export interface HallwayWindow {
  roomId: string;
  hostName: string;
  hostAvatar: AvatarId;
  intent: HallwayIntent;
  teaser: string;
  promptQuestion?: string;
  soundTrack?: SoundTrackId;
  createdAt: number;
}

export type FeatureMetricKey =
  | 'nudge'
  | 'whisper'
  | 'soundscape'
  | 'quiz'
  | 'prompt'
  | 'pictionary'
  | 'gomoku'
  | 'doodle'
  | 'capsule'
  | 'wellness'
  | 'focus'
  | 'workout'
  | 'meal'
  | 'bucket'
  | 'reconnect'
  | 'exchange_revealed'
  | 'fortune_invite'
  | 'fortune_both'
  | 'care'
  | 'sill_echo'
  | 'chime'
  | 'gifts'
  | 'love36'
  | 'sill_voice'
  | 'sill_photo'
  | 'daily_exchange';

export interface DailyFunnelRow {
  day: string;
  created: number;
  inviteOpened: number;
  secondJoined: number;
  bothInteracted: number;
  nextDayReturn: number;
  day7Return?: number;
}

export interface FeatureMetricSummary {
  feature: FeatureMetricKey;
  count: number;
}

export interface VibeMetricSummary {
  vibe: RelationshipVibe;
  created: number;
  secondJoined: number;
  nextDayReturn: number;
  day7Return: number;
  nextDayEligible: number;
  day7Eligible: number;
}

export interface FeedbackItem {
  id: string;
  category: FeedbackCategory;
  content: string;
  contact?: string;
  page?: string;
  lang?: Lang;
  device?: string;
  createdAt: number;
}

export interface VaultRoomEntry {
  roomId: string;
  partnerName?: string;
  customLabel?: string;
  vibe?: string;
  lastVisitedAt: number;
  memberId?: string;
  seatToken?: string;
  nickname?: string;
  avatar?: AvatarId;
}

export type VaultSeatStatus = 'conflict' | 'missing' | 'needs_key' | 'expired' | 'verified' | 'unchecked';

export interface VaultSyncResponse {
  credentialCount?: number;
  targetSeat?: VaultSeatStatus;
  seatStates?: Record<string, VaultSeatStatus>;
  linkedElsewhere?: string[];
  count?: number;
  ok: boolean;
  code?: string;
  alias?: string;
  rooms?: VaultRoomEntry[];
  updatedAt?: number;
  error?: string;
  errorCode?:
    | 'LOCAL_STORAGE'
    | 'VAULT_NOT_FOUND'
    | 'INVALID_CODE'
    | 'INVALID_ALIAS'
    | 'INVALID_PIN'
    | 'ALIAS_TAKEN'
    | 'ALIAS_NOT_FOUND'
    | 'PIN_INVALID'
    | 'PIN_UNCHANGED'
    | 'RATE_LIMITED';
}

export interface RoomMember {
  id: string;
  nickname: string;
  avatar: AvatarId;
  mood: MoodId;
  online: boolean;
  /** Honest 3-tier presence: 'active' (viewing nook), 'idle' (window open/backgrounded), 'offline' */
  presence?: PresenceState;
  joinedAt: number;
  lastSeenAt: number;
  /** Timestamp of last real interaction (mood tap, doodle stroke, nudge, prompt, whisper, etc.) */
  lastActiveAt?: number;
  /** Private 4-digit personal seat recovery code (populated ONLY for viewer's own member record) */
  seatCode?: string;
}

export interface SoundscapeState {
  active: boolean;
  track: SoundTrackId;
  /** Optional subtle second ambient layer (e.g. rain + fireplace crackle) */
  secondaryTrack?: SoundTrackId | null;
  startedBy: string | null;
  startedAt: number | null;
}

export interface FocusState {
  active: boolean;
  durationSec: number;
  endsAt: number | null;
  label: string;
  startedBy: string | null;
  rewarded?: boolean;
}

export interface PromptRoundState {
  roundId: string;
  packId: PromptPackId;
  promptId: string;
  customQuestion?: string;
  startedBy: string;
  createdAt: number;
  /** Member IDs that have locked in an answer (never exposes text before reveal). */
  submittedIds: string[];
  /** Member IDs currently typing. */
  typingIds: string[];
  revealed: boolean;
  revealedAt: number | null;
  answers: Record<string, string>;
  reactions: Record<string, ReactionId>;
}

export interface PromptHistoryItem {
  roundId: string;
  packId: PromptPackId;
  promptId: string;
  customQuestion?: string;
  revealedAt: number;
  answers: Record<string, string>;
  reactions: Record<string, ReactionId>;
  memberSnapshots: Record<string, { nickname: string; avatar: AvatarId }>;
}

export type DoodleBoardId = 'free' | 'pictionary';

export interface DoodlePoint {
  /** Normalized 0..1 coordinates so every screen size draws identically */
  x: number;
  y: number;
}

export interface DoodleStroke {
  id: string;
  authorId: string;
  color: string;
  width: number;
  isEraser?: boolean;
  points: DoodlePoint[];
}

export interface GomokuTrophyInfo {
  kind: 'gomoku';
  winnerId: string;
  winnerName: string;
  winnerAvatar: AvatarId;
  medalEmoji: string;
  prizeZh: string;
  prizeEn: string;
  winNumber: number;
  scoreText: string;
  board: number[];
  winningLine: number[];
}

export interface WallNote {
  id: string;
  authorId: string;
  authorName: string;
  authorAvatar: AvatarId;
  caption: string;
  template?: DoodleTemplateId;
  strokes: DoodleStroke[];
  /** Optional Gomoku victory medal & mini board snapshot pinned automatically on win */
  trophy?: GomokuTrophyInfo;
  createdAt: number;
}

export interface NudgeEvent {
  id: string;
  nudgeId: NudgeId;
  fromId: string;
  fromName: string;
  fromAvatar: AvatarId;
  createdAt: number;
}

export interface CatPetEvent {
  byId: string;
  byName: string;
  at: number;
}

export interface SillPokeEvent {
  id: string;
  target: SillPokeTarget;
  byId: string;
  byName: string;
  at: number;
  lampOn?: boolean;
  appleStage?: 'first_bite' | 'shared_done' | 'waiting_partner';
  x?: number;
  y?: number;
  note?: number;
}

export interface ChristmasAppleState {
  active: boolean;
  bittenByIds: string[];
  sentByName?: string;
  sharedCount: number;
  updatedAt: number;
}

export interface CapsuleReply {
  id: string;
  authorId: string;
  authorName: string;
  authorAvatar: AvatarId;
  /** Masked to '' server-side for non-authors until unlockAt arrives. */
  text: string;
  createdAt: number;
  unlockAt: number;
  unlocked: boolean;
}

export interface TimeCapsule {
  id: string;
  title: string;
  createdBy: string;
  createdAt: number;
  unlockAt: number;
  /** Member IDs who have sealed a letter inside (letters stay masked server-side until unlockAt). */
  sealedIds: string[];
  letters: Record<string, string>;
  unlocked: boolean;
  memberSnapshots: Record<string, { nickname: string; avatar: AvatarId }>;
  /** Chronological correspondence replies exchanged after the letter arrives. */
  replies?: CapsuleReply[];
  /** Latest correspondence timestamp (creation or latest reply) for ordering. */
  lastActivityAt?: number;
}

export interface WhisperNote {
  id: string;
  authorId: string;
  authorName: string;
  authorAvatar: AvatarId;
  text: string;
  likedBy?: string[];
  createdAt: number;
}

export interface QuizRoundState {
  roundId: string;
  quizId: string;
  /** Explicit question IDs when playing dynamic `random_mix` rounds */
  questionIds?: string[];
  startedBy: string;
  createdAt: number;
  /** Member IDs who finished all 5 picks (never leaks picks before both finish). */
  submittedIds: string[];
  answers: Record<string, string[]>;
  revealed: boolean;
  revealedAt: number | null;
}

export interface QuizHistoryItem {
  roundId: string;
  quizId: string;
  questionIds?: string[];
  revealedAt: number;
  matchCount: number;
  totalCount: number;
  answers: Record<string, string[]>;
  memberSnapshots: Record<string, { nickname: string; avatar: AvatarId }>;
}

export interface PictionaryGuess {
  id: string;
  authorId: string;
  authorName: string;
  text: string;
  correct: boolean;
  createdAt: number;
}

export interface PictionaryState {
  roundId: string;
  active: boolean;
  drawerId: string;
  wordId: string;
  /** Strictly masked server-side for the guesser until solved/revealed! */
  wordZh?: string;
  wordEn?: string;
  categoryZh: string;
  categoryEn: string;
  wordLengthZh: number;
  hintRevealed: boolean;
  firstCharZh?: string;
  firstCharEn?: string;
  solved: boolean;
  solvedBy?: string;
  solvedByName?: string;
  guesses: PictionaryGuess[];
  streakCount: number;
  createdAt: number;
}

export type GomokuResetAction = 'request' | 'accept' | 'cancel';

export interface GomokuResetProposal {
  byId: string;
  byName: string;
  swapFirst?: boolean;
  at: number;
}

export interface GomokuState {
  gameId: string;
  /** 11x11 board = 121 cells: 0 empty, 1 player1 (sage), 2 player2 (terracotta) */
  board: number[];
  player1Id: string;
  player2Id: string | null;
  turn: 1 | 2;
  lastMove: number | null;
  /** 0 ongoing, 1 player1 won, 2 player2 won, 3 draw */
  winner: 0 | 1 | 2 | 3;
  winningLine: number[];
  moveCount: number;
  scores: Record<string, number>;
  lastPrize?: {
    medalEmoji: string;
    prizeZh: string;
    prizeEn: string;
    winNumber: number;
    pinnedNoteId?: string;
  };
  /** Pending mid-game reset request awaiting partner agreement */
  resetProposal?: GomokuResetProposal | null;
  updatedAt: number;
}

export type CatAccessoryId = 'none' | 'scarf' | 'bow' | 'glasses' | 'santa';

export interface CatCompanionState {
  name: string;
  accessory: CatAccessoryId;
  treatCount: number;
  lastAction?: {
    type: 'feed' | 'pet' | 'dress' | 'rename';
    byId: string;
    byName: string;
    at: number;
  };
}

export interface DailyFortuneState {
  dateKey: string;
  drawnByIds: string[];
  invitedBy?: string;
  invitedAt?: number;
}

export interface BucketItem {
  version?: number;
  id: string;
  text: string;
  createdBy: string;
  createdByName: string;
  createdAt: number;
  done: boolean;
  doneAt?: number;
  doneByName?: string;
  memoryNote?: string;
  /** Gift blindly drawn from partner's hidden wishlist upon completing this item */
  drawnGiftId?: string;
  drawnGiftTitle?: string;
}

export type GiftWishStatus = 'hidden' | 'drawn' | 'revealed' | 'exchanged';

export interface GiftWishItem {
  id: string;
  ownerId: string;
  ownerName: string;
  /** Empty string when status === 'hidden' and viewer !== ownerId (server-masked) */
  title: string;
  note?: string;
  masked?: boolean;
  status: GiftWishStatus;
  createdAt: number;
  revealedAt?: number;
  exchangedAt?: number;
  drawnById?: string;
  drawnByName?: string;
  drawnReason?: string;
}

export type AnniversaryKind = 'met' | 'birthday' | 'valentine' | 'custom';

export interface AnniversaryItem {
  id: string;
  kind: AnniversaryKind;
  title: string;
  /** ISO date YYYY-MM-DD */
  date: string;
  repeatYearly: boolean;
  createdBy: string;
  createdAt: number;
}

export interface GiftExchangeState {
  /** Member IDs who confirmed ready to reveal & exchange gifts in person */
  readyIds: string[];
  revealedAt?: number | null;
  exchangedAt?: number | null;
  occasionTitle?: string;
}

export interface Love36State {
  /** Question IDs (1..36) where both members have answered and answers are revealed */
  revealedIds: number[];
  /** Map of String(questionId) -> memberIds who have submitted */
  submittedBy: Record<string, string[]>;
  /** Map of String(questionId) -> memberId -> answer text (partner answer masked until revealed) */
  answers: Record<string, Record<string, string>>;
  updatedAt: number;
}

export interface SyncHoldState {
  /** Member IDs currently pressing & holding the resonance orb */
  holderIds: string[];
  /** Timestamp of the most recent completed 3-second dual sync burst */
  lastBurstAt: number | null;
  /** Total shared firework / meteor / snow bursts triggered together */
  burstCount: number;
  /** Selected shared spectacle effect */
  effect?: SyncBurstEffect;
}

export interface WorkoutSessionState {
  active: boolean;
  activity: WorkoutActivityId;
  customLabel?: string;
  durationSec: number;
  startedAt: number | null;
  endsAt: number | null;
  startedBy: string | null;
  startedByName?: string;
}

export interface WorkoutLogItem {
  id: string;
  activity: WorkoutActivityId;
  customLabel?: string;
  durationMin: number;
  note?: string;
  authorId: string;
  authorName: string;
  authorAvatar: AvatarId;
  cheeredBy: string[];
  createdAt: number;
}

export interface MealLogItem {
  id: string;
  mealType: MealTypeId;
  tag: MealTagId;
  text: string;
  authorId: string;
  authorName: string;
  authorAvatar: AvatarId;
  /** Map of memberId -> cheer reaction ('healthy_praise' | 'drink_water') */
  cheers: Record<string, MealCheerId>;
  createdAt: number;
}

export interface SillVoiceMeta {
  id: string;
  authorId: string;
  authorName: string;
  authorAvatar: AvatarId;
  mimeType: string;
  durationSec: number;
  caption: string;
  createdAt: number;
  listenedBy: string[];
}

export interface SillPhotoMeta {
  id: string;
  authorId: string;
  authorName: string;
  authorAvatar: AvatarId;
  mimeType: string;
  caption: string;
  createdAt: number;
  likedBy: string[];
}

export type DailyExchangeMoodId = 'warm' | 'tired' | 'grateful' | 'miss' | 'proud';

export interface DailyExchangeEntry {
  authorId: string;
  authorName: string;
  authorAvatar: AvatarId;
  text: string;
  moodTag?: DailyExchangeMoodId;
  submittedAt: number;
  /** True when hidden by server until both partners submit for the day */
  masked?: boolean;
}

export interface DailyExchangeDay {
  dateKey: string;
  promptId: string;
  revealed: boolean;
  revealedAt: number | null;
  entries: Record<string, DailyExchangeEntry>;
  /** Keyed by targetAuthorId -> { [reactorId]: ReactionId } */
  reactions?: Record<string, Record<string, ReactionId>>;
}

export interface FogTouchEvent {
  byId: string;
  byName: string;
  active: boolean;
  x: number;
  y: number;
  at: number;
}

export interface FogStrokeEvent {
  strokeId: string;
  byId: string;
  byName: string;
  points: DoodlePoint[];
  at: number;
}

export interface PartnerRejoinInviteInfo {
  targetMemberId: string;
  targetNickname: string;
  issuedById: string;
  issuedByName: string;
  expiresAt: number;
  requireApproval?: boolean;
  pendingRequest?: {
    requestedAt: number;
    deviceHint?: string;
  } | null;
}

export interface PartnerRejoinEvent {
  id: string;
  memberId: string;
  nickname: string;
  byId: string;
  byName: string;
  at: number;
}

export interface KnockRejoinRequestInfo {
  id: string;
  note?: string;
  deviceHint?: string;
  requestedAt: number;
  expiresAt: number;
}

export interface PartnerRejoinPreviewResponse {
  ok: boolean;
  code?: string;
  roomId?: string;
  vibe?: RelationshipVibe;
  targetMemberId?: string;
  targetNickname?: string;
  targetAvatar?: AvatarId;
  issuedById?: string;
  issuedByName?: string;
  expiresAt?: number;
  requireApproval?: boolean;
}

export interface RoomSnapshot {
  roomId: string;
  vibe: RelationshipVibe;
  createdAt: number;
  rev?: string;
  revision: number;
  canReleaseSeat: boolean;
  serverNow?: number;
  hasPasscode: boolean;
  locked: boolean;
  closed?: boolean;
  closedAt?: number;
  isPublicHallway?: boolean;
  warmthPoints: number;
  members: RoomMember[];
  soundscape: SoundscapeState;
  focus: FocusState;
  promptRound: PromptRoundState | null;
  promptHistory: PromptHistoryItem[];
  /** Permanent deduplicated list of all non-custom prompt IDs ever answered in this room */
  seenPromptIds?: string[];
  doodleStrokes: DoodleStroke[];
  pictionaryStrokes?: DoodleStroke[];
  doodleTemplate?: DoodleTemplateId;
  wallNotes: WallNote[];
  /** Total saved wall notes & Gomoku trophies in SQLite (snapshot carries latest 16; older pages load on demand) */
  wallNoteTotalCount?: number;
  wallVersion?: number;
  whispers: WhisperNote[];
  timeCapsules?: TimeCapsule[];
  lampOn?: boolean;
  windowScene?: WindowSceneId;
  festiveTheme?: FestiveThemeId;
  recentNudge: NudgeEvent | null;
  recentCatPet?: CatPetEvent | null;
  recentSillPoke?: SillPokeEvent | null;
  christmasApple?: ChristmasAppleState | null;
  quizRound?: QuizRoundState | null;
  quizHistory?: QuizHistoryItem[];
  /** Permanent deduplicated list of all 5-round quiz question IDs ever answered in this room */
  seenQuizQuestionIds?: string[];
  pictionary?: PictionaryState | null;
  gomoku?: GomokuState | null;
  catCompanion?: CatCompanionState;
  dailyFortune?: DailyFortuneState;
  care?: import('./care').CareState;
  todayTogether?: { dateKey: string; seconds: number };
  bucketList?: BucketItem[];
  syncHold?: SyncHoldState;
  workoutSession?: WorkoutSessionState | null;
  workoutLogs?: WorkoutLogItem[];
  mealLogs?: MealLogItem[];
  metDate?: string | null;
  giftWishlist?: GiftWishItem[];
  anniversaries?: AnniversaryItem[];
  giftExchange?: GiftExchangeState;
  love36?: Love36State;
  /** Lightweight metadata for recent vinyl voice keepsakes (binary fetched on demand) */
  sillVoices?: SillVoiceMeta[];
  /** Lightweight metadata for recent real-world windowsill Polaroid photos (binary fetched on demand) */
  sillPhotos?: SillPhotoMeta[];
  /** Daily low-pressure honest check-in exchanges (masked server-side before both submit) */
  dailyExchanges?: DailyExchangeDay[];
  /** Recent relationship vibe transitions (e.g. graduating from Icebreaker -> Couple/Besties) */
  vibeHistory?: VibeChangeEvent[];
  /** Active 7-day one-time partner seat-return invite (non-secret metadata only) */
  partnerRejoinInvite?: PartnerRejoinInviteInfo | null;
  /** Active incoming knock request from a partner on another browser/app awaiting approval */
  pendingKnockRequest?: KnockRejoinRequestInfo | null;
  /** Most recent partner seat-return completion event for live arrival feedback */
  lastRejoinEvent?: PartnerRejoinEvent | null;
  /** Total coexisting trusted browsers/environments currently signed in for the viewer's own seat */
  coexistingDeviceCount?: number;
  /** Only in a push mutation response, for the requesting browser */
  pushSubscribed?: boolean;
}

export interface CreateRoomRequest {
  nickname: string;
  avatar: AvatarId;
  vibe: RelationshipVibe;
  passcode?: string;
  initialMode?: 'quiz' | 'pictionary';
}

export interface CreateRoomResponse {
  seatToken: string;
  roomId: string;
  memberId: string;
}

export interface RoomMetaResponse {
  exists: boolean;
  roomId: string;
  vibe?: RelationshipVibe;
  hasPasscode?: boolean;
  locked?: boolean;
  closed?: boolean;
  closedAt?: number;
  memberCount?: number;
  onlineCount?: number;
  partnerOnline?: boolean;
  /** Rich partner status (populated when viewerId is a verified member of this nook) */
  partnerSummary?: {
    nickname: string;
    avatar: AvatarId;
    mood: MoodId;
    online: boolean;
    lastSeenAt: number;
    lastActiveAt?: number;
  } | null;
  memberNames?: string[];
  memberPreviews?: {
    seatIndex: number;
    nickname: string;
    avatar: AvatarId;
    online: boolean;
    lastSeenAt?: number;
  }[];
  warmthPoints?: number;
  hasPendingPrompt?: boolean;
  /** Suspense challenge waiting for an invited partner on 1/2 rooms */
  activeChallenge?: 'quiz' | 'pictionary' | null;
  /** True when partner has locked in an answer and is waiting specifically for viewer to flip */
  promptWaitingOnMe?: boolean;
  /** True when a time capsule has unlocked or partner sealed one waiting for viewer */
  capsuleNeedsAttention?: boolean;
  lastActivityAt?: number;
  soundscapeActive?: boolean;
  soundscapeTrack?: SoundTrackId;
  latestNudge?: {
    id: string;
    nudgeId: NudgeId;
    fromId: string;
    fromName: string;
    createdAt: number;
  } | null;
  latestWhisper?: {
    id: string;
    authorId: string;
    authorName: string;
    text?: string;
    createdAt: number;
  } | null;
  latestVoice?: {
    id: string;
    authorId: string;
    authorName: string;
    durationSec: number;
    listened: boolean;
    createdAt: number;
  } | null;
  latestPhoto?: {
    id: string;
    authorId: string;
    authorName: string;
    caption?: string;
    createdAt: number;
  } | null;
}

// Client -> Server WebSocket messages
export type ClientMessage =
  | {
      type: 'join';
      seatToken?: string;
      newSeat?: boolean;
      memberId: string;
      nickname: string;
      avatar: AvatarId;
      passcode?: string;
      reclaim?: boolean;
      allowDuplicateName?: boolean;
    }
  | {
      type: 'update_profile';
      nickname: string;
      avatar: AvatarId;
    }
  | {
      type: 'set_mood';
      mood: MoodId;
    }
  | {
      type: 'send_nudge';
      nudgeId: NudgeId;
    }
  | {
      type: 'pet_cat';
    }
  | {
      type: 'poke_sill';
      target: SillPokeTarget;
      x?: number;
      y?: number;
      note?: number;
    }
  | {
      type: 'set_window_scene';
      scene: WindowSceneId;
    }
  | {
      type: 'set_festive_theme';
      festiveTheme: FestiveThemeId;
    }
  | {
      type: 'set_soundscape';
      active: boolean;
      track: SoundTrackId;
      secondaryTrack?: SoundTrackId | null;
    }
  | {
      type: 'set_focus';
      action: 'start' | 'stop' | 'complete';
      durationSec?: number;
      label?: string;
    }
  | {
      type: 'draw_prompt';
      packId: PromptPackId;
      promptId: string;
      customQuestion?: string;
    }
  | {
      type: 'prompt_typing';
      isTyping: boolean;
    }
  | {
      type: 'submit_prompt';
      roundId: string;
      answer: string;
    }
  | {
      type: 'react_prompt';
      roundId: string;
      targetMemberId: string;
      reaction: ReactionId;
    }
  | {
      type: 'stroke_start';
      board?: DoodleBoardId;
      stroke: DoodleStroke;
    }
  | {
      type: 'stroke_append';
      board?: DoodleBoardId;
      strokeId: string;
      points: DoodlePoint[];
    }
  | {
      type: 'stroke_end';
      board?: DoodleBoardId;
      strokeId: string;
    }
  | {
      type: 'stroke_commit';
      board?: DoodleBoardId;
      stroke: DoodleStroke;
    }
  | {
      type: 'doodle_undo';
      board?: DoodleBoardId;
    }
  | {
      type: 'doodle_clear';
      board?: DoodleBoardId;
    }
  | {
      type: 'set_doodle_template';
      template: DoodleTemplateId;
    }
  | {
      type: 'pin_note';
      requestId?: string;
      caption: string;
    }
  | {
      type: 'delete_note';
      noteId: string;
    }
  | {
      type: 'send_whisper';
      requestId?: string;
      text: string;
    }
  | {
      type: 'delete_whisper';
      whisperId: string;
    }
  | {
      type: 'toggle_whisper_like';
      active?: boolean;
      requestId?: string;
      whisperId: string;
    }
  | {
      type: 'create_capsule';
      requestId?: string;
      title: string;
      unlockAt: number;
      immediate?: boolean;
      letter: string;
    }
  | {
      type: 'seal_capsule';
      capsuleId: string;
      letter: string;
    }
  | {
      type: 'reply_capsule';
      requestId?: string;
      capsuleId: string;
      letter: string;
      unlockAt?: number;
      immediate?: boolean;
    }
  | {
      type: 'delete_capsule_reply';
      capsuleId: string;
      replyId: string;
    }
  | {
      type: 'delete_capsule';
      capsuleId: string;
    }
  | {
      type: 'update_room_settings';
      locked?: boolean;
      vibe?: RelationshipVibe;
      passcode?: string;
      unlistHallway?: boolean;
    }
  | {
      type: 'release_partner_seat';
    }
  | {
      type: 'close_room';
    }
  | {
      type: 'start_quiz';
      quizId: string;
    }
  | {
      type: 'submit_quiz';
      roundId: string;
      picks: string[];
    }
  | {
      type: 'pictionary_start';
      wordId?: string;
      clearCanvas?: boolean;
    }
  | {
      type: 'pictionary_guess';
      roundId: string;
      text: string;
    }
  | {
      type: 'pictionary_hint';
      roundId: string;
    }
  | {
      type: 'pictionary_stop';
      roundId?: string;
    }
  | {
      type: 'gomoku_move';
      index: number;
    }
  | {
      type: 'gomoku_reset';
      swapFirst?: boolean;
      action?: GomokuResetAction;
    }
  | {
      type: 'cat_interact';
      action: 'feed' | 'pet' | 'dress' | 'rename';
      accessory?: CatAccessoryId;
      name?: string;
    }
  | {
      type: 'draw_daily_fortune';
    }
  | { type: 'invite_daily_fortune'; requestId?: string;
    }
  | { type: 'care_action'; action: 'idea' | 'save' | 'join' | 'pause' | 'praise' | 'wish'; text?: string; requestId?: string;
    }
  | {
      type: 'sync_hold';
      holding: boolean;
      burst?: boolean;
      effect?: SyncBurstEffect;
    }
  | {
      type: 'bucket_add';
      text: string;
      requestId?: string;
    }
  | {
      type: 'bucket_toggle';
      done?: boolean;
      expectedVersion?: number;
      requestId?: string;
      itemId: string;
      memoryNote?: string;
    }
  | {
      type: 'bucket_delete';
      itemId: string;
    }
  | {
      type: 'workout_action';
      action: 'start' | 'stop' | 'complete' | 'log';
      activity?: WorkoutActivityId;
      customLabel?: string;
      durationSec?: number;
      note?: string;
      requestId?: string;
    }
  | {
      type: 'workout_cheer';
      active?: boolean;
      requestId?: string;
      logId: string;
    }
  | {
      type: 'meal_add';
      mealType: MealTypeId;
      tag: MealTagId;
      text: string;
      requestId?: string;
    }
  | {
      type: 'meal_cheer';
      active?: boolean;
      requestId?: string;
      mealId: string;
      cheer: MealCheerId;
    }
  | {
      type: 'meal_delete';
      mealId: string;
    }
  | {
      type: 'presence_state';
      state: 'active' | 'idle';
    }
  | {
      type: 'set_met_date';
      date: string | null;
    }
  | {
      type: 'gift_add';
      title: string;
      note?: string;
      requestId?: string;
    }
  | {
      type: 'gift_delete';
      giftId: string;
    }
  | {
      type: 'gift_draw_for_bucket';
      bucketItemId: string;
      requestId?: string;
    }
  | {
      type: 'gift_mark_exchanged';
      giftId: string;
    }
  | {
      type: 'gift_exchange_ready';
      ready?: boolean;
      occasionTitle?: string;
    }
  | {
      type: 'gift_exchange_complete';
    }
  | {
      type: 'gift_exchange_reset';
    }
  | {
      type: 'anniversary_add';
      kind: AnniversaryKind;
      title: string;
      date: string;
      repeatYearly?: boolean;
      requestId?: string;
    }
  | {
      type: 'anniversary_delete';
      anniversaryId: string;
    }
  | {
      type: 'love36_answer';
      questionId: number;
      answer: string;
    }
  | {
      type: 'sill_voice_listened';
      voiceId: string;
    }
  | {
      type: 'sill_photo_like';
      photoId: string;
      active?: boolean;
    }
  | {
      type: 'daily_exchange_submit';
      dateKey?: string;
      promptId?: string;
      text: string;
      moodTag?: DailyExchangeMoodId;
      requestId?: string;
    }
  | {
      type: 'daily_exchange_react';
      dateKey: string;
      targetMemberId: string;
      reaction: ReactionId;
    }
  | {
      type: 'fog_touch';
      active: boolean;
      x: number;
      y: number;
    }
  | {
      type: 'fog_stroke';
      strokeId: string;
      points: DoodlePoint[];
    }
  | {
      type: 'ping';
    };

// Server -> Client WebSocket messages
export type ServerMessage =
  | {
      type: 'snapshot';
      snapshot: RoomSnapshot;
      selfId: string;
    }
  | {
      type: 'error';
      code:
        | 'PASSCODE_REQUIRED'
        | 'PASSCODE_INVALID'
        | 'RATE_LIMITED'
        | 'SEAT_REQUIRED'
        | 'ROOM_LOCKED'
        | 'ROOM_FULL'
        | 'ROOM_NOT_FOUND'
        | 'DUPLICATE_NICKNAME'
        | 'BAD_REQUEST';
      message: string;
    }
  | {
      type: 'nudge';
      event: NudgeEvent;
      warmthPoints: number;
    }
  | {
      type: 'cat_petted';
      byId: string;
      byName: string;
      at: number;
    }
  | {
      type: 'sill_poked';
      event: SillPokeEvent;
    }
  | {
      type: 'stroke_start';
      board?: DoodleBoardId;
      stroke: DoodleStroke;
    }
  | {
      type: 'stroke_append';
      board?: DoodleBoardId;
      strokeId: string;
      points: DoodlePoint[];
    }
  | {
      type: 'stroke_end';
      board?: DoodleBoardId;
      strokeId: string;
    }
  | {
      type: 'stroke_commit';
      board?: DoodleBoardId;
      stroke: DoodleStroke;
    }
  | {
      type: 'sync_hold';
      state: SyncHoldState;
    }
  | {
      type: 'fog_touch';
      event: FogTouchEvent;
    }
  | {
      type: 'fog_stroke';
      event: FogStrokeEvent;
    }
  | {
      type: 'pong';
    };

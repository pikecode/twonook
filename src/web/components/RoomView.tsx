import { seasonFor } from '@shared/season';
import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { reloadToLatestVersion } from '@web/lib/appUpdate';
import { lazyWithRetry } from '@web/lib/lazyRetry';
import { NUDGES, t, VIBES } from '@shared/i18n';
import type {
  AvatarId,
  DoodleBoardId,
  DoodlePoint,
  DoodleStroke,
  FogStrokeEvent,
  FogTouchEvent,
  Lang,
  NudgeEvent,
  NudgeId,
  RoomSnapshot,
  SillPokeEvent,
  SoundTrackId,
  SyncBurstEffect,
} from '@shared/protocol';
import { hasCapsuleNeedingAttention } from '@shared/capsule';
import { getUnlockedStageIndex, WINDOWSILL_MILESTONES } from '@shared/windowsill';
import { computeCompanionMilestones, evaluateAnniversaries } from '@shared/milestones';
import { getTodayKey } from '@shared/dailyContent';
import { audioEngine } from '@web/lib/audioEngine';
import type { ExportedPolaroid } from '@web/lib/polaroidExport';
import {
  backupRecoveredSeat,
  loadVaultCode,
  clearRoomProfile,
  getRoomProfileStorageKey,
  loadRecentRooms,
  loadRoomProfile,
  loadRoomSeenState,
  markNudgeSeen,
  markPhotoSeen,
  markSeatReminder,
  markWallNoteSeen,
  markWhisperSeen,
  recordRecentRoom,
  removeRecentRoom,
  saveRoomProfile,
  triggerHaptic,
  updateRecentRoomLabel,
} from '@web/lib/storage';
import { roomPushSettings } from '@web/lib/webPushClient';
import { useNookSocket } from '@web/lib/useNookSocket';
import { getPwaInstallSteps, updateAppBadge, usePwaInstallGuide } from '@web/lib/pwaInstall';
import {
  BookHeart,
  Brush,
  Check,
  ChevronRight,
  Grid3x3,
  Heart,
  KeyRound,
  Home,
  Lamp,
  Moon,
  Palette,
  RefreshCw,
  Settings,
  Share2,
  Smartphone,
  Sparkles,
  Sun,
  Timer,
  Volume2,
  WifiOff,
  X,
  Zap,
} from 'lucide-react';
import type { RemoteCursorState } from './DoodleWallPanel';
import { isSession } from '@shared/personalKey';
import type { JoinIdentity } from './JoinRoomView';
import { NextActionBanner } from './NextActionBanner';
import { PageLoading } from './PageLoading';
import { ModalLoadingFallback } from './ModalLoadingFallback';
import { NookSwitcher } from './NookSwitcher';
import { QuietPresencePanel } from './QuietPresencePanel';
import { RoomBottomDock } from './RoomBottomDock';
import { RoomClosedScreen } from './RoomClosedScreen';
import { SoloConnectCard } from './SoloConnectCard';
import { SyncHoldOrb } from './SyncHoldOrb';
import { createPrivateId } from '@web/lib/storage';
import { DailyFortuneCard } from './DailyFortuneCard';
import {
  WindowsillStage,
  type ChimePulseState,
  type SillEchoRipple,
} from './WindowsillStage';

const JoinRoomView = lazyWithRetry(() =>
  import('./JoinRoomView').then((m) => ({ default: m.JoinRoomView }))
);
const SyncBurstOverlay = lazyWithRetry(() =>
  import('./SyncBurstOverlay').then((m) => ({ default: m.SyncBurstOverlay }))
);
const NudgeStageOverlay = lazyWithRetry(() =>
  import('./NudgeStageOverlay').then((m) => ({ default: m.NudgeStageOverlay }))
);

const BlindPromptPanel = lazyWithRetry(() =>
  import('./BlindPromptPanel').then((m) => ({ default: m.BlindPromptPanel }))
);
const DoodleWallPanel = lazyWithRetry(() =>
  import('./DoodleWallPanel').then((m) => ({ default: m.DoodleWallPanel }))
);
const WellnessCompanionCard = lazyWithRetry(() =>
  import('./WellnessCompanionCard').then(m => ({ default: m.WellnessCompanionCard }))
);
const CareCorner = lazyWithRetry(() => import('./CareCorner').then(m => ({ default: m.CareCorner })));
const FocusTimerCard = lazyWithRetry(() =>
  import('./FocusTimerCard').then((m) => ({ default: m.FocusTimerCard }))
);
const MemoryTimeline = lazyWithRetry(() =>
  import('./MemoryTimeline').then(m => ({ default: m.MemoryTimeline }))
);
const PolaroidGalleryWall = lazyWithRetry(() =>
  import('./PolaroidGalleryWall').then(m => ({ default: m.PolaroidGalleryWall }))
);
const BucketListCard = lazyWithRetry(() =>
  import('./BucketListCard').then((m) => ({ default: m.BucketListCard }))
);
const GiftWishlistCard = lazyWithRetry(() =>
  import('./GiftWishlistCard').then((m) => ({ default: m.GiftWishlistCard }))
);
const Love36Panel = lazyWithRetry(() =>
  import('./Love36Panel').then((m) => ({ default: m.Love36Panel }))
);
const TimeCapsuleCard = lazyWithRetry(() =>
  import('./TimeCapsuleCard').then((m) => ({ default: m.TimeCapsuleCard }))
);
const IcebreakerFlowCard = lazyWithRetry(() =>
  import('./IcebreakerFlowCard').then((m) => ({ default: m.IcebreakerFlowCard }))
);

const CatCompanionModal = lazyWithRetry(() =>
  import('./CatCompanionModal').then((m) => ({ default: m.CatCompanionModal }))
);
const SillVoiceModal = lazyWithRetry(() =>
  import('./SillVoiceModal').then((m) => ({ default: m.SillVoiceModal }))
);
const SillPhotoModal = lazyWithRetry(() =>
  import('./SillPhotoModal').then((m) => ({ default: m.SillPhotoModal }))
);
const DailyExchangeCard = lazyWithRetry(() =>
  import('./DailyExchangeCard').then((m) => ({ default: m.DailyExchangeCard }))
);

const InviteShareModal = lazyWithRetry(() =>
  import('./InviteShareModal').then((m) => ({ default: m.InviteShareModal }))
);
const ShareSiteModal = lazyWithRetry(() =>
  import('./ShareSiteModal').then((m) => ({ default: m.ShareSiteModal }))
);
const PolaroidPreviewModal = lazyWithRetry(() =>
  import('./PolaroidPreviewModal').then((m) => ({ default: m.PolaroidPreviewModal }))
);
const KeepsakesModal = lazyWithRetry(() =>
  import('./RoomModals').then((m) => ({ default: m.KeepsakesModal }))
);
const SettingsModal = lazyWithRetry(() =>
  import('./RoomModals').then((m) => ({ default: m.SettingsModal }))
);
const NookVaultModal = lazyWithRetry(() =>
  import('./NookVaultModal').then((m) => ({ default: m.NookVaultModal }))
);

type ActiveTab = 'home' | 'play' | 'routine' | 'memories';
type PlayActivity = 'quiz' | 'single' | 'love36' | 'pictionary' | 'gomoku' | 'free';

interface ActiveRipple {
  id: string;
  nudgeId: NudgeId;
  color: string;
  message: string;
}

interface RoomViewProps {
  roomId: string;
  initialGoMode?: 'quiz' | 'pictionary' | null;
  lang: Lang;
  isDark: boolean;
  onToggleLang: () => void;
  onToggleTheme: () => void;
  onBackHome: () => void;
  onSwitchRoom: (roomId: string) => void;
}

function extractRejoinToken(): string | null {
  if (typeof window === 'undefined') return null;
  const fromHash = new URLSearchParams(window.location.hash.slice(1)).get('rejoin');
  const fromSearch = new URLSearchParams(window.location.search).get('rejoin');
  const raw = (fromHash || fromSearch || '').trim();
  return /^[a-f0-9]{24,64}$/i.test(raw) ? raw : null;
}

function extractCarryToken(): string | null {
  if (typeof window === 'undefined') return null;
  const fromHash = new URLSearchParams(window.location.hash.slice(1)).get('carry');
  const fromSearch = new URLSearchParams(window.location.search).get('carry');
  const raw = (fromHash || fromSearch || '').trim();
  return /^[a-f0-9]{24,64}$/i.test(raw) ? raw : null;
}

function resolveInitialIdentity(roomId: string) {
  if (new URLSearchParams(location.search).has('reclaim') || location.hash.startsWith('#reclaim=')) return null;
  return loadRoomProfile(roomId);
}

async function confirmRoomClosure(base: string, memberId: string, seatToken: string) {
  // A lost response may follow a committed close. Reconcile once without replaying it.
  for (const checkOnly of [false, true]) {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), checkOnly ? 5000 : 10000);
    try {
      const response = await fetch(checkOnly ? base : base + '/action', {
        method: checkOnly ? 'GET' : 'POST',
        cache: 'no-store',
        signal: controller.signal,
        headers: checkOnly ? {} : { 'Content-Type': 'application/json', 'X-Seat-Token': seatToken },
        body: checkOnly ? undefined : JSON.stringify({ memberId, message: { type: 'close_room' } }),
      });
      if (!response.ok) continue;
      const data = await response.json();
      if (checkOnly ? data.exists === true && data.closed === true
                    : data.ok === true && data.snapshot?.closed === true) return true;
    } catch {
      // Retain this profile unless either request confirms closure.
    } finally {
      window.clearTimeout(timeout);
    }
  }
  return false;
}

export function RoomView({
  roomId,
  initialGoMode = null,
  lang,
  isDark,
  onToggleLang,
  onToggleTheme,
  onBackHome,
  onSwitchRoom,
}: RoomViewProps) {
  const [identity, setIdentity] = useState<JoinIdentity | null>(() => resolveInitialIdentity(roomId));
  const [pendingRejoinToken, setPendingRejoinToken] = useState<string | null>(() => extractRejoinToken());
  const [pendingCarryToken, setPendingCarryToken] = useState<string | null>(() => extractCarryToken());

  const [activeTab, setActiveTab] = useState<ActiveTab>(() =>
    initialGoMode === 'quiz' || initialGoMode === 'pictionary' ? 'play' : 'home'
  );
  const [visitedTabs, setVisitedTabs] = useState<Set<ActiveTab>>(
    () => new Set([initialGoMode === 'quiz' || initialGoMode === 'pictionary' ? 'play' : 'home'])
  );
  const [playActivity, setPlayActivity] = useState<PlayActivity>(() =>
    initialGoMode === 'pictionary' ? 'pictionary' : 'quiz'
  );
  const [visitedPromptGroup, setVisitedPromptGroup] = useState<boolean>(
    () => initialGoMode === 'quiz'
  );
  const [visitedDoodleGroup, setVisitedDoodleGroup] = useState<boolean>(
    () => initialGoMode === 'pictionary'
  );
  const [visitedLove36, setVisitedLove36] = useState<boolean>(false);
  const [showCatModal, setShowCatModal] = useState(false);
  const [showVoiceModal, setShowVoiceModal] = useState(false);
  const [showPhotoModal, setShowPhotoModal] = useState(false);
  const [fogStrokes, setFogStrokes] = useState<FogStrokeEvent[]>([]);
  const [remoteFogTouch, setRemoteFogTouch] = useState<FogTouchEvent | null>(null);
  const [syncBurstState, setSyncBurstState] = useState<{
    count: number;
    effect: SyncBurstEffect;
    preview?: boolean;
  } | null>(null);
  const [justJoinedFromInvite, setJustJoinedFromInvite] = useState(false);
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [showKeepsakes, setShowKeepsakes] = useState(false);
  const [reminderFor, setReminderFor] = useState<string | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [inviteInitialTab, setInviteInitialTab] = useState<'text' | 'card' | undefined>(undefined);
  const [showShareSite, setShowShareSite] = useState(false);
  const [showVaultModal, setShowVaultModal] = useState(false);
  const [fortuneForcedOpen, setFortuneForcedOpen] = useState(0);
  const [isDesktop, setIsDesktop] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.matchMedia('(min-width: 1024px)').matches : false
  );
  const [manualSeatCode] = useState(() => location.hash === '#reclaim=verify' || new URLSearchParams(location.search).has('reclaim'));
  const [autoOpenReclaim, setAutoOpenReclaim] = useState(() =>
    new URLSearchParams(location.search).has('reclaim') || location.hash.startsWith('#reclaim=') ||
      (!identity && !!loadVaultCode() && loadRecentRooms().some(r => r.roomId === roomId))
  );
  const [settingsTab, setSettingsTab] = useState<'me' | 'nook'>('me');
  const [showInviteFallback, setShowInviteFallback] = useState(false);
  const [polaroidPreview, setPolaroidPreview] = useState<ExportedPolaroid | null>(null);
  const [ripples, setRipples] = useState<ActiveRipple[]>([]);
  const [unlockToast, setUnlockToast] = useState<string | null>(null);
  const [returnStatus, setReturnStatus] = useState<'returned' | 'saving' | 'saved' | 'failed' | null>(null);
  const [backupAttempt, setBackupAttempt] = useState(0);
  const [arrivalToast, setArrivalToast] = useState<string | null>(null);
  const [focusToast, setFocusToast] = useState<string | null>(null);
  const [hasUnseenLiveWhisper, setHasUnseenLiveWhisper] = useState(false);
  const [hasUnseenWallNote, setHasUnseenWallNote] = useState(false);
  const [connectTimedOut, setConnectTimedOut] = useState(false);
  const pwaInstall = usePwaInstallGuide();
  const [showPwaSteps, setShowPwaSteps] = useState(false);
  const attentionCountRef = useRef(0);
  const [customLabel, setCustomLabel] = useState<string>(
    () => loadRecentRooms().find((r) => r.roomId === roomId.toLowerCase())?.customLabel ?? ''
  );
  const [catWiggling, setCatWiggling] = useState(false);
  const [catBubbleText, setCatBubbleText] = useState<string | null>(null);
  const [remoteCursor, setRemoteCursor] = useState<RemoteCursorState | null>(null);
  const [partnerLocalActiveAt, setPartnerLocalActiveAt] = useState<number | null>(null);
  const [serverClockOffset, setServerClockOffset] = useState(0);

  const [localVolume, setLocalVolume] = useState<number>(() => {
    try {
      const saved = Number(localStorage.getItem('twonook:sound-vol:v1'));
      if (Number.isFinite(saved) && saved >= 0.05 && saved <= 1) return saved;
    } catch {
      // ignore
    }
    return 0.45;
  });
  // Opt-in local listening: never auto-play sound when entering or when partner starts audio!
  const [localListening, setLocalListening] = useState(false);
  const [localMuted, setLocalMuted] = useState(false);
  const [needsAudioTap, setNeedsAudioTap] = useState(false);

  const prevRevealedRoundRef = useRef<string | null>(null);
  const prevQuizRevealedRef = useRef<string | null>(null);
  const prevPictionarySolvedRef = useRef<string | null>(null);
  const prevGomokuWinKeyRef = useRef<string | null>(null);
  const prevCatActionAtRef = useRef<number | null>(null);
  const prevSyncBurstAtRef = useRef<number | null | undefined>(undefined);
  const autoRoutedChallengeRef = useRef(false);
  const prevStageRef = useRef<number | null>(null);
  const prevPartnerPresentRef = useRef<boolean | null>(null);
  const prevPartnerOnlineRef = useRef<boolean | null>(null);
  const replayedMissedNudgeRef = useRef(false);
  const missedReplayTimerRef = useRef<number | null>(null);
  const prevLatestWhisperIdRef = useRef<string | null | undefined>(undefined);
  const prevLatestWallNoteIdRef = useRef<string | null | undefined>(undefined);
  const prevLatestVibeChangeIdRef = useRef<string | null | undefined>(undefined);
  const prevLastRejoinIdRef = useRef<string | null | undefined>(undefined);
  const prevPendingRejoinAtRef = useRef<number | null>(null);
  const [rejoinDeciding, setRejoinDeciding] = useState<'approve' | 'reject' | null>(null);
  const prevPendingKnockIdRef = useRef<string | null>(null);
  const [knockDeciding, setKnockDeciding] = useState<'approve' | 'reject' | null>(null);
  const seenWhisperBaselineRef = useRef<number>(loadRoomSeenState(roomId).lastWhisperAt ?? 0);
  const seenWallNoteBaselineRef = useRef<number>(loadRoomSeenState(roomId).lastWallNoteAt ?? 0);
  const [seenPhotoBaseline, setSeenPhotoBaseline] = useState<number>(
    () => loadRoomSeenState(roomId).lastPhotoAt ?? 0
  );
  const activeTabRef = useRef<ActiveTab>('home');
  const remoteCursorTimerRef = useRef<number | null>(null);
  const remoteStrokeAuthorRef = useRef<Map<string, { name: string; color: string; board: DoodleBoardId }>>(
    new Map()
  );
  const membersRef = useRef<{ id: string; nickname: string }[]>([]);
  const selfIdRef = useRef<string | null>(identity?.memberId ?? null);
  const recoveryBookRef = useRef<string | null>(null);
  const lastVisitRef = useRef<string | null>(null);
  const lastSavedProfileKeyRef = useRef<string | null>(null);
  const serverClockOffsetRef = useRef(0);
  const localEchoRef = useRef<{
    catPetAt: number;
    nudgeId: NudgeId | null;
    nudgeAt: number;
    sillTarget: SillPokeEvent['target'] | null;
    sillNote?: number;
    sillAt: number;
  }>({ catPetAt: 0, nudgeId: null, nudgeAt: 0, sillTarget: null, sillAt: 0 });
  const [echoRipples, setEchoRipples] = useState<SillEchoRipple[]>([]);
  const [chimePulse, setChimePulse] = useState<ChimePulseState | null>(null);
  const [paperBoatDismissed, setPaperBoatDismissed] = useState(false);
  const chimePulseTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (
      params.has('reclaim') ||
      params.has('rejoin') ||
      params.has('carry') ||
      location.hash.startsWith('#reclaim=') ||
      location.hash.startsWith('#rejoin=') ||
      location.hash.startsWith('#carry=')
    ) {
      window.history.replaceState({}, '', window.location.pathname);
    }
    const onHashChange = () => {
      const nextToken = extractRejoinToken();
      if (nextToken) {
        setPendingRejoinToken(nextToken);
        window.history.replaceState({}, '', window.location.pathname);
      }
      const nextCarry = extractCarryToken();
      if (nextCarry) {
        setPendingCarryToken(nextCarry);
        window.history.replaceState({}, '', window.location.pathname);
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, [roomId]);

  // Keep all tabs of the same room in the same browser locked to the same seat.
  // If another tab switches seats (e.g. 77 -> peak), this tab immediately follows
  // instead of staying a ghost connection for the old seat or reverting localStorage.
  useEffect(() => {
    const targetKey = getRoomProfileStorageKey(roomId);
    const onStorage = (e: StorageEvent) => {
      if (e.key !== targetKey) return;
      if (!e.newValue) {
        lastSavedProfileKeyRef.current = null;
        setIdentity(null);
        return;
      }
      try {
        const parsed = JSON.parse(e.newValue) as {
          memberId?: string;
          seatToken?: string;
          nickname?: string;
          avatar?: AvatarId;
        };
        if (parsed?.memberId && parsed?.nickname) {
          const nextAvatar = parsed.avatar ?? 'cat';
          lastSavedProfileKeyRef.current = `${parsed.memberId}:${parsed.nickname}:${nextAvatar}`;
          setIdentity((prev) =>
            prev?.memberId === parsed.memberId && prev?.seatToken === parsed.seatToken
              ? prev
              : {
                  memberId: parsed.memberId!,
                  seatToken: parsed.seatToken,
                  nickname: parsed.nickname!,
                  avatar: nextAvatar,
                  reclaim: true,
                }
          );
        }
      } catch {
        // ignore malformed storage value
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [roomId]);

  useEffect(() => {
    const unlock = () => {
      audioEngine.unlock();
    };
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('touchstart', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });
    const unsubAudio = audioEngine.onStateChange((running) => {
      if (running) setNeedsAudioTap(false);
    });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('touchstart', unlock);
      window.removeEventListener('keydown', unlock);
      unsubAudio();
    };
  }, []);

  useEffect(() => {
    activeTabRef.current = activeTab;
  }, [activeTab]);

  const handleIncomingNudge = useCallback(
    (event: NudgeEvent, isLocalOptimistic = false) => {
      const isSelf = event.fromId === selfIdRef.current;
      if (isSelf && !isLocalOptimistic) {
        const echo = localEchoRef.current;
        if (echo.nudgeId === event.nudgeId && Date.now() - echo.nudgeAt < 6000) {
          markNudgeSeen(roomId, event.id);
          return;
        }
      }
      const meta = NUDGES.find((n) => n.id === event.nudgeId);
      if (!meta) return;
      if (!isLocalOptimistic) markNudgeSeen(roomId, event.id);
      triggerHaptic([16, 40, 16]);
      audioEngine.playGentleChime('nudge');

      if (!isSelf) {
        setPartnerLocalActiveAt(Date.now() + serverClockOffsetRef.current);
      }
      const message = isSelf
        ? lang === 'zh'
          ? `你轻轻碰了碰角落：${meta.zh}`
          : `Sent a soft ripple: ${meta.en.toLowerCase()}`
        : lang === 'zh'
        ? meta.toastZh(event.fromName)
        : meta.toastEn(event.fromName);

      const ripple: ActiveRipple = {
        id: `${event.id}-${Date.now()}`,
        nudgeId: event.nudgeId,
        color: meta.color,
        message,
      };
      setRipples((prev) => [...prev.slice(-1), ripple]);
      window.setTimeout(() => {
        setRipples((prev) => prev.filter((r) => r.id !== ripple.id));
      }, 3600);
    },
    [lang, roomId]
  );

  const handleCatPetted = useCallback(
    (info: { byId: string; byName: string }, isLocalOptimistic = false) => {
      const isSelf = info.byId === selfIdRef.current;
      if (isSelf && !isLocalOptimistic && Date.now() - localEchoRef.current.catPetAt < 6000) {
        return;
      }
      setCatWiggling(true);
      if (!isSelf) {
        setPartnerLocalActiveAt(Date.now() + serverClockOffsetRef.current);
      }
      setCatBubbleText(
        isSelf
          ? lang === 'zh'
            ? '小猫舒服地呼噜起来~'
            : 'The cat purrs softly~'
          : lang === 'zh'
          ? `${info.byName} 顺手撸了撸打盹小猫 · 呼噜~`
          : `${info.byName} petted the cat · purr~`
      );
      audioEngine.playGentleChime('purr');
      triggerHaptic(12);
      window.setTimeout(() => setCatWiggling(false), 1400);
      window.setTimeout(() => setCatBubbleText(null), 3200);
    },
    [lang]
  );

  const handleSillPoked = useCallback(
    (event: SillPokeEvent, isLocalOptimistic = false) => {
      const isSelf = event.byId === selfIdRef.current;
      if (isSelf && !isLocalOptimistic) {
        const echo = localEchoRef.current;
        if (
          echo.sillTarget === event.target &&
          Date.now() - echo.sillAt < 6000 &&
          (event.target !== 'echo' && event.target !== 'chime_note'
            ? true
            : echo.sillNote === event.note)
        ) {
          return;
        }
      }
      if (!isSelf) {
        setPartnerLocalActiveAt(Date.now() + serverClockOffsetRef.current);
      }

      if (event.target === 'echo') {
        audioEngine.playPentatonicNote(event.note ?? 2, 'echo');
        if (!isSelf) triggerHaptic(8);
        const ripple: SillEchoRipple = {
          id: `${event.id}-${Date.now()}`,
          x: typeof event.x === 'number' ? event.x : 0.5,
          y: typeof event.y === 'number' ? event.y : 0.36,
          isSelf,
          byName: event.byName,
        };
        setEchoRipples((prev) => [...prev.slice(-7), ripple]);
        window.setTimeout(() => {
          setEchoRipples((prev) => prev.filter((r) => r.id !== ripple.id));
        }, 1650);
        if (!isSelf) {
          setCatBubbleText((prev) =>
            prev ??
            t(lang, `${event.byName} 在窗外点起了一圈星光 ✨`, `${event.byName} sent a starlight echo ✨`)
          );
          window.setTimeout(() => setCatBubbleText(null), 2600);
        }
        return;
      }

      if (event.target === 'chime_note') {
        const note = typeof event.note === 'number' ? event.note : 0;
        audioEngine.playPentatonicNote(note, 'chime');
        if (!isSelf) triggerHaptic(8);
        setChimePulse({ note, isSelf, at: Date.now() });
        if (chimePulseTimerRef.current) window.clearTimeout(chimePulseTimerRef.current);
        chimePulseTimerRef.current = window.setTimeout(() => setChimePulse(null), 540);
        if (!isSelf) {
          setCatBubbleText((prev) =>
            prev ??
            t(lang, `${event.byName} 轻敲了窗台五声风铃 🎐`, `${event.byName} chimed a note on the sill 🎐`)
          );
          window.setTimeout(() => setCatBubbleText(null), 2400);
        }
        return;
      }

      triggerHaptic(12);
      let bubble = '';
      if (event.target === 'lamp') {
        audioEngine.playGentleChime('lamp');
        bubble = event.lampOn
          ? isSelf
            ? t(lang, '点亮了窗台的暖黄小台灯', 'Switched on the warm table lamp')
            : t(lang, `${event.byName} 点亮了窗台小台灯`, `${event.byName} turned on the lamp`)
          : isSelf
          ? t(lang, '轻轻关上了窗台小台灯', 'Dimmed the table lamp')
          : t(lang, `${event.byName} 关上了窗台小台灯`, `${event.byName} turned off the lamp`);
      } else if (event.target === 'chime') {
        audioEngine.playGentleChime('windchime');
        bubble = isSelf
          ? t(lang, '微风拂过玻璃风铃 · 叮铃~', 'Glass wind chime rings softly~')
          : t(lang, `${event.byName} 轻碰了玻璃风铃 · 叮铃~`, `${event.byName} rang the wind chime~`);
      } else if (event.target === 'tea') {
        audioEngine.playGentleChime('nudge');
        bubble = isSelf
          ? t(lang, '续上了一杯热茶 · 暖暖的~', 'Poured a fresh warm cup of tea~')
          : t(lang, `${event.byName} 给你续了一杯热茶 ☕`, `${event.byName} poured you a warm cup of tea ☕`);
      } else if (event.target === 'vinyl') {
        audioEngine.playGentleChime('vinyl');
        bubble = isSelf
          ? t(lang, '轻放黑胶唱针 · 暖音流淌~', 'Needle dropped on the mini vinyl~')
          : t(lang, `${event.byName} 转起了窗台黑胶唱片 ♪`, `${event.byName} spun the mini vinyl ♪`);
      } else if (event.target === 'tree') {
        audioEngine.playGentleChime('jingle');
        bubble = isSelf
          ? t(lang, '点亮了窗台小圣诞树 · 叮叮当~ 🎄', 'Sparkled the Christmas tree · jingle~ 🎄')
          : t(lang, `${event.byName} 轻点了窗台小圣诞树 · 圣诞快乐 🎄`, `${event.byName} sparkled the Christmas tree 🎄`);
      } else if (event.target === 'apple') {
        if (event.appleStage === 'shared_done') {
          audioEngine.playGentleChime('reveal');
          triggerHaptic([18, 36, 24]);
          bubble = t(
            lang,
            '🍎 两人一起分吃完了这颗平安果，祝你们平平安安！',
            '🍎 Finished sharing the Peace Apple together — peace & warmth!'
          );
        } else if (event.appleStage === 'waiting_partner') {
          if (!isSelf) return;
          bubble = t(lang, '🍎 你咬过啦，把另一半甜留给 TA 吧~', '🍎 Saving the second half for your +1~');
        } else {
          audioEngine.playGentleChime('nudge');
          triggerHaptic(14);
          bubble = isSelf
            ? t(lang, '咬了一口甜脆平安果，留另一半给 TA 🍎', 'Took a sweet first bite — saving half for +1 🍎')
            : t(
                lang,
                `${event.byName} 咬了一口平安果，把另一半留给了你 🍎（点窗台苹果一起吃掉）`,
                `${event.byName} took a bite of the Peace Apple and saved half for you 🍎 (tap it on the sill!)`
              );
        }
      } else {
        audioEngine.playGentleChime('nudge');
        bubble = isSelf
          ? t(lang, '雪松与白茶的淡淡香气散开了~', 'Cedar & white tea aroma drifts gently~')
          : t(lang, `${event.byName} 点旺了窗台小香薰 · 暖香~`, `${event.byName} warmed the amber candle~`);
      }
      setCatBubbleText(bubble);
      window.setTimeout(() => setCatBubbleText(null), 3400);
    },
    [lang]
  );

  const bumpRemoteCursorTimer = useCallback(() => {
    if (remoteCursorTimerRef.current) window.clearTimeout(remoteCursorTimerRef.current);
    remoteCursorTimerRef.current = window.setTimeout(() => {
      setRemoteCursor(null);
    }, 1500);
  }, []);

  const handleRemoteStrokeStart = useCallback(
    (stroke: DoodleStroke, board: DoodleBoardId) => {
      setPartnerLocalActiveAt(Date.now() + serverClockOffsetRef.current);
      const author = membersRef.current.find((m) => m.id === stroke.authorId);
      const name = author?.nickname ?? 'TA';
      const cursorColor = stroke.isEraser ? '#6A655C' : stroke.color || '#9D5536';
      remoteStrokeAuthorRef.current.set(stroke.id, { name, color: cursorColor, board });
      const pt = stroke.points[stroke.points.length - 1];
      if (pt) {
        setRemoteCursor({ x: pt.x, y: pt.y, authorName: name, color: cursorColor, board });
        bumpRemoteCursorTimer();
      }
    },
    [bumpRemoteCursorTimer]
  );

  const handleRemoteStrokeAppend = useCallback(
    (strokeId: string, points: DoodlePoint[], board: DoodleBoardId) => {
      setPartnerLocalActiveAt(Date.now() + serverClockOffsetRef.current);
      const pt = points[points.length - 1];
      if (!pt) return;
      const meta = remoteStrokeAuthorRef.current.get(strokeId);
      setRemoteCursor((prev) => ({
        x: pt.x,
        y: pt.y,
        authorName: meta?.name ?? prev?.authorName ?? 'TA',
        color: meta?.color ?? prev?.color ?? '#9D5536',
        board: meta?.board ?? board,
      }));
      bumpRemoteCursorTimer();
    },
    [bumpRemoteCursorTimer]
  );

  const handleRemoteStrokeEnd = useCallback((strokeId: string) => {
    remoteStrokeAuthorRef.current.delete(strokeId);
    if (remoteCursorTimerRef.current) window.clearTimeout(remoteCursorTimerRef.current);
    remoteCursorTimerRef.current = window.setTimeout(() => {
      setRemoteCursor(null);
    }, 350);
  }, []);

  const handleSeatTokenIssued = useCallback(
    (memberId: string, seatToken: string) => {
      setIdentity((prev) =>
        prev && prev.memberId === memberId && !prev.seatToken
          ? { ...prev, seatToken }
          : prev
      );
      const existing = loadRoomProfile(roomId);
      if (existing && existing.memberId === memberId && !existing.seatToken) {
        saveRoomProfile(
          roomId,
          { ...existing, seatToken },
          { syncGlobal: false }
        );
      }
    },
    [roomId]
  );

  const appendFogStrokeLocal = useCallback((incoming: FogStrokeEvent) => {
    const cutoff = Date.now() - 23_000;
    setFogStrokes((prev) => {
      const fresh = prev.filter((s) => s.at >= cutoff);
      const idx = fresh.findIndex((s) => s.strokeId === incoming.strokeId);
      if (idx >= 0) {
        const merged = {
          ...fresh[idx],
          points: [...fresh[idx].points, ...incoming.points].slice(-80),
          at: incoming.at,
        };
        const copy = [...fresh];
        copy[idx] = merged;
        return copy;
      }
      return [...fresh, incoming].slice(-32);
    });
  }, []);

  const handleIncomingFogTouch = useCallback((event: FogTouchEvent) => {
    setPartnerLocalActiveAt(Date.now() + serverClockOffsetRef.current);
    setRemoteFogTouch(event);
  }, []);

  const handleIncomingFogStroke = useCallback(
    (event: FogStrokeEvent) => {
      setPartnerLocalActiveAt(Date.now() + serverClockOffsetRef.current);
      appendFogStrokeLocal(event);
    },
    [appendFogStrokeLocal]
  );

  const handleFogFingersMeet = useCallback(() => {
    audioEngine.playGentleChime('windchime');
    setCatBubbleText(
      t(lang, '✨ 你们的指尖隔着雾蒙蒙的玻璃轻轻碰在一起了', '✨ Your fingertips met across the fogged glass')
    );
    window.setTimeout(() => setCatBubbleText(null), 3200);
  }, [lang]);

  const {
    status,
    snapshot,
    selfId,
    error,
    actionError,
    retryLastAction,
    clearActionError,
    applyExternalSnapshot,
    send,
  } = useNookSocket({
    roomId,
    identity,
    onNudge: handleIncomingNudge,
    onCatPetted: handleCatPetted,
    onSillPoked: handleSillPoked,
    onRemoteStrokeStart: handleRemoteStrokeStart,
    onRemoteStrokeAppend: handleRemoteStrokeAppend,
    onRemoteStrokeEnd: handleRemoteStrokeEnd,
    onFogTouch: handleIncomingFogTouch,
    onFogStroke: handleIncomingFogStroke,
    onSeatTokenIssued: handleSeatTokenIssued,
  });

  const seated = snapshot?.members.find(member => member.id === selfId);
  const readyForReminder = Boolean(copiedInvite || seated?.lastActiveAt);
  useEffect(() => {
    if (!selfId || !seated?.seatCode || isSession(loadVaultCode())) return;
    if ((showSettings && settingsTab === 'me') || identity?.reclaim) {
      markSeatReminder(roomId, selfId, false);
      setReminderFor(null);
      return;
    }
    const seen = loadRoomSeenState(roomId).seatReminder;
    if (seen?.memberId === selfId && (!seen.remindAfter || seen.remindAfter > Date.now())) return;
    // Let the invitation and first interaction come first. Never open a modal automatically.
    const timer = window.setTimeout(() => setReminderFor(selfId), readyForReminder ? 0 : 20_000);
    return () => window.clearTimeout(timer);
  }, [roomId, selfId, seated?.seatCode, readyForReminder, showSettings, settingsTab, identity?.reclaim]);

  useEffect(() => {
    if (selfId) selfIdRef.current = selfId;
  }, [selfId]);

  useEffect(() => {
    if (snapshot) {
      setConnectTimedOut(false);
      membersRef.current = snapshot.members.map((m) => ({ id: m.id, nickname: m.nickname }));
      if (snapshot.serverNow) {
        const offset = snapshot.serverNow - Date.now();
        serverClockOffsetRef.current = offset;
        setServerClockOffset(offset);
      }
      return;
    }
    if (!identity) return;
    const timer = window.setTimeout(() => setConnectTimedOut(true), 6000);
    return () => window.clearTimeout(timer);
  }, [snapshot, identity]);

  useEffect(() => {
    if (!snapshot || snapshot.closed || !selfId || !identity?.seatToken || selfId !== identity.memberId) return;
    const self = snapshot.members.find((m) => m.id === selfId);
    const partner = snapshot.members.find((m) => m.id !== selfId);
    if (self) {
      const profileKey = `${self.id}:${self.nickname}:${self.avatar}`;
      if (lastSavedProfileKeyRef.current !== profileKey) {
        lastSavedProfileKeyRef.current = profileKey;
        saveRoomProfile(roomId, {
          memberId: self.id,
          seatToken: identity?.seatToken,
          nickname: self.nickname,
          avatar: self.avatar,
        }, { syncGlobal: !identity.reclaim });
      }
    }
    const visit = JSON.stringify([roomId, selfId, partner?.nickname, snapshot.vibe]);
    if (lastVisitRef.current !== visit) {
      lastVisitRef.current = visit;
      recordRecentRoom(roomId, { partnerName: partner?.nickname, vibe: snapshot.vibe });
    }
  }, [roomId, snapshot?.members, snapshot?.vibe, selfId, identity?.memberId, identity?.seatToken, identity?.reclaim]);

  // Only report success after a server snapshot confirms the seat and the profile has been saved.
  useEffect(() => {
    if (!identity?.recovery || !identity.seatToken || seated?.id !== identity.memberId) return;
    const code = recoveryBookRef.current;
    if (!code) {
      setReturnStatus('returned');
      return;
    }
    let active = true;
    setReturnStatus('saving');
    void backupRecoveredSeat(code, roomId, identity.memberId, identity.seatToken)
      .catch(() => false)
      .then((ok) => { if (active) setReturnStatus(ok ? 'saved' : 'failed'); });
    return () => { active = false; };
  }, [identity, seated?.id, roomId, backupAttempt]);

  useEffect(() => {
    if (returnStatus !== 'returned' && returnStatus !== 'saved') return;
    const timer = window.setTimeout(() => setReturnStatus(null), 5500);
    return () => window.clearTimeout(timer);
  }, [returnStatus]);

  useEffect(() => {
    const restoreTitle = () => {
      if (!document.hidden) {
        document.title =
          lang === 'zh' ? 'TwoNook · 两个人的安静角落' : 'TwoNook · A quiet nook for two';
      }
    };
    document.addEventListener('visibilitychange', restoreTitle);
    return () => document.removeEventListener('visibilitychange', restoreTitle);
  }, [lang]);

  useEffect(() => {
    if (!snapshot || !selfId) return;
    const partner = snapshot.members.find((m) => m.id !== selfId);
    const partnerExists = Boolean(partner);
    const partnerOnline = Boolean(partner?.online);

    if (prevPartnerPresentRef.current === null) {
      prevPartnerPresentRef.current = partnerExists;
      prevPartnerOnlineRef.current = partnerOnline;
      return;
    }

    if (!prevPartnerPresentRef.current && partnerExists && partner) {
      audioEngine.playGentleChime('reveal');
      triggerHaptic([20, 40, 20, 40, 30]);
      const msg =
        lang === 'zh'
          ? `${partner.nickname} 接受了邀请，推门走进了角落！`
          : `${partner.nickname} accepted your invite and stepped in!`;
      setArrivalToast(msg);
      if (document.hidden) {
        document.title = `✨ ${msg} · TwoNook`;
      }
      window.setTimeout(() => setArrivalToast(null), 5000);
    } else if (prevPartnerOnlineRef.current === false && partnerOnline && partner) {
      audioEngine.playGentleChime('nudge');
      triggerHaptic(16);
      const msg =
        lang === 'zh'
          ? `${partner.nickname} 回到了角落里`
          : `${partner.nickname} is back in the nook`;
      setArrivalToast(msg);
      if (document.hidden) {
        document.title = `🌿 ${msg} · TwoNook`;
      }
      window.setTimeout(() => setArrivalToast(null), 4000);
    }

    prevPartnerPresentRef.current = partnerExists;
    prevPartnerOnlineRef.current = partnerOnline;
  }, [snapshot?.members, selfId, lang]);

  // Auto-replay one missed partner nudge animation (within 72h) when returning to the nook.
  // Timer lives in missedReplayTimerRef (cleaned on unmount only) so WS upgrade snapshot never cancels it!
  useEffect(() => {
    if (replayedMissedNudgeRef.current || !snapshot || !selfId) return;
    replayedMissedNudgeRef.current = true;

    const missed = snapshot.recentNudge;
    if (!missed || missed.fromId === selfId) return;
    if (Date.now() - missed.createdAt > 72 * 3600 * 1000) return;
    const seen = loadRoomSeenState(roomId);
    if (seen.lastNudgeId === missed.id) return;

    const meta = NUDGES.find((n) => n.id === missed.nudgeId);
    if (!meta) return;
    markNudgeSeen(roomId, missed.id);

    missedReplayTimerRef.current = window.setTimeout(() => {
      missedReplayTimerRef.current = null;
      triggerHaptic([14, 35, 14]);
      const msg =
        lang === 'zh'
          ? `你不在的时候，${missed.fromName} 给你留了个「${meta.zh}」`
          : `While you were away, ${missed.fromName} left you a “${meta.en}”`;
      const ripple: ActiveRipple = {
        id: `missed-${missed.id}-${Date.now()}`,
        nudgeId: missed.nudgeId,
        color: meta.color,
        message: msg,
      };
      setRipples((prev) => [...prev.slice(-1), ripple]);
      window.setTimeout(() => {
        setRipples((prev) => prev.filter((r) => r.id !== ripple.id));
      }, 3800);
    }, 450);
  }, [snapshot, selfId, roomId, lang]);

  // Track unseen pinned wall notes (both offline & live while on another tab)
  useEffect(() => {
    if (!snapshot || !selfId) return;
    const latest = snapshot.wallNotes?.[0] ?? null;

    if (prevLatestWallNoteIdRef.current === undefined) {
      prevLatestWallNoteIdRef.current = latest?.id ?? null;
      if (latest && latest.authorId !== selfId && latest.createdAt > seenWallNoteBaselineRef.current) {
        if (activeTabRef.current === 'play') {
          markWallNoteSeen(roomId, latest.createdAt);
        } else {
          setHasUnseenWallNote(true);
        }
      }
      return;
    }

    if (latest && latest.id !== prevLatestWallNoteIdRef.current) {
      prevLatestWallNoteIdRef.current = latest.id;
      if (latest.authorId !== selfId) {
        if (activeTabRef.current === 'play') {
          markWallNoteSeen(roomId, latest.createdAt);
        } else {
          setHasUnseenWallNote(true);
        }
      } else {
        markWallNoteSeen(roomId, latest.createdAt);
      }
    }
  }, [snapshot?.wallNotes, selfId, roomId]);

  useEffect(() => {
    if (activeTab === 'play') {
      setHasUnseenWallNote(false);
      const latest = snapshot?.wallNotes?.[0];
      if (latest) {
        markWallNoteSeen(roomId, latest.createdAt);
      }
    }
  }, [activeTab, snapshot?.wallNotes, roomId]);

  // Notify on live incoming partner whispers & update local seen watermark when on Home tab
  useEffect(() => {
    if (!snapshot || !selfId) return;
    const latest = snapshot.whispers?.[0] ?? null;

    if (prevLatestWhisperIdRef.current === undefined) {
      prevLatestWhisperIdRef.current = latest?.id ?? null;
      if (latest && activeTabRef.current === 'home') {
        markWhisperSeen(roomId, latest.createdAt);
      }
      return;
    }

    if (latest && latest.id !== prevLatestWhisperIdRef.current) {
      prevLatestWhisperIdRef.current = latest.id;
      if (latest.authorId !== selfId) {
        setPaperBoatDismissed(false);
        audioEngine.playGentleChime('nudge');
        triggerHaptic(14);
        if (activeTabRef.current !== 'home') {
          setHasUnseenLiveWhisper(true);
          const msg =
            lang === 'zh'
              ? `${latest.authorName} 在角落留了句话：${latest.text.slice(0, 24)}${latest.text.length > 24 ? '…' : ''}`
              : `${latest.authorName} left a note: ${latest.text.slice(0, 28)}${latest.text.length > 28 ? '…' : ''}`;
          setArrivalToast(msg);
          window.setTimeout(() => setArrivalToast(null), 4200);
        } else {
          markWhisperSeen(roomId, latest.createdAt);
        }
        if (document.hidden) {
          document.title = `💌 ${latest.authorName}: ${latest.text.slice(0, 16)} · TwoNook`;
        }
      } else {
        markWhisperSeen(roomId, latest.createdAt);
      }
    }
  }, [snapshot?.whispers, selfId, roomId, lang]);

  useEffect(() => {
    if (activeTab === 'home') {
      setHasUnseenLiveWhisper(false);
      const latest = snapshot?.whispers?.[0];
      if (latest) {
        markWhisperSeen(roomId, latest.createdAt);
      }
    }
  }, [activeTab, snapshot?.whispers, roomId]);

  useEffect(() => {
    if (!showPhotoModal || !selfId) return;
    const latestPartnerPhoto = (snapshot?.sillPhotos ?? []).find((p) => p.authorId !== selfId);
    if (latestPartnerPhoto) {
      markPhotoSeen(roomId, latestPartnerPhoto.createdAt);
      setSeenPhotoBaseline((prev) => Math.max(prev, latestPartnerPhoto.createdAt));
    }
  }, [showPhotoModal, snapshot?.sillPhotos, selfId, roomId]);

  // Gentle celebratory toast when either member upgrades or switches the nook's relationship vibe
  useEffect(() => {
    if (!snapshot || !selfId) return;
    const latest = snapshot.vibeHistory?.[0] ?? null;
    if (prevLatestVibeChangeIdRef.current === undefined) {
      prevLatestVibeChangeIdRef.current = latest?.id ?? null;
      return;
    }
    if (latest && latest.id !== prevLatestVibeChangeIdRef.current) {
      prevLatestVibeChangeIdRef.current = latest.id;
      if (Date.now() - latest.at < 60_000) {
        const toMeta = VIBES.find((v) => v.id === latest.toVibe);
        const toLabel = toMeta ? t(lang, toMeta.zh, toMeta.en) : latest.toVibe;
        const graduated = latest.fromVibe === 'icebreaker';
        const isSelf = latest.byId === selfId;
        const msg = graduated
          ? isSelf
            ? t(lang, `✨ 已从初见破冰升级为「${toLabel}」啦`, `✨ Graduated from Icebreaker to “${toLabel}”`)
            : t(
                lang,
                `✨ ${latest.byName} 将你们的角落升级为「${toLabel}」啦`,
                `✨ ${latest.byName} upgraded your nook to “${toLabel}”`
              )
          : isSelf
          ? t(lang, `✨ 已将角落氛围切换为「${toLabel}」`, `✨ Switched this nook to “${toLabel}”`)
          : t(
              lang,
              `✨ ${latest.byName} 将角落氛围切换为「${toLabel}」`,
              `✨ ${latest.byName} switched this nook to “${toLabel}”`
            );
        audioEngine.playGentleChime('reveal');
        triggerHaptic([12, 24, 14]);
        setArrivalToast(msg);
        window.setTimeout(() => setArrivalToast((cur) => (cur === msg ? null : cur)), 4600);
      }
    }
  }, [snapshot?.vibeHistory, selfId, lang]);

  // Gentle live toast when partner returns via one-time seat-return link
  useEffect(() => {
    if (!snapshot || !selfId) return;
    const ev = snapshot.lastRejoinEvent ?? null;
    if (prevLastRejoinIdRef.current === undefined) {
      prevLastRejoinIdRef.current = ev?.id ?? null;
      return;
    }
    if (ev && ev.id !== prevLastRejoinIdRef.current) {
      prevLastRejoinIdRef.current = ev.id;
      if (Date.now() - ev.at < 60_000 && ev.memberId !== selfId) {
        const msg = t(
          lang,
          `✨ ${ev.nickname} 已通过回座链接回到角落啦`,
          `✨ ${ev.nickname} returned to their seat via the return link`
        );
        audioEngine.playGentleChime('reveal');
        triggerHaptic([12, 24, 14]);
        setArrivalToast(msg);
        window.setTimeout(() => setArrivalToast((cur) => (cur === msg ? null : cur)), 4600);
      }
    }
  }, [snapshot?.lastRejoinEvent, selfId, lang]);

  // Chime gently when a new two-step seat-return approval request arrives for this issuer
  useEffect(() => {
    const reqAt =
      snapshot?.partnerRejoinInvite &&
      snapshot.partnerRejoinInvite.issuedById === selfId &&
      snapshot.partnerRejoinInvite.expiresAt > Date.now()
        ? snapshot.partnerRejoinInvite.pendingRequest?.requestedAt ?? null
        : null;
    if (reqAt && reqAt !== prevPendingRejoinAtRef.current) {
      prevPendingRejoinAtRef.current = reqAt;
      audioEngine.playGentleChime('nudge');
      triggerHaptic([14, 24, 14]);
    } else if (!reqAt) {
      prevPendingRejoinAtRef.current = null;
    }
  }, [snapshot?.partnerRejoinInvite, selfId]);

  // Chime gently when a partner on another browser knocks at the door to reclaim their seat
  useEffect(() => {
    const knockId =
      snapshot?.pendingKnockRequest && snapshot.pendingKnockRequest.expiresAt > Date.now()
        ? snapshot.pendingKnockRequest.id
        : null;
    if (knockId && knockId !== prevPendingKnockIdRef.current) {
      prevPendingKnockIdRef.current = knockId;
      audioEngine.playGentleChime('nudge');
      triggerHaptic([16, 28, 16]);
    } else if (!knockId) {
      prevPendingKnockIdRef.current = null;
    }
  }, [snapshot?.pendingKnockRequest]);

  useEffect(() => {
    if (!snapshot) return;
    const stage = getUnlockedStageIndex(snapshot.warmthPoints);
    if (prevStageRef.current === null) {
      prevStageRef.current = stage;
      return;
    }
    if (stage > prevStageRef.current) {
      prevStageRef.current = stage;
      const unlocked = WINDOWSILL_MILESTONES[stage];
      if (unlocked) {
        audioEngine.playGentleChime('reveal');
        triggerHaptic([18, 35, 22]);
        setUnlockToast(
          lang === 'zh'
            ? `窗台悄悄长出了新风景：${unlocked.title.zh}`
            : `Something new bloomed on your sill: ${unlocked.title.en}`
        );
        window.setTimeout(() => setUnlockToast(null), 6500);
      }
    }
  }, [snapshot?.warmthPoints, lang]);

  useEffect(() => {
    const round = snapshot?.promptRound;
    if (round?.revealed && prevRevealedRoundRef.current !== round.roundId) {
      prevRevealedRoundRef.current = round.roundId;
      audioEngine.playGentleChime('reveal');
      triggerHaptic([20, 45, 25]);
    }
  }, [snapshot?.promptRound?.roundId, snapshot?.promptRound?.revealed]);

  useEffect(() => {
    const qr = snapshot?.quizRound;
    if (qr?.revealed && prevQuizRevealedRef.current !== qr.roundId) {
      prevQuizRevealedRef.current = qr.roundId;
      audioEngine.playGentleChime('reveal');
      triggerHaptic([20, 45, 25]);
    }
  }, [snapshot?.quizRound?.roundId, snapshot?.quizRound?.revealed]);

  useEffect(() => {
    const pic = snapshot?.pictionary;
    if (pic?.solved && prevPictionarySolvedRef.current !== pic.roundId) {
      prevPictionarySolvedRef.current = pic.roundId;
      audioEngine.playGentleChime('reveal');
      triggerHaptic([18, 40, 22]);
    }
  }, [snapshot?.pictionary?.roundId, snapshot?.pictionary?.solved]);

  useEffect(() => {
    const g = snapshot?.gomoku;
    if (!g) return;
    const winKey = g.winner !== 0 ? `${g.gameId}:${g.winner}:${g.moveCount}` : null;
    if (winKey && prevGomokuWinKeyRef.current !== winKey) {
      prevGomokuWinKeyRef.current = winKey;
      audioEngine.playGentleChime('reveal');
      triggerHaptic([20, 40, 24]);
    }
  }, [snapshot?.gomoku?.gameId, snapshot?.gomoku?.winner, snapshot?.gomoku?.moveCount]);

  useEffect(() => {
    const cat = snapshot?.catCompanion;
    const act = cat?.lastAction;
    if (!cat || !act) return;
    if (prevCatActionAtRef.current === null) {
      prevCatActionAtRef.current = act.at;
      return;
    }
    if (act.at === prevCatActionAtRef.current) return;
    prevCatActionAtRef.current = act.at;
    const isSelf = act.byId === selfIdRef.current;
    if (!isSelf) {
      setPartnerLocalActiveAt(Date.now() + serverClockOffsetRef.current);
      setCatWiggling(true);
      audioEngine.playGentleChime('purr');
      const catName =
        !cat.name || (lang === 'en' && cat.name === '年糕')
          ? t(lang, '年糕', 'Mochi')
          : cat.name;
      const bubble =
        act.type === 'feed'
          ? t(lang, `${act.byName} 给「${catName}」喂了条小鱼干 🐟`, `${act.byName} fed ${catName} a treat 🐟`)
          : act.type === 'dress'
          ? t(lang, `${act.byName} 给「${catName}」换了身小装扮 ✨`, `${act.byName} dressed up ${catName} ✨`)
          : act.type === 'rename'
          ? t(lang, `${act.byName} 给小猫取名叫「${catName}」`, `${act.byName} named the cat “${catName}”`)
          : t(lang, `${act.byName} 顺手撸了撸「${catName}」· 呼噜~`, `${act.byName} petted ${catName} · purr~`);
      setCatBubbleText(bubble);
      window.setTimeout(() => setCatWiggling(false), 1400);
      window.setTimeout(() => setCatBubbleText(null), 3400);
    }
  }, [snapshot?.catCompanion, lang]);

  // Trigger celebratory full-screen meteor/firework burst whenever 3s dual sync-hold completes!
  useEffect(() => {
    const sh = snapshot?.syncHold;
    if (!sh) return;
    if (prevSyncBurstAtRef.current === undefined) {
      prevSyncBurstAtRef.current = sh.lastBurstAt;
      return;
    }
    if (sh.lastBurstAt && sh.lastBurstAt !== prevSyncBurstAtRef.current) {
      prevSyncBurstAtRef.current = sh.lastBurstAt;
      audioEngine.playGentleChime('jingle');
      audioEngine.playGentleChime('reveal');
      triggerHaptic([24, 40, 28, 40, 36]);
      setSyncBurstState({
        count: sh.burstCount || 1,
        effect: sh.effect ?? 'fireworks',
      });
      window.setTimeout(() => setSyncBurstState(null), 4600);
    }
  }, [snapshot?.syncHold?.lastBurstAt, snapshot?.syncHold?.burstCount, snapshot?.syncHold?.effect]);

  // If an invited partner JUST stepped in from JoinRoomView and the host left an active quiz/pictionary challenge, auto-focus it!
  useEffect(() => {
    if (!justJoinedFromInvite || autoRoutedChallengeRef.current || !snapshot || !selfId) return;
    autoRoutedChallengeRef.current = true;
    const qr = snapshot.quizRound;
    if (qr && !qr.revealed && qr.submittedIds.some((id) => id !== selfId) && !qr.submittedIds.includes(selfId)) {
      handleSelectPlayActivity('quiz');
      handleSwitchTab('play');
      return;
    }
    const pic = snapshot.pictionary;
    if (pic && pic.active && !pic.solved && pic.drawerId !== selfId) {
      handleSelectPlayActivity('pictionary');
      handleSwitchTab('play');
    }
  }, [justJoinedFromInvite, snapshot, selfId]);

  useEffect(() => {
    const sound = snapshot?.soundscape;
    if (!sound || !sound.active) {
      audioEngine.stop();
      setNeedsAudioTap(false);
      setLocalListening(false);
      return;
    }

    if (!localListening || localMuted) {
      audioEngine.stop();
      setNeedsAudioTap(false);
      return;
    }

    audioEngine.setVolume(localVolume);
    audioEngine.setMuted(false);
    audioEngine.playTrack(sound.track, false, sound.secondaryTrack ?? null).then((running) => {
      setNeedsAudioTap(!running);
    });
  }, [
    snapshot?.soundscape.active,
    snapshot?.soundscape.track,
    snapshot?.soundscape.secondaryTrack,
    localListening,
    localMuted,
  ]);

  useEffect(() => {
    return () => {
      audioEngine.stop();
      if (remoteCursorTimerRef.current) window.clearTimeout(remoteCursorTimerRef.current);
      if (missedReplayTimerRef.current) window.clearTimeout(missedReplayTimerRef.current);
    };
  }, []);

  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1024px)');
    const onChange = (e: MediaQueryListEvent) => setIsDesktop(e.matches);
    setIsDesktop(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    if (snapshot?.focus?.active || snapshot?.workoutSession?.active) {
      setVisitedTabs(prev => prev.has('routine') ? prev : new Set([...prev, 'routine']));
    }
  }, [snapshot?.focus?.active, snapshot?.workoutSession?.active]);

  const handleSelectPlayActivity = useCallback((next: PlayActivity) => {
    setPlayActivity(next);
    if (next === 'quiz' || next === 'single') {
      setVisitedPromptGroup(true);
    } else if (next === 'love36') {
      setVisitedLove36(true);
    } else {
      setVisitedDoodleGroup(true);
    }
  }, []);

  const playTabs = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (activeTab !== 'play') return;
    const strip = playTabs.current;
    const selected = strip?.querySelector<HTMLElement>('[aria-selected="true"]');
    if (strip && selected) {
      const delta = selected.getBoundingClientRect().left - strip.getBoundingClientRect().left;
      if (delta < 0 || delta + selected.offsetWidth > strip.clientWidth) {
        strip.scrollLeft += delta - (strip.clientWidth - selected.offsetWidth) / 2;
      }
    }
  }, [activeTab, playActivity]);

  const handleSwitchTab = useCallback((next: ActiveTab) => {
    setRipples([]);
    setActiveTab(next);
    setVisitedTabs((prev) => (prev.has(next) ? prev : new Set([...prev, next])));
    if (next === 'play') {
      setVisitedPromptGroup(true);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  // Staggered background prefetch of all tabs & modals so switching never waits on high-RTT fetches
  useEffect(() => {
    if (!snapshot || !selfId) return;
    const t1 = window.setTimeout(() => {
      void import('./BlindPromptPanel').catch(() => {});
      void import('./DoodleWallPanel').catch(() => {});
      void import('./FocusTimerCard').catch(() => {});
      void import('./MemoryTimeline').catch(() => {});
      void import('./PolaroidGalleryWall').catch(() => {});
      void import('./BucketListCard').catch(() => {});
      void import('./TimeCapsuleCard').catch(() => {});
    }, 900);
    const t2 = window.setTimeout(() => {
      void import('./RoomModals').catch(() => {});
      void import('./InviteShareModal').catch(() => {});
      void import('./CatCompanionModal').catch(() => {});
      void import('./NookVaultModal').catch(() => {});
    }, 2000);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [Boolean(snapshot && selfId)]);

  const handleToggleSound = (
    track: SoundTrackId,
    active: boolean,
    secondaryTrack?: SoundTrackId | null
  ) => {
    triggerHaptic(12);
    const nextSecondary = secondaryTrack ?? null;
    if (active) {
      setLocalListening(true);
      setLocalMuted(false);
      audioEngine.setMuted(false);
      audioEngine.setVolume(localVolume);
      void audioEngine
        .playTrack(track, true, nextSecondary)
        .then((running) => setNeedsAudioTap(!running));
    } else {
      setLocalListening(false);
      audioEngine.stop();
    }
    send({ type: 'set_soundscape', active, track, secondaryTrack: active ? nextSecondary : null });
  };

  const handleJoinListening = () => {
    if (!snapshot?.soundscape.active) return;
    triggerHaptic(12);
    audioEngine.unlock();
    setLocalListening(true);
    setLocalMuted(false);
    audioEngine.setMuted(false);
    audioEngine.setVolume(localVolume);
    void audioEngine
      .playTrack(snapshot.soundscape.track, true, snapshot.soundscape.secondaryTrack ?? null)
      .then((running) => {
        setNeedsAudioTap(!running);
      });
  };

  const handleLeaveListening = () => {
    triggerHaptic(8);
    setLocalListening(false);
    setNeedsAudioTap(false);
    audioEngine.stop();
  };

  const handleToggleMute = () => {
    if (!snapshot?.soundscape.active) return;
    if (!localListening || localMuted) {
      handleJoinListening();
    } else {
      handleLeaveListening();
    }
  };

  useEffect(() => {
    if (error?.code === 'ROOM_NOT_FOUND') {
      clearRoomProfile(roomId);
      removeRecentRoom(roomId);
    }
  }, [error?.code, roomId]);

  const { today: preTodayCelebrations } = snapshot
    ? evaluateAnniversaries(
        snapshot.anniversaries ?? [],
        snapshot.metDate ?? null,
        snapshot.serverNow ?? Date.now()
      )
    : { today: [] };
  const todayFirstCelebration = preTodayCelebrations[0] ?? null;
  const todayCelebrationKey =
    snapshot && todayFirstCelebration
      ? `twonook:celebrated:${roomId}:${todayFirstCelebration.id}:${getTodayKey(snapshot.serverNow ?? Date.now())}`
      : null;

  useEffect(() => {
    if (!snapshot || snapshot.members.length < 2 || !todayCelebrationKey) return;
    try {
      if (window.localStorage.getItem(todayCelebrationKey)) return;
      window.localStorage.setItem(todayCelebrationKey, '1');
    } catch {
      return;
    }
    const timer = window.setTimeout(() => {
      audioEngine.playGentleChime('jingle');
      audioEngine.playGentleChime('reveal');
      triggerHaptic([24, 40, 28, 40, 36]);
      setSyncBurstState({
        count: Date.now(),
        effect: 'fireworks',
        preview: false,
      });
      window.setTimeout(() => setSyncBurstState(null), 5000);
    }, 850);
    return () => window.clearTimeout(timer);
  }, [snapshot?.members.length, todayCelebrationKey]);

  useEffect(() => {
    updateAppBadge(attentionCountRef.current);
  });

  const handleCompleteFocus = useCallback(() => {
    send({ type: 'set_focus', action: 'complete' });
    audioEngine.playGentleChime('reveal');
    triggerHaptic([16, 40, 20]);
    setFocusToast(
      lang === 'zh'
        ? '这一段静心陪伴完成啦，起身伸个懒腰吧'
        : 'Quiet focus complete — stretch and take a breath'
    );
    window.setTimeout(() => setFocusToast(null), 4800);
  }, [send, lang]);

  const handleOpenInvite = (initialTab?: 'text' | 'card' | unknown) => {
    setInviteInitialTab(initialTab === 'text' || initialTab === 'card' ? initialTab : undefined);
    setShowInviteModal(true);
  };

  const handleMarkCopied = () => {
    setCopiedInvite(true);
    window.setTimeout(() => setCopiedInvite(false), 2600);
  };

  if (status === 'error' && error?.code === 'ROOM_NOT_FOUND') {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center px-5 py-8 text-center">
        <div className="nook-card rounded-[24px] p-6 sm:p-8 max-w-md w-full space-y-4">
          <img src="/icon.svg" alt="TwoNook" className="w-12 h-12 rounded-2xl mx-auto" />
          <h1 className="font-serif-editorial text-2xl font-semibold">
            {t(lang, '这个角落已过期或不存在', 'This nook is no longer available')}
          </h1>
          <p className="text-xs leading-relaxed" style={{ color: 'var(--ink-soft)' }}>
            {t(
              lang,
              `房号 #${roomId} 已超过 90 天静默期被温柔清理，或房号输入有误。你可以随时留一扇新的两人窗台。`,
              `Room #${roomId} has expired after 90 quiet days or no longer exists. You can open a fresh nook in 3 seconds.`
            )}
          </p>
          <button
            type="button"
            onClick={onBackHome}
            className="inline-flex items-center justify-center gap-1.5 min-h-[48px] px-6 rounded-2xl text-sm font-semibold cursor-pointer"
            style={{ backgroundColor: 'var(--sage-fill)', color: 'var(--on-sage)' }}
          >
            <Home className="w-4 h-4" />
            {t(lang, '返回首页留新角落', 'Back home & open a nook')}
          </button>
        </div>
      </div>
    );
  }

  if (pendingCarryToken || pendingRejoinToken || !identity || (status === 'error' && error)) {
    const errorMsg =
      error?.code === 'SEAT_REQUIRED'
        ? identity?.recovery?.via === 'book'
          ? t(lang, '座位验证未通过，请重新检查。', 'Seat verification failed. Please check again.')
          : t(lang, '请找回原来的座位，角落里的内容仍然保留。', 'Recover your seat to return to your saved nook.')
        : error?.code === 'PASSCODE_INVALID'
        ? t(lang, '4 位口令不正确，请再确认一下哦', 'Incorrect 4-digit passcode')
        : error?.code === 'RATE_LIMITED'
        ? t(
            lang,
            '口令连续输错次数较多，请 15 分钟后再试',
            'Too many incorrect passcode attempts — please wait 15 minutes'
          )
        : error?.code === 'PASSCODE_REQUIRED'
        ? t(lang, '这个角落设有 4 位口令', 'This nook requires a 4-digit passcode')
        : error?.code === 'ROOM_LOCKED'
        ? t(lang, '这个角落已被锁定，暂不接受新成员', 'This nook is locked')
        : error?.code === 'ROOM_FULL'
        ? t(lang, '这个角落已经坐满 2 人啦', 'This nook already has two members')
        : error?.code === 'DUPLICATE_NICKNAME'
        ? t(
            lang,
            '这个昵称与房主相同——如果你是房主本人请点下方「找回原座位」，如果是新朋友请换一个昵称入座',
            'That nickname matches the host — reclaim your host seat below or pick a different nickname'
          )
        : error?.message ?? null;

    return (
      <Suspense fallback={<PageLoading lang={lang} onBackHome={onBackHome} />}>
        <JoinRoomView
          roomId={roomId}
          lang={lang}
          isDark={isDark}
          initialError={errorMsg}
          rejoinToken={pendingRejoinToken}
          onDismissRejoin={() => setPendingRejoinToken(null)}
          carryToken={pendingCarryToken}
          onDismissCarry={() => setPendingCarryToken(null)}
          manualSeatCode={autoOpenReclaim && manualSeatCode}
          skipAutomaticCheck={identity?.recovery?.via === 'book'}
          initialShowReclaim={autoOpenReclaim || error?.code === 'SEAT_REQUIRED'}
          onToggleLang={onToggleLang}
          onToggleTheme={onToggleTheme}
          onBackHome={onBackHome}
          onConfirmJoin={(nextId) => {
            setPendingCarryToken(null);
            setPendingRejoinToken(null);
            setAutoOpenReclaim(false);
            // Store a new seat only after the server confirms the join.
            lastSavedProfileKeyRef.current = null;
            lastVisitRef.current = null;
            recoveryBookRef.current = nextId.recovery?.via === 'key' ? loadVaultCode() : null;
            setReturnStatus(null);
            if (!nextId.reclaim) {
              setJustJoinedFromInvite(true);
            }
            setIdentity(nextId);
          }}
        />
      </Suspense>
    );
  }

  if (!snapshot || !selfId) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4 px-5 text-center">
        <img src="/icon.svg" alt="TwoNook" className="w-12 h-12 rounded-2xl animate-pulse" />
        <p role="status" className="text-sm font-medium" style={{ color: 'var(--ink-soft)' }}>
          {connectTimedOut
            ? t(lang, '连接有点慢，可能网络不稳定或这个角落已过期', 'Taking longer than usual — check your connection or room link')
            : identity.recovery?.via === 'book'
            ? t(lang, `已合并 ${identity.recovery.count} 个角落，正在验证你的座位…`, `Merged ${identity.recovery.count} nooks. Verifying your seat…`)
            : identity.recovery
            ? t(lang, '钥匙已验证，正在回到原座位…', 'Key verified. Returning to your seat…')
            : t(lang, '正在点亮你们的窗台…', 'Connecting to your nook...')}
        </p>
        {connectTimedOut && (
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => void reloadToLatestVersion(undefined, { preserveCache: true })}
              className="inline-flex items-center gap-1.5 min-h-[44px] px-5 rounded-full text-xs font-semibold cursor-pointer"
              style={{ backgroundColor: 'var(--sage-fill)', color: 'var(--on-sage)' }}
            >
              <RefreshCw className="w-3.5 h-3.5" />
              {t(lang, '重试连接', 'Retry')}
            </button>
            <button
              type="button"
              onClick={onBackHome}
              className="inline-flex items-center gap-1.5 min-h-[44px] px-5 rounded-full text-xs font-semibold cursor-pointer"
              style={{
                backgroundColor: 'var(--bg-card)',
                color: 'var(--ink-soft)',
                border: '1px solid var(--border-warm)',
              }}
            >
              <Home className="w-3.5 h-3.5" />
              {t(lang, '返回首页', 'Back home')}
            </button>
          </div>
        )}
      </div>
    );
  }

  const quizNeedsMyAnswer = Boolean(
    snapshot.quizRound &&
      !snapshot.quizRound.revealed &&
      !snapshot.quizRound.submittedIds.includes(selfId)
  );
  const singleNeedsMyAnswer = Boolean(
    snapshot.promptRound &&
      !snapshot.promptRound.revealed &&
      !snapshot.promptRound.submittedIds.includes(selfId)
  );
  const pictionaryNeedsMe = Boolean(
    snapshot.pictionary?.active &&
      !snapshot.pictionary.solved &&
      snapshot.pictionary.drawerId !== selfId
  );
  const gomokuNeedsMe = Boolean(
    snapshot.gomoku &&
      snapshot.gomoku.winner === 0 &&
      snapshot.gomoku.moveCount > 0 &&
      ((snapshot.gomoku.player1Id === selfId && snapshot.gomoku.turn === 1) ||
        (snapshot.gomoku.player1Id !== selfId && snapshot.gomoku.turn === 2) ||
        Boolean(snapshot.gomoku.resetProposal && snapshot.gomoku.resetProposal.byId !== selfId))
  );
  const hasUnlockedCapsule = hasCapsuleNeedingAttention(
    snapshot.timeCapsules ?? [],
    selfId
  );
  const hasUnreadPartnerWhisper = Boolean(
    hasUnseenLiveWhisper ||
      (!paperBoatDismissed &&
        (snapshot.whispers ?? []).some(
          (w) => w.authorId !== selfId && w.createdAt > seenWhisperBaselineRef.current
        ))
  );
  const hasFortuneInvite = Boolean(
    snapshot.dailyFortune?.invitedBy &&
      snapshot.dailyFortune.invitedBy !== selfId &&
      !snapshot.dailyFortune.drawnByIds.includes(selfId)
  );
  const selfMember = snapshot.members.find((m) => m.id === selfId);
  const partnerMember = snapshot.members.find((m) => m.id !== selfId);
  const { season, newYear } = seasonFor(snapshot.serverNow);
  const unlockedStageCount = getUnlockedStageIndex(snapshot.warmthPoints) + 1;

  const love36State = snapshot.love36 ?? {
    revealedIds: [],
    submittedBy: {},
    answers: {},
    updatedAt: 0,
  };
  const companionMilestones = computeCompanionMilestones({
    createdAt: snapshot.createdAt,
    metDate: snapshot.metDate ?? null,
    nowMs: snapshot.serverNow ?? Date.now(),
    answered36Count: love36State.revealedIds.length,
  });
  const { today: todayCelebrations } = evaluateAnniversaries(
    snapshot.anniversaries ?? [],
    snapshot.metDate ?? null,
    snapshot.serverNow ?? Date.now()
  );
  const love36NeedsMe = Object.entries(love36State.submittedBy).some(
    ([qKey, ids]) =>
      !love36State.revealedIds.includes(Number(qKey)) &&
      ids.length > 0 &&
      !ids.includes(selfId)
  );
  const partnerHiddenGiftCount = (snapshot.giftWishlist ?? []).filter(
    (g) => g.ownerId !== selfId && g.status === 'hidden'
  ).length;
  const giftExchangeState = snapshot.giftExchange ?? {
    readyIds: [],
    revealedAt: null,
    exchangedAt: null,
  };
  const exchangeNeedsMe = Boolean(
    partnerMember &&
      !giftExchangeState.exchangedAt &&
      !giftExchangeState.revealedAt &&
      giftExchangeState.readyIds.includes(partnerMember.id) &&
      !giftExchangeState.readyIds.includes(selfId)
  );
  const triggerCelebrationFireworks = () => {
    audioEngine.playGentleChime('jingle');
    audioEngine.playGentleChime('reveal');
    triggerHaptic([24, 40, 28, 40, 36]);
    setSyncBurstState({
      count: (snapshot.syncHold?.burstCount ?? 0) + 1,
      effect: 'fireworks',
      preview: false,
    });
    window.setTimeout(() => setSyncBurstState(null), 5000);
  };

  const showLove36Tab = Boolean(
    snapshot.vibe === 'couple' ||
      love36State.revealedIds.length > 0 ||
      Object.keys(love36State.submittedBy).length > 0
  );
  const showGiftWishlistCard = Boolean(
    (snapshot.giftWishlist?.length ?? 0) > 0 ||
      (snapshot.anniversaries?.length ?? 0) > 0 ||
      Boolean(snapshot.metDate) ||
      (snapshot.vibe === 'couple' && companionMilestones.giftsUnlocked)
  );

  const pendingRejoinApproval =
    snapshot.partnerRejoinInvite &&
    snapshot.partnerRejoinInvite.issuedById === selfId &&
    snapshot.partnerRejoinInvite.expiresAt > Date.now() &&
    snapshot.partnerRejoinInvite.pendingRequest
      ? snapshot.partnerRejoinInvite
      : null;

  const handleDecidePartnerRejoin = async (decision: 'approve' | 'reject') => {
    if (rejoinDeciding) return;
    const seatToken = loadRoomProfile(roomId)?.seatToken;
    if (!seatToken) return;
    setRejoinDeciding(decision);
    try {
      const res = await fetch(`/api/rooms/${encodeURIComponent(roomId)}/rejoin-decide`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Seat-Token': seatToken },
        body: JSON.stringify({ memberId: selfId, decision }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; snapshot?: RoomSnapshot };
      if (res.ok && data.ok) {
        if (data.snapshot) applyExternalSnapshot(data.snapshot, selfId);
        const msg =
          decision === 'approve'
            ? t(lang, `已同意 ${pendingRejoinApproval?.targetNickname ?? '对方'} 回到座位 ✓`, `Approved return for ${pendingRejoinApproval?.targetNickname ?? 'partner'} ✓`)
            : t(lang, '已拒绝本次回座申请并撤销链接', 'Rejected request and revoked return link');
        setArrivalToast(msg);
        window.setTimeout(() => setArrivalToast((cur) => (cur === msg ? null : cur)), 4200);
      }
    } finally {
      setRejoinDeciding(null);
    }
  };

  const pendingKnockRequest =
    snapshot.pendingKnockRequest && snapshot.pendingKnockRequest.expiresAt > Date.now() && partnerMember
      ? snapshot.pendingKnockRequest
      : null;

  const handleDecideKnock = async (decision: 'approve' | 'reject') => {
    if (knockDeciding || !pendingKnockRequest) return;
    const seatToken = loadRoomProfile(roomId)?.seatToken;
    if (!seatToken) return;
    setKnockDeciding(decision);
    try {
      const res = await fetch(`/api/rooms/${encodeURIComponent(roomId)}/knock-decide`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Seat-Token': seatToken },
        body: JSON.stringify({ memberId: selfId, knockId: pendingKnockRequest.id, decision }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; snapshot?: RoomSnapshot };
      if (res.ok && data.ok) {
        if (data.snapshot) applyExternalSnapshot(data.snapshot, selfId);
        const msg =
          decision === 'approve'
            ? t(
                lang,
                `已放行，${partnerMember?.nickname ?? '对方'} 正在回到原来的座位 ✓`,
                `Approved — ${partnerMember?.nickname ?? 'your partner'} is returning to their seat ✓`
              )
            : t(lang, '已忽略本次敲门申请', 'Ignored knock request');
        setArrivalToast(msg);
        window.setTimeout(() => setArrivalToast((cur) => (cur === msg ? null : cur)), 4200);
      }
    } finally {
      setKnockDeciding(null);
    }
  };

  const fortuneInvite = Boolean(snapshot.dailyFortune?.invitedBy &&
    snapshot.dailyFortune.invitedBy !== selfId && !snapshot.dailyFortune.drawnByIds.includes(selfId));
  const unheardPartnerVoices = (snapshot.sillVoices ?? []).filter(
    (v) => v.authorId !== selfId && !v.listenedBy.includes(selfId)
  );
  const unheardPartnerVoice = unheardPartnerVoices[0] ?? null;
  const unseenPartnerPhoto =
    (snapshot.sillPhotos ?? []).find(
      (p) => p.authorId !== selfId && p.createdAt > seenPhotoBaseline
    ) ?? null;
  const handleOpenPhotoModal = () => {
    const latestPartnerPhoto = (snapshot.sillPhotos ?? []).find((p) => p.authorId !== selfId);
    if (latestPartnerPhoto) {
      markPhotoSeen(roomId, latestPartnerPhoto.createdAt);
      setSeenPhotoBaseline((prev) => Math.max(prev, latestPartnerPhoto.createdAt));
    }
    setShowPhotoModal(true);
  };
  const todayMinutes = Math.floor((snapshot.todayTogether?.seconds ?? 0) / 60);
  const careInvite = snapshot.care?.joined.some(id => id !== selfId) && !snapshot.care.joined.includes(selfId);
  const navTabs = [
    {
      id: 'home' as const,
      icon: Home,
      zh: '窗台',
      en: 'Nook',
      dot:
        hasUnseenLiveWhisper ||
        fortuneInvite ||
        Boolean(unheardPartnerVoice) ||
        Boolean(unseenPartnerPhoto),
    },
    {
      id: 'play' as const,
      icon: Sparkles,
      zh: '一起玩',
      en: 'Play',
      dot:
        quizNeedsMyAnswer ||
        singleNeedsMyAnswer ||
        (showLove36Tab && love36NeedsMe) ||
        pictionaryNeedsMe ||
        gomokuNeedsMe ||
        Boolean(remoteCursor) ||
        hasUnseenWallNote,
    },
    {
      id: 'routine' as const,
      icon: Timer,
      zh: '自律',
      en: 'Routine',
      dot: snapshot.focus.active || Boolean(snapshot.workoutSession?.active),
    },
    {
      id: 'memories' as const,
      icon: BookHeart,
      zh: '记忆',
      en: 'Memory',
      dot:
        careInvite || hasUnlockedCapsule ||
        (showGiftWishlistCard && (exchangeNeedsMe || todayCelebrations.length > 0)),
    },
  ];
  attentionCountRef.current = [
    fortuneInvite, careInvite, hasUnseenLiveWhisper,
    Boolean(unheardPartnerVoice),
    Boolean(unseenPartnerPhoto),
    quizNeedsMyAnswer,
    singleNeedsMyAnswer,
    showLove36Tab && love36NeedsMe,
    pictionaryNeedsMe,
    gomokuNeedsMe,
    hasUnlockedCapsule,
    showGiftWishlistCard && exchangeNeedsMe,
  ].filter(Boolean).length;

  const playActivityItems = [
    { id: 'quiz' as const, icon: Zap, zh: '5 连测', en: '5-Q Sync', dot: quizNeedsMyAnswer },
    { id: 'single' as const, icon: Sparkles, zh: '单题翻牌', en: 'Blind Q', dot: singleNeedsMyAnswer },
    ...(showLove36Tab
      ? [{ id: 'love36' as const, icon: Heart, zh: '36 问', en: '36 Qs', dot: love36NeedsMe }]
      : []),
    { id: 'pictionary' as const, icon: Brush, zh: '你画我猜', en: 'Draw', dot: pictionaryNeedsMe },
    { id: 'gomoku' as const, icon: Grid3x3, zh: '五子棋', en: 'Gomoku', dot: gomokuNeedsMe },
    { id: 'free' as const, icon: Palette, zh: '自由画板', en: 'Canvas', dot: Boolean(remoteCursor) },
  ];

  const handleNavTabClick = (tabId: ActiveTab) => {
    if (tabId === 'play') {
      // Smart-route directly to the highest-priority pending partner activity (F22)
      if (quizNeedsMyAnswer) handleSelectPlayActivity('quiz');
      else if (love36NeedsMe) handleSelectPlayActivity('love36');
      else if (pictionaryNeedsMe) handleSelectPlayActivity('pictionary');
      else if (gomokuNeedsMe) handleSelectPlayActivity('gomoku');
      else if (singleNeedsMyAnswer) handleSelectPlayActivity('single');
      else if (remoteCursor) handleSelectPlayActivity('free');
    }
    handleSwitchTab(tabId);
  };

  if (snapshot.closed) {
    return (
      <RoomClosedScreen
        lang={lang}
        onBackHome={() => {
          removeRecentRoom(roomId);
          clearRoomProfile(roomId);
          onBackHome();
        }}
      />
    );
  }

  return (
    <div className="min-h-screen pb-24 sm:pb-12 relative">
      {/* Celebratory 3-Second Dual Sync-Hold Fireworks / Meteor Shower / First Snow */}
      {syncBurstState !== null && (
        <Suspense fallback={null}>
          <SyncBurstOverlay
            lang={lang}
            burstCount={syncBurstState.count}
            effect={syncBurstState.effect}
            preview={syncBurstState.preview}
            isDark={isDark}
          />
        </Suspense>
      )}

      {/* Bespoke Gentle Nudge Animations & Floating Toast Overlay */}
      <div aria-live="polite">
        {(ripples.length > 0 || unlockToast || arrivalToast || focusToast) && (
          <div className="fixed inset-0 z-40 pointer-events-none flex items-center justify-center overflow-hidden">
            {ripples.length > 0 && (
              <Suspense fallback={null}>
                <NudgeStageOverlay
                  key={ripples[ripples.length - 1].id}
                  nudgeId={ripples[ripples.length - 1].nudgeId}
                  color={ripples[ripples.length - 1].color}
                  isDark={isDark}
                />
              </Suspense>
            )}

            <div className="fixed top-16 inset-x-4 flex flex-col items-center gap-2">
              {arrivalToast && (
                <div
                  role="status"
                  className="px-4 py-2.5 rounded-full text-xs sm:text-sm font-semibold shadow-lg animate-float-toast"
                  style={{
                    backgroundColor: 'var(--terracotta-fill)',
                    color: 'var(--on-terracotta)',
                  }}
                >
                  {arrivalToast}
                </div>
              )}
              {unlockToast && (
                <button
                  type="button"
                  role="status"
                  onClick={() => {
                    setUnlockToast(null);
                    handleSwitchTab('home');
                  }}
                  className="pointer-events-auto cursor-pointer px-4 py-2.5 rounded-full text-xs sm:text-sm font-semibold shadow-lg animate-float-toast inline-flex items-center gap-2 transition-transform active:scale-95"
                  style={{
                    backgroundColor: 'var(--sage-fill)',
                    color: 'var(--on-sage)',
                  }}
                >
                  <span>{unlockToast}</span>
                  <span className="underline underline-offset-2 opacity-90 shrink-0">
                    {t(lang, '去看看 →', 'View →')}
                  </span>
                </button>
              )}
              {focusToast && (
                <div
                  role="status"
                  className="px-4 py-2.5 rounded-full text-xs sm:text-sm font-semibold shadow-lg animate-float-toast"
                  style={{
                    backgroundColor: 'var(--sage-fill)',
                    color: 'var(--on-sage)',
                  }}
                >
                  {focusToast}
                </div>
              )}
              {ripples.map((r) => (
                <div
                  key={`toast-${r.id}`}
                  role="status"
                  className="px-4 py-2.5 rounded-full text-xs sm:text-sm font-medium shadow-lg animate-float-toast backdrop-blur-md"
                  style={{
                    backgroundColor: isDark ? 'rgba(37,41,38,0.94)' : 'rgba(253,251,247,0.95)',
                    color: 'var(--ink)',
                    border: `1.5px solid ${r.color}`,
                  }}
                >
                  {r.message}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Streamlined 4-Control Sticky Header (Roomy >=40px Tap Targets) */}
      <header
        className="sticky top-0 z-30 backdrop-blur-md"
        style={{
          backgroundColor: isDark ? 'rgba(28,31,29,0.86)' : 'rgba(246,241,232,0.86)',
          borderBottom: '1px solid var(--border-warm)',
        }}
      >
        <div className="max-w-2xl lg:max-w-5xl mx-auto px-3.5 sm:px-4 h-14 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <button
              type="button"
              onClick={onBackHome}
              aria-label={t(lang, '返回首页', 'Back to home')}
              className="w-10 h-10 rounded-xl flex items-center justify-center cursor-pointer transition-colors shrink-0"
              style={{
                backgroundColor: 'var(--bg-card)',
                color: 'var(--ink-soft)',
                border: '1px solid var(--border-warm)',
              }}
            >
              <Home className="w-4 h-4" />
            </button>

            <NookSwitcher
              lang={lang}
              currentRoomId={snapshot.roomId}
              currentTitle={
                customLabel ||
                (() => {
                  const p = snapshot.members.find((m) => m.id !== selfId);
                  return p
                    ? t(lang, `与 ${p.nickname}`, `With ${p.nickname}`)
                    : t(lang, '等待对方接受', 'Waiting for +1');
                })()
              }
              isConnected={status === 'connected'}
              partnerOnline={(() => {
                const p = snapshot.members.find((m) => m.id !== selfId);
                return p ? p.online : null;
              })()}
              onSelectRoom={onSwitchRoom}
              onCreateNew={onBackHome}
            />
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleOpenInvite}
              aria-label={t(lang, '分享角落或邀请对方', 'Share nook or invite partner')}
              className="inline-flex items-center gap-1 min-h-[40px] px-3 rounded-full text-xs font-semibold cursor-pointer transition-transform active:scale-95"
              style={{
                backgroundColor: copiedInvite
                  ? 'var(--sage-soft)'
                  : snapshot.members.length < 2
                  ? 'var(--terracotta-soft)'
                  : 'var(--bg-card)',
                color: copiedInvite
                  ? 'var(--sage)'
                  : snapshot.members.length < 2
                  ? 'var(--terracotta)'
                  : 'var(--ink-soft)',
                border: '1px solid var(--border-warm)',
              }}
            >
              {copiedInvite ? <Check className="w-3.5 h-3.5" /> : <Share2 className="w-3.5 h-3.5" />}
              <span>
                {copiedInvite
                  ? t(lang, '已复制', 'Copied')
                  : snapshot.members.length < 2
                  ? t(lang, '邀请', 'Invite')
                  : t(lang, '分享', 'Share')}
              </span>
            </button>
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={t(lang, '切换昼夜氛围', 'Toggle day and night theme')}
              className="w-10 h-10 rounded-full flex items-center justify-center cursor-pointer transition-colors"
              style={{
                backgroundColor: 'var(--bg-card)',
                color: 'var(--ink-soft)',
                border: '1px solid var(--border-warm)',
              }}
            >
              {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={() => {
                setSettingsTab('me');
                setShowInviteFallback(false);
                setShowSettings(true);
              }}
              aria-label={t(lang, '角落设置与语言主题', 'Nook settings, language and theme')}
              className="w-10 h-10 rounded-full flex items-center justify-center cursor-pointer"
              style={{
                backgroundColor: 'var(--bg-card)',
                color: 'var(--ink-soft)',
                border: '1px solid var(--border-warm)',
              }}
            >
              <Settings className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Gentle Action Save-Failure Rollback & Retry Banner */}
        {actionError && (
          <div
            role="alert"
            className="max-w-2xl lg:max-w-5xl mx-auto px-4 pt-2"
          >
            <div
              className="rounded-xl px-3 py-2 flex items-center justify-between gap-2 text-xs"
              style={{
                backgroundColor: 'var(--terracotta-soft)',
                color: 'var(--terracotta)',
                border: '1px solid var(--border-warm)',
              }}
            >
              <span>
                {t(
                  lang,
                  actionError.msg.type === 'delete_note' ? '还没确认作品是否删除，请检查后重试。' : '还没确认刚才的更改是否保存，请检查后重试。',
                  actionError.msg.type === 'delete_note' ? 'Deletion unconfirmed. Check the gallery and retry.' : 'Save unconfirmed. Check your changes and retry.'
                )}
              </span>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={retryLastAction}
                  className="min-h-[30px] px-2.5 rounded-full font-semibold cursor-pointer"
                  style={{ backgroundColor: 'var(--terracotta)', color: '#fff' }}
                >
                  {t(lang, '重试', 'Retry')}
                </button>
                <button
                  type="button"
                  onClick={clearActionError}
                  className="min-h-[30px] px-2 rounded-full cursor-pointer"
                  style={{ color: 'var(--ink-soft)' }}
                >
                  {t(lang, '知道了', 'Dismiss')}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Live Reverse Knock-to-Rejoin Approval Banner (Partner knocked from another browser/app) */}
        {pendingKnockRequest && partnerMember && (
          <div
            data-testid="knock-approval-banner"
            role="alert"
            className="max-w-2xl lg:max-w-5xl mx-auto px-3.5 sm:px-4 pt-2"
          >
            <div
              className="rounded-2xl px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5 text-xs"
              style={{
                backgroundColor: 'var(--terracotta-soft)',
                color: 'var(--ink)',
                border: '1.5px solid var(--terracotta)',
              }}
            >
              <div className="min-w-0 flex-1 space-y-0.5">
                <p className="font-semibold" style={{ color: 'var(--terracotta)' }}>
                  {t(
                    lang,
                    `🚪 有人敲门请求回到「${partnerMember.nickname}」的座位${pendingKnockRequest.deviceHint ? `（${pendingKnockRequest.deviceHint}）` : ''}`,
                    `🚪 Someone knocked to return as “${partnerMember.nickname}”${pendingKnockRequest.deviceHint ? ` (${pendingKnockRequest.deviceHint})` : ''}`
                  )}
                </p>
                <p className="text-[11px]" style={{ color: 'var(--ink-soft)' }}>
                  {pendingKnockRequest.note
                    ? t(
                        lang,
                        `对方附言：「${pendingKnockRequest.note}」· 放行后对方原设备不会掉线。`,
                        `Note: “${pendingKnockRequest.note}” · Their existing browsers stay signed in.`
                      )
                    : t(
                        lang,
                        '确认是 TA 换了微信或浏览器回来再点放行，原有设备不会掉线。',
                        'Approve only if this is your partner switching browsers; their older devices stay signed in.'
                      )}
                </p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  disabled={knockDeciding !== null}
                  onClick={() => void handleDecideKnock('approve')}
                  className="min-h-[34px] px-3 rounded-xl font-semibold cursor-pointer disabled:opacity-55"
                  style={{ backgroundColor: 'var(--sage-fill)', color: 'var(--on-sage)' }}
                >
                  {knockDeciding === 'approve'
                    ? t(lang, '放行中…', 'Approving…')
                    : t(lang, `同意放行回「${partnerMember.nickname}」`, `Let ${partnerMember.nickname} in`)}
                </button>
                <button
                  type="button"
                  disabled={knockDeciding !== null}
                  onClick={() => void handleDecideKnock('reject')}
                  className="min-h-[34px] px-3 rounded-xl font-semibold cursor-pointer disabled:opacity-55"
                  style={{
                    backgroundColor: 'var(--bg-card)',
                    color: 'var(--terracotta)',
                    border: '1px solid var(--border-warm)',
                  }}
                >
                  {knockDeciding === 'reject' ? t(lang, '处理中…', 'Ignoring…') : t(lang, '不是 TA，忽略', 'Ignore')}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Live Two-Step Partner Seat-Return Approval Banner (Issuer Only) */}
        {pendingRejoinApproval && (
          <div
            data-testid="rejoin-approval-banner"
            role="alert"
            className="max-w-2xl lg:max-w-5xl mx-auto px-3.5 sm:px-4 pt-2"
          >
            <div
              className="rounded-2xl px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5 text-xs"
              style={{
                backgroundColor: 'var(--terracotta-soft)',
                color: 'var(--ink)',
                border: '1px solid var(--terracotta)',
              }}
            >
              <div className="min-w-0 flex-1 space-y-0.5">
                <p className="font-semibold" style={{ color: 'var(--terracotta)' }}>
                  {t(
                    lang,
                    `有人正在通过你的回座链接申请回到「${pendingRejoinApproval.targetNickname}」的座位`,
                    `Someone requested to return as “${pendingRejoinApproval.targetNickname}” via your link`
                  )}
                </p>
                <p className="text-[11px]" style={{ color: 'var(--ink-soft)' }}>
                  {t(
                    lang,
                    `${pendingRejoinApproval.pendingRequest?.deviceHint ? `来源设备：${pendingRejoinApproval.pendingRequest.deviceHint} · ` : ''}确认是 TA 本人再点同意，如非本人请直接拒绝并撤销。`,
                    `${pendingRejoinApproval.pendingRequest?.deviceHint ? `Device: ${pendingRejoinApproval.pendingRequest.deviceHint} · ` : ''}Approve only if this is your partner; otherwise reject & revoke.`
                  )}
                </p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  disabled={rejoinDeciding !== null}
                  onClick={() => void handleDecidePartnerRejoin('approve')}
                  className="min-h-[34px] px-3 rounded-xl font-semibold cursor-pointer disabled:opacity-55"
                  style={{ backgroundColor: 'var(--sage-fill)', color: 'var(--on-sage)' }}
                >
                  {rejoinDeciding === 'approve' ? t(lang, '放行中…', 'Approving…') : t(lang, '同意回座', 'Approve')}
                </button>
                <button
                  type="button"
                  disabled={rejoinDeciding !== null}
                  onClick={() => void handleDecidePartnerRejoin('reject')}
                  className="min-h-[34px] px-3 rounded-xl font-semibold cursor-pointer disabled:opacity-55"
                  style={{
                    backgroundColor: 'var(--bg-card)',
                    color: 'var(--terracotta)',
                    border: '1px solid var(--border-warm)',
                  }}
                >
                  {rejoinDeciding === 'reject' ? t(lang, '处理中…', 'Rejecting…') : t(lang, '拒绝并撤销', 'Reject & revoke')}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Gentle Weak-Network Reconnecting Strip */}
        {status === 'reconnecting' && (
          <div
            role="status"
            aria-live="polite"
            className="text-center py-1.5 px-3 text-xs font-medium flex items-center justify-center gap-1.5"
            style={{ backgroundColor: 'var(--terracotta-soft)', color: 'var(--terracotta)' }}
          >
            <WifiOff className="w-3.5 h-3.5 animate-pulse" />
            <span>
              {t(lang, '信号微弱，正在悄悄重连你们的角落…', 'Weak signal — quietly reconnecting...')}
            </span>
          </div>
        )}
      </header>
      {returnStatus && identity.recovery && (
        <div className="mx-auto max-w-2xl px-3.5 pt-3">
          <div role="status" className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm leading-relaxed"
            style={{ backgroundColor: 'var(--sage-soft)' }}>
            <span className="flex-1">
              {returnStatus === 'saving' ? t(lang, '已回到原座位，正在更新云端备份…', 'Seat restored. Updating your backup…')
                : returnStatus === 'saved' ? t(lang, '已回到原座位，云端备份已更新。', 'Seat restored and backed up.')
                : returnStatus === 'failed' ? t(lang, '已回到原座位，云端备份尚未确认。', 'Seat restored. Backup not confirmed.')
                : identity.recovery.via === 'book'
                ? t(lang, `已合并 ${identity.recovery.count} 个角落，已回到原座位。`, `Merged ${identity.recovery.count} nooks. Seat restored.`)
                : t(lang, '已回到原座位。', 'You’re back in your seat.')}
            </span>
            {returnStatus === 'failed' && (
              <button type="button" className="min-h-11 px-2 font-semibold" onClick={() => setBackupAttempt(n => n + 1)}>
                {t(lang, '重试备份', 'Retry backup')}
              </button>
            )}
          </div>
        </div>
      )}

      {/* Main Sanctuary: Single-Column on Mobile, Split Sticky Windowsill + Right Content on Desktop (lg:) */}
      <main className="max-w-2xl lg:max-w-5xl mx-auto px-3.5 sm:px-4 pt-3.5 lg:pt-5 lg:grid lg:grid-cols-12 lg:gap-6 lg:items-start space-y-4 lg:space-y-0">
        {/* Left Stage Column: Sticky Full Windowsill on Desktop, Collapsible Strip on Non-Home Mobile Tabs */}
        <div className="lg:col-span-5 lg:sticky lg:top-20 space-y-3.5">
          <WindowsillStage
            season={season}
            newYear={newYear}
            onCelebrate={() => {
              if (activeTab !== 'home') handleSwitchTab('home');
              window.requestAnimationFrame(() => {
                document.getElementById('nook-sync-section')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
              });
            }}
            lang={lang}
            warmthPoints={snapshot.warmthPoints}
            members={snapshot.members}
            selfId={selfId}
            soundscape={snapshot.soundscape}
            localMuted={!localListening || localMuted}
            isDark={isDark}
            compact={!isDesktop && activeTab !== 'home'}
            lampOn={snapshot.lampOn ?? true}
            windowScene={snapshot.windowScene ?? 'hills'}
            festiveTheme={snapshot.festiveTheme ?? 'none'}
            christmasApple={snapshot.christmasApple ?? null}
            serverClockOffset={serverClockOffset}
            partnerLocalActiveAt={partnerLocalActiveAt}
            partnerDrawing={Boolean(remoteCursor)}
            catWiggling={catWiggling}
            catBubbleText={catBubbleText}
            catCompanion={snapshot.catCompanion}
            copiedInvite={copiedInvite}
            hasUnreadWhisper={hasUnreadPartnerWhisper}
            hasUnlockedCapsule={hasUnlockedCapsule}
            hasFortuneInvite={hasFortuneInvite}
            echoRipples={echoRipples}
            chimePulse={chimePulse}
            sillVoices={snapshot.sillVoices ?? []}
            sillPhotos={snapshot.sillPhotos ?? []}
            fogStrokes={fogStrokes}
            remoteFogTouch={remoteFogTouch}
            onOpenVoiceModal={() => setShowVoiceModal(true)}
            onOpenPhotoModal={handleOpenPhotoModal}
            onFogTouch={(active, x, y) => send({ type: 'fog_touch', active, x, y })}
            onFogStroke={(strokeId, points) => {
              const now = Date.now();
              appendFogStrokeLocal({
                strokeId,
                byId: selfId,
                byName: seated?.nickname ?? '',
                points,
                at: now,
              });
              send({ type: 'fog_stroke', strokeId, points });
            }}
            onFogFingersMeet={handleFogFingersMeet}
            onPetCat={() => {
              const now = Date.now();
              localEchoRef.current.catPetAt = now;
              handleCatPetted({ byId: selfId, byName: seated?.nickname ?? '' }, true);
              send({ type: 'pet_cat' });
            }}
            onOpenCatModal={() => setShowCatModal(true)}
            onPokeSill={(target) => {
              const now = Date.now();
              localEchoRef.current.sillTarget = target;
              localEchoRef.current.sillNote = undefined;
              localEchoRef.current.sillAt = now;
              handleSillPoked(
                {
                  id: `local-${now}`,
                  target,
                  byId: selfId,
                  byName: seated?.nickname ?? '',
                  at: now,
                  lampOn: target === 'lamp' ? !(snapshot.lampOn ?? true) : snapshot.lampOn,
                },
                true
              );
              send({ type: 'poke_sill', target });
            }}
            onSkyEcho={(x, y, note) => {
              const now = Date.now();
              localEchoRef.current.sillTarget = 'echo';
              localEchoRef.current.sillNote = note;
              localEchoRef.current.sillAt = now;
              handleSillPoked(
                {
                  id: `local-echo-${now}`,
                  target: 'echo',
                  byId: selfId,
                  byName: seated?.nickname ?? '',
                  at: now,
                  x,
                  y,
                  note,
                },
                true
              );
              send({ type: 'poke_sill', target: 'echo', x, y, note });
            }}
            onPlayChimeNote={(note) => {
              const now = Date.now();
              localEchoRef.current.sillTarget = 'chime_note';
              localEchoRef.current.sillNote = note;
              localEchoRef.current.sillAt = now;
              handleSillPoked(
                {
                  id: `local-chime-${now}`,
                  target: 'chime_note',
                  byId: selfId,
                  byName: seated?.nickname ?? '',
                  at: now,
                  note,
                },
                true
              );
              send({ type: 'poke_sill', target: 'chime_note', note });
            }}
            onOpenPaperBoat={() => {
              setPaperBoatDismissed(true);
              setHasUnseenLiveWhisper(false);
              const latest = snapshot.whispers?.[0];
              if (latest) {
                seenWhisperBaselineRef.current = Math.max(seenWhisperBaselineRef.current, latest.createdAt);
                markWhisperSeen(roomId, latest.createdAt);
              }
              if (activeTab !== 'home') handleSwitchTab('home');
              window.setTimeout(() => {
                document.getElementById('nook-whisper-section')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
              }, 60);
            }}
            onOpenGlowingEnvelope={() => {
              handleSwitchTab('memories');
              window.setTimeout(() => {
                document.getElementById('nook-capsule-section')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
              }, 120);
            }}
            onOpenFortuneBeacon={() => {
              setFortuneForcedOpen(n => n + 1);
              if (activeTab !== 'home') handleSwitchTab('home');
              window.setTimeout(() => {
                document.getElementById('nook-fortune-section')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
              }, 60);
            }}
            onChangeWindowScene={(scene) => send({ type: 'set_window_scene', scene })}
            onToggleFestive={(festiveTheme) => send({ type: 'set_festive_theme', festiveTheme })}
            onOpenKeepsakes={() => setShowKeepsakes(true)}
            onSelectMood={(mood) => send({ type: 'set_mood', mood })}
            onInvitePartner={handleOpenInvite}
            onToggleMute={handleToggleMute}
            onExpandSill={() => handleSwitchTab('home')}
          />

          {/* Public Hallway Waiting Banner (host can unlist anytime; auto-unlists as soon as +1 steps in) */}
          {snapshot.isPublicHallway && snapshot.members.length < 2 && (
            <div
              className="rounded-2xl px-3.5 py-2.5 flex items-center justify-between gap-2.5 text-xs"
              style={{
                backgroundColor: 'var(--amber-soft)',
                border: '1px solid var(--border-warm)',
              }}
            >
              <div className="flex items-center gap-2 min-w-0">
                <Lamp className="w-4 h-4 shrink-0" style={{ color: 'var(--amber)' }} />
                <span className="leading-snug" style={{ color: 'var(--ink)' }}>
                  {t(
                    lang,
                    '这扇窗正亮灯挂在「偶遇走廊」等有缘人（第 2 人进来后自动转为私密）',
                    'Lit in the public Hallway — automatically turns private once someone steps in'
                  )}
                </span>
              </div>
              <button
                type="button"
                onClick={() => send({ type: 'update_room_settings', unlistHallway: true })}
                className="min-h-[34px] px-3 rounded-full text-xs font-semibold shrink-0 cursor-pointer"
                style={{
                  backgroundColor: 'var(--bg-card)',
                  color: 'var(--ink-soft)',
                }}
              >
                {t(lang, '撤下', 'Unlist')}
              </button>
            </div>
          )}

          {/* Fallback Audio Unlock Banner (only if user explicitly opted in to listen and browser blocked autoplay) */}
          {snapshot.soundscape.active && localListening && needsAudioTap && !localMuted && (
            <button
              type="button"
              onClick={handleJoinListening}
              className="w-full min-h-[48px] flex items-center justify-between gap-3 px-4 py-2.5 rounded-2xl text-xs font-medium cursor-pointer transition-opacity hover:opacity-95"
              style={{
                backgroundColor: 'var(--sage-soft)',
                color: 'var(--sage)',
                border: '1px solid var(--sage)',
              }}
            >
              <span className="flex items-center gap-2 text-left">
                <Volume2 className="w-4 h-4 shrink-0" />
                {t(
                  lang,
                  '对方点亮了窗外声音，轻点此处加入同听',
                  'Your partner turned on the soundscape — tap to listen along'
                )}
              </span>
              <span
                className="px-3 py-1 rounded-full text-xs font-semibold shrink-0"
                style={{ backgroundColor: 'var(--sage-fill)', color: 'var(--on-sage)' }}
              >
                {t(lang, '加入同听', 'Listen')}
              </span>
            </button>
          )}
        </div>

        {/* Right Interactive Column: Top 4-Tab Nav on Tablet/Desktop + Active Panel */}
        <div className="lg:col-span-7 space-y-4">
        {/* Desktop/Tablet 4-Tab Segmented Switcher (Mobile uses Bottom Thumb-Dock) */}
        <nav
          aria-label={t(lang, '角落模块切换', 'Nook sections')}
          className="hidden sm:grid grid-cols-4 gap-1 p-1 rounded-[18px]"
          style={{
            backgroundColor: 'var(--bg-muted)',
          }}
        >
          {navTabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                aria-current={active ? 'page' : undefined}
                onClick={() => handleNavTabClick(tab.id)}
                className="relative flex items-center justify-center gap-1.5 min-h-[42px] rounded-2xl text-sm font-semibold transition-all cursor-pointer"
                style={{
                  backgroundColor: active ? 'var(--bg-card)' : 'transparent',
                  color: active ? 'var(--ink)' : 'var(--ink-soft)',
                  boxShadow: active ? '0 2px 8px rgba(0,0,0,0.06)' : 'none',
                }}
              >
                <Icon className="w-4 h-4" />
                <span>{t(lang, tab.zh, tab.en)}</span>
                {tab.dot && (
                  <span
                    className="w-2 h-2 rounded-full"
                    style={{ backgroundColor: 'var(--terracotta-fill)' }}
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Keep panels mounted via CSS hidden so switching tabs NEVER wipes drafts or canvas! */}

        {/* TAB 1: HOME (窗台) — Ultra-clean Solo Waiting Room or 2-Person Living Sanctuary */}
        <div className={activeTab === 'home' ? 'space-y-4' : 'hidden'}>
          {snapshot.members.length === 2 &&
            (snapshot.vibe !== 'icebreaker' ||
              fortuneInvite ||
              Boolean(unheardPartnerVoice) ||
              Boolean(unseenPartnerPhoto)) && (
            <NextActionBanner
              lang={lang}
              selfId={selfId}
              partner={partnerMember}
              quizRound={snapshot.quizRound ?? null}
              promptRound={snapshot.promptRound}
              pictionary={snapshot.pictionary ?? null}
              gomoku={snapshot.gomoku ?? null}
              fortuneInvite={fortuneInvite}
              timeCapsules={snapshot.timeCapsules ?? []}
              unheardVoice={unheardPartnerVoice}
              unseenPhoto={unseenPartnerPhoto}
              onNavigate={(target) => {
                if (target.openModal === 'voice') {
                  setShowVoiceModal(true);
                  return;
                }
                if (target.openModal === 'photo') {
                  handleOpenPhotoModal();
                  return;
                }
                if (target.playMode) handleSelectPlayActivity(target.playMode);
                if (target.tab === 'home') setFortuneForcedOpen(n => n + 1);
                else handleSwitchTab(target.tab);
                if (target.scrollToId) {
                  window.setTimeout(() => {
                    document
                      .getElementById(target.scrollToId!)
                      ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                  }, 180);
                }
              }}
            />
          )}
          {snapshot.members.length === 2 && (
            <p className="text-xs text-center" style={{ color: 'var(--ink-soft)' }}>
              {todayMinutes
                ? t(lang, `今天一起在线约 ${todayMinutes} 分钟`, `About ${todayMinutes} min online together today`)
                : partnerMember?.online
                  ? t(lang, '今天刚刚一起坐下', 'Just settled in together today')
                  : t(lang, '今天的窗台，等你们一起坐坐', 'A fresh day at your windowsill')}
            </p>
          )}
          {snapshot.members.length >= 2 && todayCelebrations.length > 0 && (
            <div
              className="nook-card rounded-[20px] p-3.5 sm:p-4 flex items-center justify-between gap-3 flex-wrap"
              style={{
                backgroundColor: 'var(--terracotta-soft)',
                border: '1px solid rgba(176, 98, 66, 0.28)',
              }}
            >
              <div className="min-w-0 space-y-0.5">
                <div className="text-sm font-serif-editorial font-semibold" style={{ color: 'var(--terracotta)' }}>
                  🎉 {t(lang, `今天是「${todayCelebrations[0].titleZh}」`, `Today is ${todayCelebrations[0].titleEn}`)}
                </div>
                <p className="text-xs" style={{ color: 'var(--ink-soft)' }}>
                  {t(lang, todayCelebrations[0].subtitleZh, todayCelebrations[0].subtitleEn)}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0 flex-wrap">
                <button
                  type="button"
                  onClick={triggerCelebrationFireworks}
                  className="min-h-[36px] px-3 rounded-xl text-xs font-semibold cursor-pointer"
                  style={{ backgroundColor: 'var(--terracotta-fill)', color: 'var(--on-terracotta)' }}
                >
                  🎆 {t(lang, '放烟花', 'Fireworks')}
                </button>
                {selfMember && partnerMember && (
                  <button
                    type="button"
                    onClick={() => {
                      const celebration = todayCelebrations[0];
                      if (!celebration) return;
                      void import('@web/lib/polaroidExport').then(({ generateAnniversaryPolaroid }) => {
                        const card = generateAnniversaryPolaroid({
                          title: t(lang, celebration.titleZh, celebration.titleEn),
                          subtitle: t(lang, celebration.subtitleZh, celebration.subtitleEn),
                          date: celebration.date,
                          daysTogether: companionMilestones.daysTogether,
                          memberAName: selfMember.nickname,
                          memberAAvatar: selfMember.avatar,
                          memberBName: partnerMember.nickname,
                          memberBAvatar: partnerMember.avatar,
                          lang,
                        });
                        if (card) setPolaroidPreview(card);
                      });
                    }}
                    className="min-h-[36px] px-3 rounded-xl text-xs font-semibold cursor-pointer"
                    style={{ backgroundColor: 'var(--bg-card)', color: 'var(--terracotta)' }}
                  >
                    🎂 {t(lang, '纪念卡', 'Keepsake')}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleSwitchTab('memories')}
                  className="min-h-[36px] px-3 rounded-xl text-xs font-semibold cursor-pointer"
                  style={{ backgroundColor: 'var(--bg-card)', color: 'var(--ink)' }}
                >
                  🎁 {t(lang, '交换礼物', 'Exchange Gifts')}
                </button>
              </div>
            </div>
          )}
          {snapshot.members.length < 2 ? (
            <SoloConnectCard
              lang={lang}
              roomId={snapshot.roomId}
              roomVibe={snapshot.vibe}
              hasPendingQuiz={Boolean(
                snapshot.quizRound &&
                  !snapshot.quizRound.revealed &&
                  snapshot.quizRound.submittedIds.includes(selfId)
              )}
              onOpenInviteModal={(tab) => handleOpenInvite(tab)}
              onStartQuizFirst={() => {
                if (
                  snapshot.vibe === 'icebreaker' &&
                  (!snapshot.quizRound || snapshot.quizRound.revealed)
                ) {
                  send({ type: 'start_quiz', quizId: 'icebreaker_quiz' });
                }
                handleSelectPlayActivity('quiz');
                handleSwitchTab('play');
              }}
              onStartDrawFirst={() => {
                handleSelectPlayActivity('pictionary');
                handleSwitchTab('play');
              }}
            />
          ) : snapshot.vibe === 'icebreaker' ? (
            <Suspense fallback={null}>
              <IcebreakerFlowCard
                lang={lang}
                roomId={snapshot.roomId}
                partner={partnerMember}
                quizRound={snapshot.quizRound ?? null}
                quizHistory={snapshot.quizHistory ?? []}
                pictionary={snapshot.pictionary ?? null}
                gomoku={snapshot.gomoku ?? null}
                doodleStrokes={snapshot.doodleStrokes}
                whispers={snapshot.whispers ?? []}
                onStartIcebreakerQuiz={() => {
                  handleSelectPlayActivity('quiz');
                  handleSwitchTab('play');
                }}
                onStartMiniGame={() => {
                  handleSelectPlayActivity('pictionary');
                  handleSwitchTab('play');
                }}
                onDrawRescueTopic={(depth) => {
                  const excludeIds = [
                    ...(snapshot.seenPromptIds ?? []),
                    ...snapshot.promptHistory.map((h) => h.promptId),
                    ...(snapshot.promptRound ? [snapshot.promptRound.promptId] : []),
                  ];
                  handleSelectPlayActivity('single');
                  handleSwitchTab('play');
                  void import('@shared/prompts').then(({ pickIcebreakerPromptByDepth }) => {
                    const card = pickIcebreakerPromptByDepth(depth, excludeIds);
                    send({ type: 'draw_prompt', packId: 'icebreaker', promptId: card.id });
                  });
                }}
                onSendGreetingWhisper={(text) => send({ type: 'send_whisper', text })}
                onUpgradeVibe={(nextVibe) => send({ type: 'update_room_settings', vibe: nextVibe })}
              />
            </Suspense>
          ) : null}

          <div id="nook-whisper-section">
            <QuietPresencePanel
            season={season}
            lang={lang}
            roomVibe={snapshot.vibe}
            festiveTheme={snapshot.festiveTheme ?? 'none'}
            soloMode={snapshot.members.length < 2}
            soundscape={snapshot.soundscape}
            recentNudge={snapshot.recentNudge}
            whispers={snapshot.whispers ?? []}
            seenWhisperBaseline={seenWhisperBaselineRef.current}
            members={snapshot.members}
            selfId={selfId}
            localVolume={localVolume}
            localListening={localListening}
            localMuted={!localListening || localMuted}
            onJoinListening={handleJoinListening}
            onLeaveListening={handleLeaveListening}
            onSendNudge={(nudgeId) => {
              const now = Date.now();
              localEchoRef.current.nudgeId = nudgeId;
              localEchoRef.current.nudgeAt = now;
              handleIncomingNudge(
                {
                  id: `local-nudge-${now}`,
                  nudgeId,
                  fromId: selfId,
                  fromName: seated?.nickname ?? '',
                  fromAvatar: seated?.avatar ?? 'cat',
                  createdAt: now,
                },
                true
              );
              send({ type: 'send_nudge', nudgeId });
            }}
            onSendWhisper={(text, requestId) => send({ type: 'send_whisper', text, requestId })}
            onDeleteWhisper={(whisperId) => send({ type: 'delete_whisper', whisperId })}
            onToggleWhisperLike={(whisperId) => send({
              type: 'toggle_whisper_like', whisperId,
              active: !snapshot.whispers?.find((w) => w.id === whisperId)?.likedBy?.includes(selfId),
            })}
            onToggleSound={handleToggleSound}
            onChangeVolume={(vol) => {
              const clamped = Math.max(0, Math.min(1, vol));
              setLocalVolume(clamped);
              try {
                if (clamped >= 0.05) localStorage.setItem('twonook:sound-vol:v1', clamped.toFixed(2));
              } catch {
                // ignore
              }
              if (clamped > 0) {
                setLocalListening(true);
                setLocalMuted(false);
                audioEngine.setMuted(false);
              }
              audioEngine.setVolume(clamped);
            }}
            onToggleMute={handleToggleMute}
            onOpenVoiceModal={() => setShowVoiceModal(true)}
            onOpenPhotoModal={handleOpenPhotoModal}
            unheardVoiceCount={unheardPartnerVoices.length}
            hasNewPhoto={Boolean(unseenPartnerPhoto)}
            focusSlot={
              <div className="space-y-2.5">
                <button
                  type="button"
                  onClick={() => handleSwitchTab('routine')}
                  className="w-full flex items-center justify-between gap-2 min-h-[36px] px-1 text-left cursor-pointer"
                >
                  <span className="inline-flex items-center gap-2 text-xs font-semibold" style={{ color: 'var(--ink-soft)' }}>
                    <Timer className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--amber)' }} />
                    <span>
                      {snapshot.focus.active
                        ? t(lang, '同屏专注进行中 · 点此查看', 'Quiet focus in progress')
                        : t(lang, '同屏专注钟 · 听着雨声安静待一会儿', 'Quiet focus timer · study or unwind together')}
                    </span>
                    {snapshot.focus.active && (
                      <span
                        className="w-2 h-2 rounded-full shrink-0 animate-pulse"
                        style={{ backgroundColor: 'var(--sage)' }}
                      />
                    )}
                  </span>
                  <span style={{ color: 'var(--ink-faint)' }}>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </span>
                </button>
              </div>
            }
          />
          </div>

          {reminderFor === selfId && !isSession(loadVaultCode()) && seated?.seatCode && (
            <aside className="px-2 flex gap-3 items-start">
              <KeyRound aria-hidden="true" className="mt-1 shrink-0" size={17} style={{ color: 'var(--sage)' }} />
              <div className="min-w-0">
                <p className="text-sm font-semibold">
                  {(snapshot.wallNoteTotalCount ?? 0) > 0 || (snapshot.timeCapsules?.length ?? 0) > 0
                    ? t(lang, '给这些珍贵回忆留一把钥匙', 'Keep a key for these memories')
                    : t(lang, '给自己留一把钥匙', 'Keep a key for your next visit')}
                </p>
                <p className="text-xs mt-1 leading-relaxed" style={{ color: 'var(--ink-soft)' }}>
                  {(snapshot.wallNoteTotalCount ?? 0) > 0 || (snapshot.timeCapsules?.length ?? 0) > 0
                    ? t(
                        lang,
                        '设个专属名和个人密码，以后换手机或微信清缓存，角落里的画作、纸条和慢递信都能一秒找回。',
                        'Set a personal name and password so your drawings, notes, and capsules always return on any device.'
                      )
                    : t(
                        lang,
                        '设置专属名和个人密码，换手机也能找回所有已关联的角落。',
                        'Set a personal name and password to recover linked nooks on a new device.'
                      )}
                </p>
                <div className="flex gap-3 items-center">
                  <button type="button" className="min-h-[44px] text-xs font-semibold cursor-pointer"
                    style={{ color: 'var(--sage)' }}
                    onClick={() => { setSettingsTab('me'); setShowInviteFallback(false); setShowSettings(true); }}>
                    {t(lang, '查看个人钥匙', 'View my key')}
                  </button>
                  <button type="button" className="min-h-[44px] px-2 text-xs cursor-pointer"
                    style={{ color: 'var(--ink-soft)' }}
                    onClick={() => { markSeatReminder(roomId, selfId, true); setReminderFor(null); }}>
                    {t(lang, '稍后再说', 'Later')}
                  </button>
                </div>
              </div>
            </aside>
          )}

          {/* Tonight's Quiet Exchange — Daily low-pressure real emotional check-in (2-person rooms) */}
          {snapshot.members.length >= 2 && (
            <Suspense fallback={null}>
              <DailyExchangeCard
                lang={lang}
                roomId={snapshot.roomId}
                selfId={selfId}
                members={snapshot.members}
                exchanges={snapshot.dailyExchanges ?? []}
                onSubmit={(payload) => send({ type: 'daily_exchange_submit', ...payload })}
                onReact={(dateKey, targetMemberId, reaction) =>
                  send({ type: 'daily_exchange_react', dateKey, targetMemberId, reaction })
                }
              />
            </Suspense>
          )}

          {/* Prominent Shared Spectacle (Fireworks / Meteor Shower / First Snow) — Always discoverable on Home! */}
          {snapshot.members.length >= 2 && (
            <div id="nook-sync-section" className="nook-card rounded-[20px] p-3.5 sm:p-4">
              <SyncHoldOrb
                lang={lang}
                selfId={selfId}
                members={snapshot.members}
                syncHold={snapshot.syncHold ?? null}
                onSyncHold={(holding, burst, effect) =>
                  send({ type: 'sync_hold', holding, burst, effect })
                }
                onSoloPreview={(effect) => {
                  audioEngine.playGentleChime('jingle');
                  audioEngine.playGentleChime('reveal');
                  setSyncBurstState({
                    count: (snapshot.syncHold?.burstCount ?? 0) + 1,
                    effect,
                    preview: true,
                  });
                  window.setTimeout(() => setSyncBurstState(null), 4200);
                }}
              />
            </div>
          )}

          {/* Daily Sill Fortune — collapsed to a single whisper bar on Home until tapped */}
          {snapshot.members.length >= 2 && (
            <div id="nook-fortune-section">
              <DailyFortuneCard
                lang={lang}
                roomId={snapshot.roomId}
                selfId={selfId}
                members={snapshot.members}
                dailyFortune={snapshot.dailyFortune ?? null}
                forceOpen={fortuneForcedOpen}
                serverNow={snapshot.serverNow}
                onDrawDailyFortune={() => send({ type: 'draw_daily_fortune' })}
                onInvite={() => send({type:'invite_daily_fortune', requestId: createPrivateId()})}
                onShare={() => setShowInviteModal(true)}
              />
            </div>
          )}
        </div>

        {/* TAB 2: PLAY (一起玩) — Unified full-visibility tabletop tray (zero clipped horizontal scroll!) */}
        {visitedTabs.has('play') && (
        <div className={activeTab === 'play' ? 'space-y-3' : 'hidden'}>
          <div
            role="tablist"
            ref={playTabs}
            aria-label={t(lang, '一起玩项目切换', 'Choose a game')}
            className="grid grid-cols-3 sm:flex sm:flex-wrap items-center gap-1 p-1 rounded-[18px]"
            style={{
              backgroundColor: 'var(--bg-muted)',
              border: '1px solid var(--border-warm)',
            }}
          >
            {playActivityItems.map((item) => {
              const Icon = item.icon;
              const active = playActivity === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    triggerHaptic(8);
                    handleSelectPlayActivity(item.id);
                  }}
                  className="relative min-h-[36px] px-2 sm:px-3.5 rounded-[13px] text-xs font-semibold whitespace-nowrap inline-flex items-center justify-center gap-1 sm:gap-1.5 cursor-pointer transition-all active:scale-[0.97]"
                  style={{
                    backgroundColor: active ? 'var(--sage-fill)' : 'transparent',
                    color: active ? 'var(--on-sage)' : 'var(--ink-soft)',
                  }}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{t(lang, item.zh, item.en)}</span>
                  {item.dot && (
                    <span
                      className="w-1.5 h-1.5 rounded-full shrink-0"
                      style={{
                        backgroundColor: active ? 'var(--on-sage)' : 'var(--terracotta-fill)',
                      }}
                    />
                  )}
                </button>
              );
            })}
          </div>

          <Suspense
            fallback={
              <div className="nook-card rounded-[20px] p-8 text-center text-xs" style={{ color: 'var(--ink-faint)' }}>
                {t(lang, '正在铺开桌面…', 'Setting up...')}
              </div>
            }
          >
            {visitedPromptGroup && (
              <div className={playActivity === 'quiz' || playActivity === 'single' ? '' : 'hidden'}>
                <BlindPromptPanel
                  season={season}
                  lang={lang}
                  roomId={snapshot.roomId}
                  roomVibe={snapshot.vibe}
                  subMode={playActivity === 'single' ? 'single' : 'quiz'}
                  onChangeSubMode={(mode) => handleSelectPlayActivity(mode === 'single' ? 'single' : 'quiz')}
                  hideSubTabs
                  quizRound={snapshot.quizRound ?? null}
                  quizHistory={snapshot.quizHistory ?? []}
                  seenQuizQuestionIds={snapshot.seenQuizQuestionIds ?? []}
                  promptRound={snapshot.promptRound}
                  promptHistory={snapshot.promptHistory}
                  seenPromptIds={snapshot.seenPromptIds ?? []}
                  members={snapshot.members}
                  selfId={selfId}
                  copiedInvite={copiedInvite}
                  onInvitePartner={handleOpenInvite}
                  onStartQuiz={(quizId) => send({ type: 'start_quiz', quizId })}
                  onSubmitQuiz={(roundId, picks) => send({ type: 'submit_quiz', roundId, picks })}
                  onDrawPrompt={(packId, promptId, customQuestion) =>
                    send({ type: 'draw_prompt', packId, promptId, customQuestion })
                  }
                  onTypingChange={(isTyping) => send({ type: 'prompt_typing', isTyping })}
                  onSubmitAnswer={(roundId, answer) => send({ type: 'submit_prompt', roundId, answer })}
                  onReact={(roundId, targetMemberId, reaction) =>
                    send({ type: 'react_prompt', roundId, targetMemberId, reaction })
                  }
                  onOpenPolaroid={(p) => setPolaroidPreview(p)}
                />
              </div>
            )}

            {visitedLove36 && (
              <div className={playActivity === 'love36' ? '' : 'hidden'}>
                <Love36Panel
                  lang={lang}
                  selfId={selfId}
                  members={snapshot.members}
                  createdAt={snapshot.createdAt}
                  metDate={snapshot.metDate ?? null}
                  love36={love36State}
                  onAnswer={(questionId, answer) =>
                    send({ type: 'love36_answer', questionId, answer })
                  }
                  onOpenPolaroid={(p) => setPolaroidPreview(p)}
                  onCelebrateFireworks={triggerCelebrationFireworks}
                />
              </div>
            )}

            {visitedDoodleGroup && (
              <div
                className={
                  playActivity === 'pictionary' || playActivity === 'gomoku' || playActivity === 'free'
                    ? ''
                    : 'hidden'
                }
              >
                <DoodleWallPanel
                  lang={lang}
                  isDark={isDark}
                  isVisible={
                    activeTab === 'play' &&
                    (playActivity === 'pictionary' || playActivity === 'gomoku' || playActivity === 'free')
                  }
                  subMode={
                    playActivity === 'pictionary' || playActivity === 'gomoku' ? playActivity : 'free'
                  }
                  onChangeSubMode={(mode) => handleSelectPlayActivity(mode)}
                  hideSubTabs
                  strokes={snapshot.doodleStrokes}
                  pictionaryStrokes={snapshot.pictionaryStrokes ?? []}
                  template={snapshot.doodleTemplate ?? 'blank'}
                  wallNotes={snapshot.wallNotes}
                  pictionary={snapshot.pictionary ?? null}
                  gomoku={snapshot.gomoku ?? null}
                  members={snapshot.members}
                  selfId={selfId}
                  remoteCursor={remoteCursor}
                  onChangeTemplate={(template) => send({ type: 'set_doodle_template', template })}
                  onStrokeStart={(stroke, board) => send({ type: 'stroke_start', board, stroke })}
                  onStrokeAppend={(strokeId, points, board) =>
                    send({ type: 'stroke_append', board, strokeId, points })
                  }
                  onStrokeEnd={(strokeId, board) => send({ type: 'stroke_end', board, strokeId })}
                  onUndo={(board) => send({ type: 'doodle_undo', board })}
                  onClear={(board) => send({ type: 'doodle_clear', board })}
                  onPinNote={(caption) => send({ type: 'pin_note', caption })}
                  onDeleteNote={(noteId) => send({ type: 'delete_note', noteId })}
                  onOpenPolaroid={(p) => setPolaroidPreview(p)}
                  onPictionaryStart={(clearCanvas) => send({ type: 'pictionary_start', clearCanvas })}
                  onPictionaryGuess={(roundId, text) => send({ type: 'pictionary_guess', roundId, text })}
                  onPictionaryHint={(roundId) => send({ type: 'pictionary_hint', roundId })}
                  onPictionaryStop={() => send({ type: 'pictionary_stop', roundId: snapshot.pictionary?.roundId })}
                  onGomokuMove={(index) => send({ type: 'gomoku_move', index })}
                  onGomokuReset={(swapFirst, action) => send({ type: 'gomoku_reset', swapFirst, action })}
                />
              </div>
            )}

          </Suspense>
        </div>
        )}

        {visitedTabs.has('routine') && (
          <div className={activeTab === 'routine' ? 'space-y-4' : 'hidden'}>
            <Suspense fallback={<p role="status">{t(lang, '正在准备自律工具…', 'Loading routine…')}</p>}>
              <FocusTimerCard
                lang={lang}
                focus={snapshot.focus}
                members={snapshot.members}
                selfId={selfId}
                onStartFocus={(durationSec, label) =>
                  send({ type: 'set_focus', action: 'start', durationSec, label })
                }
                onStopFocus={() => send({ type: 'set_focus', action: 'stop' })}
                onCompleteFocus={handleCompleteFocus}
              />
              <WellnessCompanionCard
                lang={lang}
                selfId={selfId}
                members={snapshot.members}
                serverNow={snapshot.serverNow}
                workoutSession={snapshot.workoutSession ?? null}
                workoutLogs={snapshot.workoutLogs ?? []}
                mealLogs={snapshot.mealLogs ?? []}
                onWorkoutAction={(action, payload) =>
                  send({
                    type: 'workout_action',
                    action,
                    activity: payload?.activity,
                    customLabel: payload?.customLabel,
                    durationSec: payload?.durationSec,
                    note: payload?.note,
                  })
                }
                onWorkoutCheer={(logId) => send({
                  type: 'workout_cheer', logId,
                  active: !snapshot.workoutLogs?.find((entry) => entry.id === logId)?.cheeredBy?.includes(selfId),
                })}
                onMealAdd={(mealType, tag, text) => send({ type: 'meal_add', mealType, tag, text })}
                onMealCheer={(mealId, cheer) => send({
                  type: 'meal_cheer', mealId, cheer,
                  active: snapshot.mealLogs?.find((entry) => entry.id === mealId)?.cheers?.[selfId] !== cheer,
                })}
                onMealDelete={(mealId) => send({ type: 'meal_delete', mealId })}
                onPlayRecommendedTrack={(track) => handleToggleSound(track, true)}
              />
            </Suspense>
          </div>
        )}

        {/* TAB 4: MEMORIES (记忆) — Curated album: Letters -> Polaroid Wall -> Timeline -> Bucket List */}
        {visitedTabs.has('memories') && (
        <div className={activeTab === 'memories' ? 'space-y-4' : 'hidden'}>
          <Suspense
            fallback={
              <div className="nook-card rounded-[20px] p-8 text-center text-xs" style={{ color: 'var(--ink-faint)' }}>
                {t(lang, '正在翻开角落记忆…', 'Loading memories...')}
              </div>
            }
          >
            <CareCorner
              lang={lang} selfId={selfId} state={snapshot.care} members={snapshot.members}
              onAction={send}
              onChess={() => { handleSelectPlayActivity('gomoku'); handleSwitchTab('play'); }}
            />
            <div id="nook-capsule-section">
              <TimeCapsuleCard
                lang={lang}
                capsules={snapshot.timeCapsules ?? []}
                members={snapshot.members}
                selfId={selfId}
                serverNow={snapshot.serverNow}
                onCreateCapsule={(title, unlockAt, letter, immediate) =>
                  send({ type: 'create_capsule', title, unlockAt, letter, immediate })
                }
                onSealCapsule={(capsuleId, letter) =>
                  send({ type: 'seal_capsule', capsuleId, letter })
                }
                onReplyCapsule={(capsuleId, letter, unlockAt, immediate) =>
                  send({ type: 'reply_capsule', capsuleId, letter, unlockAt, immediate })
                }
                onDeleteCapsuleReply={(capsuleId, replyId) =>
                  send({ type: 'delete_capsule_reply', capsuleId, replyId })
                }
                onDeleteCapsule={(capsuleId) => send({ type: 'delete_capsule', capsuleId })}
              />
            </div>

            <PolaroidGalleryWall
              lang={lang}
              isDark={isDark}
              roomId={snapshot.roomId}
              selfId={selfId}
              seatToken={identity?.seatToken}
              wallNotes={snapshot.wallNotes}
              wallNoteTotalCount={snapshot.wallNoteTotalCount}
              wallVersion={snapshot.wallVersion}
              members={snapshot.members}
              unlockedStageCount={unlockedStageCount}
              totalStageCount={WINDOWSILL_MILESTONES.length}
              onDeleteNote={(noteId) => send({ type: 'delete_note', noteId })}
              onOpenPolaroid={setPolaroidPreview}
              onOpenKeepsakes={() => setShowKeepsakes(true)}
              onOpenCanvas={() => {
                handleSelectPlayActivity('free');
                handleSwitchTab('play');
              }}
            />

            <MemoryTimeline
              lang={lang}
              selfId={selfId}
              snapshot={snapshot}
              onPreview={setPolaroidPreview}
              onJumpTo={(target) => {
                if (target === 'play-quiz') {
                  handleSelectPlayActivity('quiz');
                  handleSwitchTab('play');
                } else if (target === 'play-prompt') {
                  handleSelectPlayActivity('single');
                  handleSwitchTab('play');
                } else if (target === 'play-free') {
                  handleSelectPlayActivity('free');
                  handleSwitchTab('play');
                } else if (target === 'memories-capsule') {
                  document.getElementById('nook-capsule-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }
              }}
            />

            <BucketListCard
              lang={lang}
              items={snapshot.bucketList ?? []}
              canDrawGift={showGiftWishlistCard && companionMilestones.giftsUnlocked}
              partnerHiddenGiftCount={showGiftWishlistCard ? partnerHiddenGiftCount : 0}
              onDrawGiftForBucket={(bucketItemId) =>
                send({ type: 'gift_draw_for_bucket', bucketItemId })
              }
              onAdd={(text) => send({ type: 'bucket_add', text })}
              onToggle={(itemId, memoryNote) => {
                const item = snapshot.bucketList?.find((entry) => entry.id === itemId);
                if (item) send({
                  type: 'bucket_toggle', itemId, memoryNote,
                  done: !item.done, expectedVersion: item.version ?? 0,
                });
              }}
              onDelete={(itemId) => send({ type: 'bucket_delete', itemId })}
            />

            {showGiftWishlistCard && (
              <GiftWishlistCard
                lang={lang}
                selfId={selfId}
                members={snapshot.members}
                createdAt={snapshot.createdAt}
                metDate={snapshot.metDate ?? null}
                gifts={snapshot.giftWishlist ?? []}
                anniversaries={snapshot.anniversaries ?? []}
                giftExchange={giftExchangeState}
                love36Count={love36State.revealedIds.length}
                onSetMetDate={(date) => send({ type: 'set_met_date', date })}
                onAddGift={(title, note) => send({ type: 'gift_add', title, note })}
                onDeleteGift={(giftId) => send({ type: 'gift_delete', giftId })}
                onMarkGiftExchanged={(giftId) => send({ type: 'gift_mark_exchanged', giftId })}
                onExchangeReady={(ready, occasionTitle) =>
                  send({ type: 'gift_exchange_ready', ready, occasionTitle })
                }
                onExchangeComplete={() => send({ type: 'gift_exchange_complete' })}
                onExchangeReset={() => send({ type: 'gift_exchange_reset' })}
                onAddAnniversary={(kind, title, date) =>
                  send({ type: 'anniversary_add', kind, title, date })
                }
                onDeleteAnniversary={(anniversaryId) =>
                  send({ type: 'anniversary_delete', anniversaryId })
                }
                onCelebrateFireworks={triggerCelebrationFireworks}
              />
            )}

            {!pwaInstall.standalone &&
              !pwaInstall.dismissed &&
              (snapshot.members.length >= 2 ||
                snapshot.wallNotes.length > 0 ||
                (snapshot.timeCapsules?.length ?? 0) > 0 ||
                (snapshot.quizHistory?.length ?? 0) > 0) && (
                <div
                  className="nook-card rounded-[20px] p-3.5 sm:p-4 space-y-2.5"
                  style={{
                    backgroundColor: 'var(--bg-card)',
                    border: '1px solid var(--border-warm)',
                  }}
                >
                  <div className="flex items-center justify-between gap-2.5">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className="w-8 h-8 rounded-full flex items-center justify-center shrink-0"
                        style={{ backgroundColor: 'var(--sage-soft)', color: 'var(--sage)' }}
                      >
                        <Smartphone className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold truncate" style={{ color: 'var(--ink)' }}>
                          {t(lang, '把角落放到手机桌面 · 1 秒直达', 'Pin this nook to your Home Screen')}
                        </p>
                        <p className="text-[11px] truncate" style={{ color: 'var(--ink-soft)' }}>
                          {t(lang, '不用找链接，像 App 一样点开就到窗台', 'Open straight into your window without searching links')}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={async () => {
                          if (pwaInstall.canNativeInstall) {
                            const res = await pwaInstall.triggerNativeInstall();
                            if (res === 'unavailable') setShowPwaSteps((v) => !v);
                          } else {
                            setShowPwaSteps((v) => !v);
                          }
                        }}
                        className="min-h-[34px] px-3 rounded-xl text-xs font-semibold cursor-pointer"
                        style={{ backgroundColor: 'var(--sage-fill)', color: 'var(--on-sage)' }}
                      >
                        {t(lang, '放到桌面', 'Add shortcut')}
                      </button>
                      <button
                        type="button"
                        onClick={pwaInstall.dismiss}
                        aria-label={t(lang, '暂不需要', 'Dismiss')}
                        className="w-8 h-8 rounded-full flex items-center justify-center cursor-pointer opacity-60 hover:opacity-100"
                        style={{ color: 'var(--ink-soft)' }}
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  {showPwaSteps && (
                    <ol
                      className="rounded-xl px-3.5 py-2.5 text-xs leading-relaxed space-y-1 list-decimal pl-6"
                      style={{ backgroundColor: 'var(--bg-muted)', color: 'var(--ink-soft)' }}
                    >
                      {getPwaInstallSteps(lang).steps.map((step, idx) => (
                        <li key={idx}>{step}</li>
                      ))}
                    </ol>
                  )}
                </div>
              )}
          </Suspense>
        </div>
        )}
        </div>
      </main>

      {/* Mobile Fixed One-Handed Bottom Thumb-Dock (with Safe Area Inset!) */}
      <RoomBottomDock
        lang={lang}
        isDark={isDark}
        tabs={navTabs}
        activeTab={activeTab}
        onSelectTab={handleNavTabClick}
      />

      {/* Accessible Modals (Lazy-loaded so initial room bundle stays lean on mobile!) */}
      <Suspense fallback={<ModalLoadingFallback />}>
        {showKeepsakes && (
          <KeepsakesModal
            lang={lang}
            warmthPoints={snapshot.warmthPoints}
            onClose={() => setShowKeepsakes(false)}
          />
        )}

        {showCatModal && (
          <CatCompanionModal
            allowSanta={snapshot.festiveTheme === 'christmas'}
            lang={lang}
            cat={
              snapshot.catCompanion ?? {
                name: lang === 'zh' ? '年糕' : 'Mochi',
                accessory: 'none',
                treatCount: 0,
              }
            }
            selfId={selfId}
            onInteract={(action, payload) =>
              send({
                type: 'cat_interact',
                action,
                accessory: payload?.accessory,
                name: payload?.name,
              })
            }
            onClose={() => setShowCatModal(false)}
          />
        )}

        {showVoiceModal && (
          <SillVoiceModal
            key={roomId + selfId}
            lang={lang}
            roomId={snapshot.roomId}
            selfId={selfId}
            seatToken={identity?.seatToken}
            voices={snapshot.sillVoices ?? []}
            onUploaded={(nextSnap, viewerId) => applyExternalSnapshot(nextSnap, viewerId)}
            onMarkListened={(voiceId) => send({ type: 'sill_voice_listened', voiceId })}
            onClose={() => setShowVoiceModal(false)}
          />
        )}

        {showPhotoModal && (
          <SillPhotoModal
            lang={lang}
            roomId={snapshot.roomId}
            selfId={selfId}
            seatToken={identity?.seatToken}
            photos={snapshot.sillPhotos ?? []}
            onUploaded={(nextSnap, viewerId) => applyExternalSnapshot(nextSnap, viewerId)}
            onToggleLike={(photoId, active) => send({ type: 'sill_photo_like', photoId, active })}
            onClose={() => setShowPhotoModal(false)}
          />
        )}

        {showSettings && (
          <SettingsModal
            key={selfId}
            lang={lang}
            isDark={isDark}
            snapshot={snapshot}
            selfId={selfId}
            customLabel={customLabel}
            initialTab={settingsTab}
            showInviteFallback={showInviteFallback}
            onToggleLang={onToggleLang}
            onToggleTheme={onToggleTheme}
            onUpdateCustomLabel={(label) => {
              setCustomLabel(label.trim());
              updateRecentRoomLabel(snapshot.roomId, label);
            }}
            onUpdateProfile={(nickname, avatar) =>
              send({ type: 'update_profile', nickname, avatar })
            }
            onUpdateSettings={(settings) =>
              send({ type: 'update_room_settings', ...settings })
            }
            onReleasePartnerSeat={() => send({ type: 'release_partner_seat' })}
            onSwitchSeat={() => {
              void roomPushSettings({roomId, memberId: selfId, seatToken: identity?.seatToken}, 'unsubscribe');
              lastSavedProfileKeyRef.current = null;
              lastVisitRef.current = null;
              removeRecentRoom(snapshot.roomId);
              clearRoomProfile(snapshot.roomId);
              setAutoOpenReclaim(true);
              setShowSettings(false);
              setIdentity(null);
            }}
            onCloseRoom={async () => {
              const base = `/api/rooms/${encodeURIComponent(snapshot.roomId)}`;
              const confirmed = await confirmRoomClosure(base, selfId, identity?.seatToken ?? '');
              if (!confirmed) throw new Error('CLOSE_UNCONFIRMED');
              try {
                sessionStorage.setItem('twonook:closed-nook-notice', '1');
              } catch {
                // ignore
              }
              removeRecentRoom(snapshot.roomId);
              clearRoomProfile(snapshot.roomId);
              setShowSettings(false);
              onBackHome();
            }}
            onForgetRoom={() => {
              void roomPushSettings({roomId, memberId: selfId, seatToken: identity?.seatToken}, 'unsubscribe');
              removeRecentRoom(snapshot.roomId);
              clearRoomProfile(snapshot.roomId);
              setShowSettings(false);
              onBackHome();
            }}
            onOpenInviteModal={() => {
              setShowSettings(false);
              setShowInviteModal(true);
            }}
            onOpenVaultModal={() => {
              setShowSettings(false);
              setShowVaultModal(true);
            }}
            onSnapshotUpdated={(nextSnap, viewerId) => applyExternalSnapshot(nextSnap, viewerId)}
            onClose={() => {
              setShowSettings(false);
              setShowInviteFallback(false);
            }}
          />
        )}

        {polaroidPreview && (
          <PolaroidPreviewModal
            lang={lang}
            polaroid={polaroidPreview}
            onClose={() => setPolaroidPreview(null)}
          />
        )}

        {showInviteModal && (
          <InviteShareModal
            lang={lang}
            snapshot={snapshot}
            selfId={selfId}
            initialTab={inviteInitialTab}
            onCopied={handleMarkCopied}
            onShareSite={() => {
              setShowInviteModal(false);
              setShowShareSite(true);
            }}
            onSnapshotUpdated={(nextSnap, viewerId) => applyExternalSnapshot(nextSnap, viewerId)}
            onClose={() => setShowInviteModal(false)}
          />
        )}

        {showShareSite && (
          <ShareSiteModal lang={lang} onClose={() => setShowShareSite(false)} />
        )}

        {showVaultModal && (
          <NookVaultModal
            lang={lang}
            targetRoomId={roomId}
            onClose={() => setShowVaultModal(false)}
          />
        )}
      </Suspense>
    </div>
  );
}

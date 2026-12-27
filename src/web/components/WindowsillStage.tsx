import { useEffect, useMemo, useRef, useState } from 'react';
import { MOODS, t } from '@shared/i18n';
import type {
  CatCompanionState,
  ChristmasAppleState,
  DoodlePoint,
  FestiveThemeId,
  FogStrokeEvent,
  FogTouchEvent,
  Lang,
  MoodId,
  PresenceState,
  RoomMember,
  SillPhotoMeta,
  SillPokeTarget,
  SillVoiceMeta,
  SoundscapeState,
  WindowSceneId,
} from '@shared/protocol';
import { getUnlockedStageIndex, WINDOWSILL_MILESTONES } from '@shared/windowsill';
import { createPrivateId, triggerHaptic } from '@web/lib/storage';
import {
  Camera,
  Check,
  ChevronDown,
  Disc3,
  Droplets,
  Mountain,
  Music,
  Share2,
  SlidersHorizontal,
  Sparkles,
  SunMoon,
  TreePine,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { AvatarIcon } from './AvatarIcon';

export type SkyPeriod = 'dawn' | 'day' | 'dusk' | 'night';
type SkyOverride = 'auto' | SkyPeriod;

export interface SillEchoRipple {
  id: string;
  x: number;
  y: number;
  isSelf: boolean;
  byName?: string;
}

export interface ChimePulseState {
  note: number;
  isSelf: boolean;
  at: number;
}

const PENTATONIC_KEYS = [
  { zh: '宫', en: 'C', tone: '#7DA08E' },
  { zh: '商', en: 'D', tone: '#94AD92' },
  { zh: '角', en: 'E', tone: '#C9A472' },
  { zh: '徵', en: 'G', tone: '#CE8C6A' },
  { zh: '羽', en: 'A', tone: '#B68A7B' },
] as const;

interface WindowsillStageProps {
  lang: Lang;
  warmthPoints: number;
  members: RoomMember[];
  selfId: string;
  soundscape: SoundscapeState;
  localMuted: boolean;
  isDark: boolean;
  compact?: boolean;
  lampOn?: boolean;
  windowScene?: WindowSceneId;
  season: FestiveThemeId;
  newYear: number;
  onCelebrate: () => void;
  festiveTheme?: FestiveThemeId;
  christmasApple?: ChristmasAppleState | null;
  serverClockOffset?: number;
  partnerLocalActiveAt?: number | null;
  partnerDrawing?: boolean;
  catWiggling: boolean;
  catBubbleText: string | null;
  catCompanion?: CatCompanionState;
  copiedInvite: boolean;
  hasUnreadWhisper?: boolean;
  hasUnlockedCapsule?: boolean;
  hasFortuneInvite?: boolean;
  echoRipples?: SillEchoRipple[];
  chimePulse?: ChimePulseState | null;
  sillVoices?: SillVoiceMeta[];
  sillPhotos?: SillPhotoMeta[];
  fogStrokes?: FogStrokeEvent[];
  remoteFogTouch?: FogTouchEvent | null;
  onPetCat: () => void;
  onOpenCatModal?: () => void;
  onPokeSill: (target: SillPokeTarget) => void;
  onSkyEcho?: (x: number, y: number, note: number) => void;
  onPlayChimeNote?: (note: number) => void;
  onOpenVoiceModal?: () => void;
  onOpenPhotoModal?: () => void;
  onFogTouch?: (active: boolean, x: number, y: number) => void;
  onFogStroke?: (strokeId: string, points: DoodlePoint[]) => void;
  onFogFingersMeet?: () => void;
  onOpenPaperBoat?: () => void;
  onOpenGlowingEnvelope?: () => void;
  onOpenFortuneBeacon?: () => void;
  onChangeWindowScene: (scene: WindowSceneId) => void;
  onToggleFestive: (next: FestiveThemeId) => void;
  onOpenKeepsakes: () => void;
  onSelectMood: (mood: MoodId) => void;
  onInvitePartner: () => void;
  onToggleMute: () => void;
  onExpandSill?: () => void;
}

function detectSkyPeriod(isDark: boolean): SkyPeriod {
  if (isDark) return 'night';
  const hour = new Date().getHours();
  if (hour >= 5 && hour < 9) return 'dawn';
  if (hour >= 9 && hour < 17) return 'day';
  if (hour >= 17 && hour < 20) return 'dusk';
  return 'night';
}

const SKY_GRADIENTS: Record<SkyPeriod, [string, string, string]> = {
  dawn: ['#E6CBB8', '#EEDAC6', '#C8D6CE'],
  day: ['#BFD3CE', '#DAE5DE', '#F3EDE1'],
  dusk: ['#6E7083', '#C98E76', '#EBC194'],
  night: ['#1B242B', '#28363E', '#3A4A4D'],
};

const SKY_CYCLE: SkyOverride[] = ['auto', 'dawn', 'day', 'dusk', 'night'];

const SKY_LABELS: Record<SkyOverride, { zh: string; en: string }> = {
  auto: { zh: '随时间', en: 'Auto' },
  dawn: { zh: '晨光', en: 'Dawn' },
  day: { zh: '午后', en: 'Day' },
  dusk: { zh: '晚霞', en: 'Dusk' },
  night: { zh: '星空', en: 'Night' },
};

const SCENE_CYCLE: WindowSceneId[] = ['hills', 'sunset', 'moonlake', 'meteors', 'city', 'coast'];

const SCENE_LABELS: Record<WindowSceneId, { zh: string; en: string }> = {
  hills: { zh: '青山', en: 'Hills' },
  sunset: { zh: '夕阳', en: 'Sunset' },
  moonlake: { zh: '月色湖畔', en: 'Moon Lake' },
  meteors: { zh: '流星雨', en: 'Meteors' },
  city: { zh: '城市', en: 'City' },
  coast: { zh: '海边', en: 'Coast' },
};

const DAILY_FLORA = [
  { color: '#E8A79B', center: '#F6E2B3', zh: '今日小花 · 暖桃', en: 'Daily bloom · Peach' },
  { color: '#F2D399', center: '#C98A4B', zh: '今日小花 · 向日', en: 'Daily bloom · Sunlit' },
  { color: '#C6B7D9', center: '#F6E8C8', zh: '今日小花 · 浅紫', en: 'Daily bloom · Lilac' },
  { color: '#F6EFE2', center: '#E5B96B', zh: '今日小花 · 雏菊', en: 'Daily bloom · Daisy' },
  { color: '#B4CFC0', center: '#F3DFB4', zh: '今日新芽 · 鼠尾草', en: 'Daily sprout · Sage' },
];

function formatGentleAway(lang: Lang, lastSeenAt: number | undefined, nowMs: number, compact = false): string {
  if (!lastSeenAt || lastSeenAt <= 0) {
    return compact
      ? t(lang, '暂离', 'away')
      : t(lang, '暂时离开 · 留盏灯', 'Away · lamp on');
  }
  const diffSec = Math.max(0, Math.floor((nowMs - lastSeenAt) / 1000));
  if (diffSec < 120) {
    return compact
      ? t(lang, '刚刚还在', 'just here')
      : t(lang, '刚刚来过', 'Just here');
  }
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) {
    return compact
      ? t(lang, `${mins}分钟前来过`, `${mins}m ago`)
      : t(lang, `${mins} 分钟前来过`, `${mins}m ago`);
  }
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) {
    return compact
      ? t(lang, `${hrs}小时前来过`, `${hrs}h ago`)
      : t(lang, `${hrs} 小时前来过`, `${hrs}h ago`);
  }
  return compact
    ? t(lang, '暂离', 'away')
    : t(lang, '暂时离开 · 留盏灯', 'Away · lamp on');
}

export function WindowsillStage({
  lang,
  warmthPoints,
  members,
  selfId,
  soundscape,
  localMuted,
  isDark,
  compact = false,
  lampOn = true,
  windowScene = 'hills',
  season,
  newYear,
  onCelebrate,
  festiveTheme = 'none',
  christmasApple = null,
  serverClockOffset = 0,
  partnerLocalActiveAt = null,
  partnerDrawing = false,
  catWiggling,
  catBubbleText,
  catCompanion,
  copiedInvite,
  hasUnreadWhisper = false,
  hasUnlockedCapsule = false,
  hasFortuneInvite = false,
  echoRipples = [],
  chimePulse = null,
  sillVoices = [],
  sillPhotos = [],
  fogStrokes = [],
  remoteFogTouch = null,
  onPetCat,
  onOpenCatModal,
  onPokeSill,
  onSkyEcho,
  onPlayChimeNote,
  onOpenVoiceModal,
  onOpenPhotoModal,
  onFogTouch,
  onFogStroke,
  onFogFingersMeet,
  onOpenPaperBoat,
  onOpenGlowingEnvelope,
  onOpenFortuneBeacon,
  onChangeWindowScene,
  onToggleFestive,
  onOpenKeepsakes,
  onSelectMood,
  onInvitePartner,
  onToggleMute,
  onExpandSill,
}: WindowsillStageProps) {
  const [skyOverride, setSkyOverride] = useState<SkyOverride>('auto');
  const [aromaGlow, setAromaGlow] = useState(false);
  const [treeSparkle, setTreeSparkle] = useState(false);
  const [companionNote, setCompanionNote] = useState<string | null>(null);
  const [decorOpen, setDecorOpen] = useState(false);
  const [chimeOpen, setChimeOpen] = useState(false);
  const [fogOpen, setFogOpen] = useState(false);
  const [localFogTouch, setLocalFogTouch] = useState<{ x: number; y: number } | null>(null);
  const [fogMeetAt, setFogMeetAt] = useState<number>(0);
  const [fogTick, setFogTick] = useState<number>(() => Date.now());
  const fogDrawingRef = useRef<{ strokeId: string; points: DoodlePoint[]; lastEmitAt: number } | null>(null);
  const lastTouchEmitRef = useRef<number>(0);
  const lastMeetEmitRef = useRef<number>(0);
  const [moodOpen, setMoodOpen] = useState(false);
  const [hasPokedSill, setHasPokedSill] = useState<boolean>(() => {
    try {
      return localStorage.getItem('twonook:sill-tip-dismissed:v1') === '1';
    } catch {
      return false;
    }
  });
  const [nowTick, setNowTick] = useState(() => Date.now());
  const isChristmas = festiveTheme === 'christmas';
  const isNewYear = festiveTheme === 'newyear';
  const decorated = isChristmas || isNewYear;
  const DecorIcon = season === 'christmas' ? TreePine : Sparkles;

  const markSillTipSeen = () => {
    if (hasPokedSill) return;
    setHasPokedSill(true);
    try {
      localStorage.setItem('twonook:sill-tip-dismissed:v1', '1');
    } catch {
      // ignore storage errors
    }
  };

  useEffect(() => {
    const timer = window.setInterval(() => setNowTick(Date.now()), 20_000);
    return () => window.clearInterval(timer);
  }, []);

  const hasLiveFogActivity =
    fogOpen ||
    Boolean(remoteFogTouch?.active && Date.now() - remoteFogTouch.at < 8_000) ||
    fogStrokes.length > 0;

  useEffect(() => {
    if (!hasLiveFogActivity) return;
    const id = window.setInterval(() => setFogTick(Date.now()), 900);
    return () => window.clearInterval(id);
  }, [hasLiveFogActivity]);

  const partnerFogActive = Boolean(
    remoteFogTouch?.active && fogTick - remoteFogTouch.at < 7_000
  );
  const showFogLayer = fogOpen || partnerFogActive || fogStrokes.length > 0;

  // Detect fingertip meeting across the fogged glass!
  useEffect(() => {
    if (!localFogTouch || !partnerFogActive || !remoteFogTouch) return;
    const dx = localFogTouch.x - remoteFogTouch.x;
    const dy = localFogTouch.y - remoteFogTouch.y;
    if (Math.hypot(dx, dy) < 0.13) {
      const now = Date.now();
      if (now - lastMeetEmitRef.current > 2400) {
        lastMeetEmitRef.current = now;
        setFogMeetAt(now);
        triggerHaptic([16, 30, 20]);
        onFogFingersMeet?.();
      }
    }
  }, [localFogTouch, partnerFogActive, remoteFogTouch, onFogFingersMeet]);

  const unreadVoiceCount = sillVoices.filter(
    (v) => v.authorId !== selfId && !v.listenedBy.includes(selfId)
  ).length;
  const latestVoice = sillVoices[0] ?? null;
  const latestPhoto = sillPhotos[0] ?? null;
  const hasPartnerPhoto = Boolean(latestPhoto && latestPhoto.authorId !== selfId);

  const normalizeSvgPoint = (e: React.PointerEvent<SVGRectElement>): { x: number; y: number } | null => {
    const svg = e.currentTarget.ownerSVGElement;
    if (!svg) return null;
    const rect = svg.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    return {
      x: Math.min(0.81, Math.max(0.19, (e.clientX - rect.left) / rect.width)),
      y: Math.min(0.79, Math.max(0.07, (e.clientY - rect.top) / rect.height)),
    };
  };

  const handleFogPointerDown = (e: React.PointerEvent<SVGRectElement>) => {
    if (!fogOpen) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = normalizeSvgPoint(e);
    if (!pt) return;
    markSillTipSeen();
    setLocalFogTouch(pt);
    onFogTouch?.(true, pt.x, pt.y);
    lastTouchEmitRef.current = Date.now();
    const strokeId = createPrivateId();
    fogDrawingRef.current = { strokeId, points: [pt], lastEmitAt: Date.now() };
    onFogStroke?.(strokeId, [pt]);
  };

  const handleFogPointerMove = (e: React.PointerEvent<SVGRectElement>) => {
    if (!fogOpen || !fogDrawingRef.current) return;
    const pt = normalizeSvgPoint(e);
    if (!pt) return;
    setLocalFogTouch(pt);
    const now = Date.now();
    if (now - lastTouchEmitRef.current >= 65) {
      lastTouchEmitRef.current = now;
      onFogTouch?.(true, pt.x, pt.y);
    }
    const cur = fogDrawingRef.current;
    const prev = cur.points[cur.points.length - 1];
    if (!prev || Math.hypot(pt.x - prev.x, pt.y - prev.y) >= 0.008) {
      cur.points.push(pt);
      if (cur.points.length >= 6 || now - cur.lastEmitAt >= 90) {
        onFogStroke?.(cur.strokeId, [...cur.points]);
        cur.points = [pt];
        cur.lastEmitAt = now;
      }
    }
  };

  const handleFogPointerUp = (e: React.PointerEvent<SVGRectElement>) => {
    if (!fogDrawingRef.current) return;
    const cur = fogDrawingRef.current;
    fogDrawingRef.current = null;
    if (cur.points.length > 0) {
      onFogStroke?.(cur.strokeId, [...cur.points]);
    }
    const pt = normalizeSvgPoint(e) ?? localFogTouch ?? { x: 0.5, y: 0.4 };
    setLocalFogTouch(null);
    onFogTouch?.(false, pt.x, pt.y);
  };

  const handleTapAroma = () => {
    markSillTipSeen();
    setAromaGlow(true);
    triggerHaptic(10);
    onPokeSill('aroma');
    window.setTimeout(() => setAromaGlow(false), 1600);
  };

  const handleTapTree = () => {
    markSillTipSeen();
    setTreeSparkle(true);
    triggerHaptic(12);
    onPokeSill('tree');
    window.setTimeout(() => setTreeSparkle(false), 1800);
  };

  const skyPeriod = useMemo(() => {
    if (skyOverride !== 'auto') return skyOverride;
    if (windowScene === 'sunset') return 'dusk';
    if (windowScene === 'moonlake' || windowScene === 'meteors') return 'night';
    return detectSkyPeriod(isDark);
  }, [skyOverride, windowScene, isDark]);
  const [skyTop, skyMid, skyBot] = SKY_GRADIENTS[skyPeriod];
  const dailyFlora = useMemo(() => {
    const d = new Date(nowTick + serverClockOffset);
    const dayIdx = (d.getFullYear() * 372 + (d.getMonth() + 1) * 31 + d.getDate()) % DAILY_FLORA.length;
    return DAILY_FLORA[dayIdx];
  }, [nowTick, serverClockOffset]);

  const unlockedStage = getUnlockedStageIndex(warmthPoints);
  const currentMilestone = WINDOWSILL_MILESTONES[unlockedStage];

  const isRaining =
    soundscape.active &&
    (soundscape.track === 'rain' || soundscape.secondaryTrack === 'rain');
  const isFireplace =
    soundscape.active &&
    (soundscape.track === 'fireplace' || soundscape.secondaryTrack === 'fireplace');
  const isWindy =
    soundscape.active &&
    (soundscape.track === 'wind' || soundscape.secondaryTrack === 'wind');
  const isPink = soundscape.active && soundscape.track === 'pink';
  const isNightSky = skyPeriod === 'night' || skyPeriod === 'dusk';

  const selfMember = members.find((m) => m.id === selfId) ?? null;
  const partnerMember = members.find((m) => m.id !== selfId) ?? null;

  const syncedNow = nowTick + serverClockOffset;
  const partnerActiveAt = Math.max(partnerMember?.lastActiveAt ?? 0, partnerLocalActiveAt ?? 0);
  const partnerPresence: PresenceState = !partnerMember?.online
    ? 'offline'
    : partnerDrawing
    ? 'active'
    : partnerMember.presence ?? 'active';
  const partnerActivelyHere = partnerPresence === 'active';
  const partnerWindowIdle = partnerPresence === 'idle';
  const partnerJustActive = Boolean(
    partnerActivelyHere &&
      (partnerDrawing || (partnerActiveAt > 0 && syncedNow - partnerActiveAt < 90_000))
  );
  const companionLevel: 0 | 1 | 2 | 3 =
    unlockedStage >= 7 ? 3 : unlockedStage >= 4 ? 2 : unlockedStage >= 2 ? 1 : 0;

  const handleTapCompanions = () => {
    markSillTipSeen();
    triggerHaptic(10);
    const messages: Record<0 | 1 | 2 | 3, { zh: string; en: string }> = {
      0: {
        zh: '初遇时还像两团微光，每一次互动都会慢慢点亮彼此 ✨',
        en: 'Two faint starlight outlines — every shared moment gently reveals you both ✨',
      },
      1: {
        zh: '因为彼此的回应，窗边的小身影正一点点变得清晰 ✨',
        en: 'Through each other’s warmth, both little silhouettes are growing clearer ✨',
      },
      2: {
        zh: '两只小手轻轻牵起来啦——知道你在，就很安心 💛',
        en: 'Hands gently joined by the window — knowing you’re here feels safe 💛',
      },
      3: {
        zh: '一起走过这么多温柔瞬间，星光常伴彼此窗边 🌟',
        en: 'Side by side beneath a shared star — quiet company that never fades 🌟',
      },
    };
    const msg = messages[companionLevel];
    setCompanionNote(t(lang, msg.zh, msg.en));
    window.setTimeout(() => setCompanionNote(null), 3400);
  };

  const getMoodMeta = (mood: MoodId) => MOODS.find((m) => m.id === mood) ?? null;

  const cycleSky = () => {
    const idx = SKY_CYCLE.indexOf(skyOverride);
    setSkyOverride(SKY_CYCLE[(idx + 1) % SKY_CYCLE.length]);
  };

  if (compact) {
    return (
      <section className="nook-card rounded-[18px] px-3 py-2 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onExpandSill}
          className="flex items-center gap-2.5 min-w-0 flex-1 text-left cursor-pointer min-h-[38px]"
        >
          <div className="flex items-center -space-x-2 shrink-0">
            <div className="relative z-10">
              <AvatarIcon avatar={selfMember?.avatar ?? 'cat'} size={28} />
            </div>
            {partnerMember && (
              <div className="relative">
                <AvatarIcon avatar={partnerMember.avatar} size={28} />
                <span
                  className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full ring-2"
                  style={{
                    backgroundColor: partnerActivelyHere
                      ? 'var(--sage-fill)'
                      : partnerWindowIdle
                      ? '#D6A76C'
                      : '#8E8A82',
                    '--tw-ring-color': 'var(--bg-card)',
                  } as React.CSSProperties}
                />
              </div>
            )}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 text-xs font-semibold truncate">
              <Sparkles className="w-3 h-3 shrink-0" style={{ color: 'var(--terracotta)' }} />
              <span className="truncate">{t(lang, currentMilestone.title.zh, currentMilestone.title.en)}</span>
            </div>
            <p className="text-[11px] truncate" style={{ color: 'var(--ink-soft)' }}>
              {partnerMember
                ? partnerActivelyHere
                  ? partnerDrawing
                    ? t(lang, `${partnerMember.nickname} 正在动笔 · 点此看窗台`, `${partnerMember.nickname} drawing · view sill`)
                    : partnerJustActive
                    ? t(lang, `${partnerMember.nickname} 正在窗台 · 点此查看`, `${partnerMember.nickname} right here · view sill`)
                    : t(lang, `${partnerMember.nickname} 此刻在窗台 · 点此查看`, `${partnerMember.nickname} at the sill · view sill`)
                  : partnerWindowIdle
                  ? t(lang, `${partnerMember.nickname} 窗台开着 · 忙别的`, `${partnerMember.nickname} window open · stepped away`)
                  : t(
                      lang,
                      `${partnerMember.nickname} ${formatGentleAway(lang, partnerMember.lastSeenAt, syncedNow, true)} · 点此看窗台`,
                      `${partnerMember.nickname} ${formatGentleAway(lang, partnerMember.lastSeenAt, syncedNow, true)} · view sill`
                    )
                : t(lang, '等待对方入座 · 点此回窗台', 'Waiting for +1 · view sill')}
            </p>
          </div>
          <ChevronDown className="w-3.5 h-3.5 shrink-0 opacity-50" />
        </button>

        {soundscape.active && (
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={localMuted ? t(lang, '取消本地静音', 'Unmute local sound') : t(lang, '本地静音', 'Mute local sound')}
            className="min-h-[36px] px-2.5 rounded-full text-xs font-medium inline-flex items-center gap-1 shrink-0 cursor-pointer"
            style={{
              backgroundColor: 'var(--bg-muted)',
              color: localMuted ? 'var(--ink-faint)' : 'var(--sage)',
            }}
          >
            {localMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
            <span>
              {soundscape.track === 'rain' && t(lang, '细雨', 'Rain')}
              {soundscape.track === 'ocean' && t(lang, '海浪', 'Ocean')}
              {soundscape.track === 'fireplace' && t(lang, '暖炉', 'Hearth')}
              {soundscape.track === 'christmas' && t(lang, '圣诞歌', 'Jingle')}
              {soundscape.track === 'stream' && t(lang, '泉水', 'Brook')}
              {soundscape.track === 'bowl' && t(lang, '颂钵', 'Bowl')}
              {soundscape.track === 'wind' && t(lang, '晚风', 'Breeze')}
              {soundscape.track === 'pink' && t(lang, '粉噪', 'Pink')}
              {soundscape.track === 'jog_beat' && t(lang, '轻跑', 'Jog')}
              {soundscape.track === 'cardio_rhythm' && t(lang, '跳操', 'Cardio')}
            </span>
          </button>
        )}
      </section>
    );
  }

  return (
    <section className="nook-stage rounded-[24px] overflow-hidden transition-colors duration-500">
      {/* Top Illustrated SVG Windowsill */}
      <div className="relative select-none">
        <svg
          viewBox="0 0 640 272"
          className="w-full h-auto block"
          role="img"
          aria-label={t(lang, '两人共享的治愈窗台插画', 'Shared cozy windowsill illustration')}
        >
          <defs>
            <linearGradient id="nookSkyGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={skyTop} />
              <stop offset="55%" stopColor={skyMid} />
              <stop offset="100%" stopColor={skyBot} />
            </linearGradient>

            <linearGradient id="nookWallGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={isDark ? '#2B302C' : '#F3ECE1'} />
              <stop offset="100%" stopColor={isDark ? '#232724' : '#EAE0D2'} />
            </linearGradient>

            <linearGradient id="nookSillGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={isDark ? '#7B5A45' : '#C99875'} />
              <stop offset="100%" stopColor={isDark ? '#5A4131' : '#A97856'} />
            </linearGradient>

            <linearGradient id="curtainLeft" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor={isDark ? '#3B413C' : '#E7DEC9'} />
              <stop offset="100%" stopColor={isDark ? '#2F3530' : '#F5EFE3'} stopOpacity="0.88" />
            </linearGradient>

            <linearGradient id="curtainRight" x1="1" y1="0" x2="0" y2="0">
              <stop offset="0%" stopColor={isDark ? '#3B413C' : '#E7DEC9'} />
              <stop offset="100%" stopColor={isDark ? '#2F3530' : '#F5EFE3'} stopOpacity="0.88" />
            </linearGradient>

            <linearGradient id="sunBeamGrad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor={skyPeriod === 'dusk' ? '#F5B982' : '#FFF4D4'} stopOpacity="0.24" />
              <stop offset="100%" stopColor="#FFF4D4" stopOpacity="0" />
            </linearGradient>

            <radialGradient id="lampHalo" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#F5C97B" stopOpacity="0.58" />
              <stop offset="55%" stopColor="#E5B57D" stopOpacity="0.18" />
              <stop offset="100%" stopColor="#E5B57D" stopOpacity="0" />
            </radialGradient>

            <radialGradient id="hearthGlow" cx="50%" cy="100%" r="70%">
              <stop offset="0%" stopColor="#E59256" stopOpacity="0.42" />
              <stop offset="100%" stopColor="#E59256" stopOpacity="0" />
            </radialGradient>

            <clipPath id="windowGlassClip">
              <path d="M120 218 V110 C120 44 210 16 320 16 C430 16 520 44 520 110 V218 Z" />
            </clipPath>

            {showFogLayer && (
              <mask id="fogGlassMask">
                <rect x="115" y="10" width="410" height="215" fill="white" />
                {fogStrokes.map((st) => {
                  const age = Math.max(0, fogTick - st.at);
                  const life = Math.max(0, 1 - age / 22_000);
                  if (life <= 0.02 || st.points.length === 0) return null;
                  const d =
                    st.points.length === 1
                      ? `M ${(st.points[0].x * 640).toFixed(1)} ${(st.points[0].y * 272).toFixed(1)} l 0.1 0.1`
                      : st.points
                          .map(
                            (p, idx) =>
                              `${idx === 0 ? 'M' : 'L'} ${(p.x * 640).toFixed(1)} ${(p.y * 272).toFixed(1)}`
                          )
                          .join(' ');
                  return (
                    <path
                      key={st.strokeId}
                      d={d}
                      fill="none"
                      stroke="black"
                      strokeWidth="15"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      opacity={Math.min(0.96, life * 1.15)}
                    />
                  );
                })}
              </mask>
            )}
          </defs>

          <rect width="640" height="272" fill="url(#nookWallGrad)" />

          <g opacity={isDark ? 0.08 : 0.14} stroke={isDark ? '#E5B57D' : '#8C7A68'} strokeWidth="1">
            <line x1="88" y1="0" x2="88" y2="228" />
            <line x1="552" y1="0" x2="552" y2="228" />
          </g>

          {/* Window Glass Background */}
          <g clipPath="url(#windowGlassClip)">
            <rect x="115" y="10" width="410" height="215" fill="url(#nookSkyGrad)" />

            {windowScene === 'hills' && (
              <>
                <path
                  d="M115 188 Q205 150 310 174 T525 166 L525 223 L115 223 Z"
                  fill={isNightSky ? '#233236' : '#8EA69B'}
                  opacity="0.55"
                />
                <path
                  d="M115 202 Q245 176 365 192 T525 186 L525 223 L115 223 Z"
                  fill={isNightSky ? '#1A2629' : '#6A8678'}
                  opacity="0.6"
                />

                {isNightSky && (
                  <g fill="#F4CF8E" opacity="0.72">
                    <rect x="176" y="194" width="3" height="4" rx="1" />
                    <rect x="183" y="196" width="2.5" height="3.5" rx="1" />
                    <rect x="278" y="190" width="3" height="4" rx="1" />
                    <rect x="406" y="194" width="3" height="4" rx="1" />
                    <rect x="414" y="191" width="2.5" height="3.5" rx="1" />
                    <rect x="454" y="197" width="3" height="4" rx="1" />
                  </g>
                )}
              </>
            )}

            {windowScene === 'sunset' && (
              <g>
                {/* Warm setting sun halo */}
                <circle cx="320" cy="146" r="46" fill="#F8C88C" opacity="0.28" />
                <circle cx="320" cy="146" r="24" fill="#FBE0A8" opacity="0.88" />
                {/* Layered golden dusk hills */}
                <path
                  d="M115 178 Q210 144 320 166 T525 158 L525 223 L115 223 Z"
                  fill="#9F6B60"
                  opacity="0.62"
                />
                <path
                  d="M115 196 Q245 170 365 188 T525 180 L525 223 L115 223 Z"
                  fill="#6E4A4B"
                  opacity="0.72"
                />
              </g>
            )}

            {windowScene === 'moonlake' && (
              <g>
                {/* Luminous full moon & soft halo */}
                <circle cx="408" cy="72" r="34" fill="#F6E5BD" opacity="0.16" />
                <circle cx="408" cy="72" r="19" fill="#FAF0D2" opacity="0.95" />
                {/* Distant misty pine ridge */}
                <path
                  d="M115 164 Q210 138 308 156 T525 148 L525 172 L115 172 Z"
                  fill="#1E2E35"
                  opacity="0.78"
                />
                {/* Moonlit lake surface */}
                <rect x="115" y="168" width="410" height="55" fill="#1C2C36" opacity="0.86" />
                {/* Shimmering moon reflection path */}
                <g stroke="#F8E7BF" strokeLinecap="round" opacity="0.68">
                  <line x1="386" y1="176" x2="430" y2="176" strokeWidth="2.4" />
                  <line x1="376" y1="185" x2="438" y2="185" strokeWidth="2" />
                  <line x1="390" y1="194" x2="424" y2="194" strokeWidth="1.8" />
                  <line x1="398" y1="203" x2="416" y2="203" strokeWidth="1.5" />
                </g>
              </g>
            )}

            {windowScene === 'meteors' && (
              <g>
                {/* Deep starry hills */}
                <path
                  d="M115 188 Q205 152 310 174 T525 166 L525 223 L115 223 Z"
                  fill="#1F2D36"
                  opacity="0.72"
                />
                <path
                  d="M115 204 Q255 178 375 194 T525 186 L525 223 L115 223 Z"
                  fill="#152028"
                  opacity="0.82"
                />
                {/* Diagonal glowing shooting stars */}
                <g stroke="#FCEAC2" strokeLinecap="round">
                  <line x1="258" y1="42" x2="210" y2="74" strokeWidth="2.2" opacity="0.9" className="animate-pulse" />
                  <circle cx="210" cy="74" r="2.2" fill="#FFF7DF" />
                  <line x1="422" y1="54" x2="364" y2="92" strokeWidth="2.4" opacity="0.85" />
                  <circle cx="364" cy="92" r="2.4" fill="#FFF7DF" />
                  <line x1="342" y1="26" x2="306" y2="50" strokeWidth="1.6" opacity="0.65" className="animate-pulse" />
                  <line x1="484" y1="88" x2="444" y2="114" strokeWidth="1.8" opacity="0.72" />
                </g>
              </g>
            )}

            {windowScene === 'city' && (
              <g>
                {/* Far skyline */}
                <path
                  d="M115 223 V166 H148 V142 H178 V162 H208 V136 H244 V168 H282 V148 H314 V164 H354 V134 H392 V158 H426 V140 H464 V164 H496 V150 H525 V223 Z"
                  fill={isNightSky ? '#1C262B' : '#7B8F91'}
                  opacity="0.68"
                />
                {/* Near roofs */}
                <path
                  d="M115 223 V184 H162 V170 H202 V190 H256 V174 H298 V188 H348 V172 H404 V188 H452 V176 H525 V223 Z"
                  fill={isNightSky ? '#151E22' : '#5E7275'}
                  opacity="0.78"
                />
                {/* Warm glowing apartment windows */}
                <g fill={isNightSky ? '#F6D38C' : '#F8EBCD'} opacity={isNightSky ? 0.85 : 0.65}>
                  <rect x="156" y="150" width="5" height="6" rx="1" />
                  <rect x="165" y="150" width="5" height="6" rx="1" />
                  <rect x="216" y="146" width="5" height="6" rx="1" />
                  <rect x="226" y="156" width="5" height="6" rx="1" />
                  <rect x="290" y="158" width="5" height="6" rx="1" />
                  <rect x="362" y="144" width="5" height="6" rx="1" />
                  <rect x="373" y="144" width="5" height="6" rx="1" />
                  <rect x="362" y="156" width="5" height="6" rx="1" />
                  <rect x="434" y="150" width="5" height="6" rx="1" />
                  <rect x="444" y="160" width="5" height="6" rx="1" />
                  <rect x="172" y="182" width="6" height="7" rx="1" />
                  <rect x="266" y="184" width="6" height="7" rx="1" />
                  <rect x="360" y="184" width="6" height="7" rx="1" />
                  <rect x="462" y="186" width="6" height="7" rx="1" />
                </g>
              </g>
            )}

            {windowScene === 'coast' && (
              <g>
                {/* Calm sea horizon */}
                <rect
                  x="115"
                  y="166"
                  width="410"
                  height="57"
                  fill={isNightSky ? '#1E313A' : '#7BA4A8'}
                  opacity="0.72"
                />
                {/* Shimmering moon/sun reflection path on water */}
                <g stroke={isNightSky ? '#F5DFB0' : '#FFF7E0'} strokeWidth="2" strokeLinecap="round" opacity="0.58">
                  <line x1="395" y1="174" x2="438" y2="174" />
                  <line x1="382" y1="183" x2="444" y2="183" />
                  <line x1="398" y1="192" x2="432" y2="192" />
                  <line x1="406" y1="201" x2="424" y2="201" />
                </g>
                {/* Gentle wave crests */}
                <path
                  d="M125 186 Q155 181 185 186 T245 186 T305 186"
                  fill="none"
                  stroke="#FCF9F4"
                  strokeWidth="1.6"
                  opacity="0.4"
                />
                <path
                  d="M170 202 Q205 197 240 202 T310 202"
                  fill="none"
                  stroke="#FCF9F4"
                  strokeWidth="1.5"
                  opacity="0.34"
                />
                {/* Distant sandy cove & tiny lighthouse on the left */}
                <path
                  d="M115 170 Q158 156 206 172 L206 184 L115 184 Z"
                  fill={isNightSky ? '#233236' : '#7D9587'}
                  opacity="0.85"
                />
                <rect x="150" y="142" width="8" height="22" rx="1.5" fill="#FAF6EF" stroke="#6E675F" strokeWidth="1" />
                <path d="M148 142 L154 135 L160 142 Z" fill="#C07A58" />
                <circle cx="154" cy="141" r="2.2" fill="#FFE79B" className="animate-pulse" />
              </g>
            )}

            {skyPeriod === 'night' && windowScene !== 'moonlake' ? (
              <g>
                <circle cx="428" cy="70" r="18" fill="#F2DFBA" />
                <circle cx="436" cy="65" r="16" fill={skyTop} />
                {[
                  [188, 64, 1.8],
                  [234, 46, 1.4],
                  [286, 74, 1.6],
                  [354, 50, 1.9],
                  [472, 90, 1.4],
                  [208, 100, 1.3],
                  [388, 94, 1.2],
                ].map(([cx, cy, r], i) => (
                  <circle
                    key={i}
                    cx={cx}
                    cy={cy}
                    r={r}
                    fill="#F8EBD0"
                    opacity="0.85"
                    className={i % 2 === 0 ? 'animate-pulse' : ''}
                  />
                ))}
              </g>
            ) : (
              <g>
                <circle
                  cx={skyPeriod === 'dawn' ? 215 : skyPeriod === 'dusk' ? 430 : 412}
                  cy={skyPeriod === 'day' ? 66 : 94}
                  r="24"
                  fill={skyPeriod === 'dusk' ? '#F3B881' : '#F8DFAC'}
                  opacity="0.92"
                />
                <g fill="#FCF9F4" opacity={skyPeriod === 'dusk' ? 0.35 : 0.65}>
                  <ellipse cx="220" cy="82" rx="34" ry="11" />
                  <ellipse cx="242" cy="76" rx="22" ry="10" />
                  <ellipse cx="366" cy="110" rx="28" ry="8" />
                </g>
              </g>
            )}

            {skyPeriod !== 'night' && !isRaining && (
              <polygon points="335,18 485,18 345,220 185,220" fill="url(#sunBeamGrad)" />
            )}

            {isRaining && (
              <g stroke={isDark ? '#C8DCE0' : '#FFFFFF'} strokeWidth="1.5" strokeLinecap="round">
                {[150, 185, 220, 260, 295, 335, 375, 415, 455, 490].map((x, idx) => (
                  <line
                    key={x}
                    x1={x}
                    y1={18 + (idx % 3) * 18}
                    x2={x - 6}
                    y2={34 + (idx % 3) * 18}
                    className="animate-rain"
                    style={{ animationDelay: `${idx * 0.16}s` }}
                  />
                ))}
              </g>
            )}

            {isWindy && (
              <g>
                {[
                  { x: 160, y: 76, delay: '0s' },
                  { x: 250, y: 110, delay: '2.2s' },
                  { x: 340, y: 84, delay: '4.1s' },
                ].map((leaf, idx) => (
                  <ellipse
                    key={idx}
                    cx={leaf.x}
                    cy={leaf.y}
                    rx="5"
                    ry="2.5"
                    fill="#6E927E"
                    className="animate-leaf-drift"
                    style={{ animationDelay: leaf.delay }}
                  />
                ))}
              </g>
            )}

            {/* Warm floating light motes when Pink Noise is active */}
            {isPink && (
              <g>
                {[
                  [204, 134, '0s'],
                  [288, 108, '1.4s'],
                  [356, 146, '2.6s'],
                  [432, 118, '0.8s'],
                ].map(([cx, cy, delay], i) => (
                  <circle
                    key={i}
                    cx={cx as number}
                    cy={cy as number}
                    r="3.2"
                    fill="#F8E2B0"
                    className="animate-mote"
                    style={{ animationDelay: delay as string }}
                  />
                ))}
              </g>
            )}

            {/* Stage 6: Fireflies outside window */}
            {unlockedStage >= 5 && (
              <g>
                {[
                  [192, 144, '0s'],
                  [278, 126, '1.1s'],
                  [392, 140, '2.2s'],
                  [456, 120, '0.6s'],
                  [334, 156, '2.9s'],
                ].map(([cx, cy, delay], i) => (
                  <g key={i} className="animate-firefly" style={{ animationDelay: delay as string }}>
                    <circle cx={cx as number} cy={cy as number} r="5.5" fill="#F5D78E" opacity="0.28" />
                    <circle cx={cx as number} cy={cy as number} r="2.2" fill="#FFF3C4" />
                  </g>
                ))}
              </g>
            )}

            {/* Stage 10: Delicate golden shooting star drifting across upper sky */}
            {unlockedStage >= 9 && (
              <g className="animate-shooting-star">
                <line
                  x1="468"
                  y1="44"
                  x2="504"
                  y2="28"
                  stroke="#FFF2C6"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  opacity="0.85"
                />
                <circle cx="468" cy="44" r="2.6" fill="#FFF9E2" />
              </g>
            )}
            {/* Soft winter snowflakes outside the glass when Christmas festive mode is ON */}
            {isChristmas && (
              <g fill="#FCF9F4" opacity="0.82">
                {[
                  [154, 48, 2.3, '0s'],
                  [198, 86, 1.8, '0.6s'],
                  [246, 36, 2.6, '1.1s'],
                  [294, 72, 2.0, '0.3s'],
                  [346, 44, 2.4, '0.9s'],
                  [392, 92, 1.9, '1.4s'],
                  [442, 54, 2.5, '0.5s'],
                  [486, 82, 2.0, '1.2s'],
                  [222, 134, 1.7, '0.8s'],
                  [366, 138, 2.1, '0.2s'],
                  [462, 132, 1.8, '1.0s'],
                ].map(([cx, cy, r, delay], idx) => (
                  <circle
                    key={`snow-${idx}`}
                    cx={Number(cx)}
                    cy={Number(cy)}
                    r={Number(r)}
                    className="animate-rain"
                    style={{ animationDuration: '3.8s', animationDelay: String(delay) }}
                  />
                ))}
              </g>
            )}

            {/* Side-by-side quiet presence glow & drifting warm motes when both members are actively here */}
            {partnerActivelyHere && (
              <g pointerEvents="none">
                <circle
                  cx="320"
                  cy="148"
                  r="158"
                  fill="url(#lampHalo)"
                  opacity={isDark ? 0.34 : 0.24}
                  className="animate-lamp"
                />
                {[
                  [192, 92, 2.3, '0s'],
                  [278, 66, 2.0, '1.4s'],
                  [374, 84, 2.4, '2.6s'],
                  [448, 114, 1.9, '0.8s'],
                ].map(([mx, my, mr, delay], idx) => (
                  <g
                    key={`presence-mote-${idx}`}
                    className="animate-sill-mote"
                    style={{ animationDelay: String(delay) }}
                  >
                    <circle cx={Number(mx)} cy={Number(my)} r={Number(mr) * 3.1} fill="#F7DC98" opacity="0.22" />
                    <circle cx={Number(mx)} cy={Number(my)} r={Number(mr)} fill="#FFF2CA" opacity="0.92" />
                  </g>
                ))}
              </g>
            )}

            {/* Fogged Glass Layer: soft condensation that clears under fingertips and fades back after 22s */}
            {showFogLayer && (
              <g pointerEvents="none">
                <rect
                  x="115"
                  y="10"
                  width="410"
                  height="215"
                  fill={isDark ? '#DCE6EB' : '#F8F4EC'}
                  opacity={fogOpen ? (isDark ? 0.34 : 0.44) : isDark ? 0.22 : 0.28}
                  mask="url(#fogGlassMask)"
                />
                {localFogTouch && (
                  <g>
                    <circle
                      cx={localFogTouch.x * 640}
                      cy={localFogTouch.y * 272}
                      r="16"
                      fill="#F6D07A"
                      opacity="0.28"
                    />
                    <circle
                      cx={localFogTouch.x * 640}
                      cy={localFogTouch.y * 272}
                      r="6"
                      fill="#F6D07A"
                      opacity="0.82"
                    />
                  </g>
                )}
                {partnerFogActive && remoteFogTouch && (
                  <g>
                    <circle
                      cx={remoteFogTouch.x * 640}
                      cy={remoteFogTouch.y * 272}
                      r="18"
                      fill="#9CE0C2"
                      opacity="0.32"
                    />
                    <circle
                      cx={remoteFogTouch.x * 640}
                      cy={remoteFogTouch.y * 272}
                      r="6.5"
                      fill="#9CE0C2"
                      opacity="0.9"
                    />
                  </g>
                )}
                {localFogTouch && partnerFogActive && remoteFogTouch && fogTick - fogMeetAt < 2600 && (
                  <circle
                    cx={((localFogTouch.x + remoteFogTouch.x) / 2) * 640}
                    cy={((localFogTouch.y + remoteFogTouch.y) / 2) * 272}
                    r="28"
                    fill="none"
                    stroke="#F8D88A"
                    strokeWidth="2.5"
                    className="animate-sill-echo"
                  />
                )}
              </g>
            )}

            {/* Tap open window sky (or draw on fogged glass when fogOpen is toggled on) */}
            {(onSkyEcho || onFogStroke) && (
              <rect
                x="118"
                y="16"
                width="404"
                height="198"
                fill="transparent"
                style={{ touchAction: fogOpen ? 'none' : 'pan-y' }}
                className={fogOpen ? 'cursor-crosshair' : 'cursor-pointer'}
                role="button"
                tabIndex={0}
                aria-label={
                  fogOpen
                    ? t(lang, '在起雾的窗玻璃上用指尖哈气写字', 'Trace on the fogged window glass together')
                    : t(lang, '轻点窗外天空发出柔光回响', 'Tap the sky to send a soft starlight echo')
                }
                onPointerDown={fogOpen ? handleFogPointerDown : undefined}
                onPointerMove={fogOpen ? handleFogPointerMove : undefined}
                onPointerUp={fogOpen ? handleFogPointerUp : undefined}
                onPointerCancel={fogOpen ? handleFogPointerUp : undefined}
                onClick={
                  fogOpen
                    ? undefined
                    : (e) => {
                        if (!onSkyEcho) return;
                        const svg = e.currentTarget.ownerSVGElement;
                        if (!svg) return;
                        const rect = svg.getBoundingClientRect();
                        if (!rect.width || !rect.height) return;
                        const nx = Math.min(0.86, Math.max(0.18, (e.clientX - rect.left) / rect.width));
                        const ny = Math.min(0.74, Math.max(0.1, (e.clientY - rect.top) / rect.height));
                        const noteIdx = Math.min(4, Math.max(0, Math.floor(((nx - 0.18) / 0.68) * 5)));
                        markSillTipSeen();
                        triggerHaptic(8);
                        onSkyEcho(nx, ny, noteIdx);
                      }
                }
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    markSillTipSeen();
                    onSkyEcho?.(0.5, 0.36, 2);
                  }
                }}
              />
            )}

            {/* Live sky starlight echo ripples (self = warm gold, partner = luminous sage-pearl) */}
            {echoRipples.map((r) => {
              const cx = r.x * 640;
              const cy = r.y * 272;
              const strokeColor = r.isSelf ? '#F6D07A' : '#9CE0C2';
              return (
                <g key={r.id} pointerEvents="none">
                  <circle
                    cx={cx}
                    cy={cy}
                    r="22"
                    fill="none"
                    stroke={strokeColor}
                    strokeWidth="2.2"
                    className="animate-sill-echo"
                  />
                  <circle
                    cx={cx}
                    cy={cy}
                    r="16"
                    fill="none"
                    stroke={strokeColor}
                    strokeWidth="1.5"
                    className="animate-sill-echo"
                    style={{ animationDelay: '0.18s' }}
                  />
                  <path
                    d={`M${cx} ${cy - 7} L${cx + 2} ${cy - 2} L${cx + 7} ${cy} L${cx + 2} ${cy + 2} L${cx} ${cy + 7} L${cx - 2} ${cy + 2} L${cx - 7} ${cy} L${cx - 2} ${cy - 2} Z`}
                    fill={strokeColor}
                    opacity="0.95"
                  />
                </g>
              );
            })}

            {/* Two Starlight Companions (Gradually become visible together through shared warmth, never shrinks!) */}
            {partnerMember && (
              <g
                onClick={handleTapCompanions}
                role="button"
                tabIndex={0}
                aria-label={t(
                  lang,
                  '窗边并肩的小身影：随着彼此陪伴慢慢被点亮',
                  'Two little companions by the window, gently illuminated together'
                )}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handleTapCompanions();
                  }
                }}
                className="cursor-pointer focus:outline-none"
              >
                <rect x="286" y="136" width="68" height="48" fill="transparent" />
                {companionLevel >= 2 && (
                  <circle
                    cx="320"
                    cy="166"
                    r="24"
                    fill="url(#lampHalo)"
                    opacity={partnerActivelyHere ? 0.65 : 0.36}
                  />
                )}
                {/* Left companion silhouette */}
                <g opacity={companionLevel === 0 ? 0.52 : companionLevel === 1 ? 0.78 : 0.94}>
                  <circle
                    cx="306"
                    cy="155"
                    r="6.2"
                    fill={companionLevel === 0 ? 'rgba(255,248,232,0.55)' : '#F8EFE0'}
                    stroke={companionLevel === 0 ? '#E8D6B5' : '#6A8375'}
                    strokeWidth={companionLevel === 0 ? '1.1' : '1.3'}
                    strokeDasharray={companionLevel === 0 ? '2 2' : undefined}
                  />
                  <path
                    d="M297 178 C297 166 301 162 306 162 C311 162 315 166 315 178 Z"
                    fill={companionLevel === 0 ? 'rgba(255,248,232,0.38)' : '#7D9D8C'}
                    stroke={companionLevel === 0 ? '#E8D6B5' : '#4E6B5C'}
                    strokeWidth={companionLevel === 0 ? '1.1' : '1.3'}
                    strokeDasharray={companionLevel === 0 ? '2 2' : undefined}
                  />
                  {companionLevel >= 1 && (
                    <path
                      d="M300 163 Q306 166 312 163"
                      fill="none"
                      stroke="#E9C78F"
                      strokeWidth="2.1"
                      strokeLinecap="round"
                    />
                  )}
                  <circle
                    cx="306"
                    cy="169"
                    r="1.9"
                    fill="#F7D58B"
                    className={partnerActivelyHere ? 'animate-pulse' : ''}
                  />
                </g>

                {/* Right companion silhouette */}
                <g opacity={companionLevel === 0 ? 0.52 : companionLevel === 1 ? 0.78 : 0.94}>
                  <circle
                    cx="334"
                    cy="156"
                    r="6.0"
                    fill={companionLevel === 0 ? 'rgba(255,248,232,0.55)' : '#F8EFE0'}
                    stroke={companionLevel === 0 ? '#E8D6B5' : '#9B654B'}
                    strokeWidth={companionLevel === 0 ? '1.1' : '1.3'}
                    strokeDasharray={companionLevel === 0 ? '2 2' : undefined}
                  />
                  <path
                    d="M325 178 C325 167 329 163 334 163 C339 163 343 167 343 178 Z"
                    fill={companionLevel === 0 ? 'rgba(255,248,232,0.38)' : '#C88464'}
                    stroke={companionLevel === 0 ? '#E8D6B5' : '#8C5338'}
                    strokeWidth={companionLevel === 0 ? '1.1' : '1.3'}
                    strokeDasharray={companionLevel === 0 ? '2 2' : undefined}
                  />
                  {companionLevel >= 1 && (
                    <path
                      d="M328 164 Q334 167 340 164"
                      fill="none"
                      stroke="#F6DFC4"
                      strokeWidth="2.1"
                      strokeLinecap="round"
                    />
                  )}
                  <circle
                    cx="334"
                    cy="170"
                    r="1.9"
                    fill="#F7D58B"
                    className={partnerActivelyHere ? 'animate-pulse' : ''}
                  />
                </g>

                {/* Stage 2+: Joined hands with a warm starlight spark */}
                {companionLevel >= 2 && (
                  <g>
                    <path
                      d="M314 170 Q320 173 326 170"
                      fill="none"
                      stroke="#F7E4C0"
                      strokeWidth="2"
                      strokeLinecap="round"
                    />
                    <circle cx="320" cy="171" r="2.2" fill="#F6D07A" className="animate-pulse" />
                  </g>
                )}

                {/* Stage 3: Shared floating star above both companions */}
                {companionLevel >= 3 && (
                  <path
                    d="M320 139 L321.5 142.8 L325.3 144 L321.5 145.2 L320 149 L318.5 145.2 L314.7 144 L318.5 142.8 Z"
                    fill="#F6D07A"
                    opacity="0.95"
                    className="animate-pulse"
                  />
                )}
              </g>
            )}
          </g>

          {/* Window Arch Frame & Mullions (decorative — pass clicks through to sky echo layer) */}
          <g pointerEvents="none">
            <path
              d="M120 218 V110 C120 44 210 16 320 16 C430 16 520 44 520 110 V218"
              fill="none"
              stroke={isDark ? '#464C47' : '#D5C9B8'}
              strokeWidth="12"
            />
            <path
              d="M120 218 V110 C120 44 210 16 320 16 C430 16 520 44 520 110 V218"
              fill="none"
              stroke={isDark ? '#58615A' : '#8C7E6D'}
              strokeWidth="2"
            />
            <line x1="320" y1="18" x2="320" y2="218" stroke={isDark ? '#4B524D' : '#CBBFAD'} strokeWidth="6" />
            <line x1="122" y1="124" x2="518" y2="124" stroke={isDark ? '#4B524D' : '#CBBFAD'} strokeWidth="6" />
          </g>

          {isNewYear && (
            <g pointerEvents="none" aria-hidden="true" transform="translate(0 43)">
              {/* A paper garland and two small, still fireworks leave the glass interactive. */}
              {[[193, 102, 0.92], [447, 98, 0.8]].map(([x, y, scale], i) => (
                <g key={x} transform={`translate(${x} ${y}) scale(${scale})`}>
                  {Array.from({ length: 12 }, (_, j) => (
                    <g key={j} transform={`rotate(${j * 30 + i * 14})`}>
                      <path d={j % 2 ? 'M0 -9 Q-1 -16 1 -20' : 'M0 -13 Q-2 -21 0 -30'}
                        fill="none" stroke={j % 2 ? '#FFE4A1' : isNightSky ? '#F7AE80' : '#BD684B'}
                        strokeWidth="3.2" strokeLinecap="round" />
                      <circle cy={j % 2 ? -28 : -38} r="2.2" fill="#FFF0BE" />
                    </g>
                  ))}
                  <path d="M0 -9 Q1 -1 8 0 Q1 1 0 9 Q-1 1 -8 0 Q-1 -1 0 -9" fill="#FFF0BE" />
                </g>
              ))}
              <path d="M194 36 Q320 99 446 36" stroke="#93633D" strokeWidth="2.2" fill="none" />
              {String(newYear).split('').map((digit, i) => (
                <g key={i} transform={`translate(${260 + i * 40} ${i === 0 || i === 3 ? 60 : 67}) rotate(${[12, 4, -4, -12][i]})`}>
                  <path d="M-18 -2 H18 V46 L0 39 L-18 46 Z" stroke="#FFEBBF" strokeWidth="1.5"
                    strokeLinejoin="round" fill={i % 2 ? '#426458' : '#AF573D'} />
                  <path d="M-14 4 H14" stroke="#F7CD89" strokeDasharray="3 2" />
                  <text y="33" fontSize="32" fontFamily="Fraunces Variable, Georgia, serif" fontWeight="700" textAnchor="middle" fill="#FFF3D5">{digit}</text>
                </g>
              ))}
            </g>
          )}

          {/* Christmas Arch Pine Garland & Warm Twinkling Fairy Lights */}
          {isChristmas && (
            <g>
              <path
                d="M126 98 C142 44 218 20 320 20 C422 20 498 44 514 98"
                fill="none"
                stroke="#436353"
                strokeWidth="7"
                strokeLinecap="round"
                opacity="0.88"
              />
              <path
                d="M132 94 C150 48 222 24 320 24 C418 24 490 48 508 94"
                fill="none"
                stroke="#5A7D6A"
                strokeWidth="3"
                strokeDasharray="6 6"
                strokeLinecap="round"
              />
              {/* Warm fairy light bulbs along the arch */}
              {[
                [148, 72, '#F7D27D'],
                [182, 46, '#D97B66'],
                [226, 30, '#F7D27D'],
                [274, 22, '#FAF2D8'],
                [320, 20, '#D97B66'],
                [366, 22, '#F7D27D'],
                [414, 30, '#FAF2D8'],
                [458, 46, '#D97B66'],
                [492, 72, '#F7D27D'],
              ].map(([lx, ly, color], i) => (
                <g key={`bulb-${i}`}>
                  <circle cx={Number(lx)} cy={Number(ly)} r="6" fill={String(color)} opacity="0.24" />
                  <circle
                    cx={Number(lx)}
                    cy={Number(ly)}
                    r="2.8"
                    fill={String(color)}
                    className={i % 2 === 0 ? 'animate-pulse' : ''}
                  />
                </g>
              ))}
              {/* Tiny terracotta bow at arch crown */}
              <path d="M312 22 L320 26 L312 30 Z" fill="#B85645" />
              <path d="M328 22 L320 26 L328 30 Z" fill="#B85645" />
              <circle cx="320" cy="26" r="2.6" fill="#E9C27B" />
            </g>
          )}

          {/* Soft Linen Curtains */}
          <path d="M0 0 H104 C98 72 86 144 66 224 H0 Z" fill="url(#curtainLeft)" opacity="0.72" />
          <path d="M42 0 C38 78 30 148 22 224" stroke={isDark ? '#262B27' : '#D4C7B4'} strokeWidth="1.5" opacity="0.45" fill="none" />
          <path d="M640 0 H536 C542 72 554 144 574 224 H640 Z" fill="url(#curtainRight)" opacity="0.72" />
          <path d="M598 0 C602 78 610 148 618 224" stroke={isDark ? '#262B27' : '#D4C7B4'} strokeWidth="1.5" opacity="0.45" fill="none" />

          {/* Daily Fresh Bloom in Tiny Bud Vase (Quiet daily refresh without ever resetting keepsakes) */}
          <g transform="translate(524 196)">
            <path d="M6 26 C3 26 2 20 5 15 L6 11 H10 L11 15 C14 20 13 26 10 26 Z" fill="rgba(235, 245, 240, 0.72)" stroke={isDark ? '#7EA298' : '#8BA69B'} strokeWidth="1.2" />
            <path d="M8 14 Q9 6 12 1" fill="none" stroke="#5D806E" strokeWidth="1.5" strokeLinecap="round" />
            <circle cx="12" cy="1" r="4.2" fill={dailyFlora.color} opacity="0.95" />
            <circle cx="12" cy="1" r="1.7" fill={dailyFlora.center} />
          </g>

          {/* Stage 6: Delicate Glass Wind Chime (Clickable — rings & reveals pentatonic chime bar!) */}
          {unlockedStage >= 5 && (
            <g
              onClick={() => {
                markSillTipSeen();
                triggerHaptic(10);
                onPokeSill('chime');
                if (onPlayChimeNote) setChimeOpen(true);
              }}
              role="button"
              tabIndex={0}
              aria-label={t(lang, '轻碰玻璃风铃并展开五声合奏', 'Ring the glass wind chime and open pentatonic chimes')}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  markSillTipSeen();
                  onPokeSill('chime');
                  if (onPlayChimeNote) setChimeOpen(true);
                }
              }}
              className="animate-chime cursor-pointer"
            >
              <line x1="205" y1="30" x2="205" y2="60" stroke="#9B8D7B" strokeWidth="1.4" />
              <path
                d="M195 64 C195 55 215 55 215 64 L217 75 H193 Z"
                fill="rgba(220, 238, 234, 0.72)"
                stroke="#7EA298"
                strokeWidth="1.5"
              />
              <line x1="205" y1="75" x2="205" y2="94" stroke="#9B8D7B" strokeWidth="1.2" />
              <rect x="200" y="94" width="10" height="22" rx="2" fill="#E9C79F" stroke="#C07A58" strokeWidth="1" />
            </g>
          )}

          {isFireplace && <rect x="0" y="128" width="640" height="144" fill="url(#hearthGlow)" />}

          {/* Stage 3: Warm Amber Lamp Ambient Halo (synced lampOn state!) */}
          {unlockedStage >= 2 && lampOn && (
            <circle cx="496" cy="164" r="78" fill="url(#lampHalo)" className="animate-lamp" />
          )}

          {/* Wooden Windowsill Shelf */}
          <rect x="44" y="216" width="552" height="24" rx="10" fill="url(#nookSillGrad)" />
          <rect x="64" y="240" width="512" height="10" rx="4" fill={isDark ? '#1A1D1B' : '#C9BCA9'} opacity="0.45" />

          {/* Christmas Knitted Stocking hanging gently under the right wooden sill */}
          {isChristmas && (
            <g>
              <line x1="532" y1="224" x2="532" y2="233" stroke="#8C6E54" strokeWidth="1.6" />
              <path
                d="M524 233 H540 V251 C540 256 535 261 528 261 H522 C518 261 516 257 518 253 L524 247 Z"
                fill="#B85645"
                stroke="#6E3026"
                strokeWidth="1.4"
                strokeLinejoin="round"
              />
              <rect x="522" y="231" width="20" height="6" rx="2.5" fill="#FAF5EC" stroke="#8C7B6A" strokeWidth="1.1" />
            </g>
          )}

          {/* Stage 0 Warm Detail: Tiny Folded Paper Note beside the pot before mugs arrive */}
          {unlockedStage < 3 && (
            <g opacity="0.9">
              <path d="M232 216 L248 202 L274 206 L262 216 Z" fill="#FCF9F4" stroke="#B7A995" strokeWidth="1.2" strokeLinejoin="round" />
              <line x1="244" y1="210" x2="262" y2="211" stroke="#C07A58" strokeWidth="1.2" opacity="0.65" />
            </g>
          )}

          {/* Day-1 Alive: Vintage Mini Vinyl Player (Opens 15s Voice Vinyl Modal!) */}
          <g
            onClick={() => {
              triggerHaptic(10);
              markSillTipSeen();
              if (onOpenVoiceModal) onOpenVoiceModal();
              else onPokeSill('vinyl');
            }}
            role="button"
            tabIndex={0}
            aria-label={t(lang, '打开窗台黑胶留声机', 'Open windowsill voice vinyl player')}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                if (onOpenVoiceModal) onOpenVoiceModal();
                else onPokeSill('vinyl');
              }
            }}
            className="cursor-pointer focus:outline-none"
          >
            {/* Warm wooden plinth */}
            <rect x="64" y="199" width="52" height="19" rx="4" fill="#9E6E4E" stroke="#5E402B" strokeWidth="1.5" />
            <rect x="68" y="203" width="44" height="5" rx="2" fill="#B98763" opacity="0.65" />
            {/* Flat vinyl disc in perspective (glows gently when voice vinyl or soundscape is present) */}
            <ellipse cx="87" cy="196" rx="18" ry="6.5" fill="#2E3230" stroke="#1C1E1D" strokeWidth="1.2" />
            <ellipse cx="87" cy="196" rx="12" ry="4" fill="none" stroke="#4D5450" strokeWidth="0.9" />
            <ellipse cx="87" cy="196" rx="5.5" ry="2.2" fill="#C07A58" />
            <circle cx="87" cy="196" r="1.1" fill="#FCF9F4" />
            {(soundscape.active || unreadVoiceCount > 0) && (
              <ellipse
                cx="87"
                cy="196"
                rx="14"
                ry="4.5"
                fill="none"
                stroke="#E5B57D"
                strokeWidth="1"
                strokeDasharray="6 24"
                opacity="0.82"
                className="animate-pulse"
              />
            )}
            {/* Delicate tonearm */}
            <line x1="108" y1="192" x2="97" y2="197" stroke="#E8DEC8" strokeWidth="1.6" strokeLinecap="round" />
            <circle cx="109" cy="192" r="2.2" fill="#D5C4A9" />
            {(soundscape.active || unreadVoiceCount > 0) && (
              <text
                x="98"
                y="182"
                fontSize="12"
                fill={unreadVoiceCount > 0 ? '#E5A26B' : isDark ? '#E5B57D' : '#6A8678'}
                className="animate-steam"
              >
                ♪
              </text>
            )}
            {unreadVoiceCount > 0 && (
              <circle cx="112" cy="197" r="4" fill="#C96D5B" stroke="#FCF9F4" strokeWidth="1.2" />
            )}
          </g>

          {/* Stage 1 & 2: Terracotta Pot & Tender Green Sprout */}
          <g>
            <path d="M138 190 H182 L176 218 H144 Z" fill="#C07A58" stroke="#7E4B32" strokeWidth="1.6" strokeLinejoin="round" />
            <rect x="134" y="184" width="52" height="8" rx="3.5" fill="#CE8A67" stroke="#7E4B32" strokeWidth="1.5" />
            <ellipse cx="160" cy="184" rx="16" ry="3.5" fill="#6F5643" />

            {unlockedStage >= 1 && (
              <g>
                <path d="M160 184 Q159 164 160 154" stroke="#4D6D5E" strokeWidth="2.8" strokeLinecap="round" fill="none" />
                <path
                  d="M160 164 C146 160 138 148 144 140 C154 140 162 150 160 164 Z"
                  fill="#5B806E"
                  stroke="#395246"
                  strokeWidth="1.4"
                />
                <path
                  d="M160 158 C174 153 182 141 176 133 C166 134 158 144 160 158 Z"
                  fill="#759B88"
                  stroke="#395246"
                  strokeWidth="1.4"
                />
                {unlockedStage >= 3 && <circle cx="160" cy="142" r="3.5" fill="#F2D794" />}
              </g>
            )}
          </g>

          {/* Stage 4: Two Steaming Mugs (Clickable — pass a warm cup of tea!) */}
          {unlockedStage >= 3 && (
            <g
              onClick={() => {
                triggerHaptic(10);
                onPokeSill('tea');
              }}
              role="button"
              tabIndex={0}
              aria-label={t(lang, '给对方续一杯热茶', 'Pour a fresh warm cup of tea')}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onPokeSill('tea');
                }
              }}
              className="cursor-pointer focus:outline-none"
            >
              <path d="M236 182 Q233 173 238 166" stroke={isDark ? '#E8DEC8' : '#FFFFFF'} strokeWidth="1.8" strokeLinecap="round" fill="none" className="animate-steam" />
              <path d="M276 184 Q279 175 274 168" stroke={isDark ? '#E8DEC8' : '#FFFFFF'} strokeWidth="1.8" strokeLinecap="round" fill="none" className="animate-steam" style={{ animationDelay: '1.3s' }} />
              <rect x="223" y="191" width="26" height="27" rx="5" fill="#6C8C7C" stroke="#3F574B" strokeWidth="1.6" />
              <path d="M249 197 H254 C257 197 257 210 254 210 H249" fill="none" stroke="#3F574B" strokeWidth="1.6" />
              <rect x="264" y="194" width="25" height="24" rx="5" fill="#FCF9F4" stroke="#8C7B6A" strokeWidth="1.6" />
              <path d="M289 199 H294 C297 199 297 210 294 210 H289" fill="none" stroke="#8C7B6A" strokeWidth="1.6" />
            </g>
          )}

          {/* Stage 9: Soft Terracotta Yarn Ball beside the napping cat */}
          {unlockedStage >= 8 && (
            <g>
              <path
                d="M312 216 Q320 221 334 217"
                fill="none"
                stroke="#B87354"
                strokeWidth="1.8"
                strokeLinecap="round"
              />
              <circle cx="310" cy="209" r="10.5" fill="#D28E6E" stroke="#7E4B32" strokeWidth="1.5" />
              <path d="M302 206 Q310 201 319 207" fill="none" stroke="#8C5338" strokeWidth="1.15" opacity="0.7" />
              <path d="M303 213 Q311 207 318 214" fill="none" stroke="#8C5338" strokeWidth="1.15" opacity="0.7" />
              <path d="M307 199 Q313 209 308 219" fill="none" stroke="#F4D7C5" strokeWidth="1.1" opacity="0.6" />
            </g>
          )}

          {/* Living Shared Sill Cat (Always present from Day 1 — tap to feed, pet, dress up & rename!) */}
          {(() => {
            const catName = catCompanion?.name || (lang === 'zh' ? '年糕' : 'Mochi');
            const catAcc = catCompanion?.accessory ?? 'none';
            const handleTapCat = () => {
              if (onOpenCatModal) {
                onOpenCatModal();
              } else {
                onPetCat();
              }
            };
            return (
              <g
                onClick={handleTapCat}
                className="cursor-pointer focus:outline-none"
                role="button"
                tabIndex={0}
                aria-label={t(
                  lang,
                  `轻点窗台小猫「${catName}」：喂小鱼干、换装或改名`,
                  `Tap sill cat ${catName}: feed, dress up, or rename`
                )}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handleTapCat();
                  }
                }}
              >
                <path
                  d="M342 212 C324 216 318 202 325 194"
                  fill="none"
                  stroke="#C99262"
                  strokeWidth="7"
                  strokeLinecap="round"
                  className={catWiggling ? 'animate-cat-wag' : ''}
                />
                <g className="animate-cat-breathe">
                  <ellipse cx="378" cy="204" rx="34" ry="18" fill="#DBA676" stroke="#6E4E34" strokeWidth="1.8" />
                  <path d="M366 188 Q369 194 365 199" stroke="#B67D4E" strokeWidth="2.4" strokeLinecap="round" fill="none" />
                  <path d="M377 186 Q380 193 376 198" stroke="#B67D4E" strokeWidth="2.4" strokeLinecap="round" fill="none" />

                  {/* Synced Neck Accessories */}
                  {catAcc === 'scarf' && (
                    <g>
                      <path
                        d="M389 207 Q402 213 414 206"
                        fill="none"
                        stroke="#C05640"
                        strokeWidth="5.8"
                        strokeLinecap="round"
                      />
                      <path
                        d="M406 209 L409 220"
                        stroke="#A64632"
                        strokeWidth="4.6"
                        strokeLinecap="round"
                      />
                    </g>
                  )}
                  {catAcc === 'bow' && (
                    <g transform="translate(401, 211)">
                      <polygon points="-6.5,-3 0,0 -6.5,3" fill="#4F705D" stroke="#2F4639" strokeWidth="1" />
                      <polygon points="6.5,-3 0,0 6.5,3" fill="#4F705D" stroke="#2F4639" strokeWidth="1" />
                      <circle cx="0" cy="0" r="2" fill="#E3B387" stroke="#2F4639" strokeWidth="0.9" />
                    </g>
                  )}

                  {/* Head */}
                  <circle cx="404" cy="199" r="15" fill="#E3B387" stroke="#6E4E34" strokeWidth="1.8" />
                  <path d="M394 188 L397 178 L404 185" fill="#E3B387" stroke="#6E4E34" strokeWidth="1.6" strokeLinejoin="round" />
                  <path d="M408 185 L415 179 L416 190" fill="#E3B387" stroke="#6E4E34" strokeWidth="1.6" strokeLinejoin="round" />
                  <path d="M397 199 Q400 202 403 199" stroke="#5A3F29" strokeWidth="1.6" strokeLinecap="round" fill="none" />
                  <path d="M407 199 Q410 202 413 199" stroke="#5A3F29" strokeWidth="1.6" strokeLinecap="round" fill="none" />

                  {/* Synced Santa Hat */}
                  {catAcc === 'santa' && (
                    <g>
                      <path
                        d="M394 185 C398 171 412 169 419 180 L413 186 Z"
                        fill="#C64B3A"
                        stroke="#7D2D22"
                        strokeWidth="1.3"
                        strokeLinejoin="round"
                      />
                      <rect x="393" y="183" width="22" height="4.8" rx="2.4" fill="#FAF6EE" stroke="#D7CCB8" strokeWidth="1" />
                      <circle cx="421" cy="180" r="2.8" fill="#FAF6EE" stroke="#D7CCB8" strokeWidth="1" />
                    </g>
                  )}

                  {/* Synced Sunglasses */}
                  {catAcc === 'glasses' && (
                    <g>
                      <rect x="394.5" y="194.5" width="9.5" height="6.2" rx="2.5" fill="#2A2C2A" stroke="#181918" strokeWidth="1" />
                      <rect x="406" y="194.5" width="9.5" height="6.2" rx="2.5" fill="#2A2C2A" stroke="#181918" strokeWidth="1" />
                      <line x1="404" y1="197" x2="406" y2="197" stroke="#181918" strokeWidth="1.2" />
                    </g>
                  )}
                </g>

                {/* Gentle subtle sparkle cue hinting the cat is tappable */}
                <circle cx="424" cy="180" r="2.3" fill="#E5B57D" className="animate-pulse" />
                {catWiggling && (
                  <text x="415" y="172" fontSize="14" fill="#C07A58" fontWeight="600">
                    ♥
                  </text>
                )}
              </g>
            );
          })()}

          {/* Stage 7: Amber Aroma Candle (Clickable — releases soft cedar & tea scent bubble!) */}
          {unlockedStage >= 6 && (
            <g
              onClick={handleTapAroma}
              className="cursor-pointer focus:outline-none"
              role="button"
              tabIndex={0}
              aria-label={t(lang, '轻点琥珀小香薰', 'Tap the amber aroma candle')}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  handleTapAroma();
                }
              }}
            >
              {/* Soft warm candle halo */}
              <circle
                cx="446"
                cy="184"
                r={aromaGlow ? 34 : 22}
                fill="url(#lampHalo)"
                opacity={aromaGlow ? 0.95 : 0.6}
              />
              {/* Delicate rising aroma wisps */}
              <path
                d="M443 175 Q440 165 445 157"
                fill="none"
                stroke={isDark ? '#E8DEC8' : '#8A7B6A'}
                strokeWidth="1.3"
                strokeLinecap="round"
                opacity="0.6"
                className="animate-steam"
              />
              <path
                d="M450 174 Q453 164 448 155"
                fill="none"
                stroke={isDark ? '#E8DEC8' : '#8A7B6A'}
                strokeWidth="1.2"
                strokeLinecap="round"
                opacity="0.5"
                className="animate-steam"
                style={{ animationDelay: '1.5s' }}
              />
              {/* Flickering teardrop flame */}
              <g className="animate-candle-flame">
                <path
                  d="M446 177 C443 181 443 186 446 187 C449 186 449 181 446 177 Z"
                  fill="#F4B860"
                />
                <ellipse cx="446" cy="184" rx="1.6" ry="2.6" fill="#FFF4D2" />
              </g>
              {/* Frosted amber glass vessel + tiny cream paper label */}
              <rect x="434" y="191" width="24" height="27" rx="5" fill="#B87449" stroke="#6E4125" strokeWidth="1.5" />
              <ellipse cx="446" cy="191" rx="11.5" ry="2.8" fill="#E8C69B" stroke="#6E4125" strokeWidth="1.2" />
              <rect x="439" y="200" width="14" height="10" rx="1.8" fill="#FAF5EC" opacity="0.92" />
              <line x1="441.5" y1="204" x2="450.5" y2="204" stroke="#8C6A4E" strokeWidth="1.1" />
              <line x1="442.5" y1="207.2" x2="449.5" y2="207.2" stroke="#8C6A4E" strokeWidth="0.9" opacity="0.7" />
            </g>
          )}

          {/* Stage 3: Warm Amber Table Lamp (Clickable — toggles warm glow for both!) */}
          {unlockedStage >= 2 && (
            <g
              onClick={() => {
                triggerHaptic(12);
                onPokeSill('lamp');
              }}
              role="button"
              tabIndex={0}
              aria-label={
                lampOn
                  ? t(lang, '轻点关掉小台灯', 'Turn off table lamp')
                  : t(lang, '轻点点亮小台灯', 'Turn on table lamp')
              }
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onPokeSill('lamp');
                }
              }}
              className="cursor-pointer focus:outline-none"
            >
              <rect x="480" y="210" width="32" height="8" rx="4" fill="#635A52" />
              <line x1="496" y1="182" x2="496" y2="210" stroke="#635A52" strokeWidth="4" strokeLinecap="round" />
              <path
                d="M474 183 L483 151 H509 L518 183 Z"
                fill={lampOn ? (isDark ? '#F2C98A' : '#E8BA7A') : isDark ? '#585A57' : '#C9C0B3'}
                stroke="#8D673A"
                strokeWidth="1.7"
                strokeLinejoin="round"
              />
              <ellipse
                cx="496"
                cy="183"
                rx="22"
                ry="3.5"
                fill={lampOn ? '#FCE5B8' : '#A9A195'}
                opacity={lampOn ? 0.85 : 0.55}
              />
            </g>
          )}

          {/* Day-1 Alive: Wooden Polaroid Frame (Opens "Outside My Window" real photo modal!) */}
          <g
            transform="rotate(4 552 204)"
            onClick={() => {
              triggerHaptic(10);
              markSillTipSeen();
              onOpenPhotoModal?.();
            }}
            role="button"
            tabIndex={0}
            aria-label={t(lang, '打开此刻窗外实景拍立得', 'Open Outside My Window Polaroid photo')}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onOpenPhotoModal?.();
              }
            }}
            className="cursor-pointer focus:outline-none"
          >
            <rect
              x="536"
              y="182"
              width="32"
              height="36"
              rx="3.5"
              fill="#FCF9F4"
              stroke={latestPhoto ? '#C07A58' : '#8C6E54'}
              strokeWidth="2.2"
            />
            <rect x="541" y="187" width="22" height="20" rx="1.5" fill={latestPhoto ? '#E9D6C3' : '#DCE7E1'} />
            {/* Tiny twin silhouettes or warm sunset scene inside the frame */}
            <circle cx="548" cy="196" r="3.4" fill="#D59A73" />
            <circle cx="556" cy="197" r="3.2" fill="#FAF6EF" stroke="#7A6554" strokeWidth="0.9" />
            <path d="M551 190.5 L552 192 L553 190.5" fill="none" stroke="#C07A58" strokeWidth="1.2" strokeLinecap="round" />
            {hasPartnerPhoto && (
              <circle cx="566" cy="184" r="3.8" fill="#C96D5B" stroke="#FCF9F4" strokeWidth="1.2" />
            )}
          </g>
          {/* Christmas Special: Clickable Shared Peace Apple on the Wooden Sill */}
          {isChristmas && christmasApple?.active && (
            <g
              onClick={() => {
                triggerHaptic(12);
                markSillTipSeen();
                onPokeSill('apple');
              }}
              role="button"
              tabIndex={0}
              aria-label={t(lang, '一起吃窗台平安果', 'Eat a bite of the Peace Apple together')}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  triggerHaptic(12);
                  markSillTipSeen();
                  onPokeSill('apple');
                }
              }}
              className="cursor-pointer focus:outline-none"
            >
              <ellipse cx="516" cy="218" rx="9" ry="2.2" fill="rgba(44,42,39,0.18)" />
              <path d="M516 202 C516 199 518 197 520 196.5" fill="none" stroke="#6E4E35" strokeWidth="1.5" strokeLinecap="round" />
              <path d="M516.8 199.6 C520.2 197 523.5 198.2 523 200.6 C520.4 201.8 518 201.2 516.8 199.6 Z" fill="#5D846D" stroke="#385644" strokeWidth="0.9" />
              <path
                d="M516 203.2 C512.5 201.4 507.2 203.4 507.2 209.6 C507.2 215.2 511.2 218.5 514.4 218 C515.3 217.9 515.7 217.5 516 217.5 C516.3 217.5 516.7 217.9 517.6 218 C520.8 218.5 524.8 215.2 524.8 209.6 C524.8 203.4 519.5 201.4 516 203.2 Z"
                fill="#C95443"
                stroke="#6F2B22"
                strokeWidth="1.2"
              />
              <path d="M510.6 207.4 C510 209 510 211 510.8 212.2" fill="none" stroke="#FCE5DD" strokeWidth="1.4" strokeLinecap="round" />
              {/* Half-eaten creamy apple flesh bite mark after the first partner takes a bite */}
              {christmasApple.bittenByIds.length >= 1 && (
                <path
                  d="M522.8 204.6 C520.2 205.8 519.6 208.2 520.4 210.4 C519.4 212.2 520.4 214.4 522.6 214.8 C524.4 212.8 525.2 208.2 522.8 204.6 Z"
                  fill="#FDF4DF"
                  stroke="#D9B684"
                  strokeWidth="0.9"
                />
              )}
            </g>
          )}
          {/* Christmas Special: Hand-Drawn Mini Tabletop Christmas Tree (Clickable!) */}
          {isChristmas && (
            <g
              onClick={handleTapTree}
              role="button"
              tabIndex={0}
              aria-label={t(lang, '轻点窗台小圣诞树', 'Tap the mini Christmas tree')}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  handleTapTree();
                }
              }}
              className="cursor-pointer focus:outline-none"
            >
              {/* Soft warm star halo */}
              <circle
                cx="562"
                cy="142"
                r={treeSparkle ? 26 : 16}
                fill="url(#lampHalo)"
                opacity={treeSparkle ? 0.95 : 0.65}
              />
              {/* Tiny terracotta base pot */}
              <path d="M551 204 H573 L570 218 H554 Z" fill="#B56A4E" stroke="#6E3D2B" strokeWidth="1.3" />
              {/* Three layered hand-drawn pine tiers */}
              <path
                d="M562 172 L536 205 H588 Z"
                fill="#3F6050"
                stroke="#294035"
                strokeWidth="1.4"
                strokeLinejoin="round"
              />
              <path
                d="M562 158 L541 188 H583 Z"
                fill="#4D7360"
                stroke="#294035"
                strokeWidth="1.4"
                strokeLinejoin="round"
              />
              <path
                d="M562 145 L547 170 H577 Z"
                fill="#5E8772"
                stroke="#294035"
                strokeWidth="1.4"
                strokeLinejoin="round"
              />
              {/* Warm golden star topper — gentle pulse hints it is tappable */}
              <path
                d="M562 135 L564.4 140.2 L570 140.8 L565.8 144.4 L567 150 L562 147 L557 150 L558.2 144.4 L554 140.8 L559.6 140.2 Z"
                fill="#F6D07A"
                stroke="#A87A30"
                strokeWidth="1"
                className="animate-pulse"
              />
              {/* Tiny cranberry & gold ornaments */}
              <circle cx="556" cy="164" r="2.6" fill="#C96452" />
              <circle cx="569" cy="166" r="2.3" fill="#F4CF81" />
              <circle cx="552" cy="181" r="2.5" fill="#F4CF81" />
              <circle cx="564" cy="179" r="2.8" fill="#C96452" />
              <circle cx="574" cy="183" r="2.3" fill="#FAF5EC" />
              <circle cx="548" cy="197" r="2.6" fill="#C96452" />
              <circle cx="561" cy="195" r="2.5" fill="#FAF5EC" />
              <circle cx="575" cy="198" r="2.7" fill="#F4CF81" />
            </g>
          )}

          {/* Sky-inspired Tangible Sill Traces: Paper Boat (Unread Whisper), Glowing Envelope (Unlocked Capsule), Fortune Ribbon */}
          {hasFortuneInvite && onOpenFortuneBeacon && (
            <g
              onClick={() => {
                triggerHaptic(10);
                onOpenFortuneBeacon();
              }}
              role="button"
              tabIndex={0}
              aria-label={t(lang, '对方邀你拆今日窗台一签', 'Partner invited you to open today’s fortune')}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onOpenFortuneBeacon();
                }
              }}
              className="cursor-pointer focus:outline-none"
            >
              <rect x="418" y="34" width="52" height="68" fill="transparent" />
              <circle cx="444" cy="76" r="22" fill="url(#lampHalo)" opacity="0.65" />
              <g className="animate-chime">
                <line x1="444" y1="36" x2="444" y2="56" stroke="#C07A58" strokeWidth="1.4" />
                <rect
                  x="433"
                  y="56"
                  width="22"
                  height="36"
                  rx="4"
                  fill="#FCF8EF"
                  stroke="#C07A58"
                  strokeWidth="1.5"
                />
                <text
                  x="444"
                  y="78"
                  textAnchor="middle"
                  fontSize="12"
                  fontWeight="600"
                  fill="#A85A3A"
                >
                  {lang === 'zh' ? '签' : '✦'}
                </text>
              </g>
            </g>
          )}

          {hasUnreadWhisper && onOpenPaperBoat && (
            <g
              onClick={() => {
                triggerHaptic(10);
                onOpenPaperBoat();
              }}
              role="button"
              tabIndex={0}
              aria-label={t(lang, '窗台停着一只新留言小纸船，轻点查看', 'A paper boat arrived with a new note — tap to read')}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onOpenPaperBoat();
                }
              }}
              className="cursor-pointer focus:outline-none"
            >
              <rect x="178" y="188" width="52" height="52" fill="transparent" />
              <circle cx="204" cy="214" r="22" fill="url(#lampHalo)" opacity="0.82" />
              <g className="animate-sill-boat">
                {/* Hand-drawn origami paper boat */}
                <path
                  d="M188 214 L204 199 L220 214 Z"
                  fill="#FFFDF8"
                  stroke="#A98C70"
                  strokeWidth="1.35"
                  strokeLinejoin="round"
                />
                <path
                  d="M184 214 H224 L217 223 H191 Z"
                  fill="#F7EFE1"
                  stroke="#8F7358"
                  strokeWidth="1.45"
                  strokeLinejoin="round"
                />
                <line x1="204" y1="199" x2="204" y2="214" stroke="#C07A58" strokeWidth="1.15" opacity="0.7" />
                <circle cx="218" cy="202" r="3.2" fill="#D57A58" className="animate-pulse" />
              </g>
            </g>
          )}

          {hasUnlockedCapsule && onOpenGlowingEnvelope && (
            <g
              onClick={() => {
                triggerHaptic(10);
                onOpenGlowingEnvelope();
              }}
              role="button"
              tabIndex={0}
              aria-label={t(lang, '窗台有一封来信或回信等你拆开，轻点查看', 'A letter or reply is glowing on the sill — tap to open')}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onOpenGlowingEnvelope();
                }
              }}
              className="cursor-pointer focus:outline-none"
            >
              <circle cx="458" cy="222" r="24" fill="url(#lampHalo)" opacity="0.9" className="animate-pulse" />
              <g transform="rotate(-4 458 222)">
                <rect
                  x="442"
                  y="212"
                  width="32"
                  height="21"
                  rx="3.5"
                  fill="#FFFBF2"
                  stroke="#B57554"
                  strokeWidth="1.5"
                />
                <path
                  d="M443 213 L458 223 L473 213"
                  fill="none"
                  stroke="#B57554"
                  strokeWidth="1.3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <circle cx="458" cy="223" r="3.1" fill="#C96452" />
              </g>
            </g>
          )}
        </svg>

        {(catBubbleText || companionNote) && (
          <div
            role="status"
            aria-live="polite"
            className="absolute right-4 bottom-10 px-3 py-1.5 rounded-full text-xs font-medium shadow-md animate-float-toast pointer-events-none"
            style={{
              backgroundColor: 'var(--bg-card)',
              color: 'var(--terracotta)',
              border: '1px solid var(--border-warm)',
            }}
          >
            {catBubbleText || companionNote}
          </div>
        )}

        {/* Minimal Canvas Overlays: 1 Quiet Keepsake Emblem + 1 Scene/Decor Toggle (>=36px tap targets) */}
        <div className="absolute top-2.5 inset-x-2.5 flex justify-between gap-1.5 items-center pointer-events-none [&>button]:pointer-events-auto [&>div]:pointer-events-auto">
          <button
            type="button"
            onClick={onOpenKeepsakes}
            className="min-w-0 flex items-center gap-1.5 min-h-[36px] max-w-[54%] px-3 rounded-full text-xs font-medium backdrop-blur-md transition-transform active:scale-95 cursor-pointer"
            style={{
              backgroundColor: isDark ? 'rgba(25,28,26,0.72)' : 'rgba(253,251,247,0.82)',
              color: 'var(--ink)',
              border: '1px solid var(--border-warm)',
            }}
          >
            <Sparkles className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--terracotta)' }} />
            <span className="truncate">{t(lang, currentMilestone.title.zh, currentMilestone.title.en)}</span>
          </button>

          <div className="shrink-0 flex items-center gap-1.5">
            {soundscape.active && (
              <button
                type="button"
                onClick={onToggleMute}
                aria-label={localMuted ? t(lang, '取消本地静音', 'Unmute local sound') : t(lang, '本地静音', 'Mute local sound')}
                className="flex min-h-[36px] px-2.5 rounded-full text-xs font-medium backdrop-blur-md items-center gap-1 cursor-pointer transition-transform active:scale-95"
                style={{
                  backgroundColor: isDark ? 'rgba(25,28,26,0.72)' : 'rgba(253,251,247,0.82)',
                  color: localMuted ? 'var(--ink-faint)' : 'var(--sage)',
                  border: '1px solid var(--border-warm)',
                }}
              >
                {localMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                <span className="hidden sm:inline">
                  {soundscape.track === 'rain' && t(lang, '细雨', 'Rain')}
                  {soundscape.track === 'ocean' && t(lang, '海浪', 'Ocean')}
                  {soundscape.track === 'fireplace' && t(lang, '暖炉', 'Hearth')}
                  {soundscape.track === 'christmas' && t(lang, '圣诞歌', 'Jingle')}
                  {soundscape.track === 'stream' && t(lang, '泉水', 'Brook')}
                  {soundscape.track === 'bowl' && t(lang, '颂钵', 'Bowl')}
                  {soundscape.track === 'wind' && t(lang, '晚风', 'Breeze')}
                  {soundscape.track === 'pink' && t(lang, '粉噪', 'Pink')}
                  {soundscape.track === 'jog_beat' && t(lang, '轻跑', 'Jog')}
                  {soundscape.track === 'cardio_rhythm' && t(lang, '跳操', 'Cardio')}
                </span>
              </button>
            )}

            {onFogStroke && (
              <button
                type="button"
                onClick={() => {
                  markSillTipSeen();
                  setFogOpen((v) => !v);
                }}
                aria-pressed={fogOpen}
                aria-label={t(lang, '开启或关闭雾窗哈气画字', 'Toggle fogged window fingertip drawing')}
                className="inline-flex items-center gap-1 min-h-[36px] px-2.5 rounded-full text-xs font-medium backdrop-blur-md cursor-pointer transition-transform active:scale-95"
                style={{
                  backgroundColor: fogOpen
                    ? 'var(--terracotta-fill)'
                    : partnerFogActive
                    ? 'var(--sage-fill)'
                    : isDark
                    ? 'rgba(25,28,26,0.72)'
                    : 'rgba(253,251,247,0.82)',
                  color: fogOpen
                    ? 'var(--on-terracotta)'
                    : partnerFogActive
                    ? 'var(--on-sage)'
                    : 'var(--ink-soft)',
                  border: `1px solid ${fogOpen ? 'var(--terracotta-fill)' : 'var(--border-warm)'}`,
                }}
              >
                <Droplets className="w-3.5 h-3.5 shrink-0" />
                <span>{fogOpen ? t(lang, '雾窗中', 'Fogged') : t(lang, '雾窗', 'Fog')}</span>
              </button>
            )}

            {onPlayChimeNote && (
              <button
                type="button"
                onClick={() => {
                  markSillTipSeen();
                  setChimeOpen((v) => !v);
                }}
                aria-expanded={chimeOpen}
                aria-label={t(lang, '展开五声风铃合奏', 'Toggle 5-note pentatonic wind chimes')}
                className="inline-flex items-center justify-center min-h-[36px] min-w-[36px] px-2.5 rounded-full text-xs font-medium backdrop-blur-md cursor-pointer transition-transform active:scale-95"
                style={{
                  backgroundColor: chimeOpen
                    ? 'var(--terracotta-fill)'
                    : isDark
                    ? 'rgba(25,28,26,0.72)'
                    : 'rgba(253,251,247,0.82)',
                  color: chimeOpen ? 'var(--on-terracotta)' : 'var(--ink-soft)',
                  border: `1px solid ${chimeOpen ? 'var(--terracotta-fill)' : 'var(--border-warm)'}`,
                }}
              >
                <Music className="w-3.5 h-3.5 shrink-0" />
              </button>
            )}

            <button
              type="button"
              onClick={() => setDecorOpen((v) => !v)}
              aria-expanded={decorOpen}
              aria-label={t(lang, '装扮窗台与切换窗景', 'Customize window sky, scene and decor')}
              className="inline-flex items-center gap-1 min-h-[36px] px-3 rounded-full text-xs font-medium backdrop-blur-md cursor-pointer transition-transform active:scale-95"
              style={{
                backgroundColor: decorOpen
                  ? 'var(--sage-fill)'
                  : isDark
                  ? 'rgba(25,28,26,0.72)'
                  : 'rgba(253,251,247,0.82)',
                color: decorOpen ? 'var(--on-sage)' : 'var(--ink-soft)',
                border: `1px solid ${decorOpen ? 'var(--sage-fill)' : 'var(--border-warm)'}`,
              }}
            >
              <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" />
              <span>{t(lang, '窗景', 'View')}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Collapsible 5-Note Pentatonic Wind Chime Ensemble (Zero wrong notes, live duet sync) */}
      {chimeOpen && onPlayChimeNote && (
        <div
          className="px-3.5 py-2.5 space-y-2"
          style={{
            backgroundColor: 'var(--bg-muted)',
            borderTop: '1px solid var(--border-warm)',
          }}
        >
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="font-medium" style={{ color: 'var(--ink-soft)' }}>
              {partnerMember?.online
                ? t(lang, '🎐 五声风铃 · 轻点与 TA 合奏', '🎐 Pentatonic Chimes · Play together')
                : t(lang, '🎐 五声风铃 · 随便点都好听', '🎐 Pentatonic Chimes · Every note harmonizes')}
            </span>
            <button
              type="button"
              onClick={() => setChimeOpen(false)}
              className="text-xs cursor-pointer"
              style={{ color: 'var(--ink-faint)' }}
            >
              {t(lang, '收起', 'Hide')}
            </button>
          </div>
          <div className="grid grid-cols-5 gap-1.5" role="group" aria-label={t(lang, '五声风铃音键', 'Pentatonic wind chime notes')}>
            {PENTATONIC_KEYS.map((keyMeta, idx) => {
              const isPulsing = chimePulse?.note === idx;
              const pulseColor = chimePulse?.isSelf ? 'var(--terracotta)' : 'var(--sage)';
              return (
                <button
                  key={keyMeta.en}
                  type="button"
                  onClick={() => {
                    triggerHaptic(8);
                    onPlayChimeNote(idx);
                  }}
                  aria-label={t(lang, `风铃音 ${keyMeta.zh} (${keyMeta.en})`, `Chime note ${keyMeta.en}`)}
                  className="min-h-[48px] rounded-2xl flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-all active:scale-95"
                  style={{
                    backgroundColor: isPulsing
                      ? chimePulse?.isSelf
                        ? 'var(--amber-soft)'
                        : 'var(--sage-soft)'
                      : 'var(--bg-card)',
                    border: `1.5px solid ${isPulsing ? pulseColor : 'var(--border-warm)'}`,
                    boxShadow: isPulsing ? `0 0 0 3px ${chimePulse?.isSelf ? 'rgba(218,165,92,0.25)' : 'rgba(91,134,112,0.28)'}` : 'none',
                  }}
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full transition-transform"
                    style={{
                      backgroundColor: keyMeta.tone,
                      transform: isPulsing ? 'scale(1.35)' : 'scale(1)',
                    }}
                  />
                  <span className="text-xs font-semibold" style={{ color: 'var(--ink)' }}>
                    {lang === 'zh' ? keyMeta.zh : keyMeta.en}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Progressive Disclosure Window Decor Toolbar (Sky / Scene / Festive + Daily Bloom Note) */}
      {decorOpen && (
        <div
          className="px-3.5 py-2.5 space-y-2"
          style={{
            backgroundColor: 'var(--bg-muted)',
            borderTop: '1px solid var(--border-warm)',
          }}
        >
          <div className="flex items-center gap-1.5 flex-wrap">
            {SCENE_CYCLE.map((sceneId) => {
              const active = windowScene === sceneId;
              return (
                <button
                  key={sceneId}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    triggerHaptic(10);
                    onChangeWindowScene(sceneId);
                  }}
                  className="inline-flex items-center gap-1 min-h-[34px] px-2.5 rounded-full text-xs font-medium cursor-pointer transition-transform active:scale-95"
                  style={{
                    backgroundColor: active ? 'var(--sage-soft)' : 'var(--bg-card)',
                    color: active ? 'var(--sage)' : 'var(--ink-soft)',
                    border: `1px solid ${active ? 'var(--sage)' : 'transparent'}`,
                  }}
                >
                  <Mountain className="w-3 h-3 shrink-0" />
                  <span>{t(lang, SCENE_LABELS[sceneId].zh, SCENE_LABELS[sceneId].en)}</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-between gap-1.5 flex-wrap">
            <div className="flex items-center gap-1.5 flex-wrap">
              <button
                type="button"
                onClick={cycleSky}
                className="inline-flex items-center gap-1.5 min-h-[34px] px-3 rounded-full text-xs font-medium cursor-pointer transition-transform active:scale-95"
                style={{ backgroundColor: 'var(--bg-card)', color: 'var(--ink)' }}
              >
                <SunMoon className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--amber)' }} />
                <span>{t(lang, `天色：${SKY_LABELS[skyOverride].zh}`, `Sky: ${SKY_LABELS[skyOverride].en}`)}</span>
              </button>

              {season !== 'none' && (
                <button
                  type="button"
                  aria-pressed={decorated}
                  onClick={() => {
                    triggerHaptic(10);
                    onToggleFestive(decorated ? 'none' : season);
                  }}
                  className="inline-flex items-center gap-1.5 min-h-[34px] px-3 rounded-full text-xs font-medium cursor-pointer transition-transform active:scale-95"
                  style={{
                    backgroundColor: decorated ? 'var(--terracotta-soft)' : 'var(--bg-card)',
                    color: decorated ? 'var(--terracotta)' : 'var(--ink-soft)',
                    border: decorated ? '1px solid var(--terracotta)' : '1px solid transparent',
                  }}
                >
                  <DecorIcon className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    {season === 'newyear' ? t(lang, '新年装扮', 'New Year') : t(lang, '圣诞装扮', 'Xmas')}
                    {decorated && t(lang, ' · 开', ' · On')}
                  </span>
                </button>
              )}
            </div>

            <span
              className="inline-flex items-center gap-1.5 text-[11px] px-2.5 py-1 rounded-full"
              style={{ backgroundColor: 'var(--bg-card)', color: 'var(--ink-soft)' }}
            >
              <span
                className="w-2.5 h-2.5 rounded-full inline-block"
                style={{ backgroundColor: dailyFlora.color, border: `1px solid ${dailyFlora.center}` }}
              />
              {t(lang, dailyFlora.zh, dailyFlora.en)}
            </span>
          </div>
        </div>
      )}

      {/* Presence Strip: Both Members (Tap Self card to expand 4 Mood chips inline!) */}
      <div className="px-3.5 py-3 sm:px-4 space-y-2.5" style={{ borderTop: '1px solid var(--border-warm)' }}>
        <div className="grid grid-cols-2 gap-2">
          {/* Self Card — Tappable to pick current mood without crowding the default view */}
          <button
            type="button"
            onClick={() => setMoodOpen((v) => !v)}
            aria-expanded={moodOpen}
            className="flex items-center gap-2.5 p-2.5 rounded-2xl text-left cursor-pointer transition-colors"
            style={{
              backgroundColor: moodOpen ? 'var(--sage-soft)' : 'var(--bg-muted)',
              border: `1px solid ${moodOpen ? 'var(--sage)' : 'transparent'}`,
            }}
          >
            <div className="relative shrink-0">
              <AvatarIcon avatar={selfMember?.avatar ?? 'cat'} size={36} />
              <span
                className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full ring-2"
                style={{
                  backgroundColor: '#4D8B66',
                  '--tw-ring-color': moodOpen ? 'var(--sage-soft)' : 'var(--bg-muted)',
                } as React.CSSProperties}
              />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1">
                <span className="text-sm font-semibold truncate">{selfMember?.nickname ?? 'You'}</span>
                <span className="text-[11px] px-1.5 py-0.5 rounded-full shrink-0" style={{ backgroundColor: 'var(--bg-card)', color: 'var(--ink-soft)' }}>
                  {t(lang, '我', 'Me')}
                </span>
              </div>
              <p className="text-xs truncate flex items-center gap-0.5" style={{ color: 'var(--ink-soft)' }}>
                <span className="truncate">
                  {selfMember && getMoodMeta(selfMember.mood)
                    ? `${getMoodMeta(selfMember.mood)!.emoji} ${t(lang, getMoodMeta(selfMember.mood)!.zh, getMoodMeta(selfMember.mood)!.en)}`
                    : t(lang, '点此设状态', 'Set mood')}
                </span>
                <ChevronDown className={`w-3 h-3 shrink-0 opacity-60 transition-transform ${moodOpen ? 'rotate-180' : ''}`} />
              </p>
            </div>
          </button>

          {/* Partner Card */}
          {partnerMember ? (
            <div
              className="flex items-center gap-2.5 p-2.5 rounded-2xl"
              style={{ backgroundColor: 'var(--bg-muted)' }}
            >
              <div className="relative shrink-0">
                <AvatarIcon avatar={partnerMember.avatar} size={36} />
                <span
                  className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full ring-2"
                  style={{
                    backgroundColor: partnerActivelyHere
                      ? 'var(--sage-fill)'
                      : partnerWindowIdle
                      ? '#D6A76C'
                      : '#8E8A82',
                    '--tw-ring-color': 'var(--bg-muted)',
                  } as React.CSSProperties}
                />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="text-sm font-semibold truncate">{partnerMember.nickname}</span>
                  {partnerJustActive && (
                    <span
                      aria-hidden="true"
                      className="w-1.5 h-1.5 rounded-full shrink-0 animate-pulse"
                      style={{ backgroundColor: 'var(--sage)' }}
                    />
                  )}
                </div>
                <p
                  className="text-xs truncate"
                  style={{
                    color: partnerJustActive
                      ? 'var(--sage)'
                      : partnerWindowIdle
                      ? 'var(--ink-faint)'
                      : 'var(--ink-soft)',
                  }}
                >
                  {partnerActivelyHere
                    ? partnerDrawing
                      ? t(lang, '正在画板上动笔…', 'Sketching now...')
                      : getMoodMeta(partnerMember.mood)
                      ? `${getMoodMeta(partnerMember.mood)!.emoji} ${t(lang, getMoodMeta(partnerMember.mood)!.zh, getMoodMeta(partnerMember.mood)!.en)}`
                      : partnerJustActive
                      ? t(lang, '正在窗台看你 · 刚刚活跃', 'Here at the sill · just active')
                      : t(lang, '此刻正在窗台', 'Right here with you')
                    : partnerWindowIdle
                    ? t(lang, '开着角落 · 忙别的事去了', 'Window open · stepped away')
                    : formatGentleAway(lang, partnerMember.lastSeenAt, syncedNow)}
                </p>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={onInvitePartner}
              className="flex items-center gap-2.5 p-2.5 rounded-2xl text-left cursor-pointer transition-all active:scale-[0.98]"
              style={{
                backgroundColor: 'var(--bg-muted)',
                border: '1px dashed var(--border-warm)',
              }}
            >
              <div
                className="w-9 h-9 rounded-full flex items-center justify-center shrink-0"
                style={{
                  backgroundColor: copiedInvite ? 'var(--sage-soft)' : 'var(--bg-card)',
                  color: copiedInvite ? 'var(--sage)' : 'var(--ink-faint)',
                }}
              >
                {copiedInvite ? <Check className="w-4 h-4" /> : <Share2 className="w-3.5 h-3.5" />}
              </div>
              <div className="min-w-0">
                <p
                  className="text-xs font-semibold truncate"
                  style={{ color: copiedInvite ? 'var(--sage)' : 'var(--ink-soft)' }}
                >
                  {copiedInvite
                    ? t(lang, '邀请已复制', 'Invite copied')
                    : t(lang, '留给 TA 的座位', 'Seat for +1')}
                </p>
                <p className="text-[11px] truncate" style={{ color: 'var(--ink-faint)' }}>
                  {t(lang, '等 TA 推门进来', 'Waiting quietly')}
                </p>
              </div>
            </button>
          )}
        </div>

        {/* Live Fogged-Window Active Hint Strip */}
        {fogOpen && (
          <div
            className="rounded-xl px-3 py-2 flex items-center justify-between gap-2 text-xs"
            style={{ backgroundColor: 'var(--terracotta-soft)', color: 'var(--terracotta)' }}
          >
            <span className="font-medium">
              {partnerFogActive
                ? t(lang, '✨ TA 的指尖也在玻璃上，试着把两个光点轻轻贴在一起', '✨ Their fingertip is on the glass too—bring your two glows together')
                : t(lang, '🌫️ 直接在上方雾窗玻璃上划字或按住，22 秒后会慢慢重新起雾', '🌫️ Trace on the fogged glass above—your strokes gently fade back after 22s')}
            </span>
            <button
              type="button"
              onClick={() => setFogOpen(false)}
              className="shrink-0 font-semibold underline cursor-pointer"
            >
              {t(lang, '完成', 'Done')}
            </button>
          </div>
        )}

        {/* Quiet Living-Sill Quick Bar: Voice Vinyl & Outside-My-Window Polaroid */}
        {(onOpenVoiceModal || onOpenPhotoModal) && (
          <div className="grid grid-cols-2 gap-2">
            {onOpenVoiceModal && (
              <button
                type="button"
                onClick={() => {
                  triggerHaptic(8);
                  onOpenVoiceModal();
                }}
                className="min-h-[40px] px-3 py-1.5 rounded-xl flex items-center justify-between gap-2 text-left cursor-pointer transition-transform active:scale-[0.98]"
                style={{
                  backgroundColor:
                    unreadVoiceCount > 0
                      ? 'var(--terracotta-soft)'
                      : latestVoice
                      ? 'var(--sage-soft)'
                      : 'var(--bg-muted)',
                  border: `1px solid ${
                    unreadVoiceCount > 0
                      ? 'var(--terracotta)'
                      : latestVoice
                      ? 'var(--sage)'
                      : 'transparent'
                  }`,
                }}
              >
                <span className="inline-flex items-center gap-1.5 min-w-0">
                  <Disc3
                    className="w-3.5 h-3.5 shrink-0"
                    style={{ color: unreadVoiceCount > 0 ? 'var(--terracotta)' : 'var(--sage)' }}
                  />
                  <span className="text-xs font-semibold truncate" style={{ color: 'var(--ink)' }}>
                    {t(lang, '窗台留声机', 'Voice Vinyl')}
                  </span>
                </span>
                <span
                  className="text-[11px] font-semibold shrink-0"
                  style={{
                    color:
                      unreadVoiceCount > 0
                        ? 'var(--terracotta)'
                        : latestVoice
                        ? 'var(--sage)'
                        : 'var(--ink-faint)',
                  }}
                >
                  {unreadVoiceCount > 0
                    ? t(lang, '有新留声', 'New')
                    : latestVoice
                    ? t(lang, `${sillVoices.length} 段 · 去听`, `${sillVoices.length} · Play`)
                    : t(lang, '录 15s', '15s')}
                </span>
              </button>
            )}
            {onOpenPhotoModal && (
              <button
                type="button"
                onClick={() => {
                  triggerHaptic(8);
                  onOpenPhotoModal();
                }}
                className="min-h-[40px] px-3 py-1.5 rounded-xl flex items-center justify-between gap-2 text-left cursor-pointer transition-transform active:scale-[0.98]"
                style={{
                  backgroundColor: hasPartnerPhoto ? 'var(--sage-soft)' : 'var(--bg-muted)',
                  border: `1px solid ${hasPartnerPhoto ? 'var(--sage)' : 'transparent'}`,
                }}
              >
                <span className="inline-flex items-center gap-1.5 min-w-0">
                  <Camera className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--sage)' }} />
                  <span className="text-xs font-semibold truncate" style={{ color: 'var(--ink)' }}>
                    {t(lang, '此刻的窗外', 'Outside View')}
                  </span>
                </span>
                <span
                  className="text-[11px] font-medium shrink-0"
                  style={{ color: hasPartnerPhoto ? 'var(--sage)' : 'var(--ink-faint)' }}
                >
                  {latestPhoto ? t(lang, `${sillPhotos.length} 张`, `${sillPhotos.length}`) : t(lang, '拍一张', 'Snap')}
                </span>
              </button>
            )}
          </div>
        )}

        {/* Progressive Disclosure Mood Picker (Appears inline when tapping Self card) */}
        {moodOpen && (
          <div
            role="group"
            aria-label={t(lang, '此刻状态', 'Current mood')}
            className="flex flex-wrap items-center gap-1.5 pt-0.5"
          >
            {MOODS.filter((m) =>
              m.id === 'rain' ||
              m.id === 'slacking' ||
              m.id === 'busy' ||
              m.id === 'sleepy' ||
              m.id === 'resting' ||
              selfMember?.mood === m.id
            ).map((m) => {
              const active = selfMember?.mood === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    onSelectMood(active ? 'none' : m.id);
                    setMoodOpen(false);
                  }}
                  className="min-h-[38px] px-3 rounded-full text-xs flex items-center justify-center gap-1 transition-all cursor-pointer active:scale-95 whitespace-nowrap"
                  style={{
                    backgroundColor: active ? 'var(--sage-soft)' : 'var(--bg-muted)',
                    color: active ? 'var(--sage)' : 'var(--ink-soft)',
                    border: `1px solid ${active ? 'var(--sage)' : 'transparent'}`,
                    fontWeight: active ? 600 : 500,
                  }}
                >
                  <span aria-hidden="true">{m.emoji}</span>
                  <span>{t(lang, m.zh, m.en)}</span>
                </button>
              );
            })}
          </div>
        )}

        {/* First-run sill discoverability cue (auto-hides once user taps any sill prop!) */}
        {isNewYear && (
          <button type="button" onClick={partnerMember ? onCelebrate : onInvitePartner}
            className="w-full min-h-[44px] rounded-2xl inline-flex justify-center items-center gap-2 text-sm font-medium cursor-pointer active:scale-[0.98]"
            style={{ backgroundColor: 'var(--terracotta-soft)', color: 'var(--terracotta)' }}>
            <Sparkles className="w-4 h-4 shrink-0" />
            {partnerMember
              ? t(lang, `一起点亮 ${newYear} · 烟花与流星`, `Light up ${newYear} together`)
              : t(lang, `邀请对方一起迎接 ${newYear}`, `Invite someone to celebrate ${newYear}`)}
          </button>
        )}
        {!isNewYear && !hasPokedSill && (isChristmas || unlockedStage >= 2) && (
          <p className="text-xs text-center" style={{ color: 'var(--ink-faint)' }}>
            {isChristmas
              ? t(lang, '轻点窗台上的小猫或圣诞树，双端都会亮灯发声', 'Tap the cat or mini tree on the sill — both windows respond')
              : t(lang, '轻点窗台上的台灯、小猫或风铃，双端同步互动', 'Tap the lamp, cat or wind chime on the sill to interact')}
          </p>
        )}
      </div>
    </section>
  );
}

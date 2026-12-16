import { useEffect, useId, useRef, useState } from 'react';
import { getNudgesForVibe, NUDGES, SOUND_TRACKS, t, VIBES } from '@shared/i18n';
import type {
  BucketItem,
  FocusState,
  Lang,
  MealCheerId,
  MealLogItem,
  MealTagId,
  MealTypeId,
  NudgeEvent,
  NudgeId,
  RelationshipVibe,
  RoomMember,
  SoundscapeState,
  SoundTrackId,
  TimeCapsule,
  WhisperNote,
  WorkoutActivityId,
  WorkoutLogItem,
  WorkoutSessionState,
} from '@shared/protocol';
import {
  Activity,
  Bell,
  Check,
  ChevronDown,
  ChevronUp,
  CloudRain,
  Droplets,
  Flame,
  Footprints,
  Gift,
  Heart,
  Play,
  Radio,
  Send,
  Share2,
  Square,
  StickyNote,
  Timer,
  Volume2,
  VolumeX,
  Waves,
  Wind,
  X,
} from 'lucide-react';
import { AvatarIcon } from './AvatarIcon';
import { BucketListCard } from './BucketListCard';
import { NudgeButtonIcon } from './NudgeAnimations';
import { TimeCapsuleCard } from './TimeCapsuleCard';
import { WellnessCompanionCard } from './WellnessCompanionCard';

interface QuietPresencePanelProps {
  lang: Lang;
  roomVibe: RelationshipVibe;
  soundscape: SoundscapeState;
  focus: FocusState;
  recentNudge: NudgeEvent | null;
  whispers: WhisperNote[];
  timeCapsules: TimeCapsule[];
  bucketList: BucketItem[];
  workoutSession: WorkoutSessionState | null;
  workoutLogs: WorkoutLogItem[];
  mealLogs: MealLogItem[];
  seenWhisperBaseline: number;
  serverNow?: number;
  members: RoomMember[];
  selfId: string;
  localVolume: number;
  localMuted: boolean;
  onSendNudge: (nudgeId: NudgeId) => void;
  onSendWhisper: (text: string) => void;
  onDeleteWhisper: (whisperId: string) => void;
  onToggleWhisperLike: (whisperId: string) => void;
  onCreateCapsule: (title: string, unlockAt: number, letter: string) => void;
  onSealCapsule: (capsuleId: string, letter: string) => void;
  onDeleteCapsule: (capsuleId: string) => void;
  onBucketAdd: (text: string) => void;
  onBucketToggle: (itemId: string, memoryNote?: string) => void;
  onBucketDelete: (itemId: string) => void;
  onWorkoutAction: (
    action: 'start' | 'stop' | 'complete' | 'log',
    payload?: { activity?: WorkoutActivityId; durationSec?: number; note?: string }
  ) => void;
  onWorkoutCheer: (logId: string) => void;
  onMealAdd: (mealType: MealTypeId, tag: MealTagId, text: string) => void;
  onMealCheer: (mealId: string, cheer: MealCheerId) => void;
  onMealDelete: (mealId: string) => void;
  onToggleSound: (track: SoundTrackId, active: boolean, secondaryTrack?: SoundTrackId | null) => void;
  onChangeVolume: (vol: number) => void;
  onToggleMute: () => void;
  onStartFocus: (durationSec: number, label: string) => void;
  onStopFocus: () => void;
  onCompleteFocus: () => void;
}

const TRACK_ICONS: Record<SoundTrackId, typeof CloudRain> = {
  rain: CloudRain,
  ocean: Waves,
  fireplace: Flame,
  christmas: Gift,
  stream: Droplets,
  bowl: Bell,
  wind: Wind,
  pink: Radio,
  jog_beat: Footprints,
  cardio_rhythm: Activity,
};

function formatSeconds(sec: number): string {
  const safe = Math.max(0, Math.floor(sec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function formatRelativeAgo(lang: Lang, createdAt: number): string {
  const mins = Math.max(0, Math.floor((Date.now() - createdAt) / 60000));
  if (mins < 2) return t(lang, '刚刚', 'just now');
  if (mins < 60) return lang === 'zh' ? `${mins} 分钟前` : `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return lang === 'zh' ? `${hrs} 小时前` : `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days === 1) return t(lang, '昨天', 'yesterday');
  return new Date(createdAt).toLocaleDateString(lang === 'zh' ? 'zh-CN' : 'en-US', {
    month: 'short',
    day: 'numeric',
  });
}

export function QuietPresencePanel({
  lang,
  roomVibe,
  soundscape,
  focus,
  recentNudge,
  whispers,
  timeCapsules,
  bucketList,
  workoutSession,
  workoutLogs,
  mealLogs,
  seenWhisperBaseline,
  serverNow,
  members,
  selfId,
  localVolume,
  localMuted,
  onSendNudge,
  onSendWhisper,
  onDeleteWhisper,
  onToggleWhisperLike,
  onCreateCapsule,
  onSealCapsule,
  onDeleteCapsule,
  onBucketAdd,
  onBucketToggle,
  onBucketDelete,
  onWorkoutAction,
  onWorkoutCheer,
  onMealAdd,
  onMealCheer,
  onMealDelete,
  onToggleSound,
  onChangeVolume,
  onToggleMute,
  onStartFocus,
  onStopFocus,
  onCompleteFocus,
}: QuietPresencePanelProps) {
  const [selectedMins, setSelectedMins] = useState<number>(25);
  const [focusLabel, setFocusLabel] = useState<string>('');
  const [focusExpanded, setFocusExpanded] = useState<boolean>(false);
  const [completedMins, setCompletedMins] = useState<number | null>(null);
  const [remainingSec, setRemainingSec] = useState<number>(0);
  const [recentTappedNudge, setRecentTappedNudge] = useState<NudgeId | null>(null);
  const [whisperDraft, setWhisperDraft] = useState<string>('');
  const [whisperComposerOpen, setWhisperComposerOpen] = useState<boolean>(false);
  const [showAllWhispers, setShowAllWhispers] = useState<boolean>(false);
  const [copiedWhisperPass, setCopiedWhisperPass] = useState<boolean>(false);
  const completedRef = useRef(false);
  const clockOffsetRef = useRef(0);
  const focusLabelId = useId();
  const whisperInputId = useId();
  const whisperInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (typeof serverNow === 'number' && Number.isFinite(serverNow)) {
      clockOffsetRef.current = serverNow - Date.now();
    }
  }, [serverNow]);

  useEffect(() => {
    if (!focus.active || !focus.endsAt) {
      setRemainingSec(0);
      completedRef.current = false;
      return;
    }

    const update = () => {
      const alignedNow = Date.now() + clockOffsetRef.current;
      const diff = Math.ceil((focus.endsAt! - alignedNow) / 1000);
      if (diff <= 0) {
        setRemainingSec(0);
        if (!completedRef.current) {
          completedRef.current = true;
          setCompletedMins(Math.max(1, Math.round(focus.durationSec / 60)));
          onCompleteFocus();
        }
      } else {
        setRemainingSec(diff);
      }
    };

    update();
    const timer = window.setInterval(update, 1000);
    return () => window.clearInterval(timer);
  }, [focus.active, focus.endsAt, focus.durationSec, onCompleteFocus]);

  const soundStarter = soundscape.startedBy
    ? members.find((m) => m.id === soundscape.startedBy)
    : null;
  const focusStarter = focus.startedBy
    ? members.find((m) => m.id === focus.startedBy)
    : null;

  const handleNudge = (id: NudgeId) => {
    setRecentTappedNudge(id);
    onSendNudge(id);
    window.setTimeout(() => setRecentTappedNudge(null), 650);
  };

  const handleSubmitWhisper = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = whisperDraft.trim();
    if (!clean) return;
    onSendWhisper(clean);
    setWhisperDraft('');
  };

  const visibleWhispers = showAllWhispers ? whispers : whispers.slice(0, 2);
  const partner = members.find((m) => m.id !== selfId) ?? null;
  const latestIsOwn = Boolean(whispers[0] && whispers[0].authorId === selfId);
  const vibeNudges = getNudgesForVibe(roomVibe);
  const vibeLabel = VIBES.find((v) => v.id === roomVibe);

  const handleCopyWhisperPass = async () => {
    const url = window.location.href.split('?')[0];
    const msg =
      lang === 'zh'
        ? `我刚在 TwoNook 窗台上给你留了张小纸条，有空推门看一眼吧 👉 ${url}`
        : `I left a little note on our TwoNook windowsill for you 👉 ${url}`;
    try {
      await navigator.clipboard.writeText(msg);
      setCopiedWhisperPass(true);
      window.setTimeout(() => setCopiedWhisperPass(false), 2400);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div className="space-y-4">
      {/* 1. Light, Airy Vibe-Tailored Gentle Nudge Strip (Adapts to Couple / Besties / Study / Just Us!) */}
      <section aria-label={t(lang, '指尖微碰', 'Gentle Nudge')} className="space-y-2 px-0.5">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="font-serif-editorial text-base font-semibold">
            {t(lang, '指尖微碰', 'Gentle Nudge')}
          </h2>
          <span className="text-xs" style={{ color: 'var(--ink-faint)' }}>
            {vibeLabel
              ? t(lang, `${vibeLabel.zh}专属 · 轻点送小动画`, `${vibeLabel.en} · tap to send`)
              : t(lang, '轻点送出一幕小动画', 'Send a soft animation')}
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {vibeNudges.map((item) => {
            const active = recentTappedNudge === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNudge(item.id)}
                className="min-h-[48px] rounded-2xl px-3 py-2 text-left transition-all cursor-pointer active:scale-[0.97] flex items-center gap-2.5"
                style={{
                  backgroundColor: 'var(--bg-card)',
                  border: `1px solid ${active ? item.color : 'var(--border-warm)'}`,
                }}
              >
                <NudgeButtonIcon nudgeId={item.id} active={active} />
                <div className="min-w-0">
                  <div className="text-sm font-semibold truncate">{t(lang, item.zh, item.en)}</div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Subtle recent partner nudge whisper (< 24h) so offline ripples never vanish unseen */}
        {recentNudge &&
          recentNudge.fromId !== selfId &&
          Date.now() - recentNudge.createdAt < 24 * 3600 * 1000 &&
          (() => {
            const meta = NUDGES.find((n) => n.id === recentNudge.nudgeId);
            if (!meta) return null;
            return (
              <p className="text-xs px-1 flex items-center gap-1.5" style={{ color: 'var(--ink-soft)' }}>
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: meta.color }}
                  aria-hidden="true"
                />
                <span>
                  {lang === 'zh'
                    ? `${recentNudge.fromName} ${formatRelativeAgo(lang, recentNudge.createdAt)}轻点了「${meta.zh}」`
                    : `${recentNudge.fromName} sent “${meta.en}” ${formatRelativeAgo(lang, recentNudge.createdAt)}`}
                </span>
              </p>
            );
          })()}
      </section>

      {/* 1.5. Async Sill Whispers — Compact 1-line bar when empty, auto-expands when notes exist! */}
      {whispers.length === 0 && !whisperComposerOpen ? (
        <button
          type="button"
          onClick={() => {
            setWhisperComposerOpen(true);
            window.setTimeout(() => whisperInputRef.current?.focus(), 40);
          }}
          className="w-full nook-card rounded-2xl px-4 min-h-[46px] flex items-center justify-between gap-2 text-left cursor-pointer transition-all active:scale-[0.99]"
        >
          <span className="inline-flex items-center gap-2 min-w-0">
            <StickyNote className="w-4 h-4 shrink-0" style={{ color: 'var(--terracotta)' }} />
            <span className="text-xs sm:text-sm truncate" style={{ color: 'var(--ink-soft)' }}>
              {t(lang, '给不在场的 TA 留张窗台纸条…', 'Leave a note on the sill for later...')}
            </span>
          </span>
          <span className="text-xs font-semibold shrink-0" style={{ color: 'var(--sage)' }}>
            {t(lang, '写一句', 'Write')}
          </span>
        </button>
      ) : (
        <section className="nook-card rounded-[20px] p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-serif-editorial text-base font-semibold flex items-center gap-2">
              <StickyNote className="w-4 h-4" style={{ color: 'var(--terracotta)' }} />
              {t(lang, '角落留言条', 'Sill Notes')}
            </h2>
            {whispers.length > 2 ? (
              <button
                type="button"
                onClick={() => setShowAllWhispers((v) => !v)}
                className="text-xs font-medium cursor-pointer min-h-[32px] px-2"
                style={{ color: 'var(--sage)' }}
              >
                {showAllWhispers
                  ? t(lang, '收起', 'Show less')
                  : t(lang, `展开全部（${whispers.length}）`, `View all (${whispers.length})`)}
              </button>
            ) : whispers.length === 0 ? (
              <button
                type="button"
                onClick={() => setWhisperComposerOpen(false)}
                className="text-xs font-medium cursor-pointer min-h-[32px] px-2"
                style={{ color: 'var(--ink-faint)' }}
              >
                {t(lang, '收起', 'Hide')}
              </button>
            ) : (
              <span className="text-xs" style={{ color: 'var(--ink-faint)' }}>
                {t(lang, '不在场也能看到', 'Saved for later')}
              </span>
            )}
          </div>

          {visibleWhispers.length > 0 && (
            <div className="space-y-2">
              {visibleWhispers.map((w) => {
                const isSelf = w.authorId === selfId;
                const isFreshFromPartner = !isSelf && w.createdAt > seenWhisperBaseline;
                const likedByMe = Boolean(w.likedBy?.includes(selfId));
                const likedByPartner = Boolean(w.likedBy?.some((id) => id !== w.authorId));
                return (
                  <div
                    key={w.id}
                    className="rounded-2xl px-3 py-2.5 flex items-start gap-2.5"
                    style={{
                      backgroundColor: isFreshFromPartner ? 'var(--terracotta-soft)' : 'var(--bg-muted)',
                      border: `1px solid ${isFreshFromPartner ? 'var(--terracotta)' : 'transparent'}`,
                    }}
                  >
                    <AvatarIcon avatar={w.authorAvatar} size={24} className="mt-0.5 shrink-0" />
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-xs font-semibold truncate">{w.authorName}</span>
                        <span className="text-[11px]" style={{ color: 'var(--ink-faint)' }}>
                          · {formatRelativeAgo(lang, w.createdAt)}
                        </span>
                        {isFreshFromPartner && (
                          <span
                            className="text-[10px] font-semibold px-1.5 py-0.2 rounded-full"
                            style={{ backgroundColor: 'var(--terracotta-fill)', color: 'var(--on-terracotta)' }}
                          >
                            {t(lang, '新留言', 'New')}
                          </span>
                        )}
                        {isSelf && likedByPartner && (
                          <span
                            className="inline-flex items-center gap-0.5 text-[11px] font-medium px-1.5 py-0.2 rounded-full"
                            style={{ backgroundColor: 'var(--terracotta-soft)', color: 'var(--terracotta)' }}
                          >
                            <Heart className="w-2.5 h-2.5 fill-current" />
                            {t(lang, '对方已暖心收到', 'Hearted')}
                          </span>
                        )}
                      </div>
                      <p className="text-sm leading-relaxed break-words whitespace-pre-wrap">{w.text}</p>
                    </div>
                    {isSelf ? (
                      <button
                        type="button"
                        onClick={() => onDeleteWhisper(w.id)}
                        aria-label={t(lang, '收回这条留言', 'Remove my note')}
                        className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 cursor-pointer transition-opacity opacity-60 hover:opacity-100"
                        style={{ color: 'var(--ink-faint)' }}
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onToggleWhisperLike(w.id)}
                        aria-pressed={likedByMe}
                        aria-label={
                          likedByMe
                            ? t(lang, '取消小红心', 'Remove heart')
                            : t(lang, '给这条留言贴个小红心', 'Heart this note')
                        }
                        className="w-9 h-9 rounded-full flex items-center justify-center shrink-0 cursor-pointer transition-transform active:scale-90"
                        style={{
                          backgroundColor: likedByMe ? 'var(--bg-card)' : 'transparent',
                          color: likedByMe ? 'var(--terracotta)' : 'var(--ink-faint)',
                        }}
                      >
                        <Heart className={`w-4 h-4 ${likedByMe ? 'fill-current' : ''}`} />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          <form onSubmit={handleSubmitWhisper} className="flex items-center gap-2">
            <label htmlFor={whisperInputId} className="sr-only">
              {t(lang, '给对方留一句话', 'Leave a short note')}
            </label>
            <input
              ref={whisperInputRef}
              id={whisperInputId}
              type="text"
              maxLength={160}
              value={whisperDraft}
              onChange={(e) => setWhisperDraft(e.target.value)}
              placeholder={t(lang, '给 TA 留一句话…', 'Leave a short note...')}
              className="flex-1 min-w-0 min-h-[44px] px-3.5 rounded-xl text-base sm:text-sm"
              style={{
                backgroundColor: 'var(--bg-muted)',
                color: 'var(--ink)',
                border: '1px solid var(--border-warm)',
              }}
            />
            <button
              type="submit"
              disabled={!whisperDraft.trim()}
              className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 rounded-xl text-xs font-semibold cursor-pointer transition-transform active:scale-95 disabled:opacity-45 shrink-0"
              style={{ backgroundColor: 'var(--sage-fill)', color: 'var(--on-sage)' }}
            >
              <Send className="w-3.5 h-3.5" />
              <span>{t(lang, '留纸条', 'Send')}</span>
            </button>
          </form>

          {latestIsOwn && partner && !partner.online && (
            <button
              type="button"
              onClick={handleCopyWhisperPass}
              className="inline-flex items-center gap-1.5 min-h-[34px] px-3 rounded-full text-[11px] font-semibold cursor-pointer transition-colors"
              style={{
                backgroundColor: copiedWhisperPass ? 'var(--sage-fill)' : 'var(--bg-muted)',
                color: copiedWhisperPass ? 'var(--on-sage)' : 'var(--terracotta)',
                border: `1px solid ${copiedWhisperPass ? 'var(--sage-fill)' : 'var(--border-warm)'}`,
              }}
            >
              {copiedWhisperPass ? <Check className="w-3 h-3" /> : <Share2 className="w-3 h-3" />}
              {copiedWhisperPass
                ? t(lang, '已复制提醒，去微信发给 TA 吧 ✓', 'Copied! Send it to your +1 ✓')
                : t(lang, `顺手喊 ${partner.nickname} 来看看纸条`, `Nudge ${partner.nickname} to read your note`)}
            </button>
          )}
        </section>
      )}

      {/* 1.8. Sill Time Capsules (Async Slow Letters — Zero Guilt Long-Term Hook!) */}
      <TimeCapsuleCard
        lang={lang}
        capsules={timeCapsules}
        members={members}
        selfId={selfId}
        serverNow={serverNow}
        onCreateCapsule={onCreateCapsule}
        onSealCapsule={onSealCapsule}
        onDeleteCapsule={onDeleteCapsule}
      />

      {/* 2. Synced Soundscape (Primary Quiet Card — Volume Slider Appears Only When Active!) */}
      <section className="nook-card rounded-[20px] p-4 sm:p-5 space-y-3.5">
        <div>
          <h2 className="font-serif-editorial text-lg font-semibold flex items-center gap-2">
            <CloudRain className="w-4 h-4" style={{ color: 'var(--sage)' }} />
            {t(lang, '同听一场雨', 'Synced Soundscape')}
          </h2>
          <p className="text-xs mt-0.5" style={{ color: 'var(--ink-soft)' }}>
            {soundscape.active && soundStarter
              ? t(
                  lang,
                  `${soundStarter.id === selfId ? '你' : soundStarter.nickname} 开启了窗外声音 · 双方可独立调音量`,
                  `${soundStarter.id === selfId ? 'You' : soundStarter.nickname} started the ambience · adjust your volume anytime`
                )
              : t(
                  lang,
                  '任一方点亮声音，两扇窗外同步变天',
                  'Either of you can turn on rain or fire — both windows respond together'
                )}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          {SOUND_TRACKS.map((track) => {
            const Icon = TRACK_ICONS[track.id];
            const isCurrent = soundscape.active && soundscape.track === track.id;
            const isHoliday = track.id === 'christmas';
            return (
              <button
                key={track.id}
                type="button"
                aria-pressed={isCurrent}
                onClick={() => onToggleSound(track.id, !isCurrent)}
                className="flex items-start gap-3 p-3 min-h-[68px] rounded-2xl text-left transition-all cursor-pointer active:scale-[0.98]"
                style={{
                  backgroundColor: isCurrent
                    ? 'var(--sage-soft)'
                    : isHoliday
                      ? 'var(--terracotta-soft)'
                      : 'var(--bg-muted)',
                  border: `1.5px solid ${
                    isCurrent ? 'var(--sage)' : isHoliday ? 'var(--terracotta)' : 'transparent'
                  }`,
                }}
              >
                <div
                  className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                  style={{
                    backgroundColor: isCurrent ? 'var(--sage-fill)' : 'var(--bg-card)',
                    color: isCurrent ? 'var(--on-sage)' : isHoliday ? 'var(--terracotta)' : 'var(--sage)',
                  }}
                >
                  <Icon className="w-4 h-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="text-sm font-semibold truncate">{t(lang, track.zh, track.en)}</span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {isHoliday && (
                        <span
                          className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full"
                          style={{
                            backgroundColor: 'var(--bg-card)',
                            color: 'var(--terracotta)',
                          }}
                        >
                          {t(lang, '限定', 'Festive')}
                        </span>
                      )}
                      {isCurrent && (
                        <span
                          className="w-2 h-2 rounded-full shrink-0 animate-pulse"
                          style={{ backgroundColor: 'var(--sage)' }}
                          aria-label={t(lang, '播放中', 'Playing')}
                        />
                      )}
                    </div>
                  </div>
                  <p className="text-xs mt-0.5 line-clamp-1" style={{ color: 'var(--ink-soft)' }}>
                    {t(lang, track.descZh, track.descEn)}
                  </p>
                </div>
              </button>
            );
          })}
        </div>

        {/* Progressive disclosure: volume & mute control when ambience is active */}
        {soundscape.active && (
          <div className="space-y-2.5">
            <div
              className="flex items-center gap-3 px-3 py-2 rounded-2xl"
              style={{ backgroundColor: 'var(--bg-muted)' }}
            >
            <button
              type="button"
              onClick={onToggleMute}
              className="w-10 h-10 rounded-xl flex items-center justify-center cursor-pointer transition-colors shrink-0"
              style={{ backgroundColor: 'var(--bg-card)', color: localMuted ? 'var(--ink-faint)' : 'var(--sage)' }}
              aria-label={localMuted ? t(lang, '取消本地静音', 'Unmute locally') : t(lang, '本地静音', 'Mute locally')}
            >
              {localMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
            <div className="flex-1 flex items-center gap-2.5">
              <span className="text-xs shrink-0" style={{ color: 'var(--ink-soft)' }}>
                {t(lang, '本地音量', 'My volume')}
              </span>
              <input
                type="range"
                aria-label={t(lang, '调节本地音量', 'Adjust local volume')}
                min={0}
                max={100}
                value={localMuted ? 0 : Math.round(localVolume * 100)}
                onChange={(e) => onChangeVolume(Number(e.target.value) / 100)}
                style={{ accentColor: 'var(--sage)' }}
                className="w-full cursor-pointer"
              />
            </div>
            <span className="text-xs tabular-nums w-9 text-right" style={{ color: 'var(--ink-soft)' }}>
              {localMuted ? '0%' : `${Math.round(localVolume * 100)}%`}
            </span>
          </div>
          <p className="text-[11px] px-1 leading-relaxed" style={{ color: 'var(--ink-faint)' }}>
            {t(
              lang,
              '已启用媒体级锁屏保活：手机 Safari / 主屏 PWA 锁屏后仍可持续播放（微信内若锁屏暂停，点右上角用 Safari 打开即可）',
              'Lock-screen media playback enabled — continues after locking on Safari / PWA'
            )}
          </p>
          </div>
        )}
      </section>

      {/* 3. Calm Collapsible Co-Focus Companion Timer (With Gentle Completion Closure!) */}
      <section className="nook-card rounded-[20px] p-4 sm:p-5 space-y-3">
        {focus.active ? (
          <div className="text-center space-y-3 py-1">
            <div className="text-xs font-medium" style={{ color: 'var(--sage)' }}>
              {focusStarter
                ? focusStarter.id === selfId
                  ? t(lang, '你开启了一段静心陪伴', 'You started a quiet session')
                  : t(lang, `${focusStarter.nickname} 正在专心做手头小事`, `${focusStarter.nickname} is in quiet focus`)
                : t(lang, '静心陪伴中', 'In quiet company')}
              {focus.label ? ` · ${focus.label}` : ''}
            </div>

            <div className="font-serif-editorial text-4xl sm:text-5xl font-semibold tracking-tight tabular-nums">
              {formatSeconds(remainingSec)}
            </div>

            <div className="flex items-center justify-center pt-1">
              <button
                type="button"
                onClick={onStopFocus}
                className="inline-flex items-center gap-1.5 min-h-[44px] px-5 rounded-full text-xs font-semibold cursor-pointer transition-opacity hover:opacity-85"
                style={{
                  backgroundColor: 'var(--bg-muted)',
                  color: 'var(--ink-soft)',
                  border: '1px solid var(--border-warm)',
                }}
              >
                <Square className="w-3.5 h-3.5" />
                {t(lang, '轻轻结束', 'End gently')}
              </button>
            </div>
          </div>
        ) : completedMins !== null ? (
          <div
            className="rounded-2xl p-4 text-center space-y-3"
            style={{ backgroundColor: 'var(--sage-soft)' }}
          >
            <p className="font-serif-editorial text-base font-semibold" style={{ color: 'var(--sage)' }}>
              {t(
                lang,
                `刚刚一起安静走过了 ${completedMins} 分钟 🌿`,
                `You shared ${completedMins} quiet minutes together 🌿`
              )}
            </p>
            <p className="text-xs" style={{ color: 'var(--ink-soft)' }}>
              {t(lang, '辛苦啦，伸个懒腰喝口温水吧', 'Well done — stretch your shoulders and take a sip of water')}
            </p>
            <button
              type="button"
              onClick={() => setCompletedMins(null)}
              className="min-h-[40px] px-4 rounded-full text-xs font-semibold cursor-pointer"
              style={{ backgroundColor: 'var(--bg-card)', color: 'var(--sage)' }}
            >
              {t(lang, '收下这份安静', 'Keep this calm')}
            </button>
          </div>
        ) : (
          <>
            <button
              type="button"
              onClick={() => setFocusExpanded((v) => !v)}
              aria-expanded={focusExpanded}
              className="w-full flex items-center justify-between gap-2 text-left min-h-[36px] cursor-pointer"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <Timer className="w-4 h-4 shrink-0" style={{ color: 'var(--amber)' }} />
                <div className="min-w-0">
                  <div className="font-serif-editorial text-base font-semibold">
                    {t(lang, '同屏静心陪伴钟', 'Quiet Co-Focus')}
                  </div>
                  <p className="text-xs truncate" style={{ color: 'var(--ink-soft)' }}>
                    {t(lang, '各自做手头小事，一起安静走完 15 / 25 / 45 分钟', 'Sit together for 15, 25, or 45 quiet minutes')}
                  </p>
                </div>
              </div>
              <span
                className="w-9 h-9 rounded-full flex items-center justify-center shrink-0"
                style={{ backgroundColor: 'var(--bg-muted)', color: 'var(--ink-soft)' }}
              >
                {focusExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </span>
            </button>

            {focusExpanded && (
              <div className="space-y-3 pt-1">
                <div className="flex items-center gap-2">
                  {[15, 25, 45].map((mins) => {
                    const active = selectedMins === mins;
                    return (
                      <button
                        key={mins}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setSelectedMins(mins)}
                        className="flex-1 min-h-[44px] rounded-xl text-sm font-medium transition-all cursor-pointer"
                        style={{
                          backgroundColor: active ? 'var(--sage-fill)' : 'var(--bg-muted)',
                          color: active ? 'var(--on-sage)' : 'var(--ink)',
                          border: `1px solid ${active ? 'var(--sage-fill)' : 'var(--border-warm)'}`,
                        }}
                      >
                        {mins} {t(lang, '分钟', 'min')}
                      </button>
                    );
                  })}
                </div>

                <div className="flex flex-col sm:flex-row gap-2">
                  <label htmlFor={focusLabelId} className="sr-only">
                    {t(lang, '手头小事', 'What you are working on')}
                  </label>
                  <input
                    id={focusLabelId}
                    type="text"
                    maxLength={40}
                    value={focusLabel}
                    onChange={(e) => setFocusLabel(e.target.value)}
                    placeholder={t(
                      lang,
                      '手头小事（选填：看书 / 写方案 / 放空）',
                      'Optional note (reading, journaling, resting)'
                    )}
                    className="flex-1 min-h-[44px] px-3.5 rounded-xl text-base sm:text-sm"
                    style={{
                      backgroundColor: 'var(--bg-muted)',
                      color: 'var(--ink)',
                      border: '1px solid var(--border-warm)',
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setCompletedMins(null);
                      onStartFocus(selectedMins * 60, focusLabel);
                    }}
                    className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-5 rounded-xl text-sm font-semibold cursor-pointer transition-transform active:scale-95 shrink-0"
                    style={{ backgroundColor: 'var(--sage-fill)', color: 'var(--on-sage)' }}
                  >
                    <Play className="w-4 h-4" />
                    {t(lang, '一起安静一会', 'Start together')}
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </section>

      {/* 3.5. Move & Eat Well Together (Synced Workouts + Rhythmic Beats + Healthy Meal Check-Ins) */}
      <WellnessCompanionCard
        lang={lang}
        selfId={selfId}
        members={members}
        serverNow={serverNow}
        workoutSession={workoutSession}
        workoutLogs={workoutLogs}
        mealLogs={mealLogs}
        onWorkoutAction={onWorkoutAction}
        onWorkoutCheer={onWorkoutCheer}
        onMealAdd={onMealAdd}
        onMealCheer={onMealCheer}
        onMealDelete={onMealDelete}
        onPlayRecommendedTrack={(track) => onToggleSound(track, true)}
      />

      {/* 4. Shared Bucket List ("一起想做的小事清单") — Long-term emotional archive, zero KPI */}
      <BucketListCard
        lang={lang}
        items={bucketList}
        onAdd={onBucketAdd}
        onToggle={onBucketToggle}
        onDelete={onBucketDelete}
      />
    </div>
  );
}

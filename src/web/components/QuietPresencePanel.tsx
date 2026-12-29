import { createPrivateId } from '@web/lib/storage';
import { type ReactNode, useEffect, useId, useRef, useState } from 'react';
import { getNudgesForVibe, NUDGES, SOUND_TRACKS, t, VIBES } from '@shared/i18n';
import type {
  FestiveThemeId,
  Lang,
  NudgeEvent,
  NudgeId,
  RelationshipVibe,
  RoomMember,
  SoundscapeState,
  SoundTrackId,
  WhisperNote,
} from '@shared/protocol';
import {
  Activity,
  Bell,
  Camera,
  Check,
  ChevronDown,
  ChevronUp,
  CloudRain,
  Droplets,
  Flame,
  Footprints,
  Gift,
  Heart,
  Mic,
  Radio,
  Send,
  Share2,
  Square,
  StickyNote,
  Volume2,
  VolumeX,
  Waves,
  Wind,
  X,
} from 'lucide-react';
import { AvatarIcon } from './AvatarIcon';
import { NudgeButtonIcon } from './NudgeAnimations';

interface QuietPresencePanelProps {
  lang: Lang;
  roomVibe: RelationshipVibe;
  season: FestiveThemeId;
  festiveTheme?: FestiveThemeId;
  /** True when the room only has 1 member — hides empty-room nudges & notes for a calm Solo Waiting Room! */
  soloMode?: boolean;
  soundscape: SoundscapeState;
  recentNudge: NudgeEvent | null;
  whispers: WhisperNote[];
  seenWhisperBaseline: number;
  members: RoomMember[];
  selfId: string;
  localVolume: number;
  localListening: boolean;
  localMuted: boolean;
  onJoinListening: () => void;
  onLeaveListening: () => void;
  onSendNudge: (nudgeId: NudgeId) => void;
  onSendWhisper: (text: string, requestId: string) => void;
  onDeleteWhisper: (whisperId: string) => void;
  onToggleWhisperLike: (whisperId: string) => void;
  onToggleSound: (track: SoundTrackId, active: boolean, secondaryTrack?: SoundTrackId | null) => void;
  onChangeVolume: (vol: number) => void;
  onToggleMute: () => void;
  /** Gentle shortcuts to the windowsill Voice Vinyl & Outside-Window Polaroid modals */
  onOpenVoiceModal?: () => void;
  onOpenPhotoModal?: () => void;
  unheardVoiceCount?: number;
  hasNewPhoto?: boolean;
  /** Optional inline Quiet Focus collapsible slot tucked inside the Soundscape card */
  focusSlot?: ReactNode;
}

const AMBIENT_TRACK_IDS = new Set<SoundTrackId>([
  'rain',
  'ocean',
  'fireplace',
  'christmas',
  'stream',
  'bowl',
  'wind',
  'pink',
]);
const AMBIENT_SOUND_TRACKS = SOUND_TRACKS.filter((tr) => AMBIENT_TRACK_IDS.has(tr.id));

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
  season,
  festiveTheme = 'none',
  soloMode = false,
  soundscape,
  recentNudge,
  whispers,
  seenWhisperBaseline,
  members,
  selfId,
  localVolume,
  localListening,
  localMuted,
  onJoinListening,
  onLeaveListening,
  onSendNudge,
  onSendWhisper,
  onDeleteWhisper,
  onToggleWhisperLike,
  onToggleSound,
  onChangeVolume,
  onOpenVoiceModal,
  onOpenPhotoModal,
  unheardVoiceCount = 0,
  hasNewPhoto = false,
  focusSlot,
}: QuietPresencePanelProps) {
  const [recentTappedNudge, setRecentTappedNudge] = useState<NudgeId | null>(null);
  const [whisperDraft, setWhisperDraft] = useState<string>('');
  const [whisperComposerOpen, setWhisperComposerOpen] = useState<boolean>(false);
  const [showAllWhispers, setShowAllWhispers] = useState<boolean>(false);
  const [copiedWhisperPass, setCopiedWhisperPass] = useState<boolean>(false);
  const [soundExpanded, setSoundExpanded] = useState<boolean>(false);
  const whisperInputId = useId();
  const whisperInputRef = useRef<HTMLInputElement | null>(null);

  const soundStarter = soundscape.startedBy
    ? members.find((m) => m.id === soundscape.startedBy)
    : null;
  const activeTrackMeta = SOUND_TRACKS.find((tr) => tr.id === soundscape.track);
  const ActiveTrackIcon = TRACK_ICONS[soundscape.track] ?? CloudRain;

  const handleNudge = (id: NudgeId) => {
    setRecentTappedNudge(id);
    onSendNudge(id);
    window.setTimeout(() => setRecentTappedNudge(null), 650);
  };

  const [outgoing, setOutgoing] = useState<{ id: string; text: string; failed: boolean } | null>(null);
  useEffect(() => {
    if (!outgoing) return;
    if (whispers.some(note => note.authorId === selfId && note.id === `${selfId}:${outgoing.id}`)) {
      setWhisperDraft(draft => draft.trim() === outgoing.text ? '' : draft);
      setOutgoing(null);
    }
  }, [outgoing, selfId, whispers]);

  // Presence updates must not restart the delivery timeout.
  useEffect(() => {
    if (!outgoing) return;
    if (outgoing.failed) {
      const input = whisperInputRef.current;
      const box = input?.getBoundingClientRect();
      // Leave readers alone if they have switched tabs or scrolled away.
      if (box && box.height && box.bottom > 0 && box.top < window.innerHeight) {
        input?.scrollIntoView({ block: 'nearest' });
      }
      return;
    }
    const timer = window.setTimeout(() => {
      setOutgoing(current => current === outgoing ? { ...current, failed: true } : current);
    }, 5000);
    return () => window.clearTimeout(timer);
  }, [outgoing]);

  const handleSubmitWhisper = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = whisperDraft.trim();
    if (!clean || (outgoing && !outgoing.failed)) return;
    const id = outgoing?.text === clean ? outgoing.id : createPrivateId();
    setOutgoing({ id, text: clean, failed: false });
    onSendWhisper(clean, id);
  };

  const visibleWhispers = showAllWhispers ? whispers : whispers.slice(0, 2);
  const partner = members.find((m) => m.id !== selfId) ?? null;
  const latestIsOwn = Boolean(whispers[0] && whispers[0].authorId === selfId);
  const tracks = AMBIENT_SOUND_TRACKS.filter((track) => track.id !== 'christmas' || season === 'christmas');
  const vibeNudges = getNudgesForVibe(roomVibe, festiveTheme);
  const vibeLabel = VIBES.find((v) => v.id === roomVibe);

  const handleCopyWhisperPass = async () => {
    const url = window.location.href.split('?')[0].split('#')[0];
    const msg =
      lang === 'zh'
        ? `刚在咱俩窗台留了只小纸船，忙完推门点开看一眼 👉 ${url}`
        : `Left a little paper boat on our windowsill — peek whenever you have a moment 👉 ${url}`;
    try {
      await navigator.clipboard.writeText(msg);
      setCopiedWhisperPass(true);
      window.setTimeout(() => setCopiedWhisperPass(false), 2400);
    } catch {
      // ignore clipboard errors
    }
  };

  const isLocallyPlaying = soundscape.active && localListening && !localMuted;
  const partnerIsListeningWhileSilent = soundscape.active && !isLocallyPlaying;

  const soundscapeStrip = (
    <section
      data-testid="soundscape-strip"
      className="nook-card rounded-[20px] p-3 sm:p-3.5 space-y-2.5"
    >
      {/* Compact Single-Row Ambient Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div
            className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
            style={{
              backgroundColor: isLocallyPlaying ? 'var(--sage-fill)' : 'var(--sage-soft)',
              color: isLocallyPlaying ? 'var(--on-sage)' : 'var(--sage)',
            }}
          >
            <ActiveTrackIcon className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h2 className="text-xs sm:text-sm font-semibold flex items-center gap-1.5 truncate">
              <span>
                {soundscape.active && activeTrackMeta
                  ? t(lang, activeTrackMeta.zh, activeTrackMeta.en)
                  : t(lang, '窗外声音', 'Ambient Sound')}
              </span>
              {isLocallyPlaying && (
                <span
                  className="w-1.5 h-1.5 rounded-full shrink-0 animate-pulse"
                  style={{ backgroundColor: 'var(--sage)' }}
                  aria-label={t(lang, '本机播放中', 'Playing locally')}
                />
              )}
            </h2>
            <p className="text-[11px] truncate" style={{ color: 'var(--ink-soft)' }}>
              {isLocallyPlaying
                ? t(lang, '本机播放中 · 静音不影响对方', 'Playing here · muting won’t stop your partner')
                : partnerIsListeningWhileSilent
                ? t(
                    lang,
                    `${soundStarter && soundStarter.id !== selfId ? soundStarter.nickname : '窗台'} 正在听 · 本机保持静音不打扰`,
                    `${soundStarter && soundStarter.id !== selfId ? soundStarter.nickname : 'Nook'} is listening · silent here`
                  )
                : t(lang, '默认静音不打扰，想听随时点开', 'Silent by default — opt in anytime')}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {!soundscape.active && !soundExpanded && (
            <button
              type="button"
              onClick={() => onToggleSound('rain', true)}
              className="min-h-[34px] px-2.5 rounded-full text-xs font-semibold inline-flex items-center gap-1 cursor-pointer transition-transform active:scale-95"
              style={{ backgroundColor: 'var(--sage-soft)', color: 'var(--sage)' }}
            >
              <CloudRain className="w-3.5 h-3.5" />
              <span>{t(lang, '听雨', 'Rain')}</span>
            </button>
          )}
          {partnerIsListeningWhileSilent && (
            <button
              type="button"
              onClick={onJoinListening}
              className="min-h-[34px] px-3 rounded-full text-xs font-semibold inline-flex items-center gap-1 cursor-pointer transition-transform active:scale-95"
              style={{ backgroundColor: 'var(--sage-fill)', color: 'var(--on-sage)' }}
            >
              <Volume2 className="w-3.5 h-3.5" />
              <span>{t(lang, '一起听', 'Listen')}</span>
            </button>
          )}
          {isLocallyPlaying && (
            <button
              type="button"
              onClick={onLeaveListening}
              className="min-h-[34px] px-2.5 rounded-full text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
              style={{
                backgroundColor: 'var(--bg-muted)',
                color: 'var(--ink-soft)',
                border: '1px solid var(--border-warm)',
              }}
            >
              <VolumeX className="w-3.5 h-3.5" />
              <span>{t(lang, '仅自己静音', 'Mute me')}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setSoundExpanded((v) => !v)}
            aria-expanded={soundExpanded}
            className="inline-flex items-center gap-1 min-h-[34px] px-2.5 rounded-full text-xs font-semibold cursor-pointer"
            style={{
              backgroundColor: soundExpanded ? 'var(--sage-soft)' : 'var(--bg-muted)',
              color: soundExpanded ? 'var(--sage)' : 'var(--ink-soft)',
            }}
          >
            <span>
              {soundExpanded
                ? t(lang, '收起', 'Hide')
                : soundscape.active
                ? t(lang, '更多', 'More')
                : t(lang, `${tracks.length} 首`, `${tracks.length}`)}
            </span>
            {soundExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* Slim Local Volume Bar (Only when THIS device opted in to play!) */}
      {isLocallyPlaying && (
        <div
          className="flex items-center gap-2.5 px-3 py-1.5 rounded-2xl"
          style={{ backgroundColor: 'var(--bg-muted)' }}
        >
          <Volume2 className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--sage)' }} />
          <input
            type="range"
            aria-label={t(lang, '调节本地音量', 'Adjust local volume')}
            min={5}
            max={100}
            value={Math.round(localVolume * 100)}
            onChange={(e) => onChangeVolume(Number(e.target.value) / 100)}
            style={{ accentColor: 'var(--sage)' }}
            className="flex-1 cursor-pointer"
          />
          <span className="text-[11px] tabular-nums w-8 text-right" style={{ color: 'var(--ink-soft)' }}>
            {Math.round(localVolume * 100)}%
          </span>
        </div>
      )}

      {/* Full Ambient Soundscape Picker (Only when expanded!) */}
      {soundExpanded && (
        <div className="space-y-2.5 pt-0.5">
          <div className="grid grid-cols-2 gap-2">
            {tracks.map((track) => {
              const Icon = TRACK_ICONS[track.id];
              const isCurrent = soundscape.active && soundscape.track === track.id;
              const isHoliday = track.id === 'christmas';
              return (
                <button
                  key={track.id}
                  type="button"
                  aria-pressed={isCurrent && isLocallyPlaying}
                  onClick={() => {
                    if (isCurrent && !isLocallyPlaying) {
                      onJoinListening();
                    } else {
                      onToggleSound(track.id, !isCurrent);
                    }
                  }}
                  className="flex items-start gap-2.5 p-2.5 min-h-[58px] rounded-2xl text-left transition-all cursor-pointer active:scale-[0.98]"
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
                    className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
                    style={{
                      backgroundColor: isCurrent ? 'var(--sage-fill)' : 'var(--bg-card)',
                      color: isCurrent ? 'var(--on-sage)' : isHoliday ? 'var(--terracotta)' : 'var(--sage)',
                    }}
                  >
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-xs font-semibold truncate">{t(lang, track.zh, track.en)}</span>
                      {isHoliday && (
                        <span
                          className="text-[11px] font-semibold px-1.5 py-0.5 rounded-full shrink-0"
                          style={{
                            backgroundColor: 'var(--bg-card)',
                            color: 'var(--terracotta)',
                          }}
                        >
                          {t(lang, '限定', 'Festive')}
                        </span>
                      )}
                    </div>
                    <p className="text-xs mt-0.5 line-clamp-1" style={{ color: 'var(--ink-soft)' }}>
                      {t(lang, track.descZh, track.descEn)}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-between gap-2 px-1">
            <p className="text-[11px] leading-relaxed" style={{ color: 'var(--ink-faint)' }}>
              {t(
                lang,
                '仅本机开启才发声，默认温柔音量 45%，支持锁屏续播。',
                'Opt-in per device (gentle 45% default) with lock-screen support.'
              )}
            </p>
            {soundscape.active && (
              <button
                type="button"
                onClick={() => onToggleSound(soundscape.track, false)}
                className="shrink-0 inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-full cursor-pointer"
                style={{ backgroundColor: 'var(--bg-muted)', color: 'var(--ink-soft)' }}
              >
                <Square className="w-2.5 h-2.5" />
                {t(lang, '关闭窗台声音', 'Stop for nook')}
              </button>
            )}
          </div>
        </div>
      )}

      {focusSlot && (
        <div className="pt-2" style={{ borderTop: '1px solid var(--border-warm)' }}>
          {focusSlot}
        </div>
      )}
    </section>
  );

  return (
    <div className="space-y-4">
      {/* When partner has ambient sound on OR solo mode: show the compact ambient strip gently at top;
          otherwise put human Nudges & Sill Notes FIRST so non-listeners enjoy an uncluttered home tab! */}
      {(soloMode || soundscape.active) && soundscapeStrip}

      {/* Solo Waiting Mode ends cleanly after Soundscape — no empty-room nudges or notes! */}
      {!soloMode && (
        <>
          {/* 2. Borderless Editorial Gentle Nudge Pill Row (Single airy strip on paper ground — zero 6-card wall!) */}
          <section aria-label={t(lang, '指尖微碰', 'Gentle Nudge')} className="space-y-2.5 px-0.5">
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="font-serif-editorial text-sm font-semibold" style={{ color: 'var(--ink-soft)' }}>
                {t(lang, '指尖微碰', 'Gentle Nudge')}
              </h2>
              <span className="text-xs" style={{ color: 'var(--ink-faint)' }}>
                {vibeLabel
                  ? t(lang, `${vibeLabel.zh} · 轻点送小动画`, `${vibeLabel.en} · tap to send`)
                  : t(lang, '轻点送一幕小动画', 'Tap to send')}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              {vibeNudges.map((item) => {
                const active = recentTappedNudge === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNudge(item.id)}
                    className="min-h-[40px] rounded-full pl-2 pr-3 py-1 whitespace-nowrap transition-all cursor-pointer active:scale-95 inline-flex items-center gap-1.5"
                    style={{
                      backgroundColor: active ? 'var(--bg-card)' : 'var(--bg-muted)',
                      border: `1px solid ${active ? item.color : 'transparent'}`,
                    }}
                  >
                    <NudgeButtonIcon nudgeId={item.id} active={active} />
                    <span className="text-xs font-semibold">{t(lang, item.zh, item.en)}</span>
                  </button>
                );
              })}
            </div>

            {/* Subtle recent partner nudge whisper (< 24h) */}
            {recentNudge &&
              recentNudge.fromId !== selfId &&
              Date.now() - recentNudge.createdAt < 24 * 3600 * 1000 &&
              (() => {
                const meta = NUDGES.find((n) => n.id === recentNudge.nudgeId);
                if (!meta) return null;
                return (
                  <p className="text-xs px-0.5 flex items-center gap-1.5" style={{ color: 'var(--ink-soft)' }}>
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

          {/* 3. Async Sill Whispers — Flat paper bar when empty, lifted card only when notes exist */}
          {whispers.length === 0 && !whisperComposerOpen ? (
            <div className="nook-editorial-band pt-3 flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setWhisperComposerOpen(true);
                  window.setTimeout(() => whisperInputRef.current?.focus(), 40);
                }}
                className="flex-1 min-w-0 rounded-2xl px-3.5 min-h-[46px] flex items-center justify-between gap-2 text-left cursor-pointer transition-colors active:scale-[0.99]"
                style={{ backgroundColor: 'var(--bg-muted)' }}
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
              {onOpenVoiceModal && (
                <button
                  type="button"
                  onClick={onOpenVoiceModal}
                  aria-label={t(lang, '去窗台留声机录段语音', 'Open Voice Vinyl recorder')}
                  title={t(lang, '窗台留声机', 'Voice Vinyl')}
                  className="relative w-[44px] h-[46px] rounded-2xl flex items-center justify-center shrink-0 cursor-pointer transition-transform active:scale-95"
                  style={{
                    backgroundColor: unheardVoiceCount > 0 ? 'var(--terracotta-soft)' : 'var(--bg-muted)',
                    color: unheardVoiceCount > 0 ? 'var(--terracotta)' : 'var(--ink-soft)',
                  }}
                >
                  <Mic className="w-4 h-4" />
                  {unheardVoiceCount > 0 && (
                    <span
                      className="absolute top-2 right-2 w-2 h-2 rounded-full"
                      style={{ backgroundColor: 'var(--terracotta-fill)' }}
                    />
                  )}
                </button>
              )}
              {onOpenPhotoModal && (
                <button
                  type="button"
                  onClick={onOpenPhotoModal}
                  aria-label={t(lang, '去摆一张此刻的窗外实景照', 'Open Outside View photo frame')}
                  title={t(lang, '此刻的窗外', 'Outside View')}
                  className="relative w-[44px] h-[46px] rounded-2xl flex items-center justify-center shrink-0 cursor-pointer transition-transform active:scale-95"
                  style={{
                    backgroundColor: hasNewPhoto ? 'var(--terracotta-soft)' : 'var(--bg-muted)',
                    color: hasNewPhoto ? 'var(--terracotta)' : 'var(--ink-soft)',
                  }}
                >
                  <Camera className="w-4 h-4" />
                  {hasNewPhoto && (
                    <span
                      className="absolute top-2 right-2 w-2 h-2 rounded-full"
                      style={{ backgroundColor: 'var(--terracotta-fill)' }}
                    />
                  )}
                </button>
              )}
            </div>
          ) : (
            <section className="nook-card rounded-[20px] p-4 sm:p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-serif-editorial text-base font-semibold flex items-center gap-2 min-w-0">
                  <StickyNote className="w-4 h-4 shrink-0" style={{ color: 'var(--terracotta)' }} />
                  <span className="truncate">{t(lang, '角落留言条', 'Sill Notes')}</span>
                </h2>
                <div className="flex items-center gap-1 shrink-0">
                  {onOpenVoiceModal && (
                    <button
                      type="button"
                      onClick={onOpenVoiceModal}
                      aria-label={t(lang, '打开窗台留声机', 'Open Voice Vinyl')}
                      title={t(lang, '窗台留声机', 'Voice Vinyl')}
                      className="relative w-8 h-8 rounded-full flex items-center justify-center cursor-pointer transition-colors"
                      style={{
                        backgroundColor: unheardVoiceCount > 0 ? 'var(--terracotta-soft)' : 'var(--bg-muted)',
                        color: unheardVoiceCount > 0 ? 'var(--terracotta)' : 'var(--ink-soft)',
                      }}
                    >
                      <Mic className="w-3.5 h-3.5" />
                      {unheardVoiceCount > 0 && (
                        <span
                          className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full"
                          style={{ backgroundColor: 'var(--terracotta-fill)' }}
                        />
                      )}
                    </button>
                  )}
                  {onOpenPhotoModal && (
                    <button
                      type="button"
                      onClick={onOpenPhotoModal}
                      aria-label={t(lang, '打开此刻的窗外相框', 'Open Outside View frame')}
                      title={t(lang, '此刻的窗外', 'Outside View')}
                      className="relative w-8 h-8 rounded-full flex items-center justify-center cursor-pointer transition-colors"
                      style={{
                        backgroundColor: hasNewPhoto ? 'var(--terracotta-soft)' : 'var(--bg-muted)',
                        color: hasNewPhoto ? 'var(--terracotta)' : 'var(--ink-soft)',
                      }}
                    >
                      <Camera className="w-3.5 h-3.5" />
                      {hasNewPhoto && (
                        <span
                          className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full"
                          style={{ backgroundColor: 'var(--terracotta-fill)' }}
                        />
                      )}
                    </button>
                  )}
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
                  ) : null}
                </div>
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
                            <span className="text-xs" style={{ color: 'var(--ink-faint)' }}>
                              · {formatRelativeAgo(lang, w.createdAt)}
                            </span>
                            {isFreshFromPartner && (
                              <span
                                className="text-[11px] font-semibold px-1.5 py-0.2 rounded-full"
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
                  className="flex-1 min-w-0 min-h-[44px] scroll-mb-40 px-3.5 rounded-xl text-base sm:text-sm"
                  style={{
                    backgroundColor: 'var(--bg-muted)',
                    color: 'var(--ink)',
                  }}
                />
                <button
                  type="submit"
                  disabled={!whisperDraft.trim() || Boolean(outgoing && !outgoing.failed)}
                  className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 rounded-xl text-xs font-semibold cursor-pointer transition-transform active:scale-95 disabled:opacity-45 shrink-0"
                  style={{ backgroundColor: 'var(--sage-fill)', color: 'var(--on-sage)' }}
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{outgoing && !outgoing.failed ? t(lang, '发送中', 'Sending') :
                    outgoing?.text === whisperDraft.trim() ? t(lang, '重试', 'Retry') : t(lang, '留纸条', 'Send')}</span>
                </button>
              </form>

              {outgoing?.failed && (
                <p role="status" className="text-xs" style={{ color: 'var(--terracotta)' }}>
                  {t(lang, '还没确认送达，文字已留在这里。请重试。', 'Delivery unconfirmed. Your draft is still here. Please retry.')}
                </p>
              )}
              {latestIsOwn && partner && (!partner.online || partner.presence === 'idle') && (
                <button
                  type="button"
                  onClick={handleCopyWhisperPass}
                  className="inline-flex items-center gap-1.5 min-h-[34px] px-3 rounded-full text-xs font-semibold cursor-pointer transition-colors"
                  style={{
                    backgroundColor: copiedWhisperPass ? 'var(--sage-fill)' : 'var(--bg-muted)',
                    color: copiedWhisperPass ? 'var(--on-sage)' : 'var(--terracotta)',
                  }}
                >
                  {copiedWhisperPass ? <Check className="w-3 h-3" /> : <Share2 className="w-3 h-3" />}
                  {copiedWhisperPass
                    ? t(lang, '已复制，去粘贴发给 TA 吧 ✓', 'Copied! Send it to your +1 ✓')
                    : t(
                        lang,
                        `TA 正在忙 · 顺手喊 ${partner.nickname} 来看小纸船`,
                        `${partner.nickname} is away · copy a gentle nudge`
                      )}
                </button>
              )}
            </section>
          )}

          {/* Compact Ambient Sound & Focus Strip tucked calmly below Notes when idle */}
          {!soundscape.active && soundscapeStrip}
        </>
      )}
    </div>
  );
}

import { useEffect, useId, useRef, useState } from 'react';
import { t } from '@shared/i18n';
import type {
  Lang,
  MealCheerId,
  MealLogItem,
  MealTagId,
  MealTypeId,
  RoomMember,
  SoundTrackId,
  WorkoutActivityId,
  WorkoutLogItem,
  WorkoutSessionState,
} from '@shared/protocol';
import { audioEngine } from '@web/lib/audioEngine';
import { triggerHaptic } from '@web/lib/storage';
import {
  Activity,
  Bike,
  Check,
  ChevronDown,
  ChevronUp,
  Droplets,
  Flame,
  Footprints,
  Heart,
  Music,
  Play,
  Plus,
  Salad,
  Share2,
  Square,
  Trash2,
  Utensils,
} from 'lucide-react';
import { AvatarIcon } from './AvatarIcon';

interface WellnessCompanionCardProps {
  lang: Lang;
  selfId: string;
  members: RoomMember[];
  serverNow?: number;
  workoutSession: WorkoutSessionState | null;
  workoutLogs: WorkoutLogItem[];
  mealLogs: MealLogItem[];
  onWorkoutAction: (
    action: 'start' | 'stop' | 'complete' | 'log',
    payload?: { activity?: WorkoutActivityId; customLabel?: string; durationSec?: number; note?: string }
  ) => void;
  onWorkoutCheer: (logId: string) => void;
  onMealAdd: (mealType: MealTypeId, tag: MealTagId, text: string) => void;
  onMealCheer: (mealId: string, cheer: MealCheerId) => void;
  onMealDelete: (mealId: string) => void;
  onPlayRecommendedTrack: (track: SoundTrackId) => void;
}

const ACTIVITIES: {
  id: WorkoutActivityId;
  emoji: string;
  zh: string;
  en: string;
  defaultMins: number;
  recommendedTrack: SoundTrackId;
  trackLabelZh: string;
  trackLabelEn: string;
  icon: typeof Footprints;
}[] = [
  {
    id: 'run',
    emoji: '🏃',
    zh: '慢跑',
    en: 'Jog',
    defaultMins: 20,
    recommendedTrack: 'jog_beat',
    trackLabelZh: '轻跑韵律 128 BPM',
    trackLabelEn: 'Jog Groove 128 BPM',
    icon: Flame,
  },
  {
    id: 'walk',
    emoji: '🚶',
    zh: '散步',
    en: 'Walk',
    defaultMins: 15,
    recommendedTrack: 'jog_beat',
    trackLabelZh: '轻跑韵律',
    trackLabelEn: 'Light Groove',
    icon: Footprints,
  },
  {
    id: 'aerobics',
    emoji: '💃',
    zh: '跳操',
    en: 'Aerobics',
    defaultMins: 15,
    recommendedTrack: 'cardio_rhythm',
    trackLabelZh: '跳操节拍 136 BPM',
    trackLabelEn: 'Cardio Beat 136 BPM',
    icon: Activity,
  },
  {
    id: 'cycling',
    emoji: '🚴',
    zh: '骑行',
    en: 'Cycling',
    defaultMins: 20,
    recommendedTrack: 'jog_beat',
    trackLabelZh: '轻跑韵律',
    trackLabelEn: 'Jog Groove',
    icon: Bike,
  },
  {
    id: 'stretch',
    emoji: '🤸',
    zh: '拉伸',
    en: 'Stretch',
    defaultMins: 10,
    recommendedTrack: 'bowl',
    trackLabelZh: '治愈颂钵',
    trackLabelEn: 'Singing Bowl',
    icon: Heart,
  },
  {
    id: 'meditate',
    emoji: '🧘',
    zh: '一起冥想',
    en: 'Meditate',
    defaultMins: 10,
    recommendedTrack: 'bowl',
    trackLabelZh: '治愈颂钵',
    trackLabelEn: 'Singing Bowl',
    icon: Heart,
  },
  {
    id: 'custom',
    emoji: '✨',
    zh: '自选运动',
    en: 'Custom',
    defaultMins: 15,
    recommendedTrack: 'jog_beat',
    trackLabelZh: '轻跑韵律',
    trackLabelEn: 'Light Groove',
    icon: Plus,
  },
];

const CUSTOM_WORKOUT_PRESETS_ZH = ['打羽毛球', '普拉提', '瑜伽', '跳绳', '游泳'];
const CUSTOM_WORKOUT_PRESETS_EN = ['Badminton', 'Pilates', 'Yoga', 'Jump rope', 'Swimming'];

const MEAL_TYPES: { id: MealTypeId; emoji: string; zh: string; en: string }[] = [
  { id: 'breakfast', emoji: '🌅', zh: '早餐', en: 'Breakfast' },
  { id: 'lunch', emoji: '☀️', zh: '午餐', en: 'Lunch' },
  { id: 'dinner', emoji: '🌙', zh: '晚餐', en: 'Dinner' },
  { id: 'snack', emoji: '🍎', zh: '加餐饮水', en: 'Snack/Water' },
];

const MEAL_TAGS: { id: MealTagId; emoji: string; zh: string; en: string }[] = [
  { id: 'healthy', emoji: '🥗', zh: '清爽健康', en: 'Fresh & Light' },
  { id: 'balanced', emoji: '🍲', zh: '好好吃饭', en: 'Nourishing' },
  { id: 'treat', emoji: '🧋', zh: '开心放纵', en: 'Happy Treat' },
];

const QUICK_MEALS_ZH = ['清爽轻食沙拉', '少油少糖家常菜', '喝够 500ml 温水', '水果酸奶杯'];
const QUICK_MEALS_EN = ['Fresh salad bowl', 'Home-cooked balanced meal', 'Drank 500ml water', 'Fruit & yogurt'];

function formatCountdown(sec: number): string {
  const safe = Math.max(0, Math.floor(sec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function formatAgo(lang: Lang, ts: number): string {
  const mins = Math.max(0, Math.floor((Date.now() - ts) / 60_000));
  if (mins < 2) return t(lang, '刚刚', 'just now');
  if (mins < 60) return lang === 'zh' ? `${mins}分钟前` : `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return lang === 'zh' ? `${hrs}小时前` : `${hrs}h ago`;
  return new Date(ts).toLocaleDateString(lang === 'zh' ? 'zh-CN' : 'en-US', {
    month: 'short',
    day: 'numeric',
  });
}

function defaultMealTypeByHour(): MealTypeId {
  const h = new Date().getHours();
  if (h >= 5 && h < 11) return 'breakfast';
  if (h >= 11 && h < 15) return 'lunch';
  if (h >= 17 && h < 22) return 'dinner';
  return 'snack';
}

export function WellnessCompanionCard({
  lang,
  selfId,
  members,
  serverNow,
  workoutSession,
  workoutLogs,
  mealLogs,
  onWorkoutAction,
  onWorkoutCheer,
  onMealAdd,
  onMealCheer,
  onMealDelete,
  onPlayRecommendedTrack,
}: WellnessCompanionCardProps) {
  const isLive = Boolean(workoutSession?.active);
  const [expanded, setExpanded] = useState<boolean>(true);
  const [subTab, setSubTab] = useState<'workout' | 'meal'>('workout');
  const [selectedActivity, setSelectedActivity] = useState<WorkoutActivityId>('meditate');
  const [customActivityText, setCustomActivityText] = useState<string>('');
  const [selectedMins, setSelectedMins] = useState<number>(10);
  const [autoPlayMusic, setAutoPlayMusic] = useState<boolean>(false);
  const [remainingSec, setRemainingSec] = useState<number>(0);

  const [mealType, setMealType] = useState<MealTypeId>(() => defaultMealTypeByHour());
  const [mealTag, setMealTag] = useState<MealTagId>('healthy');
  const [mealDraft, setMealDraft] = useState<string>('');
  const [copiedWorkoutCall, setCopiedWorkoutCall] = useState<boolean>(false);
  const mealInputId = useId();
  const clockOffsetRef = useRef(0);
  const autoCompletedRef = useRef(false);

  useEffect(() => {
    if (typeof serverNow === 'number' && Number.isFinite(serverNow)) {
      clockOffsetRef.current = serverNow - Date.now();
    }
  }, [serverNow]);

  useEffect(() => {
    if (isLive) {
      setExpanded(true);
      setSubTab('workout');
    }
  }, [isLive]);

  useEffect(() => {
    if (!workoutSession?.active || !workoutSession.endsAt) {
      setRemainingSec(0);
      autoCompletedRef.current = false;
      return;
    }
    const tick = () => {
      const alignedNow = Date.now() + clockOffsetRef.current;
      const diff = Math.ceil((workoutSession.endsAt! - alignedNow) / 1000);
      if (diff <= 0) {
        setRemainingSec(0);
        if (!autoCompletedRef.current && workoutSession.startedBy === selfId) {
          autoCompletedRef.current = true;
          audioEngine.playGentleChime('reveal');
          onWorkoutAction('complete');
        }
      } else {
        setRemainingSec(diff);
      }
    };
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [workoutSession?.active, workoutSession?.endsAt, workoutSession?.startedBy, selfId, onWorkoutAction]);

  const activeMeta = ACTIVITIES.find((a) => a.id === (workoutSession?.activity ?? selectedActivity)) ?? ACTIVITIES[0];
  const selectedMeta = ACTIVITIES.find((a) => a.id === selectedActivity) ?? ACTIVITIES[0];
  const activeDisplayName =
    workoutSession?.activity === 'custom' && workoutSession.customLabel
      ? workoutSession.customLabel
      : t(lang, activeMeta.zh, activeMeta.en);
  const selectedDisplayName =
    selectedActivity === 'custom' && customActivityText.trim()
      ? customActivityText.trim()
      : t(lang, selectedMeta.zh, selectedMeta.en);

  const handleStartWorkout = () => {
    triggerHaptic(14);
    onWorkoutAction('start', {
      activity: selectedActivity,
      customLabel: selectedActivity === 'custom' ? customActivityText.trim().slice(0, 20) || undefined : undefined,
      durationSec: Math.min(180, Math.max(5, Number(selectedMins) || 10)) * 60,
    });
    if (autoPlayMusic) {
      onPlayRecommendedTrack(selectedMeta.recommendedTrack);
    }
  };

  const handleQuickLogWorkout = () => {
    triggerHaptic(14);
    audioEngine.playGentleChime('reveal');
    onWorkoutAction('log', {
      activity: selectedActivity,
      customLabel: selectedActivity === 'custom' ? customActivityText.trim().slice(0, 20) || undefined : undefined,
      durationSec: Math.min(180, Math.max(5, Number(selectedMins) || 10)) * 60,
    });
  };

  const handleCompleteLive = () => {
    triggerHaptic([16, 36, 20]);
    audioEngine.playGentleChime('reveal');
    onWorkoutAction('complete');
  };

  const handleSubmitMeal = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = mealDraft.trim();
    if (!clean) return;
    triggerHaptic(12);
    onMealAdd(mealType, mealTag, clean);
    setMealDraft('');
  };

  const todayCount = mealLogs.filter(
    (m) => Date.now() - m.createdAt < 24 * 3600 * 1000
  ).length;

  return (
    <section className="nook-card rounded-[20px] p-4 sm:p-5 space-y-3">
      {/* Collapsible Header */}
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        aria-expanded={expanded}
        className="w-full flex items-center justify-between gap-2 text-left min-h-[36px] cursor-pointer"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <Activity className="w-4 h-4 shrink-0" style={{ color: 'var(--terracotta)' }} />
          <div className="min-w-0">
            <div className="font-serif-editorial text-base font-semibold flex items-center gap-1.5 flex-wrap">
              <span>{t(lang, '一起运动 · 健康饮食', 'Move & Eat Well')}</span>
              {isLive ? (
                <span
                  className="text-[11px] font-sans font-semibold px-2 py-0.5 rounded-full animate-pulse"
                  style={{ backgroundColor: 'var(--terracotta-fill)', color: 'var(--on-terracotta)' }}
                >
                  {activeMeta.emoji} {formatCountdown(remainingSec)}
                </span>
              ) : (
                (workoutLogs.length > 0 || todayCount > 0) && (
                  <span
                    className="text-[11px] font-sans font-semibold px-2 py-0.5 rounded-full"
                    style={{ backgroundColor: 'var(--sage-soft)', color: 'var(--sage)' }}
                  >
                    {t(lang, `运动 ${workoutLogs.length} 次 · 今日饮食 ${todayCount}`, `${workoutLogs.length} workouts · ${todayCount} meals`)}
                  </span>
                )
              )}
            </div>
            <p className="text-xs truncate" style={{ color: 'var(--ink-soft)' }}>
              {isLive
                ? t(
                    lang,
                    `${workoutSession?.startedByName ?? '伙伴'} 正在${activeDisplayName} · 戴上耳机一起吧`,
                    `${workoutSession?.startedByName ?? 'Partner'} is doing ${activeDisplayName} — join in`
                  )
                : t(
                    lang,
                    '10 分钟就能开始：冥想、散步、慢跑、羽毛球、普拉提都能一起记',
                    'Start in 10m: meditate, walk, jog, badminton, pilates & meal check-ins'
                  )}
            </p>
          </div>
        </div>
        <span
          className="w-8 h-8 rounded-full flex items-center justify-center shrink-0"
          style={{ backgroundColor: 'var(--bg-muted)', color: 'var(--ink-soft)' }}
        >
          {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </span>
      </button>

      {expanded && (
        <div className="space-y-3.5 pt-1">
          {/* 2-Tab Switcher: Move Together vs Healthy Meals */}
          <div
            className="grid grid-cols-2 gap-1.5 p-1 rounded-xl"
            style={{ backgroundColor: 'var(--bg-muted)' }}
          >
            <button
              type="button"
              onClick={() => setSubTab('workout')}
              className="min-h-[36px] rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-all"
              style={{
                backgroundColor: subTab === 'workout' ? 'var(--bg-card)' : 'transparent',
                color: subTab === 'workout' ? 'var(--terracotta)' : 'var(--ink-soft)',
              }}
            >
              <Flame className="w-3.5 h-3.5" />
              <span>{t(lang, '一起运动', 'Move together')}</span>
            </button>
            <button
              type="button"
              onClick={() => setSubTab('meal')}
              className="min-h-[36px] rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-all"
              style={{
                backgroundColor: subTab === 'meal' ? 'var(--bg-card)' : 'transparent',
                color: subTab === 'meal' ? 'var(--sage)' : 'var(--ink-soft)',
              }}
            >
              <Utensils className="w-3.5 h-3.5" />
              <span>{t(lang, '饮食记录', 'Healthy Meals')}</span>
            </button>
          </div>

          {subTab === 'workout' ? (
            <div className="space-y-3">
              {isLive ? (
                <div
                  className="rounded-2xl p-4 text-center space-y-3"
                  style={{
                    backgroundColor: 'var(--terracotta-soft)',
                    border: '1px solid var(--terracotta)',
                  }}
                >
                  <div className="text-xs font-semibold" style={{ color: 'var(--terracotta)' }}>
                    {activeMeta.emoji}{' '}
                    {workoutSession?.startedBy === selfId
                      ? t(lang, `你正在「${activeDisplayName}」中`, `You’re in a ${activeDisplayName} session`)
                      : t(
                          lang,
                          `${workoutSession?.startedByName ?? '对方'} 邀请你一起「${activeDisplayName}」`,
                          `${workoutSession?.startedByName ?? 'Partner'} started ${activeDisplayName}`
                        )}
                  </div>
                  <div className="font-serif-editorial text-4xl font-semibold tabular-nums">
                    {formatCountdown(remainingSec)}
                  </div>
                  <div className="flex items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={handleCompleteLive}
                      className="min-h-[42px] px-4 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                      style={{ backgroundColor: 'var(--sage-fill)', color: 'var(--on-sage)' }}
                    >
                      <Check className="w-3.5 h-3.5" />
                      {t(lang, '完成并记入足迹', 'Finish & Log')}
                    </button>
                    <button
                      type="button"
                      onClick={() => onWorkoutAction('stop')}
                      className="min-h-[42px] px-3.5 rounded-xl text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
                      style={{ backgroundColor: 'var(--bg-card)', color: 'var(--ink-soft)' }}
                    >
                      <Square className="w-3 h-3" />
                      {t(lang, '结束', 'Stop')}
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      const url = window.location.href.split('?')[0];
                      const msg =
                        lang === 'zh'
                          ? `我刚在 TwoNook 开启了「${activeDisplayName}」，快点进来一起 → ${url}`
                          : `I just started a "${activeDisplayName}" session on TwoNook — join me! → ${url}`;
                      try {
                        await navigator.clipboard.writeText(msg);
                        triggerHaptic(12);
                        setCopiedWorkoutCall(true);
                        window.setTimeout(() => setCopiedWorkoutCall(false), 2400);
                      } catch {
                        // ignore
                      }
                    }}
                    className="w-full min-h-[38px] px-3 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-transform active:scale-[0.98]"
                    style={{
                      backgroundColor: copiedWorkoutCall ? 'var(--sage-fill)' : 'var(--bg-card)',
                      color: copiedWorkoutCall ? 'var(--on-sage)' : 'var(--terracotta)',
                      border: '1px solid var(--border-warm)',
                    }}
                  >
                    {copiedWorkoutCall ? <Check className="w-3.5 h-3.5" /> : <Share2 className="w-3.5 h-3.5" />}
                    <span>
                      {copiedWorkoutCall
                        ? t(lang, '喊人话术已复制 ✓ 去粘贴发给 TA', 'Invite copied ✓ Paste in chat')
                        : t(lang, '复制一句，喊 TA 一起动起来', 'Copy 1-tap nudge to move together')}
                    </span>
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  {/* Activity Pills (Includes Meditate & Custom!) */}
                  <div className="grid grid-cols-4 gap-1.5">
                    {ACTIVITIES.map((act) => {
                      const active = selectedActivity === act.id;
                      return (
                        <button
                          key={act.id}
                          type="button"
                          onClick={() => {
                            setSelectedActivity(act.id);
                            setSelectedMins(act.defaultMins);
                          }}
                          className="min-h-[46px] px-1.5 py-2 rounded-xl flex flex-col items-center justify-center gap-0.5 text-xs font-semibold cursor-pointer transition-all"
                          style={{
                            backgroundColor: active ? 'var(--terracotta-soft)' : 'var(--bg-muted)',
                            color: active ? 'var(--terracotta)' : 'var(--ink-soft)',
                            border: `1.5px solid ${active ? 'var(--terracotta)' : 'transparent'}`,
                          }}
                        >
                          <span className="text-base leading-none">{act.emoji}</span>
                          <span className="text-[11px] truncate max-w-full">{t(lang, act.zh, act.en)}</span>
                        </button>
                      );
                    })}
                  </div>

                  {selectedActivity === 'custom' && (
                    <div className="space-y-2">
                      <input
                        type="text"
                        maxLength={20}
                        value={customActivityText}
                        onChange={(e) => setCustomActivityText(e.target.value)}
                        placeholder={t(lang, '自己写运动项目（如：打羽毛球、普拉提、游泳）', 'Type any activity (e.g. Badminton, Pilates)')}
                        className="w-full min-h-[44px] px-3.5 rounded-xl text-base sm:text-sm"
                        style={{
                          backgroundColor: 'var(--bg-muted)',
                          color: 'var(--ink)',
                          border: '1px solid var(--border-warm)',
                        }}
                      />
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {(lang === 'zh' ? CUSTOM_WORKOUT_PRESETS_ZH : CUSTOM_WORKOUT_PRESETS_EN).map((preset) => (
                          <button
                            key={preset}
                            type="button"
                            onClick={() => setCustomActivityText(preset)}
                            className="min-h-[30px] px-2.5 rounded-full text-xs font-medium cursor-pointer"
                            style={{
                              backgroundColor: customActivityText === preset ? 'var(--sage-soft)' : 'var(--bg-muted)',
                              color: customActivityText === preset ? 'var(--sage)' : 'var(--ink-soft)',
                            }}
                          >
                            {preset}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  <label className="flex flex-wrap items-center gap-2 text-sm">
                    {t(lang, '自定义时长（5–180 分钟）', 'Custom duration (5–180 minutes)')}
                    <input type="number" min="5" max="180" step="1" value={selectedMins}
                      onChange={e => setSelectedMins(Number(e.target.value))}
                      onBlur={() => setSelectedMins(Math.round(Math.min(180, Math.max(5, selectedMins || 10)) ))}
                      className="w-24 min-h-11 rounded-xl px-3 text-base bg-[var(--bg-muted)] border border-[var(--border-warm)]" aria-label={t(lang,'运动分钟数','Workout minutes')} />
                  </label>
                  {/* Short, Gentle Durations + Auto-Play Track Toggle */}
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex flex-wrap items-center gap-1">
                      {[10, 15, 20, 30, 60].map((m) => {
                        const active = selectedMins === m;
                        return (
                          <button
                            key={m}
                            type="button"
                            onClick={() => setSelectedMins(m)}
                            aria-pressed={active}
                            className="min-h-[36px] px-3 rounded-lg text-xs font-semibold tabular-nums cursor-pointer"
                            style={{
                              backgroundColor: active ? 'var(--sage-fill)' : 'var(--bg-muted)',
                              color: active ? 'var(--on-sage)' : 'var(--ink-soft)',
                            }}
                          >
                            {m}{t(lang, '分', 'm')}
                          </button>
                        );
                      })}
                    </div>

                    <button
                      type="button"
                      onClick={() => setAutoPlayMusic((v) => !v)}
                      aria-pressed={autoPlayMusic}
                      className="inline-flex items-center gap-1.5 min-h-[34px] px-2.5 rounded-lg text-[11px] font-semibold cursor-pointer"
                      style={{
                        backgroundColor: autoPlayMusic ? 'var(--sage-soft)' : 'var(--bg-muted)',
                        color: autoPlayMusic ? 'var(--sage)' : 'var(--ink-soft)',
                        border: `1px solid ${autoPlayMusic ? 'var(--sage)' : 'var(--border-warm)'}`,
                      }}
                    >
                      <Music className="w-3 h-3" />
                      <span>
                        {autoPlayMusic
                          ? t(lang, `配 ${selectedMeta.trackLabelZh}`, `Beat: ${selectedMeta.trackLabelEn}`)
                          : t(lang, '配乐已关', 'Music off')}
                      </span>
                    </button>
                  </div>

                  {/* Primary Start + Quick Post-Workout Log */}
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={handleStartWorkout}
                      className="min-h-[44px] px-3 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-transform active:scale-95"
                      style={{ backgroundColor: 'var(--terracotta-fill)', color: 'var(--on-terracotta)' }}
                    >
                      <Play className="w-3.5 h-3.5" />
                      <span>{t(lang, `开始「${selectedDisplayName}」`, `Start ${selectedDisplayName}`)}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleQuickLogWorkout}
                      className="min-h-[44px] px-3 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-transform active:scale-95"
                      style={{
                        backgroundColor: 'var(--bg-muted)',
                        color: 'var(--ink)',
                        border: '1px solid var(--border-warm)',
                      }}
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>{t(lang, '刚动完记一笔', 'Log Completed')}</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Shared Workout Footprints */}
              {workoutLogs.length > 0 && (
                <div className="space-y-1.5 pt-2" style={{ borderTop: '1px dashed var(--border-warm)' }}>
                  <div className="text-[11px] font-semibold" style={{ color: 'var(--ink-soft)' }}>
                    {t(lang, '最近的共同运动足迹', 'Recent movement together')}
                  </div>
                  {workoutLogs.slice(0, 6).map((log) => {
                    const meta = ACTIVITIES.find((a) => a.id === log.activity) ?? ACTIVITIES[0];
                    const iCheered = (log.cheeredBy ?? []).includes(selfId);
                    const cheerCount = (log.cheeredBy ?? []).length;
                    return (
                      <div
                        key={log.id}
                        className="rounded-xl px-3 py-2 flex items-center justify-between gap-2"
                        style={{ backgroundColor: 'var(--bg-muted)' }}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <AvatarIcon avatar={log.authorAvatar} size={24} />
                          <div className="min-w-0">
                            <div className="text-xs font-medium truncate">
                              <strong>{log.authorName}</strong>{' '}
                              {meta.emoji}{' '}
                              {log.activity === 'custom' && log.customLabel
                                ? log.customLabel
                                : t(lang, meta.zh, meta.en)}{' '}
                              {log.durationMin}
                              {t(lang, ' 分钟', 'm')}
                            </div>
                            <div className="text-[11px]" style={{ color: 'var(--ink-faint)' }}>
                              {formatAgo(lang, log.createdAt)}
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            triggerHaptic(10);
                            onWorkoutCheer(log.id);
                          }}
                          className="min-h-[30px] px-2.5 rounded-full text-[11px] font-semibold shrink-0 cursor-pointer transition-transform active:scale-90"
                          style={{
                            backgroundColor: iCheered ? 'var(--sage-soft)' : 'var(--bg-card)',
                            color: iCheered ? 'var(--sage)' : 'var(--ink-soft)',
                            border: `1px solid ${iCheered ? 'var(--sage)' : 'var(--border-warm)'}`,
                          }}
                        >
                          👏 {cheerCount > 0 ? `${t(lang, '棒', 'Nice')} ${cheerCount}` : t(lang, '夸夸', 'Cheer')}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ) : (
            /* Healthy Meal Check-In & Gentle Mutual Accountability */
            <div className="space-y-3">
              {/* Meal Type & Tag Selectors */}
              <div className="flex flex-wrap gap-1.5">
                {MEAL_TYPES.map((mt) => {
                  const active = mealType === mt.id;
                  return (
                    <button
                      key={mt.id}
                      type="button"
                      onClick={() => setMealType(mt.id)}
                      className="min-h-[32px] px-2.5 rounded-full text-[11px] font-semibold cursor-pointer"
                      style={{
                        backgroundColor: active ? 'var(--sage-soft)' : 'var(--bg-muted)',
                        color: active ? 'var(--sage)' : 'var(--ink-soft)',
                        border: `1px solid ${active ? 'var(--sage)' : 'transparent'}`,
                      }}
                    >
                      {mt.emoji} {t(lang, mt.zh, mt.en)}
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap gap-1.5">
                {MEAL_TAGS.map((tg) => {
                  const active = mealTag === tg.id;
                  return (
                    <button
                      key={tg.id}
                      type="button"
                      onClick={() => setMealTag(tg.id)}
                      className="min-h-[30px] px-2.5 rounded-full text-[11px] font-semibold cursor-pointer"
                      style={{
                        backgroundColor: active ? 'var(--terracotta-soft)' : 'var(--bg-card)',
                        color: active ? 'var(--terracotta)' : 'var(--ink-soft)',
                        border: `1px solid ${active ? 'var(--terracotta)' : 'var(--border-warm)'}`,
                      }}
                    >
                      {tg.emoji} {t(lang, tg.zh, tg.en)}
                    </button>
                  );
                })}
              </div>

              {/* Input + Quick-fill chips */}
              <form onSubmit={handleSubmitMeal} className="flex gap-2">
                <label htmlFor={mealInputId} className="sr-only">
                  {t(lang, '记录这顿吃了什么', 'Log what you ate')}
                </label>
                <input
                  id={mealInputId}
                  type="text"
                  maxLength={80}
                  value={mealDraft}
                  onChange={(e) => setMealDraft(e.target.value)}
                  placeholder={t(lang, '记下吃了啥，如：轻食沙拉…', 'What did you have? e.g. Salad...')}
                  className="flex-1 min-w-0 min-h-[42px] px-3.5 rounded-xl text-base sm:text-sm outline-none"
                  style={{
                    backgroundColor: 'var(--bg-muted)',
                    color: 'var(--ink)',
                    border: '1px solid var(--border-warm)',
                  }}
                />
                <button
                  type="submit"
                  disabled={!mealDraft.trim()}
                  className="min-h-[42px] px-3.5 rounded-xl text-xs font-semibold cursor-pointer disabled:opacity-45 shrink-0"
                  style={{ backgroundColor: 'var(--sage-fill)', color: 'var(--on-sage)' }}
                >
                  {t(lang, '记录', 'Log')}
                </button>
              </form>

              <div className="flex flex-wrap gap-1.5">
                {(lang === 'zh' ? QUICK_MEALS_ZH : QUICK_MEALS_EN).map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setMealDraft(preset)}
                    className="px-2.5 py-1 rounded-full text-[11px] cursor-pointer"
                    style={{
                      backgroundColor: 'var(--bg-card)',
                      color: 'var(--ink-soft)',
                      border: '1px solid var(--border-warm)',
                    }}
                  >
                    + {preset}
                  </button>
                ))}
              </div>

              {/* Shared Meal Feed with Mutual Healthy Praise / Water Reminder */}
              {mealLogs.length === 0 ? (
                <p
                  className="text-xs text-center py-3 rounded-xl"
                  style={{ backgroundColor: 'var(--bg-muted)', color: 'var(--ink-soft)' }}
                >
                  {t(
                    lang,
                    '记下今天好好吃饭的瞬间，互相夸夸健康饮食、提醒喝水吧 🥗',
                    'Share what you ate today — cheer healthy choices & remind each other to hydrate 🥗'
                  )}
                </p>
              ) : (
                <div className="space-y-2 pt-1">
                  {mealLogs.slice(0, 8).map((meal) => {
                    const mt = MEAL_TYPES.find((x) => x.id === meal.mealType) ?? MEAL_TYPES[1];
                    const tg = MEAL_TAGS.find((x) => x.id === meal.tag) ?? MEAL_TAGS[1];
                    const myCheer = meal.cheers?.[selfId];
                    const cheerEntries = Object.entries(meal.cheers ?? {});
                    return (
                      <div
                        key={meal.id}
                        className="rounded-xl p-3 space-y-2"
                        style={{
                          backgroundColor: 'var(--bg-muted)',
                          border: '1px solid var(--border-warm)',
                        }}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <AvatarIcon avatar={meal.authorAvatar} size={24} />
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 flex-wrap text-xs">
                                <strong className="truncate">{meal.authorName}</strong>
                                <span
                                  className="text-[11px] px-1.5 py-0.5 rounded-full"
                                  style={{ backgroundColor: 'var(--bg-card)', color: 'var(--ink-soft)' }}
                                >
                                  {mt.emoji} {t(lang, mt.zh, mt.en)}
                                </span>
                                <span
                                  className="text-[11px] px-1.5 py-0.5 rounded-full"
                                  style={{ backgroundColor: 'var(--sage-soft)', color: 'var(--sage)' }}
                                >
                                  {tg.emoji} {t(lang, tg.zh, tg.en)}
                                </span>
                              </div>
                            </div>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <span className="text-[11px]" style={{ color: 'var(--ink-faint)' }}>
                              {formatAgo(lang, meal.createdAt)}
                            </span>
                            {meal.authorId === selfId && (
                              <button
                                type="button"
                                onClick={() => onMealDelete(meal.id)}
                                aria-label={t(lang, '删除这条饮食记录', 'Delete meal log')}
                                className="w-6 h-6 rounded-md flex items-center justify-center cursor-pointer"
                                style={{ color: 'var(--ink-faint)' }}
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            )}
                          </div>
                        </div>

                        <p className="text-xs sm:text-sm leading-relaxed pl-8" style={{ color: 'var(--ink)' }}>
                          {meal.text}
                        </p>

                        <div className="flex items-center justify-between gap-2 pl-8 flex-wrap">
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                triggerHaptic(10);
                                onMealCheer(meal.id, 'healthy_praise');
                              }}
                              className="min-h-[28px] px-2.5 rounded-full text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                              style={{
                                backgroundColor:
                                  myCheer === 'healthy_praise' ? 'var(--sage-fill)' : 'var(--bg-card)',
                                color:
                                  myCheer === 'healthy_praise' ? 'var(--on-sage)' : 'var(--sage)',
                                border: '1px solid var(--border-warm)',
                              }}
                            >
                              <Salad className="w-3 h-3" />
                              <span>{t(lang, '很健康', 'Healthy!')}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                triggerHaptic(10);
                                onMealCheer(meal.id, 'drink_water');
                              }}
                              className="min-h-[28px] px-2.5 rounded-full text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                              style={{
                                backgroundColor:
                                  myCheer === 'drink_water' ? 'var(--terracotta-fill)' : 'var(--bg-card)',
                                color:
                                  myCheer === 'drink_water' ? 'var(--on-terracotta)' : 'var(--ink-soft)',
                                border: '1px solid var(--border-warm)',
                              }}
                            >
                              <Droplets className="w-3 h-3" />
                              <span>{t(lang, '记得喝水', 'Hydrate')}</span>
                            </button>
                          </div>

                          {cheerEntries.length > 0 && (
                            <span className="text-[11px]" style={{ color: 'var(--ink-soft)' }}>
                              {cheerEntries
                                .map(([mid, cid]) => {
                                  const who = members.find((m) => m.id === mid)?.nickname ?? 'TA';
                                  return cid === 'healthy_praise'
                                    ? `${who} 夸很健康 🥗`
                                    : `${who} 提醒多喝水 💧`;
                                })
                                .join(' · ')}
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}

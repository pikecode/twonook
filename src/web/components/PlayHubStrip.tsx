import { useMemo, useState } from 'react';
import { getDailyFortune, getTodayKey } from '@shared/dailyContent';
import { t } from '@shared/i18n';
import type {
  DailyFortuneState,
  GomokuState,
  Lang,
  PictionaryState,
  QuizRoundState,
  RoomMember,
  SyncHoldState,
} from '@shared/protocol';
import { audioEngine } from '@web/lib/audioEngine';
import { triggerHaptic } from '@web/lib/storage';
import {
  Brush,
  ChevronDown,
  ChevronUp,
  Grid3x3,
  Sparkles,
  Zap,
} from 'lucide-react';
import { SyncHoldOrb } from './SyncHoldOrb';

interface PlayHubStripProps {
  lang: Lang;
  roomId: string;
  selfId: string;
  members: RoomMember[];
  quizRound: QuizRoundState | null;
  pictionary: PictionaryState | null;
  gomoku: GomokuState | null;
  dailyFortune: DailyFortuneState | null;
  syncHold: SyncHoldState | null;
  onLaunchQuiz: () => void;
  onLaunchPictionary: () => void;
  onLaunchGomoku: () => void;
  onDrawDailyFortune: () => void;
  onSyncHold: (holding: boolean, burst?: boolean) => void;
}

export function PlayHubStrip({
  lang,
  roomId,
  selfId,
  members,
  quizRound,
  pictionary,
  gomoku,
  dailyFortune,
  syncHold,
  onLaunchQuiz,
  onLaunchPictionary,
  onLaunchGomoku,
  onDrawDailyFortune,
  onSyncHold,
}: PlayHubStripProps) {
  const [fortuneExpanded, setFortuneExpanded] = useState(true);

  const partner = members.find((m) => m.id !== selfId);
  const todayKey = dailyFortune?.dateKey || getTodayKey();
  const drawnByIds = dailyFortune?.drawnByIds ?? [];
  const selfDrawn = drawnByIds.includes(selfId);
  const partnerDrawn = Boolean(partner && drawnByIds.includes(partner.id));

  const todayCard = useMemo(() => getDailyFortune(todayKey, roomId), [todayKey, roomId]);

  const quizBadge = (() => {
    if (!quizRound) return null;
    if (quizRound.revealed) return { zh: '已揭晓', en: 'Result', tone: 'sage' as const };
    const iSubmitted = quizRound.submittedIds.includes(selfId);
    const otherSubmitted = quizRound.submittedIds.some((id) => id !== selfId);
    if (otherSubmitted && !iSubmitted) {
      return { zh: '等你答完', en: 'Your turn', tone: 'terracotta' as const };
    }
    if (iSubmitted) {
      return { zh: '等 TA 答', en: 'Waiting', tone: 'muted' as const };
    }
    return { zh: '进行中', en: 'Live', tone: 'terracotta' as const };
  })();

  const pictionaryBadge = (() => {
    if (!pictionary || !pictionary.active) return null;
    if (pictionary.solved) return { zh: '猜中啦', en: 'Solved', tone: 'sage' as const };
    if (pictionary.drawerId !== selfId) {
      return { zh: 'TA 在画', en: 'Guess!', tone: 'terracotta' as const };
    }
    return { zh: '你在画', en: 'Drawing', tone: 'sage' as const };
  })();

  const gomokuBadge = (() => {
    if (!gomoku || gomoku.moveCount === 0) return null;
    if (gomoku.winner !== 0) return { zh: '已分胜负', en: 'Done', tone: 'sage' as const };
    const myColor = gomoku.player1Id === selfId ? 1 : gomoku.player2Id === selfId ? 2 : 2;
    if (gomoku.turn === myColor) {
      return { zh: '轮到你', en: 'Your turn', tone: 'terracotta' as const };
    }
    return { zh: '等 TA 下', en: 'Waiting', tone: 'muted' as const };
  })();

  const handleDrawFortune = () => {
    triggerHaptic(14);
    audioEngine.playGentleChime('reveal');
    setFortuneExpanded(true);
    onDrawDailyFortune();
  };

  const renderBadge = (badge: { zh: string; en: string; tone: 'sage' | 'terracotta' | 'muted' } | null) => {
    if (!badge) return null;
    const style =
      badge.tone === 'terracotta'
        ? { backgroundColor: 'var(--terracotta-fill)', color: 'var(--on-terracotta)' }
        : badge.tone === 'sage'
        ? { backgroundColor: 'var(--sage-fill)', color: 'var(--on-sage)' }
        : { backgroundColor: 'var(--bg-muted)', color: 'var(--ink-soft)' };
    return (
      <span
        className="absolute -top-1.5 right-1.5 px-1.5 py-0.5 rounded-full text-[10px] font-semibold leading-none shadow-xs"
        style={style}
      >
        {t(lang, badge.zh, badge.en)}
      </span>
    );
  };

  return (
    <section
      aria-label={t(lang, '一起玩与今日窗台一签', 'Play together and daily fortune')}
      className="nook-card rounded-[22px] p-3.5 sm:p-4 space-y-3"
    >
      {/* Header Row */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <Sparkles className="w-4 h-4 shrink-0" style={{ color: 'var(--terracotta)' }} />
          <h2 className="text-sm font-semibold">
            {t(lang, '此刻一起玩点什么', 'Play something together')}
          </h2>
        </div>
        <span className="text-[11px]" style={{ color: 'var(--ink-soft)' }}>
          {t(lang, '同屏或留言都能玩', 'Live or async')}
        </span>
      </div>

      {/* 3 Instant Game Launcher Tiles */}
      <div className="grid grid-cols-3 gap-2">
        <button
          type="button"
          onClick={() => {
            triggerHaptic(10);
            onLaunchQuiz();
          }}
          className="relative rounded-2xl px-2 py-2.5 flex flex-col items-center justify-center gap-1 text-center cursor-pointer transition-transform active:scale-95"
          style={{
            backgroundColor: 'var(--terracotta-soft)',
            border: '1px solid var(--border-warm)',
          }}
        >
          {renderBadge(quizBadge)}
          <div
            className="w-8 h-8 rounded-xl flex items-center justify-center"
            style={{ backgroundColor: 'var(--bg-card)', color: 'var(--terracotta)' }}
          >
            <Zap className="w-4 h-4" />
          </div>
          <span className="text-xs font-semibold leading-tight" style={{ color: 'var(--ink)' }}>
            {t(lang, '默契 5 连测', '5-Round Quiz')}
          </span>
          <span className="text-[10px] leading-tight" style={{ color: 'var(--ink-soft)' }}>
            {t(lang, '30秒出报告', '30s report')}
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            triggerHaptic(10);
            onLaunchPictionary();
          }}
          className="relative rounded-2xl px-2 py-2.5 flex flex-col items-center justify-center gap-1 text-center cursor-pointer transition-transform active:scale-95"
          style={{
            backgroundColor: 'var(--sage-soft)',
            border: '1px solid var(--border-warm)',
          }}
        >
          {renderBadge(pictionaryBadge)}
          <div
            className="w-8 h-8 rounded-xl flex items-center justify-center"
            style={{ backgroundColor: 'var(--bg-card)', color: 'var(--sage)' }}
          >
            <Brush className="w-4 h-4" />
          </div>
          <span className="text-xs font-semibold leading-tight" style={{ color: 'var(--ink)' }}>
            {t(lang, '你画我猜', 'Pictionary')}
          </span>
          <span className="text-[10px] leading-tight" style={{ color: 'var(--ink-soft)' }}>
            {t(lang, '同屏画与猜', 'Draw & guess')}
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            triggerHaptic(10);
            onLaunchGomoku();
          }}
          className="relative rounded-2xl px-2 py-2.5 flex flex-col items-center justify-center gap-1 text-center cursor-pointer transition-transform active:scale-95"
          style={{
            backgroundColor: 'var(--amber-soft)',
            border: '1px solid var(--border-warm)',
          }}
        >
          {renderBadge(gomokuBadge)}
          <div
            className="w-8 h-8 rounded-xl flex items-center justify-center"
            style={{ backgroundColor: 'var(--bg-card)', color: 'var(--amber)' }}
          >
            <Grid3x3 className="w-4 h-4" />
          </div>
          <span className="text-xs font-semibold leading-tight" style={{ color: 'var(--ink)' }}>
            {t(lang, '五子棋', 'Gomoku')}
          </span>
          <span className="text-[10px] leading-tight" style={{ color: 'var(--ink-soft)' }}>
            {t(lang, '不限时落子', 'Cozy 11×11')}
          </span>
        </button>
      </div>

      {/* 3-Second Dual Sync-Hold Fireworks Orb */}
      <SyncHoldOrb
        lang={lang}
        selfId={selfId}
        members={members}
        syncHold={syncHold}
        onSyncHold={onSyncHold}
      />

      {/* Compact Daily Windowsill Fortune Strip (Anti-KPI: zero streaks, resets gently each day) */}
      <div
        className="pt-2.5"
        style={{ borderTop: '1px dashed var(--border-warm)' }}
      >
        {!selfDrawn ? (
          <button
            type="button"
            onClick={handleDrawFortune}
            className="w-full min-h-[42px] px-3 py-2 rounded-xl flex items-center justify-between gap-2 text-left cursor-pointer transition-transform active:scale-[0.99]"
            style={{
              backgroundColor: 'var(--bg-muted)',
              border: '1px solid var(--border-warm)',
            }}
          >
            <div className="min-w-0 flex items-center gap-2">
              <span className="text-base leading-none shrink-0" aria-hidden="true">
                🎋
              </span>
              <div className="min-w-0">
                <div className="text-xs font-semibold truncate" style={{ color: 'var(--ink)' }}>
                  {t(lang, '抽一张今日窗台一签', 'Draw today’s windowsill fortune')}
                </div>
                {partnerDrawn && partner && (
                  <div className="text-[11px] truncate" style={{ color: 'var(--terracotta)' }}>
                    {t(lang, `${partner.nickname} 今天已经抽过啦`, `${partner.nickname} already drew today`)}
                  </div>
                )}
              </div>
            </div>
            <span
              className="px-2.5 py-1 rounded-full text-[11px] font-semibold shrink-0"
              style={{ backgroundColor: 'var(--sage-fill)', color: 'var(--on-sage)' }}
            >
              {t(lang, '轻抽一签', 'Draw')}
            </span>
          </button>
        ) : (
          <div
            className="rounded-xl px-3 py-2.5 space-y-2"
            style={{
              backgroundColor: 'var(--bg-muted)',
              border: '1px solid var(--border-warm)',
            }}
          >
            <button
              type="button"
              onClick={() => setFortuneExpanded((v) => !v)}
              className="w-full flex items-center justify-between gap-2 text-left cursor-pointer"
            >
              <div className="min-w-0 flex items-center gap-1.5">
                <span className="text-sm leading-none shrink-0" aria-hidden="true">
                  🎋
                </span>
                <span className="text-xs font-semibold truncate" style={{ color: 'var(--ink)' }}>
                  {t(lang, todayCard.titleZh, todayCard.titleEn)}
                </span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {partnerDrawn && partner && (
                  <span
                    className="text-[10px] font-medium px-2 py-0.5 rounded-full"
                    style={{ backgroundColor: 'var(--sage-soft)', color: 'var(--sage)' }}
                  >
                    {t(lang, '两人都抽啦', 'Both drew')}
                  </span>
                )}
                {fortuneExpanded ? (
                  <ChevronUp className="w-3.5 h-3.5" style={{ color: 'var(--ink-soft)' }} />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" style={{ color: 'var(--ink-soft)' }} />
                )}
              </div>
            </button>

            {fortuneExpanded && (
              <div className="space-y-2">
                <p
                  className="text-xs leading-relaxed font-serif-editorial"
                  style={{ color: 'var(--ink)' }}
                >
                  “{t(lang, todayCard.poemZh, todayCard.poemEn)}”
                </p>
                <div className="flex flex-wrap gap-1.5 text-[11px]">
                  <span
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full"
                    style={{ backgroundColor: 'var(--sage-soft)', color: 'var(--sage)' }}
                  >
                    <strong>{t(lang, '宜', 'Do')}</strong>
                    <span>{t(lang, todayCard.doZh, todayCard.doEn)}</span>
                  </span>
                  <span
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full"
                    style={{ backgroundColor: 'var(--bg-card)', color: 'var(--ink-soft)' }}
                  >
                    <strong>{t(lang, '忌', 'Skip')}</strong>
                    <span>{t(lang, todayCard.avoidZh, todayCard.avoidEn)}</span>
                  </span>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}

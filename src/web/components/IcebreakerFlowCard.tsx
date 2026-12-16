import { useState } from 'react';
import { t, VIBES } from '@shared/i18n';
import type {
  DoodleStroke,
  GomokuState,
  Lang,
  PictionaryState,
  QuizHistoryItem,
  QuizRoundState,
  RelationshipVibe,
  RoomMember,
  WhisperNote,
} from '@shared/protocol';
import { triggerHaptic } from '@web/lib/storage';
import { ArrowRight, Brush, Check, Hand, MessageCircleHeart, Sparkles, X, Zap } from 'lucide-react';

interface IcebreakerFlowCardProps {
  lang: Lang;
  roomId: string;
  partner: RoomMember | undefined;
  quizRound: QuizRoundState | null;
  quizHistory: QuizHistoryItem[];
  pictionary: PictionaryState | null;
  gomoku: GomokuState | null;
  doodleStrokes: DoodleStroke[];
  whispers: WhisperNote[];
  onStartIcebreakerQuiz: () => void;
  onStartMiniGame: () => void;
  onSendGreetingWhisper: (text: string) => void;
  onUpgradeVibe: (vibe: RelationshipVibe) => void;
}

export function IcebreakerFlowCard({
  lang,
  roomId,
  partner,
  quizRound,
  quizHistory,
  pictionary,
  gomoku,
  doodleStrokes,
  whispers,
  onStartIcebreakerQuiz,
  onStartMiniGame,
  onSendGreetingWhisper,
  onUpgradeVibe,
}: IcebreakerFlowCardProps) {
  const [dismissed, setDismissed] = useState<boolean>(() => {
    try {
      return localStorage.getItem(`twonook:icebreaker-dismissed:v1:${roomId.toLowerCase()}`) === '1';
    } catch {
      return false;
    }
  });
  const [sentGreeting, setSentGreeting] = useState(false);

  if (dismissed) return null;

  const step1Done = Boolean(quizHistory.length > 0 || quizRound?.revealed);
  const step2Done = Boolean(
    pictionary?.solved || (gomoku?.moveCount ?? 0) > 0 || doodleStrokes.length > 0
  );
  const step3Done = whispers.length > 0;
  const doneCount = [step1Done, step2Done, step3Done].filter(Boolean).length;
  const allDone = doneCount === 3;

  const partnerName = partner?.nickname ?? t(lang, '新朋友', 'your new friend');

  const handleDismiss = () => {
    setDismissed(true);
    try {
      localStorage.setItem(`twonook:icebreaker-dismissed:v1:${roomId.toLowerCase()}`, '1');
    } catch {
      // ignore
    }
  };

  const upgradeChoices = VIBES.filter((v) => v.id !== 'icebreaker');

  return (
    <section
      aria-label={t(lang, '初见破冰 3 小步', '3-step icebreaker guide')}
      className="nook-card rounded-[22px] p-4 sm:p-5 space-y-3"
      style={{
        border: `1.5px solid ${allDone ? 'var(--sage)' : 'var(--terracotta)'}`,
        backgroundColor: 'var(--bg-card)',
      }}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="space-y-0.5 min-w-0">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span
              className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-full"
              style={{
                backgroundColor: allDone ? 'var(--sage-soft)' : 'var(--terracotta-soft)',
                color: allDone ? 'var(--sage)' : 'var(--terracotta)',
              }}
            >
              {allDone ? <Sparkles className="w-3 h-3" /> : <Hand className="w-3 h-3" />}
              {allDone
                ? t(lang, '破冰完成啦 ✨', 'Ice broken ✨')
                : t(lang, `初见破冰 · ${doneCount}/3`, `Icebreaker · ${doneCount}/3`)}
            </span>
          </div>
          <h2 className="font-serif-editorial text-base sm:text-lg font-semibold pt-0.5">
            {allDone
              ? t(lang, `和「${partnerName}」已经不再陌生啦！`, `You & ${partnerName} broke the ice!`)
              : t(lang, '不尬聊，3 步轻松熟悉起来', 'Skip small talk — 3 easy steps to click')}
          </h2>
        </div>

        <button
          type="button"
          onClick={handleDismiss}
          aria-label={t(lang, '收起破冰引导', 'Dismiss icebreaker guide')}
          className="w-7 h-7 rounded-full flex items-center justify-center shrink-0 cursor-pointer"
          style={{ backgroundColor: 'var(--bg-muted)', color: 'var(--ink-soft)' }}
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {allDone ? (
        <div className="space-y-2.5">
          <p className="text-xs leading-relaxed" style={{ color: 'var(--ink-soft)' }}>
            {t(
              lang,
              '聊得来的话，可以一键把这间角落升级为你们更舒服的相处氛围（随时也可在设置里调整）：',
              'If the vibe clicks, upgrade this nook anytime — or keep it easy as-is:'
            )}
          </p>
          <div className="grid grid-cols-2 gap-2">
            {upgradeChoices.map((v) => (
              <button
                key={v.id}
                type="button"
                onClick={() => {
                  triggerHaptic(12);
                  onUpgradeVibe(v.id);
                }}
                className="min-h-[42px] px-3 py-2 rounded-xl text-left transition-transform active:scale-[0.98] cursor-pointer"
                style={{
                  backgroundColor: 'var(--sage-soft)',
                  border: '1px solid var(--border-warm)',
                }}
              >
                <div className="text-xs font-semibold" style={{ color: 'var(--sage)' }}>
                  {t(lang, `升级为 · ${v.zh}`, `Switch to ${v.en}`)}
                </div>
                <div className="text-[10px] truncate" style={{ color: 'var(--ink-soft)' }}>
                  {t(lang, v.descZh, v.descEn)}
                </div>
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="space-y-2">
          {/* Step 1: 30s Icebreaker 5-Round Quiz */}
          <button
            type="button"
            onClick={() => {
              triggerHaptic(8);
              onStartIcebreakerQuiz();
            }}
            className="w-full px-3 py-2.5 rounded-2xl flex items-center justify-between gap-2 text-left cursor-pointer transition-transform active:scale-[0.99]"
            style={{
              backgroundColor: step1Done ? 'var(--sage-soft)' : 'var(--terracotta-soft)',
              border: `1px solid ${step1Done ? 'var(--sage)' : 'var(--border-warm)'}`,
            }}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <span
                className="w-7 h-7 rounded-xl flex items-center justify-center shrink-0"
                style={{
                  backgroundColor: step1Done ? 'var(--sage-fill)' : 'var(--terracotta-fill)',
                  color: step1Done ? 'var(--on-sage)' : 'var(--on-terracotta)',
                }}
              >
                {step1Done ? <Check className="w-3.5 h-3.5" /> : <Zap className="w-3.5 h-3.5" />}
              </span>
              <div className="min-w-0">
                <div className="text-xs font-semibold truncate" style={{ color: 'var(--ink)' }}>
                  {t(lang, '1. 30 秒初见破冰 5 连测', '1. 30s First-Meet 5-Round Quiz')}
                </div>
                <div className="text-[11px] truncate" style={{ color: 'var(--ink-soft)' }}>
                  {step1Done
                    ? t(lang, '已测完，可随时回看合拍度战报', 'Completed — view your match report anytime')
                    : t(lang, '免打字快选，立刻测出初见合拍度', 'Zero typing — see how well you click')}
                </div>
              </div>
            </div>
            <span
              className="inline-flex items-center gap-0.5 text-[11px] font-semibold px-2.5 py-1 rounded-full shrink-0"
              style={{
                backgroundColor: 'var(--bg-card)',
                color: step1Done ? 'var(--sage)' : 'var(--terracotta)',
              }}
            >
              {step1Done ? t(lang, '已完成', 'Done') : t(lang, '去测', 'Play')}
              {!step1Done && <ArrowRight className="w-3 h-3" />}
            </span>
          </button>

          {/* Step 2: Light Mini-Game (Pictionary / Gomoku) */}
          <button
            type="button"
            onClick={() => {
              triggerHaptic(8);
              onStartMiniGame();
            }}
            className="w-full px-3 py-2.5 rounded-2xl flex items-center justify-between gap-2 text-left cursor-pointer transition-transform active:scale-[0.99]"
            style={{
              backgroundColor: step2Done ? 'var(--sage-soft)' : 'var(--bg-muted)',
              border: `1px solid ${step2Done ? 'var(--sage)' : 'var(--border-warm)'}`,
            }}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <span
                className="w-7 h-7 rounded-xl flex items-center justify-center shrink-0"
                style={{
                  backgroundColor: step2Done ? 'var(--sage-fill)' : 'var(--bg-card)',
                  color: step2Done ? 'var(--on-sage)' : 'var(--sage)',
                }}
              >
                {step2Done ? <Check className="w-3.5 h-3.5" /> : <Brush className="w-3.5 h-3.5" />}
              </span>
              <div className="min-w-0">
                <div className="text-xs font-semibold truncate" style={{ color: 'var(--ink)' }}>
                  {t(lang, '2. 玩一局你画我猜或五子棋', '2. Play Draw & Guess or Gomoku')}
                </div>
                <div className="text-[11px] truncate" style={{ color: 'var(--ink-soft)' }}>
                  {step2Done
                    ? t(lang, '已经玩起来啦，笑声最能破冰', 'Already rolling — laughter melts the ice')
                    : t(lang, '随手画两笔或下盘棋，马上消除生疏', 'A quick sketch or board game breaks the ice fast')}
                </div>
              </div>
            </div>
            <span
              className="inline-flex items-center gap-0.5 text-[11px] font-semibold px-2.5 py-1 rounded-full shrink-0"
              style={{
                backgroundColor: 'var(--bg-card)',
                color: 'var(--sage)',
              }}
            >
              {step2Done ? t(lang, '已完成', 'Done') : t(lang, '去玩', 'Go')}
              {!step2Done && <ArrowRight className="w-3 h-3" />}
            </span>
          </button>

          {/* Step 3: 1-Tap Polite First Greeting Note */}
          <button
            type="button"
            disabled={step3Done || sentGreeting}
            onClick={() => {
              triggerHaptic(10);
              setSentGreeting(true);
              onSendGreetingWhisper(
                lang === 'zh'
                  ? `很高兴认识你，${partnerName}！这扇窗台挺舒服的 👋`
                  : `Really nice to meet you, ${partnerName}! Cozy nook 👋`
              );
            }}
            className="w-full px-3 py-2.5 rounded-2xl flex items-center justify-between gap-2 text-left cursor-pointer transition-transform active:scale-[0.99] disabled:cursor-default"
            style={{
              backgroundColor: step3Done ? 'var(--sage-soft)' : 'var(--bg-muted)',
              border: `1px solid ${step3Done ? 'var(--sage)' : 'var(--border-warm)'}`,
            }}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <span
                className="w-7 h-7 rounded-xl flex items-center justify-center shrink-0"
                style={{
                  backgroundColor: step3Done ? 'var(--sage-fill)' : 'var(--bg-card)',
                  color: step3Done ? 'var(--on-sage)' : 'var(--terracotta)',
                }}
              >
                {step3Done ? <Check className="w-3.5 h-3.5" /> : <MessageCircleHeart className="w-3.5 h-3.5" />}
              </span>
              <div className="min-w-0">
                <div className="text-xs font-semibold truncate" style={{ color: 'var(--ink)' }}>
                  {t(lang, '3. 留一句「认识你很高兴」', '3. Leave a warm hello note')}
                </div>
                <div className="text-[11px] truncate" style={{ color: 'var(--ink-soft)' }}>
                  {step3Done
                    ? t(lang, '已留下初见小纸条 ✓', 'First hello note left ✓')
                    : t(lang, '点一下一键送上礼貌开场白，不费脑筋', '1-tap polite hello — zero overthinking')}
                </div>
              </div>
            </div>
            <span
              className="inline-flex items-center gap-0.5 text-[11px] font-semibold px-2.5 py-1 rounded-full shrink-0"
              style={{
                backgroundColor: 'var(--bg-card)',
                color: step3Done ? 'var(--sage)' : 'var(--terracotta)',
              }}
            >
              {step3Done ? t(lang, '已完成', 'Done') : t(lang, '一键发', 'Send')}
            </span>
          </button>
        </div>
      )}
    </section>
  );
}

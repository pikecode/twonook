import { t } from '@shared/i18n';
import type {
  GomokuState,
  Lang,
  PictionaryState,
  PromptRoundState,
  QuizRoundState,
  RoomMember,
  WorkoutSessionState,
} from '@shared/protocol';
import { triggerHaptic } from '@web/lib/storage';
import { ArrowRight, Brush, Footprints, Grid3x3, Sparkles, Zap } from 'lucide-react';

export interface NextActionTarget {
  tab: 'play' | 'wellness' | 'memories';
  playMode?: 'quiz' | 'single' | 'pictionary' | 'gomoku' | 'free';
}

interface NextActionBannerProps {
  lang: Lang;
  selfId: string;
  partner: RoomMember | undefined;
  quizRound: QuizRoundState | null;
  promptRound: PromptRoundState | null;
  pictionary: PictionaryState | null;
  gomoku: GomokuState | null;
  workoutSession: WorkoutSessionState | null;
  onNavigate: (target: NextActionTarget) => void;
}

export function NextActionBanner({
  lang,
  selfId,
  partner,
  quizRound,
  promptRound,
  pictionary,
  gomoku,
  workoutSession,
  onNavigate,
}: NextActionBannerProps) {
  const partnerName = partner?.nickname ?? t(lang, 'TA', 'Partner');

  // Determine the single most relevant live action (Priority ordered, zero clutter!)
  const suggestion = (() => {
    // 1. Partner already finished 5-round quiz & waiting for you
    if (
      quizRound &&
      !quizRound.revealed &&
      quizRound.submittedIds.some((id) => id !== selfId) &&
      !quizRound.submittedIds.includes(selfId)
    ) {
      return {
        icon: Zap,
        tone: 'terracotta' as const,
        text: t(
          lang,
          `${partnerName} 刚答完 5 题默契，点此 30 秒揭晓战报`,
          `${partnerName} finished the 5-round quiz — tap to reveal!`
        ),
        cta: t(lang, '去对答案', 'Reveal'),
        target: { tab: 'play' as const, playMode: 'quiz' as const },
      };
    }

    // 2. Partner is drawing in Pictionary
    if (pictionary && pictionary.active && !pictionary.solved && pictionary.drawerId !== selfId) {
      return {
        icon: Brush,
        tone: 'terracotta' as const,
        text: t(
          lang,
          `${partnerName} 正在画画等你猜，快来看看画了啥`,
          `${partnerName} is sketching a clue for you to guess!`
        ),
        cta: t(lang, '去猜词', 'Guess'),
        target: { tab: 'play' as const, playMode: 'pictionary' as const },
      };
    }

    // 3. Your turn in Gomoku
    if (gomoku && gomoku.moveCount > 0 && gomoku.winner === 0) {
      const myColor = gomoku.player1Id === selfId ? 1 : gomoku.player2Id === selfId ? 2 : 2;
      if (gomoku.turn === myColor) {
        return {
          icon: Grid3x3,
          tone: 'terracotta' as const,
          text: t(lang, '五子棋轮到你落子啦，去走这一步', "It's your turn in Gomoku — make your move"),
          cta: t(lang, '去下棋', 'Play'),
          target: { tab: 'play' as const, playMode: 'gomoku' as const },
        };
      }
    }

    // 4. Partner answered a single blind prompt
    if (
      promptRound &&
      !promptRound.revealed &&
      promptRound.submittedIds.some((id) => id !== selfId) &&
      !promptRound.submittedIds.includes(selfId)
    ) {
      return {
        icon: Sparkles,
        tone: 'terracotta' as const,
        text: t(
          lang,
          `${partnerName} 写好了单题盲盒答案，写完你的立刻翻牌`,
          `${partnerName} locked in a blind prompt — answer to flip!`
        ),
        cta: t(lang, '去翻牌', 'Flip'),
        target: { tab: 'play' as const, playMode: 'single' as const },
      };
    }

    // 5. Partner started a live workout
    if (workoutSession?.active && workoutSession.startedBy !== selfId) {
      return {
        icon: Footprints,
        tone: 'sage' as const,
        text: t(
          lang,
          `${partnerName} 正在开练运动，点此一起加入伴奏`,
          `${partnerName} started a workout — join in together`
        ),
        cta: t(lang, '去看看', 'Join'),
        target: { tab: 'wellness' as const },
      };
    }

    // 6. Calm default suggestion — 1 gentle invitation to play
    return {
      icon: Zap,
      tone: 'sage' as const,
      text: t(
        lang,
        '不知道先玩啥？30 秒默契 5 连测、你画我猜或五子棋都在「一起玩」',
        'Try a 30s 5-round quiz, Pictionary, or Gomoku in Play'
      ),
      cta: t(lang, '一起玩', 'Play'),
      target: { tab: 'play' as const, playMode: 'quiz' as const },
    };
  })();

  const Icon = suggestion.icon;
  const isUrgent = suggestion.tone === 'terracotta';

  return (
    <button
      type="button"
      onClick={() => {
        triggerHaptic(8);
        onNavigate(suggestion.target);
      }}
      className="w-full rounded-2xl px-3.5 py-2.5 flex items-center justify-between gap-2.5 text-left cursor-pointer transition-transform active:scale-[0.99]"
      style={{
        backgroundColor: isUrgent ? 'var(--terracotta-soft)' : 'var(--bg-card)',
        border: `1px solid ${isUrgent ? 'var(--terracotta)' : 'var(--border-warm)'}`,
      }}
    >
      <div className="flex items-center gap-2 min-w-0">
        <span
          className="w-7 h-7 rounded-xl flex items-center justify-center shrink-0"
          style={{
            backgroundColor: isUrgent ? 'var(--terracotta-fill)' : 'var(--sage-soft)',
            color: isUrgent ? 'var(--on-terracotta)' : 'var(--sage)',
          }}
        >
          <Icon className="w-3.5 h-3.5" />
        </span>
        <span className="text-xs font-medium leading-snug line-clamp-2" style={{ color: 'var(--ink)' }}>
          {suggestion.text}
        </span>
      </div>
      <span
        className="inline-flex items-center gap-0.5 text-[11px] font-semibold px-2.5 py-1 rounded-full shrink-0"
        style={{
          backgroundColor: isUrgent ? 'var(--terracotta-fill)' : 'var(--sage-soft)',
          color: isUrgent ? 'var(--on-terracotta)' : 'var(--sage)',
        }}
      >
        {suggestion.cta}
        <ArrowRight className="w-3 h-3" />
      </span>
    </button>
  );
}

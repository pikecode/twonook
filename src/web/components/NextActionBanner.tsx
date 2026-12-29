import { getCapsuleStatusForViewer } from '@shared/capsule';
import { t } from '@shared/i18n';
import type {
  GomokuState,
  Lang,
  PictionaryState,
  PromptRoundState,
  QuizRoundState,
  RoomMember,
  SillPhotoMeta,
  SillVoiceMeta,
  TimeCapsule,
} from '@shared/protocol';
import { triggerHaptic } from '@web/lib/storage';
import { ArrowRight, Brush, Camera, Disc3, Grid3x3, MailOpen, Sparkles, Zap } from 'lucide-react';

export interface NextActionTarget {
  tab: 'home' | 'play' | 'memories';
  playMode?: 'quiz' | 'single' | 'pictionary' | 'gomoku' | 'free';
  scrollToId?: string;
  openModal?: 'voice' | 'photo';
}

interface NextActionBannerProps {
  lang: Lang;
  selfId: string;
  partner: RoomMember | undefined;
  quizRound: QuizRoundState | null;
  promptRound: PromptRoundState | null;
  pictionary: PictionaryState | null;
  gomoku: GomokuState | null;
  fortuneInvite: boolean;
  timeCapsules?: TimeCapsule[];
  unheardVoice?: SillVoiceMeta | null;
  unseenPhoto?: SillPhotoMeta | null;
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
  fortuneInvite,
  timeCapsules,
  unheardVoice = null,
  unseenPhoto = null,
  onNavigate,
}: NextActionBannerProps) {
  const partnerName = partner?.nickname ?? t(lang, 'TA', 'Partner');

  // Determine the single most relevant live action (Priority ordered, zero clutter!)
  const suggestion = (() => {
    if (fortuneInvite) {
      return {
        icon: Sparkles,
        tone: 'sage',
        text: t(lang, `${partnerName} 喊你一起开今日签`, `${partnerName} invited you to open today’s fortune`),
        cta: t(lang, '去开签', 'View fortune'),
        target: { tab: 'home' as const, scrollToId: 'nook-fortune-section' },
      };
    }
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

    // 3. Gomoku reset request or your turn
    if (gomoku && gomoku.moveCount > 0 && gomoku.winner === 0) {
      if (gomoku.resetProposal && gomoku.resetProposal.byId !== selfId) {
        return {
          icon: Grid3x3,
          tone: 'terracotta' as const,
          text: t(
            lang,
            `${partnerName} 申请重新开一局五子棋，去看看同意吗`,
            `${partnerName} asked to restart Gomoku — agree or keep playing`
          ),
          cta: t(lang, '去看看', 'Review'),
          target: { tab: 'play' as const, playMode: 'gomoku' as const },
        };
      }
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

    // 5. Partner sent a letter or reply awaiting your response
    const pendingLetter = (timeCapsules ?? [])
      .map((cap) => ({ cap, status: getCapsuleStatusForViewer(cap, selfId) }))
      .find(({ status }) => status.waitingForMyReply || status.waitingForMySeal);
    if (pendingLetter) {
      const { status } = pendingLetter;
      if (status.waitingForMyReply) {
        return {
          icon: MailOpen,
          tone: 'terracotta' as const,
          text: status.latestIsReply
            ? t(
                lang,
                `${partnerName} 给你回了一封信，点此拆开读读`,
                `${partnerName} replied to your letter — tap to read`
              )
            : t(
                lang,
                `${partnerName} 寄来一封新信，点此拆开回信`,
                `${partnerName} sent you a letter — tap to read & reply`
              ),
          cta: t(lang, '去回信', 'Reply'),
          target: { tab: 'memories' as const, scrollToId: 'nook-capsule-section' },
        };
      }
      return {
        icon: MailOpen,
        tone: 'terracotta' as const,
        text: t(
          lang,
          `${partnerName} 封好了一封慢递信，等你也塞一封进去`,
          `${partnerName} sealed a time capsule — slip yours inside`
        ),
        cta: t(lang, '去封信', 'Seal'),
        target: { tab: 'memories' as const, scrollToId: 'nook-capsule-section' },
      };
    }

    // 6. Partner left a new Voice Vinyl recording on the sill
    if (unheardVoice) {
      return {
        icon: Disc3,
        tone: 'terracotta' as const,
        text: t(
          lang,
          `${partnerName} 在窗台留声机留了一段 ${unheardVoice.durationSec} 秒语音`,
          `${partnerName} left a ${unheardVoice.durationSec}s voice vinyl on the sill`
        ),
        cta: t(lang, '去听', 'Listen'),
        target: { tab: 'home' as const, openModal: 'voice' as const },
      };
    }

    // 7. Partner pinned a new Outside-Window Polaroid photo on the sill
    if (unseenPhoto) {
      return {
        icon: Camera,
        tone: 'sage' as const,
        text: unseenPhoto.caption
          ? t(
              lang,
              `${partnerName} 摆了张窗外新照片：「${unseenPhoto.caption}」`,
              `${partnerName} pinned a window photo: “${unseenPhoto.caption}”`
            )
          : t(
              lang,
              `${partnerName} 把此刻的窗外摆上了相框，点此看看`,
              `${partnerName} pinned a new Outside View photo on the sill`
            ),
        cta: t(lang, '去看看', 'View'),
        target: { tab: 'home' as const, openModal: 'photo' as const },
      };
    }

    // No pending live action — return null instead of adding idle noise!
    return null;
  })();

  if (!suggestion) return null;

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

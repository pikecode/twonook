import { useEffect, useRef, useMemo, useState } from 'react';
import { t } from '@shared/i18n';
import type {
  AvatarId,
  FestiveThemeId,
  Lang,
  QuizHistoryItem,
  QuizRoundState,
  RelationshipVibe,
  RoomMember,
} from '@shared/protocol';
import {
  availableQuizPacks,
  eligibleQuizPacksForVibe,
  getQuizVerdict,
  isQuizPackEligibleForVibe,
  RANDOM_QUIZ_PACK_ID,
  resolveQuizPack,
  type QuizPack,
} from '@shared/quizzes';
import { type ExportedPolaroid, generateQuizReportPolaroid } from '@web/lib/polaroidExport';
import { triggerHaptic } from '@web/lib/storage';
import {
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Copy,
  Download,
  History,
  MessageCircleHeart,
  QrCode,
  RefreshCw,
  Share2,
  Shuffle,
  Sparkles,
  Zap,
} from 'lucide-react';
import { AvatarIcon } from './AvatarIcon';

interface SyncQuizPanelProps {
  lang: Lang;
  season: FestiveThemeId;
  roomId: string;
  roomVibe?: RelationshipVibe;
  quizRound: QuizRoundState | null;
  quizHistory: QuizHistoryItem[];
  seenQuizQuestionIds: string[];
  members: RoomMember[];
  selfId: string;
  onStartQuiz: (quizId: string) => void;
  onSubmitQuiz: (roundId: string, picks: string[]) => void;
  onOpenPolaroid: (polaroid: ExportedPolaroid) => void;
  onInvitePartner: (initialTab?: 'text' | 'card') => void;
  onDrawFollowupPrompt?: () => void;
}

function getRecommendedQuizPackId(vibe?: RelationshipVibe): string {
  if (vibe === 'icebreaker') return 'icebreaker_quiz';
  if (vibe === 'family') return 'family_sync';
  if (vibe === 'besties') return 'bestie_quiz';
  if (vibe === 'couple') return 'heart_quiz';
  if (vibe === 'study') return 'lifestyle_quiz';
  return 'lifestyle_quiz';
}

export function SyncQuizPanel({
  lang,
  season,
  roomId,
  roomVibe,
  quizRound,
  quizHistory,
  seenQuizQuestionIds,
  members,
  selfId,
  onStartQuiz,
  onSubmitQuiz,
  onOpenPolaroid,
  onInvitePartner,
  onDrawFollowupPrompt,
}: SyncQuizPanelProps) {
  const advancing = useRef<number | null>(null);
  const [submitPending, setSubmitPending] = useState(false);
  const [retrySubmit, setRetrySubmit] = useState(false);
  const [stepIdx, setStepIdx] = useState(0);
  const [localPicks, setLocalPicks] = useState<string[]>([]);
  const [copiedCall, setCopiedCall] = useState(false);
  const [copiedBridge, setCopiedBridge] = useState(false);
  const [viewingHistoryId, setViewingHistoryId] = useState<string | null>(null);
  const [showArchiveList, setShowArchiveList] = useState(false);
  const [showPackDrawer, setShowPackDrawer] = useState(false);
  const [pendingOverwriteId, setPendingOverwriteId] = useState<string | null>(null);

  const activePack = quizRound ? resolveQuizPack(quizRound.quizId, quizRound.questionIds) : undefined;
  const selfSubmitted = Boolean(quizRound?.submittedIds.includes(selfId));
  const partner = members.find((m) => m.id !== selfId);
  const selfMember = members.find((m) => m.id === selfId);
  const partnerSubmitted = Boolean(partner && quizRound?.submittedIds.includes(partner.id));
  const hasActiveProgress = Boolean(quizRound && !quizRound.revealed && quizRound.submittedIds.length > 0);

  const allPacks = useMemo(() => availableQuizPacks(season), [season]);
  const eligiblePacks = useMemo(() => eligibleQuizPacksForVibe(season, roomVibe), [season, roomVibe]);
  // Order drawer packs with vibe-relevant packs first, keeping other vibes reachable at the end
  const packs = useMemo(() => {
    const primary = allPacks.filter((p) => isQuizPackEligibleForVibe(p.id, roomVibe));
    const secondary = allPacks.filter((p) => !isQuizPackEligibleForVibe(p.id, roomVibe));
    return [...primary, ...secondary];
  }, [allPacks, roomVibe]);
  const seenSet = useMemo(() => new Set(seenQuizQuestionIds), [seenQuizQuestionIds]);
  const pool = useMemo(() => eligiblePacks.flatMap((p) => p.questions), [eligiblePacks]);
  const totalQuestionPool = pool.length;
  const unseenCount = useMemo(
    () => pool.filter((q) => !seenSet.has(q.id)).length,
    [pool, seenSet]
  );

  // Latest completed history report per themed packId
  const latestByPackId = useMemo(() => {
    const map = new Map<string, QuizHistoryItem>();
    for (const h of quizHistory) {
      if (!map.has(h.quizId)) {
        map.set(h.quizId, h);
      }
    }
    return map;
  }, [quizHistory]);

  const isPackExplored = (pack: QuizPack) =>
    latestByPackId.has(pack.id) ||
    (pack.questions.length > 0 && pack.questions.every((q) => seenSet.has(q.id)));

  const completedEligibleCount = useMemo(
    () => eligiblePacks.filter((p) => isPackExplored(p)).length,
    [eligiblePacks, latestByPackId, seenSet]
  );

  const recommendedPack = useMemo(() => {
    const preferredId =
      season === 'newyear' && roomVibe === 'justus'
        ? 'newyear_quiz'
        : getRecommendedQuizPackId(roomVibe);
    const preferred = eligiblePacks.find((p) => p.id === preferredId && !isPackExplored(p));
    if (preferred) return preferred;
    const anyUnplayed = eligiblePacks.find((p) => !isPackExplored(p));
    return anyUnplayed ?? null;
  }, [roomVibe, eligiblePacks, latestByPackId, seenSet, season]);

  const viewingHistoryIndex = useMemo(
    () => (viewingHistoryId ? quizHistory.findIndex((h) => h.roundId === viewingHistoryId) : -1),
    [viewingHistoryId, quizHistory]
  );

  const viewingHistory = viewingHistoryIndex >= 0 ? quizHistory[viewingHistoryIndex] ?? null : null;

  useEffect(() => {
    setStepIdx(0);
    setLocalPicks([]);
    setViewingHistoryId(null);
    setPendingOverwriteId(null);
    setSubmitPending(false);
    setRetrySubmit(false);
    return () => {
      if (advancing.current !== null) window.clearTimeout(advancing.current);
      advancing.current = null;
    };
  }, [quizRound?.roundId]);

  useEffect(() => {
    if (!submitPending || selfSubmitted) return;
    const timer = window.setTimeout(() => {
      setSubmitPending(false);
      setRetrySubmit(true);
    }, 5000);
    return () => window.clearTimeout(timer);
  }, [submitPending, selfSubmitted]);

  const requestStartPack = (packId: string) => {
    if (hasActiveProgress && pendingOverwriteId !== packId) {
      setPendingOverwriteId(packId);
      window.setTimeout(() => {
        setPendingOverwriteId((cur) => (cur === packId ? null : cur));
      }, 3600);
      return;
    }
    setPendingOverwriteId(null);
    setViewingHistoryId(null);
    triggerHaptic(12);
    onStartQuiz(packId);
  };

  const handleLaunchNextUnplayed = () => {
    const unplayed = eligiblePacks.find(
      (p) => !isPackExplored(p) && p.id !== quizRound?.quizId
    );
    if (unplayed) {
      requestStartPack(unplayed.id);
    } else {
      requestStartPack(RANDOM_QUIZ_PACK_ID);
    }
  };

  const handlePickOption = (optionId: string) => {
    if (!quizRound || !activePack || selfSubmitted || advancing.current !== null || submitPending) return;
    triggerHaptic(10);
    const next = [...localPicks];
    next[stepIdx] = optionId;
    setLocalPicks(next);

    if (stepIdx < activePack.questions.length - 1) {
      advancing.current = window.setTimeout(() => {
        advancing.current = null;
        setStepIdx(stepIdx + 1);
      }, 150);
    } else {
      const missing = activePack.questions.findIndex((question, i) => !question.options.some(o => o.id === next[i]));
      if (missing >= 0) {
        setStepIdx(missing);
        return;
      }
      setRetrySubmit(false);
      setSubmitPending(true);
      onSubmitQuiz(quizRound.roundId, next);
    }
  };

  const handleCopySuspenseCall = async () => {
    if (!activePack) return;
    const url = `${window.location.origin}/r/${roomId}`;
    const packName = lang === 'zh' ? activePack.titleZh : activePack.titleEn;
    const isIcebreaker = roomVibe === 'icebreaker' || activePack.id === 'icebreaker_quiz';
    const text =
      lang === 'zh'
        ? isIcebreaker
          ? `刚答完 5 道初见破冰题，你点开花 30 秒选完，就能立刻看咱俩合拍度 + 我选了啥（免注册免下载）→ ${url}`
          : `我刚做完「${packName}」，30 秒就能点完！快进来对碰一下咱俩有多同频 → ${url}`
        : isIcebreaker
        ? `I just locked in 5 icebreaker answers — tap in (no signup!) and pick yours in 30s to unlock our match report → ${url}`
        : `I just finished "${packName}" (takes 30s)! Jump in to see how synced we are → ${url}`;
    try {
      await navigator.clipboard.writeText(text);
      triggerHaptic(12);
      setCopiedCall(true);
      window.setTimeout(() => setCopiedCall(false), 2200);
    } catch {
      onInvitePartner('text');
    }
  };

  const exportReportFor = (
    packId: string,
    questionIds: string[] | undefined,
    answers: Record<string, string[]>,
    memberAInfo: { id: string; nickname: string; avatar: AvatarId },
    memberBInfo: { id: string; nickname: string; avatar: AvatarId }
  ) => {
    const pack = resolveQuizPack(packId, questionIds);
    if (!pack) return;
    const picksA = answers[memberAInfo.id] ?? [];
    const picksB = answers[memberBInfo.id] ?? [];
    let matchCount = 0;
    const items = pack.questions.map((q, idx) => {
      const optA = q.options.find((o) => o.id === picksA[idx]);
      const optB = q.options.find((o) => o.id === picksB[idx]);
      const matched = Boolean(picksA[idx] && picksA[idx] === picksB[idx]);
      if (matched) matchCount++;
      return {
        question: lang === 'zh' ? q.zh : q.en,
        pickA: optA ? (lang === 'zh' ? optA.zh : optA.en) : '—',
        pickB: optB ? (lang === 'zh' ? optB.zh : optB.en) : '—',
        matched,
      };
    });
    const verdict = getQuizVerdict(lang, matchCount, pack.questions.length);
    const polaroid = generateQuizReportPolaroid({
      lang,
      quizTitle: lang === 'zh' ? pack.titleZh : pack.titleEn,
      quizEmoji: pack.emoji,
      matchBadge: verdict.badge,
      verdictTitle: verdict.title,
      verdictSubtitle: verdict.subtitle,
      memberA: { nickname: memberAInfo.nickname, avatar: memberAInfo.avatar },
      memberB: { nickname: memberBInfo.nickname, avatar: memberBInfo.avatar },
      items,
    });
    if (polaroid) onOpenPolaroid(polaroid);
  };

  const renderReportCard = (
    packId: string,
    questionIds: string[] | undefined,
    answers: Record<string, string[]>,
    memberAInfo: { id: string; nickname: string; avatar: AvatarId } | undefined,
    memberBInfo: { id: string; nickname: string; avatar: AvatarId } | undefined,
    isHistorical: boolean,
    revealedAt?: number | null
  ) => {
    const pack = resolveQuizPack(packId, questionIds);
    if (!pack) return null;
    const picksA = (memberAInfo && answers[memberAInfo.id]) || [];
    const picksB = (memberBInfo && answers[memberBInfo.id]) || [];
    let matchCount = 0;
    pack.questions.forEach((_, idx) => {
      if (picksA[idx] && picksA[idx] === picksB[idx]) matchCount++;
    });
    const verdict = getQuizVerdict(lang, matchCount, pack.questions.length);

    return (
      <section className="nook-card rounded-[20px] p-4 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <span
            className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1 rounded-full"
            style={{ backgroundColor: 'var(--terracotta-soft)', color: 'var(--terracotta)' }}
          >
            <span>{pack.emoji}</span>
            <span>{t(lang, pack.titleZh, pack.titleEn)}</span>
          </span>
          {isHistorical ? (
            <div className="flex items-center gap-1.5 flex-wrap">
              {revealedAt && (
                <span className="text-[11px]" style={{ color: 'var(--ink-faint)' }}>
                  {new Date(revealedAt).toLocaleDateString(lang === 'zh' ? 'zh-CN' : 'en-US', {
                    month: 'short',
                    day: 'numeric',
                  })}
                </span>
              )}
              {quizHistory.length > 1 && viewingHistoryIndex >= 0 && (
                <div className="inline-flex items-center gap-1">
                  <button
                    type="button"
                    disabled={viewingHistoryIndex <= 0}
                    onClick={() => {
                      const prev = quizHistory[viewingHistoryIndex - 1];
                      if (prev) setViewingHistoryId(prev.roundId);
                    }}
                    className="w-7 h-7 rounded-full inline-flex items-center justify-center cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
                    style={{ backgroundColor: 'var(--bg-muted)', color: 'var(--ink-soft)' }}
                    aria-label={t(lang, '上一份战报', 'Newer report')}
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                  <span className="text-[11px] font-semibold tabular-nums px-1" style={{ color: 'var(--ink-soft)' }}>
                    {viewingHistoryIndex + 1}/{quizHistory.length}
                  </span>
                  <button
                    type="button"
                    disabled={viewingHistoryIndex >= quizHistory.length - 1}
                    onClick={() => {
                      const next = quizHistory[viewingHistoryIndex + 1];
                      if (next) setViewingHistoryId(next.roundId);
                    }}
                    className="w-7 h-7 rounded-full inline-flex items-center justify-center cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
                    style={{ backgroundColor: 'var(--bg-muted)', color: 'var(--ink-soft)' }}
                    aria-label={t(lang, '下一份战报', 'Older report')}
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
              <button
                type="button"
                onClick={() => setViewingHistoryId(null)}
                className="text-xs font-semibold px-2.5 py-1 rounded-full cursor-pointer"
                style={{ backgroundColor: 'var(--sage-soft)', color: 'var(--sage)' }}
              >
                {t(lang, '返回当前测验', 'Back to Live')}
              </button>
            </div>
          ) : (
            quizHistory.length > 1 && (
              <button
                type="button"
                onClick={() => {
                  const other = quizHistory.find((h) => h.roundId !== quizRound?.roundId) ?? quizHistory[0];
                  if (other) setViewingHistoryId(other.roundId);
                }}
                className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full cursor-pointer"
                style={{ backgroundColor: 'var(--bg-muted)', color: 'var(--ink-soft)' }}
              >
                <History className="w-3.5 h-3.5" style={{ color: 'var(--sage)' }} />
                {t(lang, `往期战报 (${quizHistory.length})`, `History (${quizHistory.length})`)}
              </button>
            )
          )}
        </div>

        <div
          className="rounded-2xl p-4 text-center space-y-1.5"
          style={{ backgroundColor: 'var(--sage-soft)', border: '1px solid var(--sage)' }}
        >
          <div
            className="font-serif-editorial text-3xl font-bold tabular-nums"
            style={{ color: 'var(--terracotta)' }}
          >
            {verdict.badge}
          </div>
          <div className="font-serif-editorial text-xl font-semibold">{verdict.title}</div>
          <p className="text-xs leading-relaxed" style={{ color: 'var(--ink-soft)' }}>
            {verdict.subtitle}
          </p>
        </div>

        {/* Anti-Awkward Conversation Bridge: Auto-generates a natural follow-up hook from the quiz answers! */}
        {(() => {
          if (!memberAInfo || !memberBInfo) return null;
          const otherInfo = memberAInfo.id === selfId ? memberBInfo : memberAInfo;
          const otherPicks = memberAInfo.id === selfId ? picksB : picksA;
          const myPicks = memberAInfo.id === selfId ? picksA : picksB;

          const diffIdx = pack.questions.findIndex(
            (_, i) => myPicks[i] && otherPicks[i] && myPicks[i] !== otherPicks[i]
          );
          const matchIdx = pack.questions.findIndex(
            (_, i) => myPicks[i] && otherPicks[i] && myPicks[i] === otherPicks[i]
          );
          const focusIdx = diffIdx >= 0 ? diffIdx : matchIdx;
          if (focusIdx < 0) return null;
          const focusQ = pack.questions[focusIdx];
          const myOpt = focusQ.options.find((o) => o.id === myPicks[focusIdx]);
          const theirOpt = focusQ.options.find((o) => o.id === otherPicks[focusIdx]);
          if (!theirOpt) return null;

          const myChoiceText = myOpt ? t(lang, myOpt.zh, myOpt.en) : '';
          const theirChoiceText = t(lang, theirOpt.zh, theirOpt.en);
          const focusQText = t(lang, focusQ.zh, focusQ.en);
          const bridgePrompt =
            diffIdx >= 0
              ? t(
                  lang,
                  `第 ${focusIdx + 1} 题最有意思的分歧：你选了「${myChoiceText}」，${otherInfo.nickname} 选了「${theirChoiceText}」。`,
                  `Fun contrast on Q${focusIdx + 1}: you picked “${myChoiceText}”, ${otherInfo.nickname} picked “${theirChoiceText}”.`
                )
              : t(
                  lang,
                  `第 ${focusIdx + 1} 题神同步：你们都选了「${theirChoiceText}」，正好聊聊背后的小故事！`,
                  `Instant match on Q${focusIdx + 1}: you both picked “${theirChoiceText}” — swap the story behind it!`
                );
          const clipboardLine =
            diffIdx >= 0
              ? lang === 'zh'
                ? `刚测完发现咱俩第 ${focusIdx + 1} 题（${focusQText}）选得不一样哈哈，很好奇你为什么选了「${theirChoiceText}」呀？`
                : `Just saw we picked differently on Q${focusIdx + 1} — curious what made you choose "${theirChoiceText}"?`
              : lang === 'zh'
              ? `太巧了咱俩居然都选了「${theirChoiceText}」！你平时也是这样吗？`
              : `No way we both picked "${theirChoiceText}"! Tell me your story behind that one!`;

          return (
            <div
              className="rounded-2xl p-3.5 space-y-2.5"
              style={{
                backgroundColor: 'var(--amber-soft)',
                border: '1px solid var(--border-warm)',
              }}
            >
              <div className="flex items-start gap-2">
                <MessageCircleHeart className="w-4 h-4 shrink-0 mt-0.5" style={{ color: 'var(--terracotta)' }} />
                <div className="space-y-0.5 min-w-0">
                  <div className="text-xs font-semibold truncate" style={{ color: 'var(--ink)' }}>
                    {t(lang, `顺着聊 · ${focusQText}`, `Spark · ${focusQText}`)}
                  </div>
                  <p className="text-xs leading-relaxed" style={{ color: 'var(--ink-soft)' }}>
                    {bridgePrompt}
                  </p>
                </div>
              </div>
              <div className={onDrawFollowupPrompt ? 'grid grid-cols-2 gap-2' : 'flex'}>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(clipboardLine);
                      triggerHaptic(10);
                      setCopiedBridge(true);
                      window.setTimeout(() => setCopiedBridge(false), 2200);
                    } catch {
                      // ignore
                    }
                  }}
                  className="w-full min-h-[38px] px-2.5 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap"
                  style={{
                    backgroundColor: copiedBridge ? 'var(--sage-fill)' : 'var(--bg-card)',
                    color: copiedBridge ? 'var(--on-sage)' : 'var(--ink)',
                    border: '1px solid var(--border-warm)',
                  }}
                >
                  {copiedBridge ? <Check className="w-3.5 h-3.5 shrink-0" /> : <Copy className="w-3.5 h-3.5 shrink-0" />}
                  <span>
                    {copiedBridge
                      ? t(lang, '已复制 · 去发给 TA', 'Copied · Paste')
                      : t(lang, '复制追问发给 TA', 'Copy follow-up')}
                  </span>
                </button>
                {onDrawFollowupPrompt && (
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic(10);
                      onDrawFollowupPrompt();
                    }}
                    className="w-full min-h-[38px] px-2.5 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap"
                    style={{ backgroundColor: 'var(--terracotta-soft)', color: 'var(--terracotta)' }}
                  >
                    <Sparkles className="w-3.5 h-3.5 shrink-0" />
                    <span>{t(lang, '抽 1 张深度盲盒 →', 'Draw deeper Q →')}</span>
                  </button>
                )}
              </div>
            </div>
          );
        })()}

        <div className="space-y-2">
          {pack.questions.map((q, idx) => {
            const optA = q.options.find((o) => o.id === picksA[idx]);
            const optB = q.options.find((o) => o.id === picksB[idx]);
            const matched = Boolean(picksA[idx] && picksA[idx] === picksB[idx]);
            return (
              <div
                key={q.id}
                className="rounded-2xl p-3 space-y-2"
                style={{
                  backgroundColor: matched ? 'var(--sage-soft)' : 'var(--bg-muted)',
                  border: `1px solid ${matched ? 'var(--sage)' : 'var(--border-warm)'}`,
                }}
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="text-xs font-semibold leading-snug">
                    {idx + 1}. {t(lang, q.zh, q.en)}
                  </p>
                  <span
                    className="text-[11px] font-semibold px-2 py-0.5 rounded-full shrink-0"
                    style={{
                      backgroundColor: matched ? 'var(--sage-fill)' : 'var(--bg-card)',
                      color: matched ? 'var(--on-sage)' : 'var(--ink-soft)',
                    }}
                  >
                    {matched ? t(lang, '✨ 同频', '✨ Match') : t(lang, '各有想法', 'Different')}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { m: memberAInfo, opt: optA, accent: 'var(--sage)' },
                    { m: memberBInfo, opt: optB, accent: 'var(--terracotta)' },
                  ].map(({ m, opt, accent }, mi) => (
                    <div
                      key={mi}
                      className="rounded-xl px-2.5 py-2 space-y-1"
                      style={{ backgroundColor: 'var(--bg-card)' }}
                    >
                      <div className="flex items-center gap-1.5">
                        {m && <AvatarIcon avatar={m.avatar} size={18} />}
                        <span className="text-[11px] font-semibold truncate" style={{ color: accent }}>
                          {m?.nickname ?? '—'}
                        </span>
                      </div>
                      <p className="text-xs leading-snug" style={{ color: 'var(--ink)' }}>
                        {opt ? t(lang, opt.zh, opt.en) : '—'}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
          {memberAInfo && memberBInfo && (
            <button
              type="button"
              onClick={() =>
                exportReportFor(packId, questionIds, answers, memberAInfo, memberBInfo)
              }
              className="min-h-[44px] px-4 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              style={{ backgroundColor: 'var(--terracotta-fill)', color: 'var(--on-terracotta)' }}
            >
              <Download className="w-3.5 h-3.5" />
              {t(lang, '生成 3:4 默契战报拍立得', 'Save 3:4 Sync Polaroid')}
            </button>
          )}
          <button
            type="button"
            onClick={handleLaunchNextUnplayed}
            className="min-h-[44px] px-4 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            style={{ backgroundColor: 'var(--sage-fill)', color: 'var(--on-sage)' }}
          >
            <Shuffle className="w-3.5 h-3.5" />
            {completedEligibleCount < eligiblePacks.length
              ? t(lang, '测下一套全新主题', 'Play Next Unplayed Pack')
              : unseenCount > 0
              ? t(lang, `随机盲抽 5 道新题（剩 ${unseenCount} 题）`, `Draw 5 Unseen Qs (${unseenCount} left)`)
              : t(lang, '智能轮换重温 5 题', 'Shuffle 5 Fresh Picks')}
          </button>
        </div>

        {/* Intentional secondary retake option ONLY inside historical review */}
        {isHistorical && packs.some((p) => p.id === packId) && (
          <div className="text-center pt-1">
            <button
              type="button"
              onClick={() => requestStartPack(packId)}
              className="inline-flex items-center gap-1 text-[11px] font-medium cursor-pointer underline underline-offset-2"
              style={{ color: 'var(--ink-faint)' }}
            >
              <RefreshCw className="w-3 h-3" />
              {pendingOverwriteId === packId
                ? t(lang, '再次点击确认覆盖进行中的测验并重测这一套', 'Tap again to replace current round & retake')
                : t(lang, '想换个心情？重新再测一次这套题', 'Want to retake this pack fresh?')}
            </button>
          </div>
        )}
      </section>
    );
  };

  return (
    <div className="space-y-4">
      {/* Viewing an Archived Historical Report */}
      {viewingHistory
        ? (() => {
            const ids = Object.keys(viewingHistory.memberSnapshots);
            const idA = ids.includes(selfId) ? selfId : ids[0];
            const idB = ids.find((id) => id !== idA);
            const mA = idA
              ? { id: idA, ...viewingHistory.memberSnapshots[idA] }
              : selfMember
              ? { id: selfMember.id, nickname: selfMember.nickname, avatar: selfMember.avatar }
              : undefined;
            const mB = idB
              ? { id: idB, ...viewingHistory.memberSnapshots[idB] }
              : partner
              ? { id: partner.id, nickname: partner.nickname, avatar: partner.avatar }
              : undefined;
            return renderReportCard(
              viewingHistory.quizId,
              viewingHistory.questionIds,
              viewingHistory.answers,
              mA,
              mB,
              true,
              viewingHistory.revealedAt
            );
          })()
        : quizRound && activePack ? (
            quizRound.revealed ? (
              renderReportCard(
                quizRound.quizId,
                quizRound.questionIds,
                quizRound.answers,
                selfMember
                  ? { id: selfMember.id, nickname: selfMember.nickname, avatar: selfMember.avatar }
                  : members[0],
                partner
                  ? { id: partner.id, nickname: partner.nickname, avatar: partner.avatar }
                  : members[1],
                false,
                quizRound.revealedAt
              )
            ) : (
              <section className="nook-card rounded-[20px] p-4 sm:p-6 space-y-4">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span
                    className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1 rounded-full"
                    style={{ backgroundColor: 'var(--terracotta-soft)', color: 'var(--terracotta)' }}
                  >
                    <span>{activePack.emoji}</span>
                    <span>{t(lang, activePack.titleZh, activePack.titleEn)}</span>
                  </span>
                  <div className="flex items-center gap-2">
                    {quizHistory.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          triggerHaptic(8);
                          setViewingHistoryId(quizHistory[0].roundId);
                        }}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-full cursor-pointer"
                        style={{ backgroundColor: 'var(--sage-soft)', color: 'var(--sage)' }}
                      >
                        <History className="w-3 h-3" />
                        {t(lang, `往期 (${quizHistory.length})`, `History (${quizHistory.length})`)}
                      </button>
                    )}
                    <span className="text-xs font-medium tabular-nums" style={{ color: 'var(--ink-soft)' }}>
                      {selfSubmitted
                        ? t(lang, '5/5 已交卷', '5/5 Done')
                        : `${stepIdx + 1} / ${activePack.questions.length}`}
                    </span>
                  </div>
                </div>

                {selfSubmitted ? (
                  <div className="py-3 text-center space-y-3.5">
                    <div
                      className="w-12 h-12 rounded-2xl mx-auto flex items-center justify-center"
                      style={{ backgroundColor: 'var(--sage-soft)', color: 'var(--sage)' }}
                    >
                      <Sparkles className="w-5 h-5" />
                    </div>
                    <div className="space-y-1">
                      <h3 className="font-serif-editorial text-lg font-semibold">
                        {t(lang, '你的 5 道题已封存好啦！', 'All 5 picks locked in!')}
                      </h3>
                      <p className="text-xs leading-relaxed" style={{ color: 'var(--ink-soft)' }}>
                        {partner
                          ? t(
                              lang,
                              `等「${partner.nickname}」花 20 秒点完这 5 题，马上同屏揭晓你们的合拍战报`,
                              `Once ${partner.nickname} taps through these 5 picks, your match report unlocks live`
                            )
                          : t(
                              lang,
                              '现在发给 TA，对方哪怕晚点打开也能 20 秒当场揭晓合拍度，不需要同时在线',
                              'Send it now — they can unlock your match report in 20s anytime, even asynchronously'
                            )}
                      </p>
                    </div>
                    <div className="space-y-2">
                      <button
                        type="button"
                        onClick={handleCopySuspenseCall}
                        className="w-full min-h-[44px] px-4 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                        style={{ backgroundColor: 'var(--terracotta-fill)', color: 'var(--on-terracotta)' }}
                      >
                        {copiedCall ? <Check className="w-3.5 h-3.5" /> : <Share2 className="w-3.5 h-3.5" />}
                        {copiedCall
                          ? t(lang, '悬念邀请已复制 ✓ 去粘贴发给 TA', 'Invite copied ✓ Paste in chat')
                          : partner
                          ? t(lang, '复制一句话，喊 TA 20 秒来对答案', 'Copy 1-tap nudge to bring them in')
                          : t(lang, '复制悬念邀请发给 TA', 'Copy suspense invite link')}
                      </button>
                      {!partner && (
                        <button
                          type="button"
                          onClick={() => {
                            triggerHaptic(10);
                            onInvitePartner('card');
                          }}
                          className="w-full min-h-[40px] px-4 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                          style={{
                            backgroundColor: 'var(--sage-soft)',
                            color: 'var(--sage)',
                          }}
                        >
                          <QrCode className="w-3.5 h-3.5 shrink-0" />
                          <span>
                            {t(
                              lang,
                              '生成破冰二维码图（交友软件可直接发图）',
                              'Generate Quiz QR Card (great for dating apps)'
                            )}
                          </span>
                        </button>
                      )}
                    </div>
                  </div>
                ) : (
                  (() => {
                    const q = activePack.questions[stepIdx];
                    if (!q) return null;
                    return (
                      <div className="space-y-4">
                        <div className="grid grid-cols-5 gap-1.5">
                          {activePack.questions.map((_, i) => (
                            <div
                              key={i}
                              className="h-1.5 rounded-full transition-all"
                              style={{
                                backgroundColor:
                                  i <= stepIdx ? 'var(--terracotta-fill)' : 'var(--bg-muted)',
                              }}
                            />
                          ))}
                        </div>

                        {partnerSubmitted && (
                          <div
                            className="rounded-xl px-3 py-2 text-xs font-medium flex items-center gap-1.5"
                            style={{ backgroundColor: 'var(--terracotta-soft)', color: 'var(--terracotta)' }}
                          >
                            <Zap className="w-3.5 h-3.5 shrink-0" />
                            <span>
                              {t(
                                lang,
                                `${partner?.nickname ?? '对方'} 已经答完 5 题啦，点完你这 5 题立刻出战报！`,
                                `${partner?.nickname ?? 'Partner'} already finished — tap yours to unlock the report!`
                              )}
                            </span>
                          </div>
                        )}

                        <h3 className="font-serif-editorial text-xl sm:text-2xl font-semibold leading-snug">
                          {t(lang, q.zh, q.en)}
                        </h3>

                        <div className="space-y-2">
                          {q.options.map((opt) => {
                            const picked = localPicks[stepIdx] === opt.id;
                            return (
                              <button
                                key={opt.id}
                                type="button"
                                disabled={submitPending}
                                onClick={() => handlePickOption(opt.id)}
                                className="w-full min-h-[50px] px-4 py-3 rounded-2xl text-left text-sm font-medium transition-all cursor-pointer active:scale-[0.98]"
                                style={{
                                  backgroundColor: picked ? 'var(--sage-soft)' : 'var(--bg-muted)',
                                  color: picked ? 'var(--sage)' : 'var(--ink)',
                                  border: `1.5px solid ${picked ? 'var(--sage)' : 'var(--border-warm)'}`,
                                }}
                              >
                                {t(lang, opt.zh, opt.en)}
                              </button>
                            );
                          })}
                        </div>

                        {submitPending && <p role="status">{t(lang, '正在封存答案…', 'Saving your choices…')}</p>}
                        {retrySubmit && <p role="alert">{t(lang, '未确认保存，请再点一次选项。', 'Not confirmed. Tap your choice again.')}</p>}
                        {stepIdx > 0 && (
                          <button
                            type="button"
                            disabled={submitPending}
                            onClick={() => advancing.current === null && setStepIdx((i) => Math.max(0, i - 1))}
                            className="inline-flex items-center gap-1 text-xs font-medium cursor-pointer"
                            style={{ color: 'var(--ink-soft)' }}
                          >
                            <ChevronLeft className="w-3.5 h-3.5" />
                            {t(lang, '上一题', 'Previous')}
                          </button>
                        )}
                      </div>
                    );
                  })()
                )}
              </section>
            )
          ) : (
            /* Zero-friction 1-Tap Recommended Quick Start Hero when no active quiz yet */
            <section
              className="nook-card rounded-[22px] p-4 sm:p-5 space-y-3"
              style={{
                border: '1.5px solid var(--terracotta)',
                backgroundColor: 'var(--bg-card)',
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-full"
                  style={{ backgroundColor: 'var(--terracotta-soft)', color: 'var(--terracotta)' }}
                >
                  <Sparkles className="w-3 h-3" />
                  {t(lang, '为你推荐 · 30 秒免打字盲选', 'Picked for you · 30s zero-typing')}
                </span>
                <span className="text-[11px]" style={{ color: 'var(--ink-faint)' }}>
                  {t(lang, '5 题秒出战报', '5 Qs → Report')}
                </span>
              </div>

              <div className="space-y-1">
                <h2 className="font-serif-editorial text-lg sm:text-xl font-semibold">
                  {recommendedPack
                    ? `${recommendedPack.emoji} ${t(lang, recommendedPack.titleZh, recommendedPack.titleEn)}`
                    : t(lang, '✨ 当前氛围的全部 5 连测都探索完啦', '✨ All themed packs for this vibe explored')}
                </h2>
                <p className="text-xs leading-relaxed" style={{ color: 'var(--ink-soft)' }}>
                  {recommendedPack
                    ? t(lang, recommendedPack.subtitleZh, recommendedPack.subtitleEn)
                    : t(
                        lang,
                        '不再反复推初见破冰老题啦！可以点下方智能轮换重温（自动避开最近刚答过的题），或去「单题翻牌」自己出专属梗题。',
                        'No more repeating old icebreakers! Shuffle a cooldown-protected mix below, or write your own custom prompt.'
                      )}
                </p>
              </div>

              <div className="flex items-center gap-2 pt-0.5">
                {recommendedPack ? (
                  <>
                    <button
                      type="button"
                      onClick={() => requestStartPack(recommendedPack.id)}
                      className="flex-1 min-h-[46px] px-4 rounded-2xl text-sm font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-transform active:scale-[0.98]"
                      style={{ backgroundColor: 'var(--terracotta-fill)', color: 'var(--on-terracotta)' }}
                    >
                      <Zap className="w-4 h-4" />
                      <span>{t(lang, '马上开始第 1 题 →', 'Start Q1 Now →')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => requestStartPack(RANDOM_QUIZ_PACK_ID)}
                      className="min-h-[46px] px-3.5 rounded-2xl text-xs font-semibold inline-flex items-center justify-center gap-1 cursor-pointer shrink-0 transition-transform active:scale-95"
                      style={{
                        backgroundColor: 'var(--sage-soft)',
                        color: 'var(--sage)',
                        border: '1px solid var(--border-warm)',
                      }}
                    >
                      <Shuffle className="w-3.5 h-3.5" />
                      <span>{t(lang, '盲抽', 'Mix')}</span>
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => requestStartPack(RANDOM_QUIZ_PACK_ID)}
                      className="flex-1 min-h-[46px] px-4 rounded-2xl text-sm font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-transform active:scale-[0.98]"
                      style={{ backgroundColor: 'var(--sage-fill)', color: 'var(--on-sage)' }}
                    >
                      <Shuffle className="w-4 h-4" />
                      <span>{t(lang, '🎲 智能轮换盲抽 5 题', '🎲 Shuffle 5 Cooled-Down Qs')}</span>
                    </button>
                    {onDrawFollowupPrompt && (
                      <button
                        type="button"
                        onClick={() => {
                          triggerHaptic(10);
                          onDrawFollowupPrompt();
                        }}
                        className="min-h-[46px] px-3.5 rounded-2xl text-xs font-semibold inline-flex items-center justify-center gap-1 cursor-pointer shrink-0"
                        style={{
                          backgroundColor: 'var(--terracotta-soft)',
                          color: 'var(--terracotta)',
                          border: '1px solid var(--border-warm)',
                        }}
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>{t(lang, '去单题出题', 'Custom Q')}</span>
                      </button>
                    )}
                  </>
                )}
              </div>
            </section>
          )}

      {/* Prominent Saved 5-Round Quiz History Card (Right Below Active Quiz, Above Pack Selector!) */}
      {quizHistory.length > 0 && (
        <section className="nook-card rounded-[20px] p-4 sm:p-5 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="font-serif-editorial text-base font-semibold flex items-center gap-1.5">
                <History className="w-4 h-4" style={{ color: 'var(--sage)' }} />
                {t(
                  lang,
                  `已保存的 5 连测答案与战报（${quizHistory.length} 份）`,
                  `Saved 5-Round Answers & Reports (${quizHistory.length})`
                )}
              </h3>
              <p className="text-xs mt-0.5" style={{ color: 'var(--ink-soft)' }}>
                {t(
                  lang,
                  '保留最近 36 份战报。角落静默 90 天后会清理，喜欢的战报可以存成图片。',
                  'Last 36 reports kept. Save favorites as images before 90 days of inactivity.'
                )}
              </p>
            </div>
          </div>

          <div className="space-y-1.5">
            {(showArchiveList ? quizHistory : quizHistory.slice(0, 3)).map((h) => {
              const p = resolveQuizPack(h.quizId, h.questionIds);
              const isViewing = viewingHistoryId === h.roundId;
              const dateText = new Date(h.revealedAt).toLocaleDateString(
                lang === 'zh' ? 'zh-CN' : 'en-US',
                { month: 'short', day: 'numeric' }
              );
              return (
                <button
                  key={h.roundId}
                  type="button"
                  onClick={() => {
                    triggerHaptic(8);
                    setViewingHistoryId(h.roundId);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="w-full px-3 py-2.5 rounded-2xl flex items-center justify-between gap-2 text-left text-xs cursor-pointer transition-all active:scale-[0.99]"
                  style={{
                    backgroundColor: isViewing ? 'var(--sage-soft)' : 'var(--bg-muted)',
                    border: `1.5px solid ${isViewing ? 'var(--sage)' : 'var(--border-warm)'}`,
                  }}
                >
                  <div className="min-w-0 flex items-center gap-2">
                    <span className="text-base leading-none shrink-0">{p?.emoji ?? '⚡'}</span>
                    <div className="min-w-0">
                      <div className="font-semibold truncate" style={{ color: 'var(--ink)' }}>
                        {p ? t(lang, p.titleZh, p.titleEn) : h.quizId}
                      </div>
                      <div className="text-[11px]" style={{ color: 'var(--ink-faint)' }}>
                        {dateText} · {t(lang, `同频 ${h.matchCount}/${h.totalCount} 题`, `${h.matchCount}/${h.totalCount} matched`)}
                      </div>
                    </div>
                  </div>
                  <span
                    className="shrink-0 text-[11px] font-semibold px-2.5 py-1 rounded-full"
                    style={{
                      backgroundColor: isViewing ? 'var(--sage-fill)' : 'var(--bg-card)',
                      color: isViewing ? 'var(--on-sage)' : 'var(--sage)',
                    }}
                  >
                    {isViewing ? t(lang, '正在回看', 'Viewing') : t(lang, '看 5 题答案 →', 'View 5 Qs →')}
                  </span>
                </button>
              );
            })}
          </div>

          {quizHistory.length > 3 && (
            <button
              type="button"
              onClick={() => setShowArchiveList((v) => !v)}
              className="w-full min-h-[38px] rounded-xl flex items-center justify-center gap-1.5 text-xs font-semibold cursor-pointer"
              style={{ backgroundColor: 'var(--bg-muted)', color: 'var(--ink-soft)' }}
            >
              {showArchiveList ? (
                <>
                  <ChevronUp className="w-3.5 h-3.5" />
                  {t(lang, '收起部分战报', 'Show fewer')}
                </>
              ) : (
                <>
                  <ChevronDown className="w-3.5 h-3.5" />
                  {t(lang, `展开全部 ${quizHistory.length} 份战报`, `Show all ${quizHistory.length} reports`)}
                </>
              )}
            </button>
          )}
        </section>
      )}

      {/* Progressive-Disclosure Pack Drawer (Zero 9-option wall on first view!) */}
      <section className="nook-card rounded-[20px] p-4 sm:p-5 space-y-3">
        <button
          type="button"
          aria-expanded={showPackDrawer}
          onClick={() => setShowPackDrawer((v) => !v)}
          className="w-full flex items-center justify-between gap-2 text-left min-h-[36px] cursor-pointer"
        >
          <div className="min-w-0">
            <h3 className="font-serif-editorial text-base font-semibold flex items-center gap-1.5">
              <Zap className="w-4 h-4 shrink-0" style={{ color: 'var(--terracotta)' }} />
              <span>{t(lang, `切换其他主题题库（${packs.length} 套）`, `Browse all ${packs.length} themed packs`)}</span>
            </h3>
            <p className="text-xs mt-0.5" style={{ color: 'var(--ink-soft)' }}>
              {t(
                lang,
                `已探索 ${totalQuestionPool - unseenCount}/${totalQuestionPool} 题 · 已测题包可直接回顾战报`,
                `${totalQuestionPool - unseenCount}/${totalQuestionPool} Qs explored · Tap completed packs to review`
              )}
            </p>
          </div>
          <span
            className="w-9 h-9 rounded-full flex items-center justify-center shrink-0"
            style={{ backgroundColor: 'var(--bg-muted)', color: 'var(--ink-soft)' }}
          >
            {showPackDrawer ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </span>
        </button>

        {showPackDrawer && (
          <div className="space-y-3 pt-1">
            {/* Random Unseen 5-Question Draw (only shown when quick-start hero is not already showing it!) */}
            {Boolean(quizRound || viewingHistoryId) && (
              <button
                type="button"
                onClick={() => {
                  requestStartPack(RANDOM_QUIZ_PACK_ID);
                  setShowPackDrawer(false);
                }}
                className="w-full min-h-[48px] px-4 py-2.5 rounded-2xl flex items-center justify-between gap-2 text-left cursor-pointer transition-transform active:scale-[0.99]"
                style={{
                  backgroundColor:
                    pendingOverwriteId === RANDOM_QUIZ_PACK_ID
                      ? 'var(--terracotta-fill)'
                      : 'var(--sage-soft)',
                  color:
                    pendingOverwriteId === RANDOM_QUIZ_PACK_ID
                      ? 'var(--on-terracotta)'
                      : 'var(--sage)',
                  border: '1.5px solid var(--sage)',
                }}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <Shuffle className="w-4 h-4 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-xs font-semibold truncate">
                      {pendingOverwriteId === RANDOM_QUIZ_PACK_ID
                        ? t(lang, '当前有人已交卷，再点一次确认换新随机 5 题', 'Tap again to replace active round with 5 fresh Qs')
                        : t(lang, '🎲 随机盲抽 5 道全新题（不重复）', '🎲 Draw 5 Fresh Unseen Questions')}
                    </div>
                    <div className="text-xs opacity-85 truncate">
                      {unseenCount > 0
                        ? t(lang, `题池还剩 ${unseenCount} 道没做过的新题`, `${unseenCount} unseen questions left`)
                        : t(lang, '全部探索完！点此随机混洗再来一局', 'All explored! Tap to shuffle a fresh mix')}
                    </div>
                  </div>
                </div>
                <span
                  className="px-2.5 py-1 rounded-full text-xs font-semibold shrink-0"
                  style={{
                    backgroundColor: 'var(--bg-card)',
                    color: 'var(--sage)',
                  }}
                >
                  {t(lang, '盲抽', 'Mix')}
                </span>
              </button>
            )}

            {/* Themed Packs */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {packs.map((pack) => {
                const isCurrent = quizRound?.quizId === pack.id && !quizRound.revealed;
                const past = latestByPackId.get(pack.id);
                const explored = isPackExplored(pack);
                const isHoliday = pack.id === 'christmas_quiz' || pack.id === 'newyear_quiz';
                const confirmingOverwrite = pendingOverwriteId === pack.id;

                return (
                  <button
                    key={pack.id}
                    type="button"
                    onClick={() => {
                      if (past && !isCurrent) {
                        triggerHaptic(8);
                        setViewingHistoryId(past.roundId);
                        setShowPackDrawer(false);
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                        return;
                      }
                      requestStartPack(pack.id);
                      setShowPackDrawer(false);
                    }}
                    className="p-3 rounded-2xl text-left transition-all cursor-pointer active:scale-[0.98] space-y-1"
                    style={{
                      backgroundColor: confirmingOverwrite
                        ? 'var(--terracotta-fill)'
                        : isCurrent
                        ? 'var(--sage-soft)'
                        : past
                        ? 'var(--bg-card)'
                        : isHoliday
                        ? 'var(--terracotta-soft)'
                        : 'var(--bg-muted)',
                      color: confirmingOverwrite ? 'var(--on-terracotta)' : 'var(--ink)',
                      border: `1.5px solid ${
                        isCurrent
                          ? 'var(--sage)'
                          : past
                          ? 'var(--sage)'
                          : isHoliday
                          ? 'var(--terracotta)'
                          : 'transparent'
                      }`,
                    }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold truncate">
                        {pack.emoji} {t(lang, pack.titleZh, pack.titleEn)}
                      </span>
                      {past ? (
                        <span
                          className="inline-flex items-center gap-0.5 text-[11px] font-semibold px-2 py-0.5 rounded-full shrink-0"
                          style={{
                            backgroundColor: 'var(--sage-soft)',
                            color: 'var(--sage)',
                          }}
                        >
                          <Check className="w-2.5 h-2.5" />
                          {t(lang, `已测 ${past.matchCount}/${past.totalCount}`, `${past.matchCount}/${past.totalCount}`)}
                        </span>
                      ) : explored ? (
                        <span
                          className="inline-flex items-center gap-0.5 text-[11px] font-semibold px-2 py-0.5 rounded-full shrink-0"
                          style={{
                            backgroundColor: 'var(--sage-soft)',
                            color: 'var(--sage)',
                          }}
                        >
                          <Check className="w-2.5 h-2.5" />
                          {t(lang, '已探索', 'Done')}
                        </span>
                      ) : isCurrent ? (
                        <span
                          className="text-[11px] font-semibold px-1.5 py-0.5 rounded-full shrink-0"
                          style={{ backgroundColor: 'var(--terracotta-fill)', color: 'var(--on-terracotta)' }}
                        >
                          {t(lang, '进行中', 'Live')}
                        </span>
                      ) : pack.badgeZh ? (
                        <span
                          className="text-[11px] font-semibold px-1.5 py-0.5 rounded-full shrink-0"
                          style={{
                            backgroundColor: 'var(--bg-card)',
                            color: isHoliday ? 'var(--terracotta)' : 'var(--sage)',
                          }}
                        >
                          {t(lang, pack.badgeZh, pack.badgeEn ?? pack.badgeZh)}
                        </span>
                      ) : null}
                    </div>
                    <p
                      className="text-xs line-clamp-1"
                      style={{ color: confirmingOverwrite ? 'var(--on-terracotta)' : 'var(--ink-soft)' }}
                    >
                      {confirmingOverwrite
                        ? t(lang, '再点一次确认替换当前进行中的测验', 'Tap again to switch & replace active quiz')
                        : past
                        ? t(lang, '轻点回顾战报与拍立得', 'Tap to review saved report & Polaroid')
                        : t(lang, pack.subtitleZh, pack.subtitleEn)}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </section>

      {/* Persistent Saved 5-Q History (Always accessible even after switching to a new pack!) */}
      {quizHistory.length > 0 && (
        <section className="nook-card rounded-[20px] p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h4 className="text-xs font-semibold flex items-center gap-1.5" style={{ color: 'var(--ink)' }}>
              <History className="w-3.5 h-3.5" style={{ color: 'var(--sage)' }} />
              {t(lang, `已保存的 5 连测记录（${quizHistory.length} 份）`, `Saved 5-Q Reports (${quizHistory.length})`)}
            </h4>
            <span className="text-[11px]" style={{ color: 'var(--ink-faint)' }}>
              {t(lang, '点任意一份回看 5 题答案', 'Tap any round to review')}
            </span>
          </div>
          <div className="space-y-1.5">
            {quizHistory.slice(0, 8).map((item) => {
              const pack = resolveQuizPack(item.quizId, item.questionIds);
              const isViewing = viewingHistoryId === item.roundId;
              return (
                <button
                  key={item.roundId}
                  type="button"
                  onClick={() => {
                    triggerHaptic(8);
                    setViewingHistoryId(isViewing ? null : item.roundId);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="w-full min-h-[42px] px-3 py-2 rounded-xl flex items-center justify-between gap-2 text-left text-xs cursor-pointer transition-colors"
                  style={{
                    backgroundColor: isViewing ? 'var(--sage-soft)' : 'var(--bg-muted)',
                    border: `1px solid ${isViewing ? 'var(--sage)' : 'transparent'}`,
                  }}
                >
                  <span className="font-medium truncate">
                    {pack ? `${pack.emoji} ${t(lang, pack.titleZh, pack.titleEn)}` : item.quizId}
                  </span>
                  <span className="flex items-center gap-2 shrink-0">
                    <span className="font-semibold tabular-nums" style={{ color: 'var(--sage)' }}>
                      {item.matchCount}/{item.totalCount}
                    </span>
                    <span className="text-[11px]" style={{ color: 'var(--ink-faint)' }}>
                      {new Date(item.revealedAt).toLocaleDateString(lang === 'zh' ? 'zh-CN' : 'en-US', {
                        month: 'short',
                        day: 'numeric',
                      })}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}

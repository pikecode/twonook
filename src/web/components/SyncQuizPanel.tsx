import { useEffect, useMemo, useState } from 'react';
import { t } from '@shared/i18n';
import type {
  AvatarId,
  Lang,
  QuizHistoryItem,
  QuizRoundState,
  RoomMember,
} from '@shared/protocol';
import {
  getAllQuizQuestions,
  getQuizVerdict,
  QUIZ_PACKS,
  RANDOM_QUIZ_PACK_ID,
  resolveQuizPack,
} from '@shared/quizzes';
import { type ExportedPolaroid, generateQuizReportPolaroid } from '@web/lib/polaroidExport';
import { triggerHaptic } from '@web/lib/storage';
import {
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronUp,
  Download,
  History,
  RefreshCw,
  Share2,
  Shuffle,
  Sparkles,
  Zap,
} from 'lucide-react';
import { AvatarIcon } from './AvatarIcon';

interface SyncQuizPanelProps {
  lang: Lang;
  roomId: string;
  quizRound: QuizRoundState | null;
  quizHistory: QuizHistoryItem[];
  seenQuizQuestionIds: string[];
  members: RoomMember[];
  selfId: string;
  onStartQuiz: (quizId: string) => void;
  onSubmitQuiz: (roundId: string, picks: string[]) => void;
  onOpenPolaroid: (polaroid: ExportedPolaroid) => void;
  onInvitePartner: () => void;
}

export function SyncQuizPanel({
  lang,
  roomId,
  quizRound,
  quizHistory,
  seenQuizQuestionIds,
  members,
  selfId,
  onStartQuiz,
  onSubmitQuiz,
  onOpenPolaroid,
  onInvitePartner,
}: SyncQuizPanelProps) {
  const [stepIdx, setStepIdx] = useState(0);
  const [localPicks, setLocalPicks] = useState<string[]>([]);
  const [copiedCall, setCopiedCall] = useState(false);
  const [viewingHistoryId, setViewingHistoryId] = useState<string | null>(null);
  const [showArchiveList, setShowArchiveList] = useState(false);
  const [pendingOverwriteId, setPendingOverwriteId] = useState<string | null>(null);

  const activePack = quizRound ? resolveQuizPack(quizRound.quizId, quizRound.questionIds) : undefined;
  const selfSubmitted = Boolean(quizRound?.submittedIds.includes(selfId));
  const partner = members.find((m) => m.id !== selfId);
  const selfMember = members.find((m) => m.id === selfId);
  const partnerSubmitted = Boolean(partner && quizRound?.submittedIds.includes(partner.id));
  const hasActiveProgress = Boolean(quizRound && !quizRound.revealed && quizRound.submittedIds.length > 0);

  const totalQuestionPool = useMemo(() => getAllQuizQuestions().length, []);
  const unseenCount = useMemo(() => {
    const seenSet = new Set(seenQuizQuestionIds);
    return getAllQuizQuestions().filter((q) => !seenSet.has(q.id)).length;
  }, [seenQuizQuestionIds]);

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

  const completedThemedCount = useMemo(
    () => QUIZ_PACKS.filter((p) => latestByPackId.has(p.id)).length,
    [latestByPackId]
  );

  const viewingHistory = useMemo(
    () => (viewingHistoryId ? quizHistory.find((h) => h.roundId === viewingHistoryId) ?? null : null),
    [viewingHistoryId, quizHistory]
  );

  useEffect(() => {
    setStepIdx(0);
    setLocalPicks([]);
    setViewingHistoryId(null);
    setPendingOverwriteId(null);
  }, [quizRound?.roundId]);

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
    const unplayed = QUIZ_PACKS.find(
      (p) => !latestByPackId.has(p.id) && p.id !== quizRound?.quizId
    );
    if (unplayed) {
      requestStartPack(unplayed.id);
    } else {
      requestStartPack(RANDOM_QUIZ_PACK_ID);
    }
  };

  const handlePickOption = (optionId: string) => {
    if (!quizRound || !activePack || selfSubmitted) return;
    triggerHaptic(10);
    const next = [...localPicks];
    next[stepIdx] = optionId;
    setLocalPicks(next);

    if (stepIdx < activePack.questions.length - 1) {
      window.setTimeout(() => setStepIdx((i) => Math.min(activePack.questions.length - 1, i + 1)), 150);
    } else {
      onSubmitQuiz(quizRound.roundId, next);
    }
  };

  const handleCopySuspenseCall = async () => {
    if (!activePack) return;
    const url = `${window.location.origin}/r/${roomId}`;
    const packName = lang === 'zh' ? activePack.titleZh : activePack.titleEn;
    const text =
      lang === 'zh'
        ? `我刚做完「${packName}」，30 秒就能点完！快进来对碰一下咱俩有多同频 → ${url}`
        : `I just finished "${packName}" (takes 30s)! Jump in to see how synced we are → ${url}`;
    try {
      await navigator.clipboard.writeText(text);
      triggerHaptic(12);
      setCopiedCall(true);
      window.setTimeout(() => setCopiedCall(false), 2200);
    } catch {
      onInvitePartner();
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
          {isHistorical && (
            <div className="flex items-center gap-2">
              {revealedAt && (
                <span className="text-[11px]" style={{ color: 'var(--ink-faint)' }}>
                  {new Date(revealedAt).toLocaleDateString(lang === 'zh' ? 'zh-CN' : 'en-US', {
                    month: 'short',
                    day: 'numeric',
                  })}
                </span>
              )}
              <button
                type="button"
                onClick={() => setViewingHistoryId(null)}
                className="text-xs font-semibold px-2.5 py-1 rounded-full cursor-pointer"
                style={{ backgroundColor: 'var(--bg-muted)', color: 'var(--ink-soft)' }}
              >
                {t(lang, '返回当前', 'Back')}
              </button>
            </div>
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
                    className="text-[10px] font-semibold px-2 py-0.5 rounded-full shrink-0"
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
            {completedThemedCount < QUIZ_PACKS.length
              ? t(lang, '测下一套全新主题', 'Play Next Unplayed Pack')
              : t(lang, '随机盲抽 5 道新题', 'Draw 5 Fresh Questions')}
          </button>
        </div>

        {/* Intentional secondary retake option ONLY inside historical review */}
        {isHistorical && packId !== RANDOM_QUIZ_PACK_ID && (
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
        : quizRound && activePack && (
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
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1 rounded-full"
                    style={{ backgroundColor: 'var(--terracotta-soft)', color: 'var(--terracotta)' }}
                  >
                    <span>{activePack.emoji}</span>
                    <span>{t(lang, activePack.titleZh, activePack.titleEn)}</span>
                  </span>
                  <span className="text-xs font-medium tabular-nums" style={{ color: 'var(--ink-soft)' }}>
                    {selfSubmitted
                      ? t(lang, '5/5 已交卷', '5/5 Done')
                      : `${stepIdx + 1} / ${activePack.questions.length}`}
                  </span>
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
                        {t(lang, '你的 5 道题已锁好啦！', 'All 5 picks locked in!')}
                      </h3>
                      <p className="text-xs leading-relaxed" style={{ color: 'var(--ink-soft)' }}>
                        {partner
                          ? t(
                              lang,
                              `等「${partner.nickname}」花 30 秒点完这 5 题，马上同屏揭晓你们的默契战报`,
                              `Once ${partner.nickname} taps through these 5 picks, your match report unlocks live`
                            )
                          : t(
                              lang,
                              '把邀请链接发给 TA，对方进来 30 秒答完就能立刻看到你们的默契战报',
                              'Share the link — once they tap through in 30s, your match report flips open'
                            )}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleCopySuspenseCall}
                      className="w-full min-h-[44px] px-4 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      style={{ backgroundColor: 'var(--terracotta-fill)', color: 'var(--on-terracotta)' }}
                    >
                      {copiedCall ? <Check className="w-3.5 h-3.5" /> : <Share2 className="w-3.5 h-3.5" />}
                      {copiedCall
                        ? t(lang, '悬念喊人话术已复制 ✓ 去微信发给 TA', 'Invite copied ✓ Paste in chat')
                        : t(lang, '顺手复制一句话，喊 TA 30 秒来对答案', 'Copy 1-tap nudge to bring them in')}
                    </button>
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

                        {stepIdx > 0 && (
                          <button
                            type="button"
                            onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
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
          )}

      {/* Pack Selector Grid (8 Themed Packs = 40 Questions + Unseen Random Mix!) */}
      <section className="nook-card rounded-[20px] p-4 sm:p-5 space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h3 className="font-serif-editorial text-base font-semibold flex items-center gap-1.5">
              <Zap className="w-4 h-4" style={{ color: 'var(--terracotta)' }} />
              {t(lang, '30 秒默契 5 连测题库', '30s 5-Round Quiz Packs')}
            </h3>
            <p className="text-xs mt-0.5" style={{ color: 'var(--ink-soft)' }}>
              {t(
                lang,
                `共 8 套主题 ${totalQuestionPool} 题 · 已探索 ${totalQuestionPool - unseenCount}/${totalQuestionPool} 题（已测题包直接回顾战报，不重复）`,
                `8 themed packs (${totalQuestionPool} Qs) · ${totalQuestionPool - unseenCount}/${totalQuestionPool} explored`
              )}
            </p>
          </div>
        </div>

        {/* 1-Tap Random Unseen 5-Question Draw */}
        <button
          type="button"
          onClick={() => requestStartPack(RANDOM_QUIZ_PACK_ID)}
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
              <div className="text-[11px] opacity-85 truncate">
                {unseenCount > 0
                  ? t(lang, `题池还剩 ${unseenCount} 道你们没做过的新题`, `${unseenCount} unseen questions left in pool`)
                  : t(lang, '40 题已全部探索完！点此随机混洗再来一局', 'All 40 explored! Tap to shuffle a fresh mix')}
              </div>
            </div>
          </div>
          <span
            className="px-2.5 py-1 rounded-full text-[11px] font-semibold shrink-0"
            style={{
              backgroundColor: 'var(--bg-card)',
              color: 'var(--sage)',
            }}
          >
            {t(lang, '盲抽', 'Mix')}
          </span>
        </button>

        {/* 8 Themed Packs — Completed Packs show Score & Open Report Instead of Redo! */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {QUIZ_PACKS.map((pack) => {
            const isCurrent = quizRound?.quizId === pack.id && !quizRound.revealed;
            const past = latestByPackId.get(pack.id);
            const isHoliday = pack.id === 'christmas_quiz';
            const confirmingOverwrite = pendingOverwriteId === pack.id;

            return (
              <button
                key={pack.id}
                type="button"
                onClick={() => {
                  if (past && !isCurrent) {
                    // Open saved historical report instead of blindly overwriting / redoing!
                    triggerHaptic(8);
                    setViewingHistoryId(past.roundId);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                    return;
                  }
                  requestStartPack(pack.id);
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
                      : 'var(--border-warm)'
                  }`,
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold truncate">
                    {pack.emoji} {t(lang, pack.titleZh, pack.titleEn)}
                  </span>
                  {past ? (
                    <span
                      className="inline-flex items-center gap-0.5 text-[10px] font-semibold px-2 py-0.5 rounded-full shrink-0"
                      style={{
                        backgroundColor: 'var(--sage-soft)',
                        color: 'var(--sage)',
                      }}
                    >
                      <Check className="w-2.5 h-2.5" />
                      {t(lang, `已测 ${past.matchCount}/${past.totalCount}`, `${past.matchCount}/${past.totalCount}`)}
                    </span>
                  ) : isCurrent ? (
                    <span
                      className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full shrink-0"
                      style={{ backgroundColor: 'var(--terracotta-fill)', color: 'var(--on-terracotta)' }}
                    >
                      {t(lang, '进行中', 'Live')}
                    </span>
                  ) : pack.badgeZh ? (
                    <span
                      className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full shrink-0"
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
                  className="text-[11px] line-clamp-1"
                  style={{ color: confirmingOverwrite ? 'var(--on-terracotta)' : 'var(--ink-soft)' }}
                >
                  {confirmingOverwrite
                    ? t(lang, '再点一次确认替换当前进行中的测验', 'Tap again to switch & replace active quiz')
                    : past
                    ? t(lang, '轻点回顾战报与拍立得（不再重复做）', 'Tap to review saved report & Polaroid')
                    : t(lang, pack.subtitleZh, pack.subtitleEn)}
                </p>
              </button>
            );
          })}
        </div>

        {/* Collapsible Archive of All Past 5-Round Reports */}
        {quizHistory.length > 0 && (
          <div className="pt-2" style={{ borderTop: '1px dashed var(--border-warm)' }}>
            <button
              type="button"
              onClick={() => setShowArchiveList((v) => !v)}
              className="w-full flex items-center justify-between gap-2 text-xs font-semibold cursor-pointer py-1"
              style={{ color: 'var(--ink-soft)' }}
            >
              <span className="inline-flex items-center gap-1.5">
                <History className="w-3.5 h-3.5" style={{ color: 'var(--sage)' }} />
                {t(lang, `往期 5 连测战报档案（${quizHistory.length} 份）`, `Past 5-Round Reports (${quizHistory.length})`)}
              </span>
              {showArchiveList ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>

            {showArchiveList && (
              <div className="space-y-1.5 mt-2">
                {quizHistory.map((h) => {
                  const p = resolveQuizPack(h.quizId, h.questionIds);
                  return (
                    <button
                      key={h.roundId}
                      type="button"
                      onClick={() => {
                        setViewingHistoryId(h.roundId);
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      className="w-full px-3 py-2 rounded-xl flex items-center justify-between gap-2 text-left text-xs cursor-pointer transition-colors"
                      style={{
                        backgroundColor:
                          viewingHistoryId === h.roundId ? 'var(--sage-soft)' : 'var(--bg-muted)',
                        border: '1px solid var(--border-warm)',
                      }}
                    >
                      <span className="font-medium truncate">
                        {p?.emoji ?? '⚡'} {p ? t(lang, p.titleZh, p.titleEn) : h.quizId}
                      </span>
                      <span className="shrink-0 font-semibold tabular-nums" style={{ color: 'var(--sage)' }}>
                        {h.matchCount}/{h.totalCount} · {t(lang, '回看 →', 'View →')}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}

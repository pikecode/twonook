import { useEffect, useState } from 'react';
import { t } from '@shared/i18n';
import type { Lang, QuizRoundState, RoomMember } from '@shared/protocol';
import { getQuizPackById, getQuizVerdict, QUIZ_PACKS } from '@shared/quizzes';
import { type ExportedPolaroid, generateQuizReportPolaroid } from '@web/lib/polaroidExport';
import { triggerHaptic } from '@web/lib/storage';
import { Check, ChevronLeft, Download, RefreshCw, Share2, Sparkles, Zap } from 'lucide-react';
import { AvatarIcon } from './AvatarIcon';

interface SyncQuizPanelProps {
  lang: Lang;
  roomId: string;
  quizRound: QuizRoundState | null;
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

  const activePack = quizRound ? getQuizPackById(quizRound.quizId) : undefined;
  const selfSubmitted = Boolean(quizRound?.submittedIds.includes(selfId));
  const partner = members.find((m) => m.id !== selfId);
  const selfMember = members.find((m) => m.id === selfId);
  const partnerSubmitted = Boolean(partner && quizRound?.submittedIds.includes(partner.id));

  useEffect(() => {
    setStepIdx(0);
    setLocalPicks([]);
  }, [quizRound?.roundId]);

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

  const handleExportReport = () => {
    if (!quizRound || !quizRound.revealed || !activePack) return;
    const mA = selfMember ?? members[0];
    const mB = partner ?? members[1];
    if (!mA || !mB) return;
    const picksA = quizRound.answers[mA.id] ?? [];
    const picksB = quizRound.answers[mB.id] ?? [];

    let matchCount = 0;
    const items = activePack.questions.map((q, idx) => {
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

    const verdict = getQuizVerdict(lang, matchCount, activePack.questions.length);
    const polaroid = generateQuizReportPolaroid({
      lang,
      quizTitle: lang === 'zh' ? activePack.titleZh : activePack.titleEn,
      quizEmoji: activePack.emoji,
      matchBadge: verdict.badge,
      verdictTitle: verdict.title,
      verdictSubtitle: verdict.subtitle,
      memberA: { nickname: mA.nickname, avatar: mA.avatar },
      memberB: { nickname: mB.nickname, avatar: mB.avatar },
      items,
    });
    if (polaroid) onOpenPolaroid(polaroid);
  };

  return (
    <div className="space-y-4">
      {/* Active Quiz Card */}
      {quizRound && activePack && (
        <section className="nook-card rounded-[20px] p-4 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <span
              className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1 rounded-full"
              style={{ backgroundColor: 'var(--terracotta-soft)', color: 'var(--terracotta)' }}
            >
              <span>{activePack.emoji}</span>
              <span>{t(lang, activePack.titleZh, activePack.titleEn)}</span>
            </span>
            {!quizRound.revealed && (
              <span className="text-xs font-medium tabular-nums" style={{ color: 'var(--ink-soft)' }}>
                {selfSubmitted
                  ? t(lang, '5/5 已交卷', '5/5 Done')
                  : `${stepIdx + 1} / ${activePack.questions.length}`}
              </span>
            )}
          </div>

          {/* State 1: Both finished -> Celebratory Match Report */}
          {quizRound.revealed ? (
            (() => {
              const mA = selfMember ?? members[0];
              const mB = partner ?? members[1];
              const picksA = (mA && quizRound.answers[mA.id]) || [];
              const picksB = (mB && quizRound.answers[mB.id]) || [];
              let matchCount = 0;
              activePack.questions.forEach((_, idx) => {
                if (picksA[idx] && picksA[idx] === picksB[idx]) matchCount++;
              });
              const verdict = getQuizVerdict(lang, matchCount, activePack.questions.length);

              return (
                <div className="space-y-4">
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

                  {/* 5 Question Breakdown */}
                  <div className="space-y-2">
                    {activePack.questions.map((q, idx) => {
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
                              { m: mA, opt: optA, accent: 'var(--sage)' },
                              { m: mB, opt: optB, accent: 'var(--terracotta)' },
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

                  {/* Export Polaroid + Next Challenge */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                    <button
                      type="button"
                      onClick={handleExportReport}
                      className="min-h-[44px] px-4 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      style={{ backgroundColor: 'var(--terracotta-fill)', color: 'var(--on-terracotta)' }}
                    >
                      <Download className="w-3.5 h-3.5" />
                      {t(lang, '生成 3:4 默契战报拍立得', 'Save 3:4 Sync Polaroid')}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const idx = QUIZ_PACKS.findIndex((p) => p.id === activePack.id);
                        const nextPack = QUIZ_PACKS[(idx + 1) % QUIZ_PACKS.length];
                        onStartQuiz(nextPack.id);
                      }}
                      className="min-h-[44px] px-4 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      style={{ backgroundColor: 'var(--sage-fill)', color: 'var(--on-sage)' }}
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      {t(lang, '再来一套新 5 连测', 'Play Next 5-Round Pack')}
                    </button>
                  </div>
                </div>
              );
            })()
          ) : selfSubmitted ? (
            /* State 2: Waiting for partner */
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
            /* State 3: Answering Step-by-Step (Zero typing, instant tap!) */
            (() => {
              const q = activePack.questions[stepIdx];
              if (!q) return null;
              return (
                <div className="space-y-4">
                  {/* Progress bar */}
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
      )}

      {/* Pack Selector Grid (Launch or switch between 4 rapid-fire 5-round sets) */}
      <section className="nook-card rounded-[20px] p-4 sm:p-5 space-y-3">
        <div>
          <h3 className="font-serif-editorial text-base font-semibold flex items-center gap-1.5">
            <Zap className="w-4 h-4" style={{ color: 'var(--terracotta)' }} />
            {quizRound
              ? t(lang, '换一套 30 秒默契 5 连测', 'Try another 30s 5-Round Pack')
              : t(lang, '挑一套 30 秒默契 5 连测开玩', 'Pick a 30s 5-Round Sync Quiz')}
          </h3>
          <p className="text-xs mt-0.5" style={{ color: 'var(--ink-soft)' }}>
            {t(
              lang,
              '全程免打字 3 秒一题，两人点完自动生成可发朋友圈的默契战报图',
              'Zero typing — tap 5 quick choices and unlock a shareable 3:4 match report'
            )}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {QUIZ_PACKS.map((pack) => {
            const isCurrent = quizRound?.quizId === pack.id && !quizRound.revealed;
            const isHoliday = pack.id === 'christmas_quiz';
            return (
              <button
                key={pack.id}
                type="button"
                onClick={() => {
                  triggerHaptic(12);
                  onStartQuiz(pack.id);
                }}
                className="p-3 rounded-2xl text-left transition-all cursor-pointer active:scale-[0.98] space-y-1"
                style={{
                  backgroundColor: isCurrent
                    ? 'var(--sage-soft)'
                    : isHoliday
                    ? 'var(--terracotta-soft)'
                    : 'var(--bg-muted)',
                  border: `1.5px solid ${
                    isCurrent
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
                  {pack.badgeZh && (
                    <span
                      className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full shrink-0"
                      style={{
                        backgroundColor: 'var(--bg-card)',
                        color: isHoliday ? 'var(--terracotta)' : 'var(--sage)',
                      }}
                    >
                      {t(lang, pack.badgeZh, pack.badgeEn ?? pack.badgeZh)}
                    </span>
                  )}
                </div>
                <p className="text-[11px] line-clamp-1" style={{ color: 'var(--ink-soft)' }}>
                  {t(lang, pack.subtitleZh, pack.subtitleEn)}
                </p>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}

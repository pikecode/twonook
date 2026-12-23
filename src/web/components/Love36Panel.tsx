import { useEffect, useId, useMemo, useState } from 'react';
import { t } from '@shared/i18n';
import {
  LOVE36_QUESTIONS,
  LOVE36_STAGE_META,
  getLove36ByStage,
  getLove36Question,
} from '@shared/love36';
import { computeCompanionMilestones } from '@shared/milestones';
import type { Lang, Love36State, RoomMember } from '@shared/protocol';
import { audioEngine } from '@web/lib/audioEngine';
import {
  generateLove36KeepsakePolaroid,
  type ExportedPolaroid,
} from '@web/lib/polaroidExport';
import { triggerHaptic } from '@web/lib/storage';
import { ArrowRight, Check, Lock, Share2, Sparkles, Star } from 'lucide-react';

interface Love36PanelProps {
  lang: Lang;
  selfId: string;
  members: RoomMember[];
  createdAt: number;
  metDate: string | null;
  love36: Love36State;
  onAnswer: (questionId: number, answer: string) => void;
  onOpenPolaroid: (polaroid: ExportedPolaroid) => void;
  onCelebrateFireworks?: () => void;
}

export function Love36Panel({
  lang,
  selfId,
  members,
  createdAt,
  metDate,
  love36,
  onAnswer,
  onOpenPolaroid,
  onCelebrateFireworks,
}: Love36PanelProps) {
  const revealedSet = useMemo(() => new Set(love36.revealedIds), [love36.revealedIds]);
  const milestones = useMemo(
    () =>
      computeCompanionMilestones({
        createdAt,
        metDate,
        answered36Count: love36.revealedIds.length,
      }),
    [createdAt, metDate, love36.revealedIds.length]
  );

  const partner = useMemo(
    () => members.find((m) => m.id !== selfId) ?? null,
    [members, selfId]
  );
  const selfMember = useMemo(
    () => members.find((m) => m.id === selfId) ?? null,
    [members, selfId]
  );

  // Pick the most engaging initial question: partner answered & I haven't > first unanswered unlocked > Q1
  const findRecommendedQuestion = (unlockedStage: 1 | 2 | 3): number => {
    const maxQ = unlockedStage * 12;
    for (let id = 1; id <= maxQ; id++) {
      const sub = love36.submittedBy[String(id)] ?? [];
      if (!revealedSet.has(id) && !sub.includes(selfId) && sub.length > 0) return id;
    }
    for (let id = 1; id <= maxQ; id++) {
      const sub = love36.submittedBy[String(id)] ?? [];
      if (!sub.includes(selfId)) return id;
    }
    for (let id = 1; id <= maxQ; id++) {
      if (!revealedSet.has(id)) return id;
    }
    return 1;
  };

  const [activeStage, setActiveStage] = useState<1 | 2 | 3>(1);
  const [activeQId, setActiveQId] = useState<number>(() =>
    findRecommendedQuestion(milestones.love36UnlockedStage)
  );
  const [draft, setDraft] = useState('');
  const [editingOwn, setEditingOwn] = useState(false);
  const textareaId = useId();

  const activeQuestion = getLove36Question(activeQId) ?? LOVE36_QUESTIONS[0];
  const activeKey = String(activeQuestion.id);
  const activeSubmitted = love36.submittedBy[activeKey] ?? [];
  const selfSubmitted = activeSubmitted.includes(selfId);
  const partnerSubmitted = Boolean(partner && activeSubmitted.includes(partner.id));
  const isRevealed = revealedSet.has(activeQuestion.id);
  const mySavedAnswer = love36.answers[activeKey]?.[selfId] ?? '';
  const partnerSavedAnswer = partner ? love36.answers[activeKey]?.[partner.id] ?? '' : '';

  useEffect(() => {
    setDraft(mySavedAnswer);
    setEditingOwn(false);
  }, [activeQuestion.id, mySavedAnswer]);

  const stageQuestions = useMemo(() => getLove36ByStage(activeStage), [activeStage]);
  const stageUnlocked = activeStage <= milestones.love36UnlockedStage;
  const stageMeta = LOVE36_STAGE_META[activeStage];
  const stageDoneCount = useMemo(
    () => stageQuestions.filter((q) => revealedSet.has(q.id)).length,
    [stageQuestions, revealedSet]
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = draft.trim();
    if (!clean || !stageUnlocked) return;
    triggerHaptic(partnerSubmitted ? 20 : 12);
    audioEngine.playGentleChime(partnerSubmitted ? 'reveal' : 'nudge');
    onAnswer(activeQuestion.id, clean);
    setEditingOwn(false);
  };

  const handleNextPending = () => {
    const nextId = findRecommendedQuestion(milestones.love36UnlockedStage);
    const nextStage: 1 | 2 | 3 = nextId <= 12 ? 1 : nextId <= 24 ? 2 : 3;
    setActiveStage(nextStage);
    setActiveQId(nextId);
  };

  const handleExportCard = () => {
    const highlights = love36.revealedIds
      .slice(-3)
      .reverse()
      .map((id) => {
        const q = getLove36Question(id);
        const byMember = love36.answers[String(id)] ?? {};
        const nameA = selfMember?.nickname ?? t(lang, '我', 'Me');
        const nameB = partner?.nickname ?? t(lang, 'TA', 'Partner');
        return {
          id,
          question: q ? t(lang, q.zh, q.en) : `Q${id}`,
          answerA: byMember[selfId] ?? '…',
          answerB: (partner ? byMember[partner.id] : '') || '…',
          nameA,
          nameB,
        };
      });

    const polaroid = generateLove36KeepsakePolaroid({
      lang,
      memberAName: selfMember?.nickname ?? t(lang, '我', 'Me'),
      memberBName: partner?.nickname ?? t(lang, 'TA', 'Partner'),
      revealedIds: love36.revealedIds,
      highlights,
    });
    if (polaroid) {
      triggerHaptic(14);
      onOpenPolaroid(polaroid);
    }
  };

  return (
    <section className="nook-card rounded-[20px] p-4 sm:p-5 space-y-4" data-testid="love36-panel">
      {/* Header & Overall 36-Star Progress */}
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-0.5 min-w-0">
          <div className="font-serif-editorial text-lg font-semibold flex items-center gap-1.5 flex-wrap">
            <span>{t(lang, '爱人问答 36 问', '36 Questions to Grow Closer')}</span>
            <span
              className="text-[11px] font-sans font-semibold px-2 py-0.5 rounded-full"
              style={{ backgroundColor: 'var(--terracotta-soft)', color: 'var(--terracotta)' }}
            >
              ★ {love36.revealedIds.length} / 36
            </span>
          </div>
          <p className="text-xs leading-relaxed" style={{ color: 'var(--ink-soft)' }}>
            {t(
              lang,
              '心理学经典三阶 36 问 · 双方盲答同步揭晓，随相伴阶段逐步点亮，走完 36 颗星收集你们的深层对话。',
              'Arthur Aron’s classic 3-stage 36 questions — blind answers reveal once you both reply, lighting up all 36 stars together.'
            )}
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportCard}
          disabled={love36.revealedIds.length === 0}
          className="shrink-0 min-h-[36px] px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-45"
          style={{
            backgroundColor: 'var(--sage-soft)',
            color: 'var(--sage)',
          }}
        >
          <Share2 className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">{t(lang, '星光纪念卡', 'Keepsake')}</span>
          <span className="sm:hidden">{t(lang, '纪念卡', 'Card')}</span>
        </button>
      </div>

      {/* 3 Stage Selector Tabs */}
      <div className="grid grid-cols-3 gap-2">
        {([1, 2, 3] as const).map((st) => {
          const unlocked = st <= milestones.love36UnlockedStage;
          const done = getLove36ByStage(st).filter((q) => revealedSet.has(q.id)).length;
          const active = activeStage === st;
          return (
            <button
              key={st}
              type="button"
              onClick={() => {
                setActiveStage(st);
                const firstOfStage = (st - 1) * 12 + 1;
                if (activeQId < firstOfStage || activeQId > st * 12) {
                  setActiveQId(firstOfStage);
                }
              }}
              className="rounded-xl px-2.5 py-2 text-left transition-all cursor-pointer"
              style={{
                backgroundColor: active ? 'var(--sage-fill)' : 'var(--bg-muted)',
                color: active ? 'var(--on-sage)' : unlocked ? 'var(--ink)' : 'var(--ink-faint)',
                border: active ? 'none' : '1px solid var(--border-warm)',
              }}
            >
              <div className="text-xs font-semibold flex items-center justify-between gap-1">
                <span>
                  {unlocked ? '' : '🔒 '}
                  {t(lang, `第 ${st} 阶`, `Stage ${st}`)}
                </span>
                <span className="text-[11px] opacity-85">{done}/12</span>
              </div>
              <div className="text-[10px] opacity-80 truncate mt-0.5">
                {st === 1
                  ? t(lang, '轻松走近', 'Curiosity')
                  : st === 2
                  ? t(lang, '坦诚敞开', 'Warmth')
                  : t(lang, '深层联结', 'Deep Bond')}
              </div>
            </button>
          );
        })}
      </div>

      {/* Stage Description + Completion Celebration */}
      <div
        className="rounded-2xl p-3 space-y-2"
        style={{
          backgroundColor: 'var(--bg-muted)',
          border: '1px solid var(--border-warm)',
        }}
      >
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <span className="text-xs font-semibold" style={{ color: 'var(--ink)' }}>
            {t(lang, stageMeta.titleZh, stageMeta.titleEn)}
          </span>
          <span className="text-[11px]" style={{ color: 'var(--ink-soft)' }}>
            {t(lang, stageMeta.descZh, stageMeta.descEn)}
          </span>
        </div>

        {/* 12-Star Constellation Grid */}
        <div className="grid grid-cols-6 sm:grid-cols-12 gap-1.5">
          {stageQuestions.map((q) => {
            const qKey = String(q.id);
            const sub = love36.submittedBy[qKey] ?? [];
            const revealed = revealedSet.has(q.id);
            const waitingMe = !revealed && !sub.includes(selfId) && sub.length > 0;
            const waitingPartner = !revealed && sub.includes(selfId);
            const selected = activeQuestion.id === q.id;
            return (
              <button
                key={q.id}
                type="button"
                disabled={!stageUnlocked}
                onClick={() => setActiveQId(q.id)}
                aria-label={`Q${q.id}`}
                className="relative h-9 rounded-xl text-xs font-semibold flex items-center justify-center transition-transform active:scale-95 cursor-pointer disabled:opacity-45"
                style={{
                  backgroundColor: revealed
                    ? 'var(--sage-fill)'
                    : selected
                    ? 'var(--terracotta-fill)'
                    : waitingMe
                    ? 'var(--terracotta-soft)'
                    : waitingPartner
                    ? 'var(--amber-soft)'
                    : 'var(--bg-card)',
                  color:
                    revealed
                      ? 'var(--on-sage)'
                      : selected
                      ? 'var(--on-terracotta)'
                      : waitingMe
                      ? 'var(--terracotta)'
                      : waitingPartner
                      ? 'var(--amber)'
                      : 'var(--ink-soft)',
                  border: selected
                    ? '2px solid var(--ink)'
                    : '1px solid var(--border-warm)',
                }}
              >
                {revealed ? <Star className="w-3.5 h-3.5 fill-current" /> : q.id}
                {waitingMe && (
                  <span
                    className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full"
                    style={{ backgroundColor: 'var(--terracotta)' }}
                  />
                )}
              </button>
            );
          })}
        </div>

        {stageDoneCount === 12 && (
          <div
            className="rounded-xl px-3 py-2 text-xs font-medium flex items-center justify-between gap-2 flex-wrap"
            style={{ backgroundColor: 'var(--sage-soft)', color: 'var(--sage)' }}
          >
            <span>{t(lang, stageMeta.finishToastZh, stageMeta.finishToastEn)}</span>
            {love36.revealedIds.length === 36 && onCelebrateFireworks && (
              <button
                type="button"
                onClick={onCelebrateFireworks}
                className="px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer"
                style={{ backgroundColor: 'var(--terracotta-fill)', color: 'var(--on-terracotta)' }}
              >
                🎆 {t(lang, '放圆满烟花', 'Fireworks')}
              </button>
            )}
          </div>
        )}
      </div>

      {/* Active Question Body or Locked Stage Notice */}
      {!stageUnlocked ? (
        <div
          className="rounded-2xl p-4 space-y-2 text-center"
          style={{
            backgroundColor: 'var(--bg-card)',
            border: '1px dashed var(--border-warm)',
          }}
        >
          <Lock className="w-5 h-5 mx-auto" style={{ color: 'var(--terracotta)' }} />
          <div className="text-sm font-serif-editorial font-semibold" style={{ color: 'var(--ink)' }}>
            {t(lang, stageMeta.titleZh, stageMeta.titleEn)}
          </div>
          <p className="text-xs leading-relaxed" style={{ color: 'var(--ink-soft)' }}>
            {t(lang, stageMeta.unlockHintZh, stageMeta.unlockHintEn)}
          </p>
          <p className="text-[11px]" style={{ color: 'var(--ink-faint)' }}>
            {t(
              lang,
              '也可以去「记忆」页填一下你们真实的相识日期，匹配阶段会自动点亮',
              'Or set your real met date in Memories to unlock matching stages immediately'
            )}
          </p>
        </div>
      ) : (
        <div
          className="rounded-2xl p-4 space-y-3"
          style={{
            backgroundColor: 'var(--bg-card)',
            border: '1px solid var(--border-warm)',
          }}
        >
          <div className="flex items-center justify-between gap-2">
            <span
              className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full"
              style={{ backgroundColor: 'var(--terracotta-soft)', color: 'var(--terracotta)' }}
            >
              {t(lang, `第 ${activeQuestion.id} / 36 题`, `Question ${activeQuestion.id} of 36`)}
            </span>
            <button
              type="button"
              onClick={handleNextPending}
              className="text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
              style={{ color: 'var(--sage)' }}
            >
              <span>{t(lang, '下一道待答', 'Next open')}</span>
              <ArrowRight className="w-3 h-3" />
            </button>
          </div>

          <h3 className="font-serif-editorial text-base sm:text-lg font-semibold leading-snug" style={{ color: 'var(--ink)' }}>
            {t(lang, activeQuestion.zh, activeQuestion.en)}
          </h3>

          {/* Revealed Dual Answers */}
          {isRevealed ? (
            <div className="space-y-2.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div
                  className="rounded-xl p-3 space-y-1"
                  style={{ backgroundColor: 'var(--sage-soft)' }}
                >
                  <div className="text-[11px] font-semibold" style={{ color: 'var(--sage)' }}>
                    {selfMember?.nickname ?? t(lang, '我', 'Me')}
                  </div>
                  <p className="text-xs sm:text-sm leading-relaxed whitespace-pre-wrap" style={{ color: 'var(--ink)' }}>
                    {mySavedAnswer}
                  </p>
                </div>
                <div
                  className="rounded-xl p-3 space-y-1"
                  style={{ backgroundColor: 'var(--terracotta-soft)' }}
                >
                  <div className="text-[11px] font-semibold" style={{ color: 'var(--terracotta)' }}>
                    {partner?.nickname ?? t(lang, 'TA', 'Partner')}
                  </div>
                  <p className="text-xs sm:text-sm leading-relaxed whitespace-pre-wrap" style={{ color: 'var(--ink)' }}>
                    {partnerSavedAnswer}
                  </p>
                </div>
              </div>
              <div className="flex items-center justify-between gap-2 pt-1">
                <span className="text-[11px] inline-flex items-center gap-1" style={{ color: 'var(--sage)' }}>
                  <Sparkles className="w-3.5 h-3.5" />
                  {t(lang, '这一颗星已共同点亮', 'Star lit together')}
                </span>
                {activeQuestion.id < milestones.love36UnlockedStage * 12 && (
                  <button
                    type="button"
                    onClick={() => {
                      const nextId = activeQuestion.id + 1;
                      const nextStage: 1 | 2 | 3 = nextId <= 12 ? 1 : nextId <= 24 ? 2 : 3;
                      setActiveStage(nextStage);
                      setActiveQId(nextId);
                    }}
                    className="min-h-[36px] px-3.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                    style={{ backgroundColor: 'var(--sage-fill)', color: 'var(--on-sage)' }}
                  >
                    <span>{t(lang, `继续第 ${activeQuestion.id + 1} 题`, `Continue to Q${activeQuestion.id + 1}`)}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          ) : (
            /* Blind-Answer State (Partner's answer strictly masked on server until both reply) */
            <div className="space-y-2.5">
              <div
                className="rounded-xl px-3 py-2 text-xs"
                style={{
                  backgroundColor: partnerSubmitted ? 'var(--terracotta-soft)' : 'var(--bg-muted)',
                  color: partnerSubmitted ? 'var(--terracotta)' : 'var(--ink-soft)',
                }}
              >
                {partnerSubmitted
                  ? t(
                      lang,
                      `💌 ${partner?.nickname ?? 'TA'} 已经写好这题的答案并保密锁住啦！你提交后立刻同时揭晓。`,
                      `💌 ${partner?.nickname ?? 'Partner'} has locked in their answer! Submit yours to reveal both.`
                    )
                  : selfSubmitted
                  ? t(
                      lang,
                      `✓ 你的答案已保密收好，等 ${partner?.nickname ?? 'TA'} 写完这一题就会同时翻开。`,
                      `✓ Your answer is safely sealed. Both will reveal once ${partner?.nickname ?? 'your partner'} replies.`
                    )
                  : t(
                      lang,
                      '🔒 盲答保护：两人都提交前，互相看不到对方的回答。',
                      '🔒 Blind answer: neither answer is visible until you both submit.'
                    )}
              </div>

              {selfSubmitted && !editingOwn ? (
                <div className="space-y-2">
                  <div
                    className="rounded-xl p-3 text-xs sm:text-sm leading-relaxed"
                    style={{
                      backgroundColor: 'var(--bg-muted)',
                      color: 'var(--ink)',
                      border: '1px solid var(--border-warm)',
                    }}
                  >
                    <div className="text-[11px] font-semibold mb-1" style={{ color: 'var(--ink-faint)' }}>
                      {t(lang, '我已写下的答案', 'My sealed answer')}
                    </div>
                    {mySavedAnswer}
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setEditingOwn(true)}
                      className="text-xs font-semibold cursor-pointer"
                      style={{ color: 'var(--ink-soft)' }}
                    >
                      {t(lang, '修改我的回答', 'Edit my answer')}
                    </button>
                    <button
                      type="button"
                      onClick={handleNextPending}
                      className="min-h-[36px] px-3.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                      style={{ backgroundColor: 'var(--sage-fill)', color: 'var(--on-sage)' }}
                    >
                      <span>{t(lang, '先答下一题', 'Answer next')}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-2">
                  <label htmlFor={textareaId} className="sr-only">
                    {t(lang, '写下你的回答', 'Write your answer')}
                  </label>
                  <textarea
                    id={textareaId}
                    rows={3}
                    maxLength={320}
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    placeholder={t(
                      lang,
                      '慢慢写下真实的想法，字数不限，提交后对 TA 保密直到双方都作答…',
                      'Write honestly at your own pace — sealed until you both answer...'
                    )}
                    className="w-full rounded-xl p-3 text-base sm:text-sm outline-none resize-none"
                    style={{
                      backgroundColor: 'var(--bg-muted)',
                      color: 'var(--ink)',
                      border: '1px solid var(--border-warm)',
                    }}
                  />
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px]" style={{ color: 'var(--ink-faint)' }}>
                      {draft.trim().length} / 320
                    </span>
                    <button
                      type="submit"
                      disabled={!draft.trim()}
                      className="min-h-[40px] px-4 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-45"
                      style={{
                        backgroundColor: partnerSubmitted ? 'var(--terracotta-fill)' : 'var(--sage-fill)',
                        color: partnerSubmitted ? 'var(--on-terracotta)' : 'var(--on-sage)',
                      }}
                    >
                      <Check className="w-3.5 h-3.5" />
                      {partnerSubmitted
                        ? t(lang, '提交并立刻揭晓答案 ✨', 'Submit & Reveal Both ✨')
                        : t(lang, '保密提交答案', 'Seal My Answer')}
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}

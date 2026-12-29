import { inSeason } from '@shared/season';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { REACTIONS, t } from '@shared/i18n';
import { getPromptById, getPromptsByPack, pickIcebreakerPromptByDepth, PROMPT_PACKS } from '@shared/prompts';
import type {
  AvatarId,
  FestiveThemeId,
  Lang,
  PromptHistoryItem,
  PromptPackId,
  PromptRoundState,
  QuizHistoryItem,
  QuizRoundState,
  ReactionId,
  RelationshipVibe,
  RoomMember,
} from '@shared/protocol';
import { type ExportedPolaroid, generatePromptPolaroid } from '@web/lib/polaroidExport';
import { Check, ChevronDown, ChevronUp, Copy, Download, Edit3, Lock, PenLine, RefreshCw, Send, Share2, Sparkles, Zap } from 'lucide-react';
import { AvatarIcon } from './AvatarIcon';
import { SyncQuizPanel } from './SyncQuizPanel';

export type PromptSubMode = 'quiz' | 'single';

interface BlindPromptPanelProps {
  lang: Lang;
  season: FestiveThemeId;
  roomId: string;
  roomVibe: RelationshipVibe;
  subMode?: PromptSubMode;
  onChangeSubMode?: (mode: PromptSubMode) => void;
  hideSubTabs?: boolean;
  quizRound: QuizRoundState | null;
  quizHistory: QuizHistoryItem[];
  seenQuizQuestionIds: string[];
  promptRound: PromptRoundState | null;
  promptHistory: PromptHistoryItem[];
  seenPromptIds: string[];
  members: RoomMember[];
  selfId: string;
  copiedInvite: boolean;
  onInvitePartner: (initialTab?: 'text' | 'card') => void;
  onStartQuiz: (quizId: string) => void;
  onSubmitQuiz: (roundId: string, picks: string[]) => void;
  onDrawPrompt: (packId: PromptPackId, promptId: string, customQuestion?: string) => void;
  onTypingChange: (isTyping: boolean) => void;
  onSubmitAnswer: (roundId: string, answer: string) => void;
  onReact: (roundId: string, targetMemberId: string, reaction: ReactionId) => void;
  onOpenPolaroid: (polaroid: ExportedPolaroid) => void;
}

function defaultPackForVibe(vibe: RelationshipVibe): Exclude<PromptPackId, 'custom'> {
  if (vibe === 'icebreaker') return 'icebreaker';
  if (vibe === 'family') return 'family';
  if (vibe === 'besties') return 'besties';
  if (vibe === 'study') return 'daily';
  if (vibe === 'justus') return 'quickpick';
  return 'couple';
}

export function BlindPromptPanel({
  lang,
  season,
  roomId,
  roomVibe,
  subMode,
  onChangeSubMode,
  hideSubTabs,
  quizRound,
  quizHistory,
  seenQuizQuestionIds,
  promptRound,
  promptHistory,
  seenPromptIds,
  members,
  selfId,
  copiedInvite,
  onInvitePartner,
  onStartQuiz,
  onSubmitQuiz,
  onDrawPrompt,
  onTypingChange,
  onSubmitAnswer,
  onReact,
  onOpenPolaroid,
}: BlindPromptPanelProps) {
  const [internalMode, setInternalMode] = useState<PromptSubMode>(() =>
    quizRound && !quizRound.revealed ? 'quiz' : 'quiz'
  );
  const activeMode = subMode ?? internalMode;
  const setMode = (next: PromptSubMode) => {
    setInternalMode(next);
    onChangeSubMode?.(next);
  };
  const quizNeedsMe = Boolean(
    quizRound && !quizRound.revealed && !quizRound.submittedIds.includes(selfId)
  );
  const singleNeedsMe = Boolean(
    promptRound && !promptRound.revealed && !promptRound.submittedIds.includes(selfId)
  );
  const [preferredPack, setSelectedPack] = useState<Exclude<PromptPackId, 'custom'>>(() =>
    promptRound?.packId && promptRound.packId !== 'custom'
      ? promptRound.packId
      : defaultPackForVibe(roomVibe)
  );
  const selectedPack = inSeason(preferredPack, season) ? preferredPack : defaultPackForVibe(roomVibe);
  const [draft, setDraft] = useState('');
  const [selectedOptionId, setSelectedOptionId] = useState<string | null>(null);
  const [optionNote, setOptionNote] = useState('');
  const [copiedPass, setCopiedPass] = useState(false);
  const [copiedQuestion, setCopiedQuestion] = useState(false);
  const [editingLocked, setEditingLocked] = useState(false);
  const [confirmReplace, setConfirmReplace] = useState(false);
  const [confirmCustomReplace, setConfirmCustomReplace] = useState(false);
  const [packSwitchHint, setPackSwitchHint] = useState<string | null>(null);
  const [showCustomInput, setShowCustomInput] = useState(false);
  const [showPackDrawer, setShowPackDrawer] = useState(false);
  const [customDraft, setCustomDraft] = useState('');
  const [showHistory, setShowHistory] = useState(false);
  const typingTimeoutRef = useRef<number | null>(null);
  const customInputId = useId();
  const answerInputId = useId();

  useEffect(() => {
    if (promptRound?.packId && promptRound.packId !== 'custom') {
      setSelectedPack(promptRound.packId);
    }
    const existingAns = promptRound?.answers[selfId] ?? '';
    setDraft(existingAns);
    const card = promptRound ? getPromptById(promptRound.promptId) : undefined;
    if (card?.options && existingAns) {
      const matched = card.options.find(
        (opt) => existingAns.startsWith(opt.zh) || existingAns.startsWith(opt.en)
      );
      setSelectedOptionId(matched?.id ?? null);
      if (matched) {
        const prefix = existingAns.startsWith(matched.zh) ? matched.zh : matched.en;
        const rest = existingAns.slice(prefix.length).replace(/^\s*·\s*/, '');
        setOptionNote(rest);
      } else {
        setOptionNote('');
      }
    } else {
      setSelectedOptionId(null);
      setOptionNote('');
    }
    setEditingLocked(false);
    setConfirmReplace(false);
    setConfirmCustomReplace(false);
    setPackSwitchHint(null);
  }, [promptRound?.roundId]);

  const currentQuestion = useMemo(() => {
    if (!promptRound) return null;
    if (promptRound.packId === 'custom' && promptRound.customQuestion) {
      return {
        text: promptRound.customQuestion,
        hint: t(lang, '你们自己出的一道专属盲答题', 'Your own custom blind prompt'),
        options: undefined,
      };
    }
    const card = getPromptById(promptRound.promptId);
    if (!card) return null;
    return {
      text: lang === 'zh' ? card.zh : card.en,
      hint: lang === 'zh' ? card.hintZh : card.hintEn,
      options: card.options,
    };
  }, [promptRound, lang]);

  const isQuickPickMatch = useMemo(() => {
    if (!promptRound?.revealed || !currentQuestion?.options) return false;
    const answers = Object.values(promptRound.answers);
    if (answers.length < 2) return false;
    const optFor = (ans: string) =>
      currentQuestion.options!.find((o) => ans.startsWith(o.zh) || ans.startsWith(o.en))?.id ?? null;
    const first = optFor(answers[0]);
    const second = optFor(answers[1]);
    return Boolean(first && first === second);
  }, [promptRound, currentQuestion]);

  const partner = members.find((m) => m.id !== selfId) ?? null;
  const selfSubmitted = Boolean(promptRound && promptRound.submittedIds.includes(selfId));
  const partnerSubmitted = Boolean(
    promptRound && partner && promptRound.submittedIds.includes(partner.id)
  );
  const partnerTyping = Boolean(
    promptRound && partner && promptRound.typingIds.includes(partner.id) && !partnerSubmitted
  );

  const hasActiveUnrevealedRound = Boolean(promptRound && !promptRound.revealed);
  const hasAnyProgressOnRound = Boolean(
    hasActiveUnrevealedRound &&
      (promptRound!.submittedIds.length > 0 || draft.trim().length > 0)
  );

  const permanentSeenPromptSet = useMemo(() => {
    const set = new Set<string>(seenPromptIds);
    for (const h of promptHistory) {
      if (h.packId !== 'custom' && h.promptId) set.add(h.promptId);
    }
    return set;
  }, [seenPromptIds, promptHistory]);

  const selectedPackStats = useMemo(() => {
    const cards = getPromptsByPack(selectedPack);
    const done = cards.filter((c) => permanentSeenPromptSet.has(c.id)).length;
    return { done, total: cards.length, allDone: cards.length > 0 && done >= cards.length };
  }, [selectedPack, permanentSeenPromptSet]);

  const dealCardFromPack = (packId: Exclude<PromptPackId, 'custom'>) => {
    const packCards = getPromptsByPack(packId);
    const seen = new Set(permanentSeenPromptSet);
    if (promptRound?.promptId) seen.add(promptRound.promptId);

    const unseen = packCards.filter((c) => !seen.has(c.id));
    const pool = unseen.length > 0 ? unseen : packCards.filter((c) => c.id !== promptRound?.promptId);
    const chosen = pool[Math.floor(Math.random() * pool.length)] ?? packCards[0];
    setSelectedPack(packId);
    setShowCustomInput(false);
    setConfirmReplace(false);
    setConfirmCustomReplace(false);
    setPackSwitchHint(null);
    setEditingLocked(false);
    setDraft('');
    onDrawPrompt(packId, chosen.id);
  };

  /** Safe pack selection: deals immediately if no progress yet; otherwise gives clear hint */
  const handleSelectPack = (packId: Exclude<PromptPackId, 'custom'>) => {
    setSelectedPack(packId);
    setShowCustomInput(false);
    setConfirmCustomReplace(false);
    if (!hasAnyProgressOnRound) {
      dealCardFromPack(packId);
    } else {
      const pack = PROMPT_PACKS.find((p) => p.id === packId);
      const label = pack ? t(lang, pack.label.zh, pack.label.en) : '';
      setPackSwitchHint(
        lang === 'zh'
          ? `已切到「${label}」题库，当前题尚有人作答；点下方「换一题」即可抽取新题`
          : `Switched to “${label}” — tap “Next card” below to deal from it`
      );
    }
  };

  const handleRequestNextCard = () => {
    if (hasAnyProgressOnRound && !confirmReplace) {
      setConfirmReplace(true);
      window.setTimeout(() => setConfirmReplace(false), 3500);
      return;
    }
    dealCardFromPack(selectedPack);
  };

  const handleLaunchCustom = (e: React.FormEvent) => {
    e.preventDefault();
    const q = customDraft.trim();
    if (!q) return;
    if (
      promptRound &&
      !promptRound.revealed &&
      promptRound.submittedIds.length > 0 &&
      !confirmCustomReplace
    ) {
      setConfirmCustomReplace(true);
      window.setTimeout(() => setConfirmCustomReplace(false), 3500);
      return;
    }
    setDraft('');
    setCustomDraft('');
    setShowCustomInput(false);
    setConfirmReplace(false);
    setConfirmCustomReplace(false);
    setPackSwitchHint(null);
    setEditingLocked(false);
    onDrawPrompt('custom', 'custom', q);
  };

  const handleDraftChange = (val: string) => {
    setDraft(val);
    if (!promptRound || promptRound.revealed) return;
    onTypingChange(val.trim().length > 0);
    if (typingTimeoutRef.current) window.clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = window.setTimeout(() => {
      onTypingChange(false);
    }, 2500);
  };

  const handleSubmit = () => {
    if (!promptRound) return;
    if (currentQuestion?.options && currentQuestion.options.length > 0) {
      const picked = currentQuestion.options.find((o) => o.id === selectedOptionId);
      if (!picked) return;
      const base = lang === 'zh' ? picked.zh : picked.en;
      const extra = optionNote.trim();
      const finalAns = extra ? `${base} · ${extra}` : base;
      if (typingTimeoutRef.current) window.clearTimeout(typingTimeoutRef.current);
      onTypingChange(false);
      setEditingLocked(false);
      onSubmitAnswer(promptRound.roundId, finalAns);
      return;
    }
    if (!draft.trim()) return;
    if (typingTimeoutRef.current) window.clearTimeout(typingTimeoutRef.current);
    onTypingChange(false);
    setEditingLocked(false);
    onSubmitAnswer(promptRound.roundId, draft.trim());
  };

  const handlePassToPartner = async () => {
    const url = window.location.href.split('?')[0];
    const msg =
      lang === 'zh'
        ? `我刚在窗台锁好了一道默契题，等你推门翻开看看 👉 ${url}`
        : `I just sealed a blind prompt in our nook — tap in to flip it 👉 ${url}`;
    try {
      await navigator.clipboard.writeText(msg);
      setCopiedPass(true);
      window.setTimeout(() => setCopiedPass(false), 2400);
    } catch {
      onInvitePartner();
    }
  };

  const handleExportCurrent = () => {
    if (!promptRound || !promptRound.revealed || !currentQuestion) return;
    const entries = Object.entries(promptRound.answers).map(([memberId, answer]) => {
      const m = members.find((x) => x.id === memberId);
      return {
        nickname: m?.nickname ?? 'Member',
        avatar: (m?.avatar ?? 'cat') as AvatarId,
        answer,
        reaction: promptRound.reactions[memberId],
      };
    });
    const out = generatePromptPolaroid({
      lang,
      packId: promptRound.packId,
      question: currentQuestion.text,
      entries,
      revealedAt: promptRound.revealedAt ?? Date.now(),
    });
    if (out) onOpenPolaroid(out);
  };

  const handleExportHistory = (item: PromptHistoryItem) => {
    const card = getPromptById(item.promptId);
    const questionText = item.customQuestion ?? (card ? (lang === 'zh' ? card.zh : card.en) : null);
    if (!questionText) return;
    const entries = Object.entries(item.answers).map(([memberId, answer]) => {
      const snap = item.memberSnapshots[memberId] ?? members.find((m) => m.id === memberId);
      return {
        nickname: snap?.nickname ?? 'Member',
        avatar: (snap?.avatar ?? 'cat') as AvatarId,
        answer,
        reaction: item.reactions[memberId],
      };
    });
    const out = generatePromptPolaroid({
      lang,
      packId: item.packId,
      question: questionText,
      entries,
      revealedAt: item.revealedAt,
    });
    if (out) onOpenPolaroid(out);
  };

  return (
    <div className="space-y-4">
      {/* Dual Mode Switcher: 30s 5-Round Sync Quiz vs Classic Single Blind Prompt */}
      {!hideSubTabs && (
      <div
        role="tablist"
        aria-label={t(lang, '翻牌模式', 'Prompt mode')}
        className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl"
        style={{ backgroundColor: 'var(--bg-muted)', border: '1px solid var(--border-warm)' }}
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeMode === 'quiz'}
          onClick={() => setMode('quiz')}
          className="relative min-h-[40px] rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-all"
          style={{
            backgroundColor: activeMode === 'quiz' ? 'var(--bg-card)' : 'transparent',
            color: activeMode === 'quiz' ? 'var(--terracotta)' : 'var(--ink-soft)',
            boxShadow: activeMode === 'quiz' ? '0 1px 6px rgba(0,0,0,0.06)' : 'none',
          }}
        >
          <Zap className="w-3.5 h-3.5" />
          <span>{t(lang, '30 秒默契 5 连测', '30s 5-Round Sync')}</span>
          {quizNeedsMe && (
            <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: 'var(--terracotta-fill)' }} />
          )}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeMode === 'single'}
          onClick={() => setMode('single')}
          className="relative min-h-[40px] rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-all"
          style={{
            backgroundColor: activeMode === 'single' ? 'var(--bg-card)' : 'transparent',
            color: activeMode === 'single' ? 'var(--sage)' : 'var(--ink-soft)',
            boxShadow: activeMode === 'single' ? '0 1px 6px rgba(0,0,0,0.06)' : 'none',
          }}
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>{t(lang, '单题盲盒翻牌', 'Classic Blind Flip')}</span>
          {singleNeedsMe && (
            <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: 'var(--terracotta-fill)' }} />
          )}
        </button>
      </div>
      )}

      {activeMode === 'quiz' ? (
        <SyncQuizPanel
          season={season}
          lang={lang}
          roomId={roomId}
          roomVibe={roomVibe}
          quizRound={quizRound}
          quizHistory={quizHistory}
          seenQuizQuestionIds={seenQuizQuestionIds}
          members={members}
          selfId={selfId}
          onStartQuiz={onStartQuiz}
          onSubmitQuiz={onSubmitQuiz}
          onOpenPolaroid={onOpenPolaroid}
          onInvitePartner={onInvitePartner}
          onDrawFollowupPrompt={() => {
            const seenSet = [...seenPromptIds, ...promptHistory.map((h) => h.promptId)];
            const card = pickIcebreakerPromptByDepth('deeper', seenSet);
            onDrawPrompt('icebreaker', card.id);
            setMode('single');
          }}
        />
      ) : (
        <>
          {/* Unified Quiet 1-Line Pack Switcher & Custom Question Strip */}
          <section className="space-y-2.5">
            <div
              className="flex items-center justify-between gap-2 px-2 py-1.5 rounded-2xl"
              style={{
                backgroundColor: 'var(--bg-muted)',
                border: '1px solid var(--border-warm)',
              }}
            >
              <button
                type="button"
                aria-expanded={showPackDrawer}
                onClick={() => setShowPackDrawer((v) => !v)}
                className="inline-flex items-center gap-1.5 min-h-[34px] px-2.5 rounded-xl text-xs font-semibold cursor-pointer transition-colors"
                style={{
                  backgroundColor: showPackDrawer ? 'var(--bg-card)' : 'transparent',
                  color: showPackDrawer ? 'var(--sage)' : 'var(--ink)',
                }}
              >
                <Sparkles className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--terracotta)' }} />
                <span>
                  {(() => {
                    const activeMeta = PROMPT_PACKS.find((p) => p.id === selectedPack);
                    return activeMeta
                      ? `${t(lang, activeMeta.label.zh, activeMeta.label.en)} (${selectedPackStats.done}/${selectedPackStats.total})`
                      : t(lang, '切换题库', 'Switch pack');
                  })()}
                </span>
                {showPackDrawer ? <ChevronUp className="w-3.5 h-3.5 shrink-0" /> : <ChevronDown className="w-3.5 h-3.5 shrink-0" />}
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowCustomInput((v) => !v);
                  if (!showCustomInput) setShowPackDrawer(false);
                }}
                className="inline-flex items-center gap-1 min-h-[34px] px-2.5 rounded-xl text-xs font-semibold cursor-pointer shrink-0"
                style={{
                  backgroundColor: showCustomInput ? 'var(--sage-fill)' : 'var(--bg-card)',
                  color: showCustomInput ? 'var(--on-sage)' : 'var(--sage)',
                }}
              >
                <PenLine className="w-3.5 h-3.5" />
                <span>{showCustomInput ? t(lang, '收起出题', 'Close') : t(lang, '自己出题', 'Custom Q')}</span>
              </button>
            </div>

            {showPackDrawer && (
              <div className="nook-card rounded-[20px] p-3.5 space-y-2.5">
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {PROMPT_PACKS.filter((pack) => inSeason(pack.id, season)).map((pack) => {
                    const active = selectedPack === pack.id && !showCustomInput;
                    const isQuick = pack.id === 'quickpick';
                    const isHoliday = pack.id === 'christmas' || pack.id === 'newyear';
                    const packCards = getPromptsByPack(pack.id);
                    const doneInPack = packCards.filter((c) => permanentSeenPromptSet.has(c.id)).length;
                    const packAllDone = packCards.length > 0 && doneInPack >= packCards.length;
                    return (
                      <button
                        key={pack.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => {
                          handleSelectPack(pack.id as Exclude<PromptPackId, 'custom'>);
                          setShowPackDrawer(false);
                        }}
                        className={`min-h-[54px] p-2.5 rounded-xl text-left transition-all cursor-pointer active:scale-[0.97] ${
                          isHoliday ? 'col-span-2 sm:col-span-3' : ''
                        }`}
                        style={{
                          backgroundColor: active
                            ? 'var(--sage-soft)'
                            : isHoliday
                              ? 'var(--terracotta-soft)'
                              : 'var(--bg-muted)',
                          border: `1.5px solid ${
                            active ? 'var(--sage)' : isHoliday ? 'var(--terracotta)' : 'transparent'
                          }`,
                        }}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span
                            className="text-xs font-semibold truncate"
                            style={{ color: active ? 'var(--sage)' : isHoliday ? 'var(--terracotta)' : 'var(--ink)' }}
                          >
                            {t(lang, pack.label.zh, pack.label.en)}
                          </span>
                          <div className="flex items-center gap-1 shrink-0">
                            {doneInPack > 0 && (
                              <span
                                className="text-[11px] font-semibold tabular-nums px-1.5 py-0.5 rounded-full"
                                style={{
                                  backgroundColor: packAllDone ? 'var(--sage-fill)' : 'var(--bg-card)',
                                  color: packAllDone ? 'var(--on-sage)' : 'var(--sage)',
                                }}
                              >
                                {packAllDone ? '✓' : `${doneInPack}/${packCards.length}`}
                              </span>
                            )}
                            {!packAllDone && (isQuick || isHoliday) && (
                              <span
                                className="text-[11px] font-semibold px-1.5 py-0.5 rounded-full"
                                style={{
                                  backgroundColor: isHoliday ? 'var(--bg-card)' : 'var(--terracotta-soft)',
                                  color: 'var(--terracotta)',
                                }}
                              >
                                {isHoliday ? t(lang, '限定', 'Holiday') : t(lang, '免打字', 'Tap')}
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="text-xs mt-0.5 line-clamp-1" style={{ color: 'var(--ink-soft)' }}>
                          {packAllDone
                            ? t(lang, `本包 ${packCards.length} 题已全部聊完 ✨`, `All ${packCards.length} completed ✨`)
                            : t(lang, pack.tagline.zh, pack.tagline.en)}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {selectedPackStats.allDone && !showCustomInput && (
              <div
                className="rounded-xl px-3 py-2 text-xs leading-relaxed"
                style={{ backgroundColor: 'var(--sage-soft)', color: 'var(--sage)' }}
              >
                {t(
                  lang,
                  `✨ 这一套 ${selectedPackStats.total} 题都聊完啦！点左上角切换其他题库，或点「自己出题」。`,
                  `✨ Completed all ${selectedPackStats.total} cards here! Switch packs or write your own prompt.`
                )}
              </div>
            )}

            {packSwitchHint && (
              <p role="status" className="text-xs px-1" style={{ color: 'var(--sage)' }}>
                {packSwitchHint}
              </p>
            )}

            {showCustomInput && (
              <form onSubmit={handleLaunchCustom} className="nook-card rounded-2xl p-3 flex flex-col sm:flex-row gap-2">
                <label htmlFor={customInputId} className="sr-only">
                  {t(lang, '输入自定义盲答题', 'Enter custom blind prompt')}
                </label>
                <input
                  id={customInputId}
                  type="text"
                  maxLength={140}
                  value={customDraft}
                  onChange={(e) => setCustomDraft(e.target.value)}
                  placeholder={t(lang, '写下想一起盲答的问题（如：明天最想吃什么？）', 'Type any question for both of you to answer blindly...')}
                  className="flex-1 min-h-[44px] px-3.5 rounded-xl text-base sm:text-sm"
                  style={{
                    backgroundColor: 'var(--bg-muted)',
                    color: 'var(--ink)',
                  }}
                />
                <button
                  type="submit"
                  disabled={!customDraft.trim()}
                  className="min-h-[44px] px-4 rounded-xl text-xs sm:text-sm font-semibold cursor-pointer disabled:opacity-45 shrink-0"
                  style={{
                    backgroundColor: confirmCustomReplace ? 'var(--terracotta-fill)' : 'var(--sage-fill)',
                    color: confirmCustomReplace ? 'var(--on-terracotta)' : 'var(--on-sage)',
                  }}
                >
                  {confirmCustomReplace
                    ? t(lang, '再点确认替换当前题', 'Tap again to replace')
                    : t(lang, '发到桌面', 'Deal card')}
                </button>
              </form>
            )}
          </section>

      {/* Active Blind Prompt Card — Immediately Above the Fold! */}
      <section className="flip-perspective">
        {!promptRound || !currentQuestion ? (
          <div className="nook-card rounded-[24px] p-7 text-center space-y-4">
            <div
              className="w-12 h-12 rounded-2xl mx-auto flex items-center justify-center"
              style={{ backgroundColor: 'var(--terracotta-soft)', color: 'var(--terracotta)' }}
            >
              <Sparkles className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <h3 className="font-serif-editorial text-xl font-semibold">
                {t(lang, '抽一张今晚的盲盒题卡吧', 'Draw a blind prompt card')}
              </h3>
              <p className="text-xs max-w-sm mx-auto" style={{ color: 'var(--ink-soft)' }}>
                {t(
                  lang,
                  '已按你们的相处氛围备好题库，也随时可以自己出题',
                  'Matched to your nook vibe — plus custom questions anytime'
                )}
              </p>
            </div>
            <button
              type="button"
              onClick={() => dealCardFromPack(selectedPack)}
              className="inline-flex items-center gap-2 min-h-[48px] px-6 rounded-full text-sm font-semibold cursor-pointer transition-transform active:scale-95"
              style={{ backgroundColor: 'var(--terracotta-fill)', color: 'var(--on-terracotta)' }}
            >
              <RefreshCw className="w-4 h-4" />
              {t(lang, '抽一张题卡', 'Draw a card')}
            </button>
          </div>
        ) : (
          <div
            key={`${promptRound.roundId}-${promptRound.revealed ? 'revealed' : 'blind'}`}
            className={`nook-card rounded-[24px] p-5 sm:p-6 space-y-5 flip-card-inner ${
              promptRound.revealed ? 'flip-card-revealed' : ''
            }`}
          >
            {/* Card Header */}
            <div className="flex items-center justify-between gap-2">
              <span
                className="text-xs font-semibold px-3 py-1 rounded-full"
                style={{ backgroundColor: 'var(--terracotta-soft)', color: 'var(--terracotta)' }}
              >
                {promptRound.packId === 'custom'
                  ? t(lang, '自定义提问', 'Custom Prompt')
                  : (() => {
                      const p = PROMPT_PACKS.find((x) => x.id === promptRound.packId);
                      return p ? t(lang, p.label.zh, p.label.en) : '';
                    })()}
              </span>

              {/* Copy Pure Question (no link!) + Next Card */}
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(currentQuestion.text);
                      setCopiedQuestion(true);
                      window.setTimeout(() => setCopiedQuestion(false), 2000);
                    } catch {
                      // ignore
                    }
                  }}
                  title={t(lang, '仅复制纯文字问题（不含链接），可直接发在交友软件或聊天里', 'Copy question text only (no link)')}
                  className="inline-flex items-center gap-1 min-h-[36px] px-2.5 rounded-full text-[11px] font-semibold cursor-pointer transition-colors"
                  style={{
                    backgroundColor: copiedQuestion ? 'var(--sage-fill)' : 'var(--bg-muted)',
                    color: copiedQuestion ? 'var(--on-sage)' : 'var(--ink-soft)',
                  }}
                >
                  {copiedQuestion ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                  <span>{copiedQuestion ? t(lang, '已复制问题', 'Copied') : t(lang, '仅复制问题', 'Copy Q')}</span>
                </button>
                {!promptRound.revealed && (
                  <button
                    type="button"
                    onClick={handleRequestNextCard}
                    className="inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-full text-xs font-semibold cursor-pointer transition-colors"
                    style={{
                      backgroundColor: confirmReplace ? 'var(--terracotta-fill)' : 'var(--bg-muted)',
                      color: confirmReplace ? 'var(--on-terracotta)' : 'var(--ink-soft)',
                    }}
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    {confirmReplace
                      ? t(lang, '再点确认换题', 'Tap again to replace')
                      : t(lang, '换一题', 'Next card')}
                  </button>
                )}
              </div>
            </div>

            {/* Question Text */}
            <div className="space-y-1.5">
              <h3 className="font-serif-editorial text-xl sm:text-2xl font-semibold leading-snug">
                {currentQuestion.text}
              </h3>
              <p className="text-xs" style={{ color: 'var(--ink-faint)' }}>
                {currentQuestion.hint}
              </p>
            </div>

            {/* Blind Input Phase vs Revealed Phase */}
            {!promptRound.revealed ? (
              <div className="space-y-4">
                <div
                  role="status"
                  aria-live="polite"
                  className="flex items-center justify-between px-3.5 py-2.5 rounded-2xl text-xs"
                  style={{ backgroundColor: 'var(--bg-muted)' }}
                >
                  <div className="flex items-center gap-2">
                    <Lock className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--sage)' }} />
                    <span style={{ color: 'var(--ink-soft)' }}>
                      {!partner
                        ? t(lang, '你可以先写下答案，发链接给 TA 进房后瞬间翻牌', 'Lock yours in — send the link so your +1 can flip it with you')
                        : partnerSubmitted
                        ? t(lang, `${partner.nickname} 已锁好答案 ✨ 就等你啦`, `${partner.nickname} locked in their answer ✨ waiting on you`)
                        : partnerTyping
                        ? t(lang, `${partner.nickname} 正在悄悄打字思考…`, `${partner.nickname} is typing quietly...`)
                        : t(lang, `等待 ${partner.nickname} 写下答案`, `Waiting for ${partner.nickname}'s answer`)}
                    </span>
                  </div>
                  {partnerSubmitted && (
                    <span className="text-[11px] font-semibold shrink-0" style={{ color: 'var(--terracotta)' }}>
                      {t(lang, '已锁好', 'LOCKED')}
                    </span>
                  )}
                </div>

                {selfSubmitted && !editingLocked ? (
                  <div
                    className="p-4 rounded-2xl space-y-3"
                    style={{
                      backgroundColor: 'var(--sage-soft)',
                      border: '1px solid var(--sage)',
                    }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold" style={{ color: 'var(--sage)' }}>
                        ✓ {t(lang, '答案已锁好，等对方提交后同步翻牌', 'Answer sealed — flips when both submit')}
                      </span>
                      <button
                        type="button"
                        onClick={() => setEditingLocked(true)}
                        className="inline-flex items-center gap-1 min-h-[34px] px-2.5 rounded-full text-xs font-medium cursor-pointer"
                        style={{ backgroundColor: 'var(--bg-card)', color: 'var(--sage)' }}
                      >
                        <Edit3 className="w-3 h-3" />
                        {t(lang, '修改', 'Edit')}
                      </button>
                    </div>
                    <p className="text-sm leading-relaxed whitespace-pre-wrap">{promptRound.answers[selfId]}</p>

                    {!partner ? (
                      <button
                        type="button"
                        onClick={() => onInvitePartner('text')}
                        className="inline-flex items-center gap-1.5 min-h-[42px] px-4 rounded-full text-xs font-semibold cursor-pointer transition-transform active:scale-95"
                        style={{
                          backgroundColor: copiedInvite ? 'var(--sage-fill)' : 'var(--terracotta-fill)',
                          color: copiedInvite ? 'var(--on-sage)' : 'var(--on-terracotta)',
                        }}
                      >
                        {copiedInvite ? <Check className="w-3.5 h-3.5" /> : <Share2 className="w-3.5 h-3.5" />}
                        {copiedInvite
                          ? t(lang, '邀请文案已复制，发给 TA 吧 ✓', 'Copied! Send it to your +1 ✓')
                          : t(lang, '把链接发给 TA，一起翻开这张牌', 'Send link to flip this card together')}
                      </button>
                    ) : !partner.online ? (
                      <button
                        type="button"
                        onClick={handlePassToPartner}
                        className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 rounded-full text-xs font-semibold cursor-pointer transition-transform active:scale-95"
                        style={{
                          backgroundColor: copiedPass ? 'var(--sage-fill)' : 'var(--bg-card)',
                          color: copiedPass ? 'var(--on-sage)' : 'var(--terracotta)',
                          border: `1px solid ${copiedPass ? 'var(--sage-fill)' : 'var(--terracotta)'}`,
                        }}
                      >
                        {copiedPass ? <Check className="w-3.5 h-3.5" /> : <Share2 className="w-3.5 h-3.5" />}
                        {copiedPass
                          ? t(lang, '已复制悬念文案，去粘贴发给 TA 吧 ✓', 'Copied! Paste to nudge your +1 ✓')
                          : t(lang, `顺手喊 ${partner.nickname} 来翻牌`, `Nudge ${partner.nickname} to flip`)}
                      </button>
                    ) : null}
                  </div>
                ) : currentQuestion.options && currentQuestion.options.length > 0 ? (
                  <div className="space-y-3">
                    <div className="grid grid-cols-1 gap-2">
                      {currentQuestion.options.map((opt, idx) => {
                        const picked = selectedOptionId === opt.id;
                        const letter = String.fromCharCode(65 + idx);
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            aria-pressed={picked}
                            onClick={() => setSelectedOptionId(opt.id)}
                            className="w-full min-h-[48px] px-3.5 py-2.5 rounded-2xl text-left flex items-center gap-3 cursor-pointer transition-all active:scale-[0.99]"
                            style={{
                              backgroundColor: picked ? 'var(--terracotta-soft)' : 'var(--bg-muted)',
                              border: `1.5px solid ${picked ? 'var(--terracotta)' : 'var(--border-warm)'}`,
                              color: 'var(--ink)',
                            }}
                          >
                            <span
                              className="w-6 h-6 rounded-full text-xs font-bold flex items-center justify-center shrink-0"
                              style={{
                                backgroundColor: picked ? 'var(--terracotta-fill)' : 'var(--bg-card)',
                                color: picked ? 'var(--on-terracotta)' : 'var(--ink-soft)',
                              }}
                            >
                              {letter}
                            </span>
                            <span className="text-sm font-medium leading-snug">
                              {lang === 'zh' ? opt.zh : opt.en}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    <input
                      type="text"
                      maxLength={80}
                      value={optionNote}
                      onChange={(e) => setOptionNote(e.target.value)}
                      placeholder={t(lang, '顺手补充一句理由（可不填）', 'Add a quick note (optional)')}
                      className="w-full min-h-[42px] px-3.5 rounded-xl text-base sm:text-sm"
                      style={{
                        backgroundColor: 'var(--bg-muted)',
                        color: 'var(--ink)',
                        border: '1px solid var(--border-warm)',
                      }}
                    />

                    <div className="flex items-center justify-end gap-2">
                      {editingLocked && (
                        <button
                          type="button"
                          onClick={() => setEditingLocked(false)}
                          className="min-h-[44px] px-3.5 rounded-full text-xs font-medium cursor-pointer"
                          style={{ color: 'var(--ink-soft)' }}
                        >
                          {t(lang, '取消', 'Cancel')}
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={!selectedOptionId}
                        onClick={handleSubmit}
                        className="inline-flex items-center gap-1.5 min-h-[44px] px-5 rounded-full text-sm font-semibold cursor-pointer transition-all active:scale-95 disabled:opacity-45 disabled:cursor-not-allowed"
                        style={{ backgroundColor: 'var(--terracotta-fill)', color: 'var(--on-terracotta)' }}
                      >
                        <Send className="w-3.5 h-3.5" />
                        {editingLocked ? t(lang, '更新选择', 'Update pick') : t(lang, '锁好我的选择', 'Lock in pick')}
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    <label htmlFor={answerInputId} className="sr-only">
                      {t(lang, '输入你的回答', 'Write your private answer')}
                    </label>
                    <textarea
                      id={answerInputId}
                      rows={3}
                      maxLength={400}
                      value={draft}
                      onChange={(e) => handleDraftChange(e.target.value)}
                      onKeyDown={(e) => {
                        if ((e.metaKey || e.ctrlKey) && e.key === 'Enter' && draft.trim()) {
                          e.preventDefault();
                          handleSubmit();
                        }
                      }}
                      placeholder={t(lang, '悄悄写下你的想法，翻牌前对方完全看不到…', 'Write quietly — hidden until both of you submit...')}
                      className="w-full p-3.5 rounded-2xl text-base sm:text-sm resize-none leading-relaxed"
                      style={{
                        backgroundColor: 'var(--bg-muted)',
                        color: 'var(--ink)',
                        border: '1px solid var(--border-warm)',
                      }}
                    />
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs tabular-nums" style={{ color: 'var(--ink-faint)' }}>
                        {draft.length}/400
                      </span>
                      <div className="flex items-center gap-2">
                        {editingLocked && (
                          <button
                            type="button"
                            onClick={() => {
                              setDraft(promptRound.answers[selfId] ?? '');
                              setEditingLocked(false);
                            }}
                            className="min-h-[44px] px-3.5 rounded-full text-xs font-medium cursor-pointer"
                            style={{ color: 'var(--ink-soft)' }}
                          >
                            {t(lang, '取消', 'Cancel')}
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={!draft.trim()}
                          onClick={handleSubmit}
                          className="inline-flex items-center gap-1.5 min-h-[44px] px-5 rounded-full text-sm font-semibold cursor-pointer transition-all active:scale-95 disabled:opacity-45 disabled:cursor-not-allowed"
                          style={{ backgroundColor: 'var(--terracotta-fill)', color: 'var(--on-terracotta)' }}
                        >
                          <Send className="w-3.5 h-3.5" />
                          {editingLocked ? t(lang, '更新答案', 'Update answer') : t(lang, '锁好答案', 'Lock in answer')}
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              /* Revealed Dual Cards */
              <div className="space-y-4">
                {isQuickPickMatch && (
                  <div
                    role="status"
                    className="px-4 py-2.5 rounded-2xl text-xs sm:text-sm font-semibold flex items-center justify-center gap-2"
                    style={{
                      backgroundColor: 'var(--terracotta-soft)',
                      color: 'var(--terracotta)',
                      border: '1px solid var(--terracotta)',
                    }}
                  >
                    <Sparkles className="w-4 h-4 shrink-0" />
                    <span>{t(lang, '心有灵犀！你们不约而同选了同一个答案', 'In sync! You both picked the exact same option')}</span>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {Object.entries(promptRound.answers).map(([memberId, answer]) => {
                    const member = members.find((m) => m.id === memberId);
                    const isSelf = memberId === selfId;
                    const reaction = promptRound.reactions[memberId];
                    const reactionMeta = reaction ? REACTIONS.find((r) => r.id === reaction) : null;

                    return (
                      <div
                        key={memberId}
                        className="rounded-2xl p-4 space-y-3 flex flex-col justify-between"
                        style={{
                          backgroundColor: isSelf ? 'var(--sage-soft)' : 'var(--terracotta-soft)',
                          border: `1px solid ${isSelf ? 'var(--sage)' : 'var(--terracotta)'}`,
                        }}
                      >
                        <div className="space-y-2.5">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <AvatarIcon avatar={member?.avatar ?? 'cat'} size={28} />
                              <span className="text-xs font-semibold truncate">
                                {member?.nickname ?? 'Member'}
                              </span>
                            </div>
                            {reactionMeta && (
                              <span
                                className="text-xs px-2.5 py-0.5 rounded-full"
                                style={{ backgroundColor: 'var(--bg-card)', color: 'var(--ink)' }}
                              >
                                {reactionMeta.emoji} {t(lang, reactionMeta.zh, reactionMeta.en)}
                              </span>
                            )}
                          </div>
                          <p className="text-sm leading-relaxed whitespace-pre-wrap">{answer}</p>
                        </div>

                        {!isSelf && (
                          <div className="grid grid-cols-4 gap-1.5 pt-1">
                            {REACTIONS.map((r) => {
                              const active = reaction === r.id;
                              return (
                                <button
                                  key={r.id}
                                  type="button"
                                  aria-label={t(
                                    lang,
                                    active ? `取消「${r.zh}」贴纸` : `贴上「${r.zh}」贴纸`,
                                    active ? `Remove ${r.en} reaction` : `React with ${r.en}`
                                  )}
                                  aria-pressed={active}
                                  onClick={() => onReact(promptRound.roundId, memberId, r.id)}
                                  className="min-h-[38px] px-1.5 rounded-full inline-flex items-center justify-center gap-1 text-[11px] sm:text-xs font-medium transition-transform active:scale-95 cursor-pointer truncate"
                                  style={{
                                    backgroundColor: active ? 'var(--bg-card)' : 'var(--bg-muted)',
                                    color: active ? 'var(--terracotta)' : 'var(--ink-soft)',
                                    border: `1.5px solid ${active ? 'var(--terracotta)' : 'var(--border-warm)'}`,
                                  }}
                                >
                                  <span className="text-sm leading-none shrink-0">{r.emoji}</span>
                                  <span className="truncate">{t(lang, r.zh, r.en)}</span>
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Polaroid Preview Export & Next Card CTA */}
                <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={handleExportCurrent}
                    className="inline-flex items-center gap-2 min-h-[44px] px-5 rounded-full text-sm font-semibold cursor-pointer transition-transform active:scale-95"
                    style={{ backgroundColor: 'var(--sage-fill)', color: 'var(--on-sage)' }}
                  >
                    <Download className="w-4 h-4" />
                    {t(lang, '存图 / 分享拍立得', 'Save / Share Polaroid')}
                  </button>

                  <button
                    type="button"
                    onClick={() => dealCardFromPack(selectedPack)}
                    className="inline-flex items-center gap-1.5 min-h-[44px] px-4 rounded-full text-sm font-medium cursor-pointer"
                    style={{
                      backgroundColor: 'var(--bg-muted)',
                      color: 'var(--ink)',
                    }}
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    {t(lang, '再抽下一张', 'Draw next card')}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Revealed History Archive */}
      {promptHistory.length > 0 && (
        <section className="nook-card rounded-[20px] p-4 sm:p-5 space-y-3">
          <button
            type="button"
            onClick={() => setShowHistory((v) => !v)}
            aria-expanded={showHistory}
            className="w-full min-h-[36px] flex items-center justify-between text-left cursor-pointer"
          >
            <span className="text-sm font-semibold">
              {t(lang, `已翻开的默契卡片（${promptHistory.length}）`, `Revealed Prompt Keepsakes (${promptHistory.length})`)}
            </span>
            <span className="text-xs font-medium" style={{ color: 'var(--ink-soft)' }}>
              {showHistory ? t(lang, '收起', 'Hide') : t(lang, '展开回顾', 'View all')}
            </span>
          </button>

          {showHistory && (
            <div className="space-y-3 pt-1">
              {promptHistory.map((item) => {
                const card = getPromptById(item.promptId);
                const qText = item.customQuestion ?? (card ? (lang === 'zh' ? card.zh : card.en) : null);
                if (!qText) return null;
                return (
                  <div
                    key={item.roundId}
                    className="rounded-2xl p-3.5 space-y-2.5"
                    style={{ backgroundColor: 'var(--bg-muted)' }}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-serif-editorial font-semibold">{qText}</p>
                      <button
                        type="button"
                        onClick={() => handleExportHistory(item)}
                        aria-label={t(lang, '生成拍立得长图', 'Preview Polaroid')}
                        className="shrink-0 w-10 h-10 rounded-xl flex items-center justify-center cursor-pointer"
                        style={{ backgroundColor: 'var(--bg-card)', color: 'var(--sage)' }}
                      >
                        <Download className="w-4 h-4" />
                      </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {Object.entries(item.answers).map(([mid, ans]) => {
                        const snap = item.memberSnapshots[mid];
                        const rId = item.reactions[mid];
                        const rMeta = rId ? REACTIONS.find((r) => r.id === rId) : null;
                        return (
                          <div
                            key={mid}
                            className="p-2.5 rounded-xl text-xs space-y-1"
                            style={{ backgroundColor: 'var(--bg-card)' }}
                          >
                            <div className="flex items-center justify-between gap-1.5">
                              <span className="font-semibold truncate" style={{ color: 'var(--ink-soft)' }}>
                                {snap?.nickname ?? 'Member'}
                              </span>
                              {rMeta && (
                                <span
                                  className="text-[11px] px-2 py-0.5 rounded-full shrink-0"
                                  style={{ backgroundColor: 'var(--bg-muted)', color: 'var(--ink)' }}
                                >
                                  {rMeta.emoji} {t(lang, rMeta.zh, rMeta.en)}
                                </span>
                              )}
                            </div>
                            <p className="leading-relaxed">{ans}</p>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}
        </>
      )}
    </div>
  );
}

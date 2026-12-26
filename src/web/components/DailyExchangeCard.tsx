import { useId, useMemo, useState } from 'react';
import { getTodayKey } from '@shared/dailyContent';
import {
  DAILY_EXCHANGE_MOODS,
  DAILY_EXCHANGE_PROMPTS,
  getDailyExchangeMoodLabel,
  getDailyExchangePrompt,
  getDailyExchangePromptById,
} from '@shared/dailyExchange';
import { REACTIONS, t } from '@shared/i18n';
import type {
  DailyExchangeDay,
  DailyExchangeMoodId,
  Lang,
  ReactionId,
  RoomMember,
} from '@shared/protocol';
import { audioEngine } from '@web/lib/audioEngine';
import { createPrivateId, triggerHaptic } from '@web/lib/storage';
import { Check, ChevronDown, ChevronUp, Feather, Lock, RefreshCw, Share2 } from 'lucide-react';
import { AvatarIcon } from './AvatarIcon';

interface DailyExchangeCardProps {
  lang: Lang;
  roomId: string;
  selfId: string;
  members: RoomMember[];
  exchanges: DailyExchangeDay[];
  onSubmit: (payload: {
    dateKey: string;
    promptId: string;
    text: string;
    moodTag?: DailyExchangeMoodId;
    requestId: string;
  }) => void;
  onReact: (dateKey: string, targetMemberId: string, reaction: ReactionId) => void;
}

export function DailyExchangeCard({
  lang,
  roomId,
  selfId,
  members,
  exchanges,
  onSubmit,
  onReact,
}: DailyExchangeCardProps) {
  const todayKey = getTodayKey();
  const partner = members.find((m) => m.id !== selfId) ?? null;
  const todayDay = exchanges.find((d) => d.dateKey === todayKey) ?? null;
  const pastDays = exchanges.filter((d) => d.dateKey !== todayKey && d.revealed);

  const defaultPrompt = useMemo(() => getDailyExchangePrompt(todayKey, roomId), [todayKey, roomId]);
  const [customPromptIndex, setCustomPromptIndex] = useState<number | null>(null);
  const activePrompt = useMemo(() => {
    if (todayDay?.promptId) {
      return getDailyExchangePromptById(todayDay.promptId) ?? defaultPrompt;
    }
    if (customPromptIndex !== null) {
      return DAILY_EXCHANGE_PROMPTS[customPromptIndex % DAILY_EXCHANGE_PROMPTS.length];
    }
    return defaultPrompt;
  }, [todayDay?.promptId, customPromptIndex, defaultPrompt]);

  const selfEntry = todayDay?.entries?.[selfId];
  const partnerEntry = partner ? todayDay?.entries?.[partner.id] : undefined;
  const bothRevealed = Boolean(todayDay?.revealed);
  const partnerWaitingOnMe = Boolean(partnerEntry && !selfEntry && !bothRevealed);

  const [composerOpen, setComposerOpen] = useState<boolean>(partnerWaitingOnMe);
  const [editingSelf, setEditingSelf] = useState<boolean>(false);
  const [draft, setDraft] = useState<string>(selfEntry?.text ?? '');
  const [moodTag, setMoodTag] = useState<DailyExchangeMoodId | undefined>(selfEntry?.moodTag);
  const [showArchive, setShowArchive] = useState<boolean>(false);
  const [copiedNudge, setCopiedNudge] = useState<boolean>(false);
  const inputId = useId();

  const handleShufflePrompt = () => {
    const baseIdx = DAILY_EXCHANGE_PROMPTS.findIndex((p) => p.id === activePrompt.id);
    setCustomPromptIndex((baseIdx + 1) % DAILY_EXCHANGE_PROMPTS.length);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = draft.trim();
    if (!clean) return;
    triggerHaptic(14);
    audioEngine.playGentleChime(partnerEntry ? 'reveal' : 'lamp');
    onSubmit({
      dateKey: todayKey,
      promptId: activePrompt.id,
      text: clean,
      moodTag,
      requestId: createPrivateId(),
    });
    setEditingSelf(false);
    setComposerOpen(false);
  };

  const handleCopyInvite = async () => {
    const url = window.location.href.split('?')[0].split('#')[0];
    const msg =
      lang === 'zh'
        ? `我把今天的一件小事封在咱俩窗台啦，写完你的就能一起拆开 👉 ${url}`
        : `I sealed a small moment from my day on our windowsill — write yours to reveal both 👉 ${url}`;
    try {
      await navigator.clipboard.writeText(msg);
      setCopiedNudge(true);
      window.setTimeout(() => setCopiedNudge(false), 2400);
    } catch {
      // ignore
    }
  };

  return (
    <section
      data-testid="daily-exchange-card"
      className="nook-card rounded-[20px] p-4 sm:p-5 space-y-3"
      aria-label={t(lang, '今晚交换一件小事', "Tonight's quiet exchange")}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-start gap-2.5 min-w-0">
          <div
            className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0 mt-0.5"
            style={{
              backgroundColor: partnerWaitingOnMe ? 'var(--terracotta-soft)' : 'var(--sage-soft)',
              color: partnerWaitingOnMe ? 'var(--terracotta)' : 'var(--sage)',
            }}
          >
            <Feather className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h2 className="font-serif-editorial text-base font-semibold flex items-center gap-1.5 flex-wrap">
              <span>{t(lang, '今晚交换一件小事', "Tonight's Quiet Exchange")}</span>
              {bothRevealed && (
                <span
                  className="text-[11px] font-sans font-semibold px-2 py-0.5 rounded-full"
                  style={{ backgroundColor: 'var(--sage-soft)', color: 'var(--sage)' }}
                >
                  {t(lang, '今日已拆封', 'Shared today')}
                </span>
              )}
              {partnerWaitingOnMe && (
                <span
                  className="text-[11px] font-sans font-semibold px-2 py-0.5 rounded-full"
                  style={{ backgroundColor: 'var(--terracotta-fill)', color: 'var(--on-terracotta)' }}
                >
                  {t(lang, `${partner?.nickname ?? 'TA'} 已封好`, `${partner?.nickname ?? 'Partner'} sealed theirs`)}
                </span>
              )}
            </h2>
            <p className="text-xs leading-relaxed mt-0.5" style={{ color: 'var(--ink-soft)' }}>
              {t(lang, activePrompt.zh, activePrompt.en)}
            </p>
          </div>
        </div>

        {!todayDay && (
          <button
            type="button"
            onClick={handleShufflePrompt}
            aria-label={t(lang, '换一句温柔引子', 'Try another gentle prompt')}
            className="w-8 h-8 rounded-full flex items-center justify-center shrink-0 cursor-pointer transition-transform active:rotate-45"
            style={{ backgroundColor: 'var(--bg-muted)', color: 'var(--ink-soft)' }}
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* State 1: Both submitted & revealed */}
      {bothRevealed && todayDay ? (
        <div className="space-y-2.5">
          {members.map((m) => {
            const entry = todayDay.entries[m.id];
            if (!entry) return null;
            const isSelf = m.id === selfId;
            const reactionMap = todayDay.reactions?.[m.id] ?? {};
            const myReaction = reactionMap[selfId];
            const partnerReaction = partner ? reactionMap[partner.id] : undefined;
            return (
              <div
                key={m.id}
                className="rounded-2xl p-3.5 space-y-2"
                style={{
                  backgroundColor: isSelf ? 'var(--bg-muted)' : 'var(--terracotta-soft)',
                  border: `1px solid ${isSelf ? 'var(--border-warm)' : 'var(--terracotta)'}`,
                }}
              >
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <AvatarIcon avatar={entry.authorAvatar} size={22} />
                    <span className="text-xs font-semibold truncate">{entry.authorName}</span>
                    {entry.moodTag && (
                      <span
                        className="text-[11px] px-2 py-0.5 rounded-full font-medium"
                        style={{ backgroundColor: 'var(--bg-card)', color: 'var(--ink-soft)' }}
                      >
                        {getDailyExchangeMoodLabel(entry.moodTag, lang)}
                      </span>
                    )}
                  </div>
                  {isSelf && partnerReaction && (
                    <span className="text-xs" style={{ color: 'var(--terracotta)' }}>
                      {REACTIONS.find((r) => r.id === partnerReaction)?.emoji}{' '}
                      {t(lang, 'TA 暖心收到', 'Received warmly')}
                    </span>
                  )}
                </div>

                <p className="text-sm leading-relaxed whitespace-pre-wrap break-words">
                  {entry.text}
                </p>

                {!isSelf && (
                  <div className="flex items-center gap-1.5 pt-0.5">
                    {REACTIONS.map((r) => {
                      const active = myReaction === r.id;
                      return (
                        <button
                          key={r.id}
                          type="button"
                          aria-pressed={active}
                          onClick={() => {
                            triggerHaptic(8);
                            onReact(todayKey, m.id, r.id);
                          }}
                          className="min-h-[32px] px-2.5 rounded-full text-xs inline-flex items-center gap-1 cursor-pointer transition-transform active:scale-95"
                          style={{
                            backgroundColor: active ? 'var(--bg-card)' : 'rgba(255,255,255,0.45)',
                            border: `1px solid ${active ? 'var(--terracotta)' : 'transparent'}`,
                            color: 'var(--ink)',
                          }}
                        >
                          <span>{r.emoji}</span>
                          <span>{t(lang, r.zh, r.en)}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : selfEntry && !editingSelf ? (
        /* State 2: Self sealed, waiting for partner */
        <div
          className="rounded-2xl p-3.5 space-y-2.5"
          style={{ backgroundColor: 'var(--bg-muted)', border: '1px solid var(--border-warm)' }}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold" style={{ color: 'var(--sage)' }}>
              <Lock className="w-3.5 h-3.5" />
              {t(lang, '你的今日小事已封好，等 TA 写完一起拆开', 'Yours is sealed — both open together once they write')}
            </span>
            <button
              type="button"
              onClick={() => {
                setDraft(selfEntry.text);
                setMoodTag(selfEntry.moodTag);
                setEditingSelf(true);
              }}
              className="text-xs font-medium cursor-pointer"
              style={{ color: 'var(--ink-soft)' }}
            >
              {t(lang, '改一下', 'Edit')}
            </button>
          </div>
          <p className="text-sm leading-relaxed whitespace-pre-wrap break-words" style={{ color: 'var(--ink)' }}>
            {selfEntry.text}
          </p>
          <button
            type="button"
            onClick={() => void handleCopyInvite()}
            className="inline-flex items-center gap-1.5 min-h-[34px] px-3 rounded-full text-xs font-semibold cursor-pointer"
            style={{
              backgroundColor: copiedNudge ? 'var(--sage-fill)' : 'var(--bg-card)',
              color: copiedNudge ? 'var(--on-sage)' : 'var(--terracotta)',
            }}
          >
            {copiedNudge ? <Check className="w-3.5 h-3.5" /> : <Share2 className="w-3.5 h-3.5" />}
            <span>
              {copiedNudge
                ? t(lang, '已复制，顺手发给 TA 吧 ✓', 'Copied! Send to your +1 ✓')
                : t(lang, '顺手喊 TA 来交换今日小事', 'Invite +1 to exchange')}
            </span>
          </button>
        </div>
      ) : !composerOpen && !editingSelf ? (
        /* State 3: Quiet collapsed CTA before writing */
        <button
          type="button"
          onClick={() => setComposerOpen(true)}
          className="w-full min-h-[46px] px-4 py-2.5 rounded-2xl flex items-center justify-between gap-2 text-left cursor-pointer transition-transform active:scale-[0.99]"
          style={{
            backgroundColor: partnerWaitingOnMe ? 'var(--terracotta-soft)' : 'var(--bg-muted)',
            border: `1px solid ${partnerWaitingOnMe ? 'var(--terracotta)' : 'var(--border-warm)'}`,
          }}
        >
          <span className="text-xs sm:text-sm font-medium" style={{ color: 'var(--ink)' }}>
            {partnerWaitingOnMe
              ? t(
                  lang,
                  `写下你的 1–2 句话，立刻一起拆开 ${partner?.nickname ?? 'TA'} 的今天`,
                  `Write 1–2 lines to reveal ${partner?.nickname ?? 'their'} day together`
                )
              : t(lang, '写下今天真实的一件小事（想写哪天就哪天，不打卡）', 'Share one real moment from today (zero streaks)')}
          </span>
          <span
            className="px-3 py-1 rounded-full text-xs font-semibold shrink-0"
            style={{
              backgroundColor: partnerWaitingOnMe ? 'var(--terracotta-fill)' : 'var(--sage-fill)',
              color: partnerWaitingOnMe ? 'var(--on-terracotta)' : 'var(--on-sage)',
            }}
          >
            {t(lang, '写一句', 'Write')}
          </span>
        </button>
      ) : (
        /* State 4: Gentle composer */
        <form onSubmit={handleSubmit} className="space-y-2.5">
          <div className="flex flex-wrap gap-1.5">
            {DAILY_EXCHANGE_MOODS.map((m) => {
              const active = moodTag === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setMoodTag(active ? undefined : m.id)}
                  className="min-h-[34px] px-2.5 rounded-full text-xs font-medium cursor-pointer transition-all"
                  style={{
                    backgroundColor: active ? 'var(--sage-soft)' : 'var(--bg-muted)',
                    color: active ? 'var(--sage)' : 'var(--ink-soft)',
                    border: `1px solid ${active ? 'var(--sage)' : 'transparent'}`,
                  }}
                >
                  {m.emoji} {t(lang, m.zh, m.en)}
                </button>
              );
            })}
          </div>

          <label htmlFor={inputId} className="sr-only">
            {t(lang, '写下今天想分享的一件小事', 'Write one small moment from today')}
          </label>
          <textarea
            id={inputId}
            rows={3}
            maxLength={360}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={t(
              lang,
              '一两句就好，开心、委屈或发呆都可以。在 TA 也写完前，这里会先替你封好…',
              'Just a line or two—warm, tired, or ordinary. Sealed gently until both of you share...'
            )}
            className="w-full rounded-2xl p-3.5 text-base sm:text-sm leading-relaxed resize-none"
            style={{
              backgroundColor: 'var(--bg-muted)',
              color: 'var(--ink)',
              border: '1px solid var(--border-warm)',
            }}
          />

          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => {
                setComposerOpen(false);
                setEditingSelf(false);
              }}
              className="min-h-[40px] px-3 text-xs font-medium cursor-pointer"
              style={{ color: 'var(--ink-soft)' }}
            >
              {t(lang, '先收起', 'Later')}
            </button>
            <button
              type="submit"
              disabled={!draft.trim()}
              className="min-h-[42px] px-5 rounded-xl text-xs font-semibold cursor-pointer transition-transform active:scale-95 disabled:opacity-45"
              style={{
                backgroundColor: partnerEntry ? 'var(--terracotta-fill)' : 'var(--sage-fill)',
                color: partnerEntry ? 'var(--on-terracotta)' : 'var(--on-sage)',
              }}
            >
              {partnerEntry
                ? t(lang, '提交并一起拆开 ✨', 'Submit & Reveal Both ✨')
                : t(lang, '封好今天的小事', 'Seal for Tonight')}
            </button>
          </div>
        </form>
      )}

      {/* Past Shared Nights Archive (Zero streak numbers!) */}
      {pastDays.length > 0 && (
        <div className="pt-1" style={{ borderTop: '1px solid var(--border-warm)' }}>
          <button
            type="button"
            onClick={() => setShowArchive((v) => !v)}
            aria-expanded={showArchive}
            className="w-full flex items-center justify-between min-h-[34px] text-xs font-medium cursor-pointer"
            style={{ color: 'var(--ink-soft)' }}
          >
            <span>
              {t(lang, `一起交换过的夜晚（${pastDays.length} 次）`, `Past quiet evenings (${pastDays.length})`)}
            </span>
            {showArchive ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>

          {showArchive && (
            <div className="space-y-2.5 pt-2">
              {pastDays.slice(0, 7).map((day) => {
                const p = getDailyExchangePromptById(day.promptId);
                return (
                  <div
                    key={day.dateKey}
                    className="rounded-xl p-3 space-y-1.5"
                    style={{ backgroundColor: 'var(--bg-muted)' }}
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px]" style={{ color: 'var(--ink-faint)' }}>
                      <span className="truncate">{p ? t(lang, p.zh, p.en) : day.dateKey}</span>
                      <span className="shrink-0">{day.dateKey}</span>
                    </div>
                    {Object.values(day.entries).map((entry) => (
                      <p key={entry.authorId} className="text-xs leading-relaxed break-words">
                        <span className="font-semibold">{entry.authorName}：</span>
                        {entry.text}
                      </p>
                    ))}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </section>
  );
}

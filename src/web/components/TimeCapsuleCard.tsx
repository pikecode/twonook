import { useId, useState } from 'react';
import { getCapsuleStatusForViewer } from '@shared/capsule';
import { t } from '@shared/i18n';
import type { Lang, RoomMember, TimeCapsule } from '@shared/protocol';
import {
  CalendarPlus,
  Check,
  Clock,
  Feather,
  Lock,
  Mail,
  MailOpen,
  Reply,
  Send,
  Share2,
  Trash2,
} from 'lucide-react';
import { downloadCapsuleIcs } from '@web/lib/calendarExport';
import { AvatarIcon } from './AvatarIcon';

interface TimeCapsuleCardProps {
  lang: Lang;
  capsules: TimeCapsule[];
  members: RoomMember[];
  selfId: string;
  serverNow?: number;
  onCreateCapsule: (
    title: string,
    unlockAt: number,
    letter: string,
    immediate?: boolean
  ) => void;
  onSealCapsule: (capsuleId: string, letter: string) => void;
  onReplyCapsule: (
    capsuleId: string,
    letter: string,
    unlockAt?: number,
    immediate?: boolean
  ) => void;
  onDeleteCapsuleReply: (capsuleId: string, replyId: string) => void;
  onDeleteCapsule: (capsuleId: string) => void;
}

const CREATE_DELAY_PRESETS = [
  { id: 'now', ms: 0, immediate: true, zh: '即刻寄出', en: 'Send now' },
  { id: '1d', ms: 24 * 3600 * 1000, immediate: false, zh: '明天此时', en: 'Tomorrow' },
  { id: '3d', ms: 3 * 24 * 3600 * 1000, immediate: false, zh: '3 天后', en: '3 days' },
  { id: '7d', ms: 7 * 24 * 3600 * 1000, immediate: false, zh: '7 天后', en: '7 days' },
  { id: '30d', ms: 30 * 24 * 3600 * 1000, immediate: false, zh: '30 天后', en: '30 days' },
];

const REPLY_DELAY_PRESETS = [
  { id: 'now', ms: 0, immediate: true, zh: '即刻寄达', en: 'Send now' },
  { id: '1h', ms: 3600 * 1000, immediate: false, zh: '1 小时后', en: 'In 1h' },
  { id: '1d', ms: 24 * 3600 * 1000, immediate: false, zh: '明天此时', en: 'Tomorrow' },
  { id: '3d', ms: 3 * 24 * 3600 * 1000, immediate: false, zh: '3 天后', en: '3 days' },
  { id: '7d', ms: 7 * 24 * 3600 * 1000, immediate: false, zh: '7 天后', en: '7 days' },
];

const MAX_REPLIES_PER_CAPSULE = 30;

function formatCountdown(lang: Lang, unlockAt: number, nowMs: number): string {
  const diffMs = Math.max(0, unlockAt - nowMs);
  const mins = Math.ceil(diffMs / 60_000);
  if (mins < 60) {
    return lang === 'zh' ? `约 ${mins} 分钟后拆封` : `Opens in ~${mins}m`;
  }
  const hrs = Math.ceil(diffMs / 3_600_000);
  if (hrs < 48) {
    return lang === 'zh' ? `约 ${hrs} 小时后拆封` : `Opens in ~${hrs}h`;
  }
  const days = Math.ceil(diffMs / (24 * 3_600_000));
  return lang === 'zh' ? `还有 ${days} 天拆封` : `Opens in ${days}d`;
}

function formatPostmark(lang: Lang, timestamp: number, includeTime = false): string {
  const date = new Date(timestamp);
  try {
    return new Intl.DateTimeFormat(lang === 'zh' ? 'zh-CN' : 'en', {
      month: 'short',
      day: 'numeric',
      ...(includeTime ? { hour: '2-digit', minute: '2-digit', hour12: false } : {}),
    }).format(date);
  } catch {
    return '';
  }
}

export function TimeCapsuleCard({
  lang,
  capsules,
  members,
  selfId,
  serverNow,
  onCreateCapsule,
  onSealCapsule,
  onReplyCapsule,
  onDeleteCapsuleReply,
  onDeleteCapsule,
}: TimeCapsuleCardProps) {
  const [composerOpen, setComposerOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [delayId, setDelayId] = useState('now');
  const [letter, setLetter] = useState('');

  // Pre-unlock seal form (partner slipping a letter into an unopened slow capsule)
  const [sealTargetId, setSealTargetId] = useState<string | null>(null);
  const [sealLetter, setSealLetter] = useState('');

  // Post-unlock correspondence reply form
  const [replyComposerId, setReplyComposerId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState('');
  const [replyDelayId, setReplyDelayId] = useState('now');

  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [calendarAddedId, setCalendarAddedId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [confirmDeleteReplyKey, setConfirmDeleteReplyKey] = useState<string | null>(null);

  const titleId = useId();
  const letterId = useId();

  const nowMs = serverNow ?? Date.now();
  const partner = members.find((m) => m.id !== selfId) ?? null;
  const partnerName = partner?.nickname ?? t(lang, 'TA', 'Partner');

  const selectedCreatePreset =
    CREATE_DELAY_PRESETS.find((p) => p.id === delayId) ?? CREATE_DELAY_PRESETS[0];
  const selectedReplyPreset =
    REPLY_DELAY_PRESETS.find((p) => p.id === replyDelayId) ?? REPLY_DELAY_PRESETS[0];

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanLetter = letter.trim();
    if (!cleanLetter) return;
    const preset = selectedCreatePreset;
    const cleanTitle =
      title.trim() ||
      (preset.immediate
        ? t(lang, `寄给 ${partnerName} 的一封信`, `A letter for ${partnerName}`)
        : lang === 'zh'
        ? `给 ${preset.zh}的我们`
        : `For us · ${preset.en}`);
    const unlockAt = preset.immediate ? Date.now() : Date.now() + preset.ms;
    onCreateCapsule(cleanTitle, unlockAt, cleanLetter, preset.immediate);
    setTitle('');
    setLetter('');
    setComposerOpen(false);
  };

  const handleSealCapsule = (e: React.FormEvent, capsuleId: string) => {
    e.preventDefault();
    const clean = sealLetter.trim();
    if (!clean) return;
    onSealCapsule(capsuleId, clean);
    setSealLetter('');
    setSealTargetId(null);
  };

  const handleSendReply = (e: React.FormEvent, capsuleId: string) => {
    e.preventDefault();
    const clean = replyText.trim();
    if (!clean) return;
    const preset = selectedReplyPreset;
    const unlockAt = preset.immediate ? undefined : Date.now() + preset.ms;
    onReplyCapsule(capsuleId, clean, unlockAt, preset.immediate);
    setReplyText('');
    setReplyDelayId('now');
    setReplyComposerId(null);
  };

  const handleCopyNudge = async (capsule: TimeCapsule, kind: 'seal' | 'read') => {
    const url = window.location.href.split('?')[0];
    const msg =
      kind === 'seal'
        ? lang === 'zh'
          ? `我在 TwoNook 窗台封了一封慢递信「${capsule.title}」，你也进来塞一封，到期一起拆开吧 👉 ${url}`
          : `I sealed a time capsule “${capsule.title}” in our nook — slip your letter inside before it opens 👉 ${url}`
        : lang === 'zh'
        ? `我在 TwoNook 窗台给你写了封信「${capsule.title}」，有空来拆开读读，等你的回信呀 👉 ${url}`
        : `I left a letter “${capsule.title}” on our TwoNook sill — open it whenever you're free and write back 👉 ${url}`;
    try {
      await navigator.clipboard.writeText(msg);
      setCopiedId(capsule.id);
      window.setTimeout(() => setCopiedId((c) => (c === capsule.id ? null : c)), 2400);
    } catch {
      // ignore clipboard restriction
    }
  };

  if (capsules.length === 0 && !composerOpen) {
    return (
      <button
        type="button"
        onClick={() => setComposerOpen(true)}
        className="w-full nook-card rounded-2xl px-4 min-h-[48px] flex items-center justify-between gap-2 text-left cursor-pointer transition-all active:scale-[0.99]"
      >
        <span className="inline-flex items-center gap-2 min-w-0">
          <Mail className="w-4 h-4 shrink-0" style={{ color: 'var(--sage)' }} />
          <span className="text-xs sm:text-sm truncate" style={{ color: 'var(--ink-soft)' }}>
            {t(
              lang,
              '给 TA 写一封信或封一封慢递信，收信后可来回通信…',
              'Write a letter or slow time capsule — reply back & forth...'
            )}
          </span>
        </span>
        <span className="text-xs font-semibold shrink-0" style={{ color: 'var(--sage)' }}>
          {t(lang, '写一封', 'Write')}
        </span>
      </button>
    );
  }

  return (
    <section className="nook-card rounded-[20px] p-4 sm:p-5 space-y-3.5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-serif-editorial text-base font-semibold flex items-center gap-2">
          <Mail className="w-4 h-4" style={{ color: 'var(--sage)' }} />
          {t(lang, '窗台书信 · 慢递信', 'Letters & Capsules')}
        </h2>
        <button
          type="button"
          onClick={() => setComposerOpen((v) => !v)}
          className="text-xs font-semibold min-h-[32px] px-2.5 rounded-full cursor-pointer"
          style={{
            backgroundColor: composerOpen ? 'var(--bg-muted)' : 'var(--sage-soft)',
            color: composerOpen ? 'var(--ink-soft)' : 'var(--sage)',
          }}
        >
          {composerOpen ? t(lang, '收起', 'Close') : t(lang, '+ 写一封信', '+ New letter')}
        </button>
      </div>

      {composerOpen && (
        <form
          onSubmit={handleCreate}
          className="rounded-2xl p-3.5 space-y-3"
          style={{ backgroundColor: 'var(--bg-muted)', border: '1px solid var(--border-warm)' }}
        >
          <div className="space-y-1.5">
            <label htmlFor={titleId} className="text-xs font-semibold block" style={{ color: 'var(--ink-soft)' }}>
              {t(lang, '给这封信起个标题（可选）', 'Letter subject (optional)')}
            </label>
            <input
              id={titleId}
              type="text"
              maxLength={48}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={t(
                lang,
                '例如：今晚想对你说的话 / 给下周末的我们',
                'e.g. Tonight on my mind / For us next week'
              )}
              className="w-full min-h-[42px] px-3 rounded-xl text-base sm:text-sm"
              style={{
                backgroundColor: 'var(--bg-card)',
                color: 'var(--ink)',
                border: '1px solid var(--border-warm)',
              }}
            />
          </div>

          <div className="space-y-1.5">
            <span className="text-xs font-semibold block" style={{ color: 'var(--ink-soft)' }}>
              {t(lang, '什么时候送达对方窗台？', 'When should this letter arrive?')}
            </span>
            <div className="flex flex-wrap gap-1.5">
              {CREATE_DELAY_PRESETS.map((p) => {
                const active = delayId === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setDelayId(p.id)}
                    className="min-h-[36px] px-2.5 rounded-xl text-xs font-semibold cursor-pointer"
                    style={{
                      backgroundColor: active
                        ? p.immediate
                          ? 'var(--terracotta-fill)'
                          : 'var(--sage-fill)'
                        : 'var(--bg-card)',
                      color: active
                        ? p.immediate
                          ? 'var(--on-terracotta)'
                          : 'var(--on-sage)'
                        : 'var(--ink-soft)',
                      border: active ? 'none' : '1px solid var(--border-warm)',
                    }}
                  >
                    {t(lang, p.zh, p.en)}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor={letterId} className="text-xs font-semibold block" style={{ color: 'var(--ink-soft)' }}>
                {selectedCreatePreset.immediate
                  ? t(lang, '写下你想说的话（寄出后对方收到即可回信）', 'Write your letter (your +1 can reply once received)')
                  : t(lang, '写下你的那一封信（到期前对方完全看不到）', 'Write your letter (sealed until unlock day)')}
              </label>
              {letter.length > 700 && (
                <span className="text-[11px] tabular-nums" style={{ color: 'var(--ink-faint)' }}>
                  {letter.length}/1000
                </span>
              )}
            </div>
            <textarea
              id={letterId}
              rows={3}
              maxLength={1000}
              value={letter}
              onChange={(e) => setLetter(e.target.value)}
              placeholder={
                selectedCreatePreset.immediate
                  ? t(lang, '见字如晤，慢慢写给对方读…', 'Take your time — write something warm for them to open...')
                  : t(lang, '想对几天后的自己和对方说点什么…', 'Something for both of you to open in the future...')
              }
              className="w-full p-3 rounded-xl text-base sm:text-sm resize-none leading-relaxed"
              style={{
                backgroundColor: 'var(--bg-card)',
                color: 'var(--ink)',
                border: '1px solid var(--border-warm)',
              }}
            />
          </div>

          <button
            type="submit"
            disabled={!letter.trim()}
            className="w-full min-h-[44px] rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-45"
            style={{
              backgroundColor: selectedCreatePreset.immediate
                ? 'var(--terracotta-fill)'
                : 'var(--sage-fill)',
              color: selectedCreatePreset.immediate ? 'var(--on-terracotta)' : 'var(--on-sage)',
            }}
          >
            {selectedCreatePreset.immediate ? (
              <Send className="w-3.5 h-3.5" />
            ) : (
              <Lock className="w-3.5 h-3.5" />
            )}
            {selectedCreatePreset.immediate
              ? t(lang, '寄出这封信', 'Send letter')
              : t(lang, '封进窗台抽屉', 'Seal into windowsill drawer')}
          </button>
        </form>
      )}

      {capsules.length > 0 && (
        <div className="space-y-3">
          {capsules.map((cap) => {
            const status = getCapsuleStatusForViewer(cap, selfId);
            const selfSealed = cap.sealedIds.includes(selfId);
            const partnerSealed = Boolean(partner && cap.sealedIds.includes(partner.id));
            const isSealing = sealTargetId === cap.id;
            const isReplying = replyComposerId === cap.id;
            const canDelete = cap.createdBy === selfId || cap.unlocked;
            const confirmingDel = confirmDeleteId === cap.id;
            const allReplies = cap.replies ?? [];
            const letterEntries = Object.entries(cap.letters);
            const isHighlighted = status.waitingForMyReply || status.waitingForMySeal;

            const unlockedSubtitle = (() => {
              const postmark = formatPostmark(lang, cap.createdAt);
              if (status.waitingForMyReply) {
                return status.latestIsReply
                  ? t(
                      lang,
                      `${postmark ? `始于 ${postmark} · ` : ''}收到 TA 的回信，写封回信吧`,
                      `${postmark ? `Started ${postmark} · ` : ''}New reply received — write back`
                    )
                  : t(
                      lang,
                      `${postmark ? `寄于 ${postmark} · ` : ''}收到来信 · 可以给 TA 回信`,
                      `${postmark ? `Sent ${postmark} · ` : ''}Letter arrived — write a reply`
                    );
              }
              if (status.partnerInTransitReply) {
                return t(
                  lang,
                  `有一封回信正在路上 · ${formatCountdown(lang, status.partnerInTransitReply.unlockAt, nowMs)}`,
                  `A reply is on its way · ${formatCountdown(lang, status.partnerInTransitReply.unlockAt, nowMs)}`
                );
              }
              if (status.arrivedReplies.length > 0) {
                return t(
                  lang,
                  `${postmark ? `始于 ${postmark} · ` : ''}已寄出回信，等对方拆开`,
                  `${postmark ? `Started ${postmark} · ` : ''}Reply sent — waiting for +1`
                );
              }
              return t(
                lang,
                `${postmark ? `寄于 ${postmark} · ` : ''}信件已送达 · 等待对方回信`,
                `${postmark ? `Sent ${postmark} · ` : ''}Delivered — awaiting reply`
              );
            })();

            return (
              <article
                key={cap.id}
                className="rounded-2xl p-3.5 space-y-3"
                style={{
                  backgroundColor: isHighlighted ? 'var(--terracotta-soft)' : 'var(--bg-muted)',
                  border: `1px solid ${isHighlighted ? 'var(--terracotta)' : 'var(--border-warm)'}`,
                }}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {cap.unlocked ? (
                        <MailOpen className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--terracotta)' }} />
                      ) : (
                        <Clock className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--sage)' }} />
                      )}
                      <span className="text-sm font-semibold truncate">{cap.title}</span>
                      {status.waitingForMyReply && (
                        <span
                          className="text-[11px] font-semibold px-2 py-0.5 rounded-full shrink-0"
                          style={{
                            backgroundColor: 'var(--terracotta-fill)',
                            color: 'var(--on-terracotta)',
                          }}
                        >
                          {status.latestIsReply
                            ? t(lang, '有新回信', 'New reply')
                            : t(lang, '等你回信', 'Write back')}
                        </span>
                      )}
                      {cap.unlocked && status.totalArrivedCount >= 2 && (
                        <span
                          className="text-[11px] font-medium px-2 py-0.5 rounded-full shrink-0"
                          style={{
                            backgroundColor: 'var(--sage-soft)',
                            color: 'var(--sage)',
                          }}
                        >
                          {t(
                            lang,
                            `往来 ${status.totalArrivedCount} 封`,
                            `${status.totalArrivedCount} letters`
                          )}
                        </span>
                      )}
                    </div>
                    <p className="text-xs" style={{ color: 'var(--ink-soft)' }}>
                      {cap.unlocked
                        ? unlockedSubtitle
                        : `${formatCountdown(lang, cap.unlockAt, nowMs)} · ${
                            cap.sealedIds.length >= 2
                              ? t(lang, '两人都已封信 ✓', 'Both letters sealed ✓')
                              : selfSealed
                              ? t(lang, '你已封信，等对方也塞一封', 'Your letter is in — waiting for +1')
                              : t(lang, '对方已封好信，等你也写一封', 'Partner sealed theirs — slip yours in!')
                          }`}
                    </p>
                  </div>

                  {canDelete && (
                    <button
                      type="button"
                      onClick={() => {
                        if (!confirmingDel) {
                          setConfirmDeleteId(cap.id);
                          window.setTimeout(
                            () => setConfirmDeleteId((c) => (c === cap.id ? null : c)),
                            3000
                          );
                          return;
                        }
                        setConfirmDeleteId(null);
                        onDeleteCapsule(cap.id);
                      }}
                      className="min-w-[32px] h-8 px-2 rounded-lg flex items-center justify-center text-xs font-semibold shrink-0 cursor-pointer"
                      style={{
                        backgroundColor: confirmingDel ? 'var(--terracotta-fill)' : 'transparent',
                        color: confirmingDel ? 'var(--on-terracotta)' : 'var(--ink-faint)',
                      }}
                      aria-label={t(lang, '删除这组书信', 'Delete letter')}
                    >
                      {confirmingDel ? t(lang, '确认?', 'Sure?') : <Trash2 className="w-3.5 h-3.5" />}
                    </button>
                  )}
                </div>

                {cap.unlocked ? (
                  <div className="space-y-3">
                    {/* Original letter(s) */}
                    <div
                      className={
                        letterEntries.length > 1
                          ? 'grid grid-cols-1 sm:grid-cols-2 gap-2'
                          : 'space-y-2'
                      }
                    >
                      {letterEntries.map(([mid, text]) => {
                        const snap = cap.memberSnapshots[mid] ?? members.find((m) => m.id === mid);
                        const isSelf = mid === selfId;
                        return (
                          <div
                            key={mid}
                            className="rounded-xl p-3 space-y-1.5"
                            style={{
                              backgroundColor: 'var(--bg-card)',
                              border: '1px solid var(--border-warm)',
                            }}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-1.5 min-w-0">
                                <AvatarIcon avatar={snap?.avatar ?? 'cat'} size={22} />
                                <span className="text-xs font-semibold truncate">
                                  {snap?.nickname ?? 'Member'}
                                </span>
                                <span
                                  className="text-[11px] px-1.5 py-0.5 rounded-md shrink-0"
                                  style={{
                                    backgroundColor: isSelf ? 'var(--sage-soft)' : 'var(--terracotta-soft)',
                                    color: isSelf ? 'var(--sage)' : 'var(--terracotta)',
                                  }}
                                >
                                  {isSelf ? t(lang, '原信', 'Sent') : t(lang, '来信', 'Received')}
                                </span>
                              </div>
                              <span className="text-[11px] shrink-0" style={{ color: 'var(--ink-faint)' }}>
                                {formatPostmark(lang, cap.createdAt, true)}
                              </span>
                            </div>
                            <p className="text-sm leading-relaxed whitespace-pre-wrap break-words">
                              {text}
                            </p>
                          </div>
                        );
                      })}
                    </div>

                    {/* Correspondence replies thread */}
                    {allReplies.length > 0 && (
                      <div
                        className="pl-3 ml-1.5 space-y-2 border-l-2 border-dashed"
                        style={{ borderColor: 'var(--border-warm)' }}
                      >
                        {allReplies.map((rep, idx) => {
                          const isOwnReply = rep.authorId === selfId;
                          const replyKey = `${cap.id}:${rep.id}`;
                          const confirmingRepDel = confirmDeleteReplyKey === replyKey;
                          const recipientSnap =
                            Object.entries(cap.memberSnapshots).find(([id]) => id !== rep.authorId)?.[1] ??
                            members.find((m) => m.id !== rep.authorId);
                          const recipientLabel = recipientSnap?.nickname ?? t(lang, '你', 'you');

                          return (
                            <div
                              key={rep.id}
                              className="rounded-xl p-3 space-y-1.5"
                              style={{
                                backgroundColor: 'var(--bg-card)',
                                border: `1px solid ${
                                  !isOwnReply && rep.unlocked && idx === allReplies.length - 1
                                    ? 'var(--terracotta)'
                                    : 'var(--border-warm)'
                                }`,
                              }}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
                                  <AvatarIcon avatar={rep.authorAvatar ?? 'cat'} size={20} />
                                  <span className="text-xs font-semibold truncate">
                                    {rep.authorName}
                                  </span>
                                  <span
                                    className="text-[11px] px-1.5 py-0.5 rounded-md shrink-0"
                                    style={{
                                      backgroundColor: isOwnReply
                                        ? 'var(--sage-soft)'
                                        : 'var(--terracotta-soft)',
                                      color: isOwnReply ? 'var(--sage)' : 'var(--terracotta)',
                                    }}
                                  >
                                    {t(lang, `回信 #${idx + 1}`, `Reply #${idx + 1}`)}
                                  </span>
                                </div>
                                <div className="flex items-center gap-1 shrink-0">
                                  <span className="text-[11px]" style={{ color: 'var(--ink-faint)' }}>
                                    {rep.unlocked
                                      ? formatPostmark(lang, rep.unlockAt || rep.createdAt, true)
                                      : t(lang, '在路上', 'In transit')}
                                  </span>
                                  {isOwnReply && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        if (!confirmingRepDel) {
                                          setConfirmDeleteReplyKey(replyKey);
                                          window.setTimeout(
                                            () =>
                                              setConfirmDeleteReplyKey((curr) =>
                                                curr === replyKey ? null : curr
                                              ),
                                            3000
                                          );
                                          return;
                                        }
                                        setConfirmDeleteReplyKey(null);
                                        onDeleteCapsuleReply(cap.id, rep.id);
                                      }}
                                      className="min-w-[28px] h-7 px-1.5 rounded-lg inline-flex items-center justify-center text-[11px] font-semibold cursor-pointer"
                                      style={{
                                        backgroundColor: confirmingRepDel
                                          ? 'var(--terracotta-fill)'
                                          : 'transparent',
                                        color: confirmingRepDel
                                          ? 'var(--on-terracotta)'
                                          : 'var(--ink-faint)',
                                      }}
                                      aria-label={t(lang, '撤回这封回信', 'Delete reply')}
                                    >
                                      {confirmingRepDel ? (
                                        t(lang, '确认?', 'Sure?')
                                      ) : (
                                        <Trash2 className="w-3 h-3" />
                                      )}
                                    </button>
                                  )}
                                </div>
                              </div>

                              {rep.unlocked ? (
                                <>
                                  <p className="text-xs" style={{ color: 'var(--ink-faint)' }}>
                                    {t(lang, `致 ${recipientLabel}：`, `Dear ${recipientLabel},`)}
                                  </p>
                                  <p className="text-sm leading-relaxed whitespace-pre-wrap break-words">
                                    {rep.text}
                                  </p>
                                </>
                              ) : isOwnReply ? (
                                <div className="space-y-1.5">
                                  <p className="text-xs font-medium" style={{ color: 'var(--sage)' }}>
                                    {t(
                                      lang,
                                      `正在寄往对方窗台 · ${formatCountdown(lang, rep.unlockAt, nowMs)}`,
                                      `On its way to their sill · ${formatCountdown(lang, rep.unlockAt, nowMs)}`
                                    )}
                                  </p>
                                  <p
                                    className="text-xs sm:text-sm leading-relaxed whitespace-pre-wrap break-words"
                                    style={{ color: 'var(--ink-soft)' }}
                                  >
                                    {rep.text}
                                  </p>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const ok = downloadCapsuleIcs({
                                        id: `${cap.id}-${rep.id}`,
                                        title: `${cap.title} · ${t(lang, '回信', 'Reply')}`,
                                        unlockAt: rep.unlockAt,
                                        roomUrl: window.location.href.split('?')[0].split('#')[0],
                                        lang,
                                      });
                                      if (ok) {
                                        setCalendarAddedId(rep.id);
                                        window.setTimeout(
                                          () =>
                                            setCalendarAddedId((curr) =>
                                              curr === rep.id ? null : curr
                                            ),
                                          2600
                                        );
                                      }
                                    }}
                                    className="inline-flex items-center gap-1 min-h-[32px] px-2.5 rounded-full text-xs font-medium cursor-pointer"
                                    style={{
                                      backgroundColor:
                                        calendarAddedId === rep.id
                                          ? 'var(--sage-soft)'
                                          : 'var(--bg-muted)',
                                      color:
                                        calendarAddedId === rep.id
                                          ? 'var(--sage)'
                                          : 'var(--ink-soft)',
                                    }}
                                  >
                                    {calendarAddedId === rep.id ? (
                                      <Check className="w-3 h-3" />
                                    ) : (
                                      <CalendarPlus className="w-3 h-3" />
                                    )}
                                    {calendarAddedId === rep.id
                                      ? t(lang, '已导出日历文件 (.ics)', 'Calendar reminder saved')
                                      : t(lang, '添加送达日历提醒', 'Calendar reminder')}
                                  </button>
                                </div>
                              ) : (
                                <div
                                  className="rounded-lg px-3 py-2.5 flex items-center gap-2 text-xs"
                                  style={{
                                    backgroundColor: 'var(--bg-muted)',
                                    color: 'var(--ink-soft)',
                                  }}
                                >
                                  <Lock className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--sage)' }} />
                                  <span>
                                    {t(
                                      lang,
                                      `${rep.authorName} 给你寄了一封慢递回信，正在路上 · ${formatCountdown(lang, rep.unlockAt, nowMs)}`,
                                      `${rep.authorName} sent a slow reply, on its way · ${formatCountdown(lang, rep.unlockAt, nowMs)}`
                                    )}
                                  </span>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* Reply composer or action buttons */}
                    {allReplies.length >= MAX_REPLIES_PER_CAPSULE ? (
                      <p className="text-xs px-1" style={{ color: 'var(--ink-faint)' }}>
                        {t(
                          lang,
                          '这组书信已满 30 封往来，可以点击上方「+ 写一封信」开启新的通信。',
                          'This correspondence reached 30 replies — start a new letter above to continue.'
                        )}
                      </p>
                    ) : isReplying ? (
                      <form
                        onSubmit={(e) => handleSendReply(e, cap.id)}
                        className="rounded-xl p-3 space-y-2.5"
                        style={{
                          backgroundColor: 'var(--bg-card)',
                          border: '1px solid var(--border-warm)',
                        }}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className="text-xs font-semibold flex items-center gap-1.5"
                            style={{ color: 'var(--ink-soft)' }}
                          >
                            <Feather className="w-3.5 h-3.5" style={{ color: 'var(--terracotta)' }} />
                            {t(lang, `写给 ${partnerName} 的回信`, `Reply to ${partnerName}`)}
                          </span>
                          {replyText.length > 700 && (
                            <span className="text-[11px] tabular-nums" style={{ color: 'var(--ink-faint)' }}>
                              {replyText.length}/1000
                            </span>
                          )}
                        </div>

                        <div className="flex flex-wrap gap-1.5">
                          {REPLY_DELAY_PRESETS.map((p) => {
                            const active = replyDelayId === p.id;
                            return (
                              <button
                                key={p.id}
                                type="button"
                                aria-pressed={active}
                                onClick={() => setReplyDelayId(p.id)}
                                className="min-h-[32px] px-2.5 rounded-full text-xs font-semibold cursor-pointer"
                                style={{
                                  backgroundColor: active
                                    ? p.immediate
                                      ? 'var(--terracotta-fill)'
                                      : 'var(--sage-fill)'
                                    : 'var(--bg-muted)',
                                  color: active
                                    ? p.immediate
                                      ? 'var(--on-terracotta)'
                                      : 'var(--on-sage)'
                                    : 'var(--ink-soft)',
                                }}
                              >
                                {t(lang, p.zh, p.en)}
                              </button>
                            );
                          })}
                        </div>

                        <textarea
                          rows={3}
                          maxLength={1000}
                          value={replyText}
                          onChange={(e) => setReplyText(e.target.value)}
                          placeholder={t(
                            lang,
                            '见字如晤，想对 TA 回复点什么…',
                            'Write your reply letter...'
                          )}
                          className="w-full p-3 rounded-xl text-base sm:text-sm resize-none leading-relaxed"
                          style={{
                            backgroundColor: 'var(--bg-muted)',
                            color: 'var(--ink)',
                            border: '1px solid var(--border-warm)',
                          }}
                        />

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setReplyComposerId(null);
                              setReplyText('');
                              setReplyDelayId('now');
                            }}
                            className="min-h-[38px] px-3 rounded-xl text-xs font-medium cursor-pointer"
                            style={{ backgroundColor: 'var(--bg-muted)', color: 'var(--ink-soft)' }}
                          >
                            {t(lang, '取消', 'Cancel')}
                          </button>
                          <button
                            type="submit"
                            disabled={!replyText.trim()}
                            className="flex-1 min-h-[38px] rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-45"
                            style={{
                              backgroundColor: selectedReplyPreset.immediate
                                ? 'var(--terracotta-fill)'
                                : 'var(--sage-fill)',
                              color: selectedReplyPreset.immediate
                                ? 'var(--on-terracotta)'
                                : 'var(--on-sage)',
                            }}
                          >
                            {selectedReplyPreset.immediate ? (
                              <Send className="w-3.5 h-3.5" />
                            ) : (
                              <Lock className="w-3.5 h-3.5" />
                            )}
                            {selectedReplyPreset.immediate
                              ? t(lang, '寄出回信', 'Send reply')
                              : t(lang, '封好慢递回信', 'Seal slow reply')}
                          </button>
                        </div>
                      </form>
                    ) : (
                      <div className="flex items-center gap-2 flex-wrap">
                        <button
                          type="button"
                          onClick={() => {
                            setReplyComposerId(cap.id);
                            setReplyText('');
                            setReplyDelayId('now');
                          }}
                          className={`inline-flex items-center justify-center gap-1.5 min-h-[40px] px-4 rounded-xl text-xs font-semibold cursor-pointer ${
                            status.waitingForMyReply ? 'flex-1 sm:flex-none' : ''
                          }`}
                          style={
                            status.waitingForMyReply
                              ? {
                                  backgroundColor: 'var(--terracotta-fill)',
                                  color: 'var(--on-terracotta)',
                                }
                              : {
                                  backgroundColor: 'var(--bg-card)',
                                  color: 'var(--ink)',
                                  border: '1px solid var(--border-warm)',
                                }
                          }
                        >
                          <Reply className="w-3.5 h-3.5" />
                          {status.waitingForMyReply
                            ? t(lang, '写一封回信', 'Write a reply')
                            : t(lang, '再写一封回信', 'Write follow-up')}
                        </button>

                        {!status.waitingForMyReply && (
                          <button
                            type="button"
                            onClick={() => handleCopyNudge(cap, 'read')}
                            className="inline-flex items-center gap-1.5 min-h-[40px] px-3 rounded-xl text-xs font-medium cursor-pointer"
                            style={{
                              backgroundColor:
                                copiedId === cap.id ? 'var(--sage-fill)' : 'var(--bg-card)',
                              color:
                                copiedId === cap.id ? 'var(--on-sage)' : 'var(--ink-soft)',
                              border: `1px solid ${
                                copiedId === cap.id ? 'var(--sage-fill)' : 'var(--border-warm)'
                              }`,
                            }}
                          >
                            {copiedId === cap.id ? (
                              <Check className="w-3.5 h-3.5" />
                            ) : (
                              <Share2 className="w-3.5 h-3.5" />
                            )}
                            {copiedId === cap.id
                              ? t(lang, '已复制，去发给 TA 吧 ✓', 'Copied! Send to +1 ✓')
                              : t(lang, '喊 TA 来拆信', 'Remind +1 to read')}
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="space-y-2">
                    {selfSealed && cap.letters[selfId] && (
                      <div
                        className="rounded-xl px-3 py-2 text-xs leading-relaxed whitespace-pre-wrap break-words"
                        style={{ backgroundColor: 'var(--bg-card)', color: 'var(--ink-soft)' }}
                      >
                        <span className="font-semibold" style={{ color: 'var(--sage)' }}>
                          {t(lang, '我封存的话：', 'My sealed note: ')}
                        </span>
                        {cap.letters[selfId]}
                      </div>
                    )}

                    {!selfSealed && !isSealing && (
                      <button
                        type="button"
                        onClick={() => {
                          setSealTargetId(cap.id);
                          setSealLetter('');
                        }}
                        className="w-full min-h-[40px] rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                        style={{
                          backgroundColor: 'var(--terracotta-fill)',
                          color: 'var(--on-terracotta)',
                        }}
                      >
                        <Send className="w-3.5 h-3.5" />
                        {t(lang, '我也往里面塞一封信', 'Slip my letter inside')}
                      </button>
                    )}

                    {isSealing && (
                      <form onSubmit={(e) => handleSealCapsule(e, cap.id)} className="space-y-2">
                        <textarea
                          rows={3}
                          maxLength={1000}
                          value={sealLetter}
                          onChange={(e) => setSealLetter(e.target.value)}
                          placeholder={t(
                            lang,
                            '悄悄写下你的那一封，到期日同时打开…',
                            'Write your sealed letter...'
                          )}
                          className="w-full p-3 rounded-xl text-base sm:text-sm resize-none"
                          style={{
                            backgroundColor: 'var(--bg-card)',
                            color: 'var(--ink)',
                            border: '1px solid var(--border-warm)',
                          }}
                        />
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => setSealTargetId(null)}
                            className="min-h-[38px] px-3 rounded-xl text-xs font-medium cursor-pointer"
                            style={{ backgroundColor: 'var(--bg-card)', color: 'var(--ink-soft)' }}
                          >
                            {t(lang, '取消', 'Cancel')}
                          </button>
                          <button
                            type="submit"
                            disabled={!sealLetter.trim()}
                            className="flex-1 min-h-[38px] rounded-xl text-xs font-semibold cursor-pointer disabled:opacity-45"
                            style={{ backgroundColor: 'var(--sage-fill)', color: 'var(--on-sage)' }}
                          >
                            {t(lang, '封进胶囊', 'Seal letter')}
                          </button>
                        </div>
                      </form>
                    )}

                    <div className="flex items-center gap-2 flex-wrap">
                      {selfSealed && !partnerSealed && (
                        <button
                          type="button"
                          onClick={() => handleCopyNudge(cap, 'seal')}
                          className="inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-full text-xs font-semibold cursor-pointer"
                          style={{
                            backgroundColor:
                              copiedId === cap.id ? 'var(--sage-fill)' : 'var(--bg-card)',
                            color:
                              copiedId === cap.id ? 'var(--on-sage)' : 'var(--terracotta)',
                            border: `1px solid ${
                              copiedId === cap.id ? 'var(--sage-fill)' : 'var(--border-warm)'
                            }`,
                          }}
                        >
                          {copiedId === cap.id ? (
                            <Check className="w-3.5 h-3.5" />
                          ) : (
                            <Share2 className="w-3.5 h-3.5" />
                          )}
                          {copiedId === cap.id
                            ? t(lang, '已复制，去粘贴发给 TA 吧 ✓', 'Copied! Send to your +1 ✓')
                            : t(lang, '喊 TA 也塞一封信进来', 'Invite +1 to seal a letter too')}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          const ok = downloadCapsuleIcs({
                            id: cap.id,
                            title: cap.title,
                            unlockAt: cap.unlockAt,
                            roomUrl: window.location.href.split('?')[0].split('#')[0],
                            lang,
                          });
                          if (ok) {
                            setCalendarAddedId(cap.id);
                            window.setTimeout(
                              () => setCalendarAddedId((curr) => (curr === cap.id ? null : curr)),
                              2600
                            );
                          }
                        }}
                        className="inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-full text-xs font-medium cursor-pointer"
                        style={{
                          backgroundColor:
                            calendarAddedId === cap.id ? 'var(--sage-soft)' : 'var(--bg-card)',
                          color:
                            calendarAddedId === cap.id ? 'var(--sage)' : 'var(--ink-soft)',
                          border: `1px solid ${
                            calendarAddedId === cap.id ? 'var(--sage)' : 'var(--border-warm)'
                          }`,
                        }}
                      >
                        {calendarAddedId === cap.id ? (
                          <Check className="w-3.5 h-3.5" />
                        ) : (
                          <CalendarPlus className="w-3.5 h-3.5" />
                        )}
                        {calendarAddedId === cap.id
                          ? t(lang, '已导出日历文件 (.ics)', 'Calendar reminder saved')
                          : t(lang, '添加到日历提醒', 'Add calendar reminder')}
                      </button>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}

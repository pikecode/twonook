import { useId, useState } from 'react';
import { t } from '@shared/i18n';
import type { Lang, RoomMember, TimeCapsule } from '@shared/protocol';
import { CalendarPlus, Check, Clock, Lock, Mail, MailOpen, Send, Share2, Trash2 } from 'lucide-react';
import { downloadCapsuleIcs } from '@web/lib/calendarExport';
import { AvatarIcon } from './AvatarIcon';

interface TimeCapsuleCardProps {
  lang: Lang;
  capsules: TimeCapsule[];
  members: RoomMember[];
  selfId: string;
  serverNow?: number;
  onCreateCapsule: (title: string, unlockAt: number, letter: string) => void;
  onSealCapsule: (capsuleId: string, letter: string) => void;
  onDeleteCapsule: (capsuleId: string) => void;
}

const DELAY_PRESETS = [
  { id: '1d', ms: 24 * 3600 * 1000, zh: '明天此时', en: 'Tomorrow' },
  { id: '3d', ms: 3 * 24 * 3600 * 1000, zh: '3 天后', en: '3 days' },
  { id: '7d', ms: 7 * 24 * 3600 * 1000, zh: '7 天后', en: '7 days' },
  { id: '30d', ms: 30 * 24 * 3600 * 1000, zh: '30 天后', en: '30 days' },
];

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

export function TimeCapsuleCard({
  lang,
  capsules,
  members,
  selfId,
  serverNow,
  onCreateCapsule,
  onSealCapsule,
  onDeleteCapsule,
}: TimeCapsuleCardProps) {
  const [composerOpen, setComposerOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [delayId, setDelayId] = useState('7d');
  const [letter, setLetter] = useState('');
  const [replyTargetId, setReplyTargetId] = useState<string | null>(null);
  const [replyLetter, setReplyLetter] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [calendarAddedId, setCalendarAddedId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const titleId = useId();
  const letterId = useId();

  const nowMs = serverNow ?? Date.now();
  const partner = members.find((m) => m.id !== selfId) ?? null;

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanLetter = letter.trim();
    if (!cleanLetter) return;
    const preset = DELAY_PRESETS.find((p) => p.id === delayId) ?? DELAY_PRESETS[2];
    const cleanTitle =
      title.trim() ||
      (lang === 'zh' ? `给 ${preset.zh}的我们` : `For us · ${preset.en}`);
    onCreateCapsule(cleanTitle, Date.now() + preset.ms, cleanLetter);
    setTitle('');
    setLetter('');
    setComposerOpen(false);
  };

  const handleSealReply = (e: React.FormEvent, capsuleId: string) => {
    e.preventDefault();
    const clean = replyLetter.trim();
    if (!clean) return;
    onSealCapsule(capsuleId, clean);
    setReplyLetter('');
    setReplyTargetId(null);
  };

  const handleCopyNudge = async (capsule: TimeCapsule) => {
    const url = window.location.href.split('?')[0];
    const msg =
      lang === 'zh'
        ? `我在 TwoNook 窗台封了一封慢递信「${capsule.title}」，你也进来塞一封，到期一起拆开吧 👉 ${url}`
        : `I sealed a time capsule “${capsule.title}” in our nook — slip your letter inside before it opens 👉 ${url}`;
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
        className="w-full nook-card rounded-2xl px-4 min-h-[46px] flex items-center justify-between gap-2 text-left cursor-pointer transition-all active:scale-[0.99]"
      >
        <span className="inline-flex items-center gap-2 min-w-0">
          <Mail className="w-4 h-4 shrink-0" style={{ color: 'var(--sage)' }} />
          <span className="text-xs sm:text-sm truncate" style={{ color: 'var(--ink-soft)' }}>
            {t(lang, '封一封几天后同时拆开的窗台慢递信…', 'Seal a time capsule letter to open together later...')}
          </span>
        </span>
        <span className="text-xs font-semibold shrink-0" style={{ color: 'var(--sage)' }}>
          {t(lang, '写一封', 'Seal')}
        </span>
      </button>
    );
  }

  return (
    <section className="nook-card rounded-[20px] p-4 sm:p-5 space-y-3.5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-serif-editorial text-base font-semibold flex items-center gap-2">
          <Mail className="w-4 h-4" style={{ color: 'var(--sage)' }} />
          {t(lang, '窗台慢递信', 'Time Capsules')}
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
          {composerOpen ? t(lang, '收起', 'Close') : t(lang, '+ 新封一封', '+ New capsule')}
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
              {t(lang, '给这封慢递信起个名字（可选）', 'Capsule title (optional)')}
            </label>
            <input
              id={titleId}
              type="text"
              maxLength={48}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={t(lang, '例如：给下周末的我们 / 30 天后的小愿望', 'e.g. For us next week / A 30-day wish')}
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
              {t(lang, '约定什么时候一起拆封？', 'When should both letters unlock?')}
            </span>
            <div className="grid grid-cols-4 gap-1.5">
              {DELAY_PRESETS.map((p) => {
                const active = delayId === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setDelayId(p.id)}
                    className="min-h-[36px] px-1.5 rounded-xl text-[11px] font-semibold cursor-pointer truncate"
                    style={{
                      backgroundColor: active ? 'var(--sage-fill)' : 'var(--bg-card)',
                      color: active ? 'var(--on-sage)' : 'var(--ink-soft)',
                    }}
                  >
                    {t(lang, p.zh, p.en)}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor={letterId} className="text-xs font-semibold block" style={{ color: 'var(--ink-soft)' }}>
              {t(lang, '写下你的那一封信（到期前对方完全看不到）', 'Write your letter (sealed until unlock day)')}
            </label>
            <textarea
              id={letterId}
              rows={3}
              maxLength={600}
              value={letter}
              onChange={(e) => setLetter(e.target.value)}
              placeholder={t(lang, '想对几天后的自己和对方说点什么…', 'Something for both of you to open in the future...')}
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
            style={{ backgroundColor: 'var(--sage-fill)', color: 'var(--on-sage)' }}
          >
            <Lock className="w-3.5 h-3.5" />
            {t(lang, '封进窗台抽屉', 'Seal into windowsill drawer')}
          </button>
        </form>
      )}

      {capsules.length > 0 && (
        <div className="space-y-2.5">
          {capsules.map((cap) => {
            const selfSealed = cap.sealedIds.includes(selfId);
            const partnerSealed = Boolean(partner && cap.sealedIds.includes(partner.id));
            const isReplying = replyTargetId === cap.id;
            const canDelete = cap.createdBy === selfId || cap.unlocked;
            const confirmingDel = confirmDeleteId === cap.id;

            return (
              <div
                key={cap.id}
                className="rounded-2xl p-3.5 space-y-2.5"
                style={{
                  backgroundColor: cap.unlocked ? 'var(--terracotta-soft)' : 'var(--bg-muted)',
                  border: `1px solid ${cap.unlocked ? 'var(--terracotta)' : 'var(--border-warm)'}`,
                }}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center gap-1.5">
                      {cap.unlocked ? (
                        <MailOpen className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--terracotta)' }} />
                      ) : (
                        <Clock className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--sage)' }} />
                      )}
                      <span className="text-sm font-semibold truncate">{cap.title}</span>
                    </div>
                    <p className="text-[11px]" style={{ color: 'var(--ink-soft)' }}>
                      {cap.unlocked
                        ? t(lang, '时间到了 · 慢递信已拆封', 'Unlocked — ready to read together')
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
                      className="min-w-[32px] h-8 px-2 rounded-lg flex items-center justify-center text-[11px] font-semibold shrink-0 cursor-pointer"
                      style={{
                        backgroundColor: confirmingDel ? 'var(--terracotta-fill)' : 'transparent',
                        color: confirmingDel ? 'var(--on-terracotta)' : 'var(--ink-faint)',
                      }}
                      aria-label={t(lang, '删除慢递信', 'Delete capsule')}
                    >
                      {confirmingDel ? t(lang, '确认?', 'Sure?') : <Trash2 className="w-3.5 h-3.5" />}
                    </button>
                  )}
                </div>

                {cap.unlocked ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {Object.entries(cap.letters).map(([mid, text]) => {
                      const snap = cap.memberSnapshots[mid] ?? members.find((m) => m.id === mid);
                      return (
                        <div
                          key={mid}
                          className="rounded-xl p-3 space-y-1.5"
                          style={{ backgroundColor: 'var(--bg-card)' }}
                        >
                          <div className="flex items-center gap-1.5">
                            <AvatarIcon avatar={snap?.avatar ?? 'cat'} size={22} />
                            <span className="text-xs font-semibold truncate">
                              {snap?.nickname ?? 'Member'}
                            </span>
                          </div>
                          <p className="text-xs sm:text-sm leading-relaxed whitespace-pre-wrap break-words">
                            {text}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="space-y-2">
                    {selfSealed && cap.letters[selfId] && (
                      <div
                        className="rounded-xl px-3 py-2 text-xs leading-relaxed"
                        style={{ backgroundColor: 'var(--bg-card)', color: 'var(--ink-soft)' }}
                      >
                        <span className="font-semibold" style={{ color: 'var(--sage)' }}>
                          {t(lang, '我封存的话：', 'My sealed note: ')}
                        </span>
                        {cap.letters[selfId]}
                      </div>
                    )}

                    {!selfSealed && !isReplying && (
                      <button
                        type="button"
                        onClick={() => {
                          setReplyTargetId(cap.id);
                          setReplyLetter('');
                        }}
                        className="w-full min-h-[40px] rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                        style={{ backgroundColor: 'var(--terracotta-fill)', color: 'var(--on-terracotta)' }}
                      >
                        <Send className="w-3.5 h-3.5" />
                        {t(lang, '我也往里面塞一封信', 'Slip my letter inside')}
                      </button>
                    )}

                    {isReplying && (
                      <form onSubmit={(e) => handleSealReply(e, cap.id)} className="space-y-2">
                        <textarea
                          rows={3}
                          maxLength={600}
                          value={replyLetter}
                          onChange={(e) => setReplyLetter(e.target.value)}
                          placeholder={t(lang, '悄悄写下你的那一封，到期日同时打开…', 'Write your sealed letter...')}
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
                            onClick={() => setReplyTargetId(null)}
                            className="min-h-[38px] px-3 rounded-xl text-xs font-medium cursor-pointer"
                            style={{ backgroundColor: 'var(--bg-card)', color: 'var(--ink-soft)' }}
                          >
                            {t(lang, '取消', 'Cancel')}
                          </button>
                          <button
                            type="submit"
                            disabled={!replyLetter.trim()}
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
                          onClick={() => handleCopyNudge(cap)}
                          className="inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-full text-xs font-semibold cursor-pointer"
                          style={{
                            backgroundColor: copiedId === cap.id ? 'var(--sage-fill)' : 'var(--bg-card)',
                            color: copiedId === cap.id ? 'var(--on-sage)' : 'var(--terracotta)',
                            border: `1px solid ${copiedId === cap.id ? 'var(--sage-fill)' : 'var(--border-warm)'}`,
                          }}
                        >
                          {copiedId === cap.id ? <Check className="w-3.5 h-3.5" /> : <Share2 className="w-3.5 h-3.5" />}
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
                          backgroundColor: calendarAddedId === cap.id ? 'var(--sage-soft)' : 'var(--bg-card)',
                          color: calendarAddedId === cap.id ? 'var(--sage)' : 'var(--ink-soft)',
                          border: `1px solid ${calendarAddedId === cap.id ? 'var(--sage)' : 'var(--border-warm)'}`,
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
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

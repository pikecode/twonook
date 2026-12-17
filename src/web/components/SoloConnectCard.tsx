import { useState } from 'react';
import { formatNoLinkInviteText, t } from '@shared/i18n';
import type { Lang, RelationshipVibe } from '@shared/protocol';
import { triggerHaptic } from '@web/lib/storage';
import { Brush, Check, ChevronDown, ChevronUp, Copy, KeyRound, QrCode, Share2, Sparkles, Zap } from 'lucide-react';

interface SoloConnectCardProps {
  lang: Lang;
  roomId: string;
  roomVibe?: RelationshipVibe;
  hasPendingQuiz?: boolean;
  onOpenInviteModal: (initialTab?: 'text' | 'card') => void;
  onStartQuizFirst: () => void;
  onStartDrawFirst: () => void;
}

export function SoloConnectCard({
  lang,
  roomId,
  roomVibe,
  hasPendingQuiz = false,
  onOpenInviteModal,
  onStartQuizFirst,
  onStartDrawFirst,
}: SoloConnectCardProps) {
  const [copied, setCopied] = useState(false);
  const [copiedNoLink, setCopiedNoLink] = useState(false);
  const [showMoreShare, setShowMoreShare] = useState(false);
  const isIcebreaker = roomVibe === 'icebreaker';

  const handleCopyNoLinkCode = async () => {
    const body =
      lang === 'zh'
        ? hasPendingQuiz
          ? '刚答完 5 道初见破冰题，花 20 秒选完就能立刻看咱俩合拍度 + 我选了啥'
          : '刚发现个挺有意思的 30 秒破冰小测，来测下咱俩合不合拍哈哈'
        : hasPendingQuiz
        ? 'I just locked 5 icebreaker answers — pick yours in 20s to unlock our match score'
        : 'Found a fun 30s icebreaker quiz — wanna see how well we vibe?';
    const text = formatNoLinkInviteText(lang, body, roomId, false);
    try {
      await navigator.clipboard.writeText(text);
      triggerHaptic(12);
      setCopiedNoLink(true);
      window.setTimeout(() => setCopiedNoLink(false), 2400);
    } catch {
      onOpenInviteModal('text');
    }
  };

  const handleQuickCopy = async () => {
    const url = `${window.location.origin}/r/${roomId}`;
    const text =
      lang === 'zh'
        ? hasPendingQuiz
          ? isIcebreaker
            ? `刚答完 5 道初见破冰题，你点开花 20 秒选完，就能立刻看咱俩合拍度 + 我选了啥（免注册免下载）→ ${url}`
            : `我刚答完 5 道默契题并封存好啦！点开 20 秒选完就能立刻看到咱俩有多同频 → ${url}`
          : isIcebreaker
          ? `别干聊查户口啦！点开这个纯网页小测试，30 秒玩个破冰 5 连测看看咱俩合不合拍（免下载免注册）→ ${url}`
          : `我开了一间「两个人的安静角落」，免下载 3 秒进来，陪我听雨或测 5 题默契吧 → ${url}`
        : hasPendingQuiz
        ? isIcebreaker
          ? `I just locked in 5 icebreaker answers — tap in (no signup!) and pick yours in 20s to unlock our match report → ${url}`
          : `I locked in 5 sync quiz answers for us — tap in and pick yours in 20s to reveal our score → ${url}`
        : isIcebreaker
        ? `Skip the awkward small talk — tap in (no app!) for a fun 30s 5-question icebreaker → ${url}`
        : `I opened a quiet TwoNook for us — no app needed, step inside in 3s → ${url}`;
    try {
      await navigator.clipboard.writeText(text);
      triggerHaptic(12);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2400);
    } catch {
      onOpenInviteModal('text');
    }
  };

  // For newly created Icebreaker rooms where host hasn't pre-answered yet:
  // Calm single-focus waiting room: 1 clear primary CTA + progressive-disclosure direct share!
  if (isIcebreaker && !hasPendingQuiz) {
    return (
      <section
        aria-label={t(lang, '初见破冰准备引导', 'Icebreaker warm-up')}
        className="nook-stage rounded-[20px] p-4 sm:p-5 space-y-3.5"
      >
        <div className="space-y-1">
          <h2 className="font-serif-editorial text-lg font-semibold">
            {t(lang, '先花 20 秒答好 5 题，带着悬念发给 TA', 'Lock 5 quick picks first, then invite')}
          </h2>
          <p className="text-xs leading-relaxed" style={{ color: 'var(--ink-soft)' }}>
            {t(
              lang,
              '先封存你的 5 个答案，TA 随时点开都能 20 秒当场揭晓合拍度，无需同时在线。',
              'Lock your 5 answers first so they can unlock your match report in 20s anytime — even asynchronously.'
            )}
          </p>
        </div>

        {/* Single Clear Primary CTA */}
        <button
          type="button"
          onClick={() => {
            triggerHaptic(10);
            onStartQuizFirst();
          }}
          className="w-full min-h-[48px] px-4 rounded-2xl text-sm font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-transform active:scale-[0.98]"
          style={{ backgroundColor: 'var(--terracotta-fill)', color: 'var(--on-terracotta)' }}
        >
          <Zap className="w-4 h-4 shrink-0" />
          <span>{t(lang, '先答 5 道破冰题（20 秒）→', 'Answer 5 icebreaker Qs (20s) →')}</span>
        </button>

        {/* Progressive Disclosure Direct Share (Zero 3-button wall!) */}
        <div className="pt-1" style={{ borderTop: '1px solid var(--border-warm)' }}>
          <button
            type="button"
            aria-expanded={showMoreShare}
            onClick={() => setShowMoreShare((v) => !v)}
            className="w-full min-h-[38px] flex items-center justify-between gap-2 text-xs font-medium cursor-pointer"
            style={{ color: 'var(--ink-soft)' }}
          >
            <span>
              {t(
                lang,
                `或者直接发邀请（房号 #${roomId.toUpperCase()}）`,
                `Or invite directly (Code #${roomId.toUpperCase()})`
              )}
            </span>
            {showMoreShare ? <ChevronUp className="w-4 h-4 shrink-0" /> : <ChevronDown className="w-4 h-4 shrink-0" />}
          </button>

          {showMoreShare && (
            <div className="grid grid-cols-3 gap-1.5 pt-2">
              <button
                type="button"
                onClick={handleQuickCopy}
                className="min-h-[40px] px-2 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1 cursor-pointer"
                style={{
                  backgroundColor: copied ? 'var(--sage-fill)' : 'var(--bg-muted)',
                  color: copied ? 'var(--on-sage)' : 'var(--ink)',
                }}
              >
                {copied ? <Check className="w-3.5 h-3.5 shrink-0" /> : <Copy className="w-3.5 h-3.5 shrink-0" />}
                <span className="truncate">
                  {copied ? t(lang, '已复制', 'Copied') : t(lang, '发链接', 'Link')}
                </span>
              </button>
              <button
                type="button"
                onClick={handleCopyNoLinkCode}
                className="min-h-[40px] px-2 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1 cursor-pointer"
                style={{
                  backgroundColor: copiedNoLink ? 'var(--sage-fill)' : 'var(--terracotta-soft)',
                  color: copiedNoLink ? 'var(--on-sage)' : 'var(--terracotta)',
                }}
              >
                {copiedNoLink ? <Check className="w-3.5 h-3.5 shrink-0" /> : <KeyRound className="w-3.5 h-3.5 shrink-0" />}
                <span className="truncate">
                  {copiedNoLink ? t(lang, '已复制', 'Copied') : t(lang, '无链接号', 'Code')}
                </span>
              </button>
              <button
                type="button"
                onClick={() => {
                  triggerHaptic(8);
                  onOpenInviteModal('card');
                }}
                className="min-h-[40px] px-2 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1 cursor-pointer"
                style={{
                  backgroundColor: 'var(--sage-soft)',
                  color: 'var(--sage)',
                }}
              >
                <QrCode className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{t(lang, '二维码', 'QR')}</span>
              </button>
            </div>
          )}
        </div>
      </section>
    );
  }

  return (
    <section
      aria-label={t(lang, '邀请对方连线引导', 'Connect with your partner')}
      className="nook-stage rounded-[20px] p-4 sm:p-5 space-y-3.5"
    >
      <div className="space-y-1">
        <div
          className="inline-flex items-center gap-1.5 text-xs font-semibold"
          style={{ color: hasPendingQuiz ? 'var(--sage)' : 'var(--terracotta)' }}
        >
          {hasPendingQuiz ? <Sparkles className="w-3.5 h-3.5" /> : <Share2 className="w-3.5 h-3.5" />}
          <span>
            {hasPendingQuiz
              ? t(lang, '你的 5 题答案已封存 · 房号 #' + roomId.toUpperCase(), '5 answers sealed · Code #' + roomId.toUpperCase())
              : t(lang, '等待对方入座 · 房号 #' + roomId.toUpperCase(), 'Waiting for +1 · Code #' + roomId.toUpperCase())}
          </span>
        </div>
        <h2 className="font-serif-editorial text-lg font-semibold">
          {hasPendingQuiz
            ? t(lang, '现在发给 TA，20 秒当场揭晓合拍度', 'Send it now — reveal your score in 20s')
            : t(lang, '把这扇窗发给 TA，3 秒同屏连线', 'Invite your +1 to step inside in 3s')}
        </h2>
        <p className="text-xs leading-relaxed" style={{ color: 'var(--ink-soft)' }}>
          {t(
            lang,
            '免下载免注册 · TA 推门进来后，双人互动和留言纸条就会自动展开。',
            'No app or signup — shared nudges & sill notes unlock the moment they step in.'
          )}
        </p>
      </div>

      {/* Primary Copy Invite + Single "More Ways" Trigger */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={handleQuickCopy}
          className="flex-1 min-h-[48px] px-4 rounded-2xl text-sm font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-transform active:scale-[0.98]"
          style={{ backgroundColor: 'var(--terracotta-fill)', color: 'var(--on-terracotta)' }}
        >
          {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
          <span>
            {copied
              ? t(lang, '邀请已复制 ✓ 去发给 TA', 'Copied ✓ Paste to send')
              : hasPendingQuiz
              ? t(lang, '复制悬念邀请发给 TA', 'Copy Suspense Invite')
              : t(lang, '复制链接发给 TA', 'Copy Invite Link')}
          </span>
        </button>
        <button
          type="button"
          onClick={() => {
            triggerHaptic(8);
            onOpenInviteModal(isIcebreaker ? 'card' : 'text');
          }}
          className="min-h-[48px] px-3.5 rounded-2xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0 transition-transform active:scale-95"
          style={{
            backgroundColor: 'var(--bg-muted)',
            color: 'var(--ink)',
          }}
        >
          <QrCode className="w-4 h-4" style={{ color: 'var(--sage)' }} />
          <span>{t(lang, '房号 / 二维码', 'Code / QR')}</span>
        </button>
      </div>

      {isIcebreaker && (
        <button
          type="button"
          onClick={handleCopyNoLinkCode}
          className="w-full min-h-[40px] px-3 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-transform active:scale-[0.99]"
          style={{
            backgroundColor: copiedNoLink ? 'var(--sage-fill)' : 'var(--sage-soft)',
            color: copiedNoLink ? 'var(--on-sage)' : 'var(--sage)',
          }}
        >
          {copiedNoLink ? <Check className="w-3.5 h-3.5 shrink-0" /> : <KeyRound className="w-3.5 h-3.5 shrink-0" />}
          <span>
            {copiedNoLink
              ? t(lang, '无链接防屏蔽房号已复制 ✓', 'No-link room code copied ✓')
              : t(lang, `禁外链平台？复制无链接纯文字房号 #${roomId.toUpperCase()}`, `Copy no-link text code #${roomId.toUpperCase()}`)}
          </span>
        </button>
      )}

      {/* Quiet Optional Warm-up Row While Waiting */}
      {!hasPendingQuiz && (
        <div
          className="flex items-center justify-between gap-2 pt-3 flex-wrap"
          style={{ borderTop: '1px solid var(--border-warm)' }}
        >
          <span className="text-xs" style={{ color: 'var(--ink-faint)' }}>
            {t(lang, '等 TA 时也可以先：', 'While waiting:')}
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                triggerHaptic(8);
                onStartQuizFirst();
              }}
              className="min-h-[36px] px-3 rounded-full text-xs font-medium inline-flex items-center gap-1 cursor-pointer transition-transform active:scale-95"
              style={{ backgroundColor: 'var(--bg-muted)', color: 'var(--ink)' }}
            >
              <Zap className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--terracotta)' }} />
              <span>{t(lang, '先答 5 题', '5-Q Sync')}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                triggerHaptic(8);
                onStartDrawFirst();
              }}
              className="min-h-[36px] px-3 rounded-full text-xs font-medium inline-flex items-center gap-1 cursor-pointer transition-transform active:scale-95"
              style={{ backgroundColor: 'var(--bg-muted)', color: 'var(--ink)' }}
            >
              <Brush className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--sage)' }} />
              <span>{t(lang, '先画一笔', 'Draw clue')}</span>
            </button>
          </div>
        </div>
      )}
    </section>
  );
}

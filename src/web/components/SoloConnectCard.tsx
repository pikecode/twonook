import { useState } from 'react';
import { formatNoLinkInviteText, t } from '@shared/i18n';
import type { Lang, RelationshipVibe } from '@shared/protocol';
import { triggerHaptic } from '@web/lib/storage';
import { Brush, Check, Copy, KeyRound, QrCode, Share2, Sparkles, Zap } from 'lucide-react';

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
  // Recommend answering 5 Qs first (20s) so the invite has an async suspense hook!
  if (isIcebreaker && !hasPendingQuiz) {
    return (
      <section
        aria-label={t(lang, '初见破冰准备引导', 'Icebreaker warm-up')}
        className="nook-card rounded-[22px] p-4 sm:p-5 space-y-3.5"
        style={{
          backgroundColor: 'var(--bg-card)',
          border: '1.5px solid var(--terracotta)',
        }}
      >
        <div className="space-y-1">
          <div
            className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full"
            style={{ backgroundColor: 'var(--terracotta-soft)', color: 'var(--terracotta)' }}
          >
            <Sparkles className="w-3 h-3" />
            {t(lang, '破冰高回复技巧 · 推荐先做这一步', 'Higher reply rate · Start here')}
          </div>
          <h2 className="font-serif-editorial text-lg font-semibold pt-0.5">
            {t(lang, '先花 20 秒答好 5 题，带着悬念发给 TA', 'Lock 5 quick picks first, then invite')}
          </h2>
          <p className="text-xs leading-relaxed" style={{ color: 'var(--ink-soft)' }}>
            {t(
              lang,
              '直接发空白链接容易被忽略；先封存你的 5 个答案，TA 哪怕晚点点开也能 20 秒当场揭晓合拍度，不用同时在线。',
              'Empty links feel cold. Lock your 5 answers first so they can unlock your match report in 20s anytime — even asynchronously.'
            )}
          </p>
        </div>

        {/* Step 1: Primary Pre-Answer CTA */}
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
          <span>{t(lang, '先答 5 道初见破冰题（20 秒）→', 'Answer 5 icebreaker Qs (20s) →')}</span>
        </button>

        {/* Secondary: Share directly via Link, No-Link Room Code or QR Card */}
        <div className="space-y-1.5 pt-0.5">
          <p className="text-[11px] font-medium" style={{ color: 'var(--ink-faint)' }}>
            {t(
              lang,
              `或者直接发邀请（房号 #${roomId.toUpperCase()} · 禁外链软件点中间「无链接房号」）：`,
              `Or share directly (Code #${roomId.toUpperCase()} · use "No-Link Code" on dating apps):`
            )}
          </p>
          <div className="grid grid-cols-3 gap-1.5">
            <button
              type="button"
              onClick={handleQuickCopy}
              className="min-h-[40px] px-2 rounded-xl text-[11px] font-semibold inline-flex items-center justify-center gap-1 cursor-pointer"
              style={{
                backgroundColor: copied ? 'var(--sage-fill)' : 'var(--bg-muted)',
                color: copied ? 'var(--on-sage)' : 'var(--ink)',
                border: '1px solid var(--border-warm)',
              }}
            >
              {copied ? <Check className="w-3.5 h-3.5 shrink-0" /> : <Copy className="w-3.5 h-3.5 shrink-0" />}
              <span className="truncate">
                {copied ? t(lang, '已复制 ✓', 'Copied ✓') : t(lang, '带链接发', 'With link')}
              </span>
            </button>
            <button
              type="button"
              onClick={handleCopyNoLinkCode}
              className="min-h-[40px] px-2 rounded-xl text-[11px] font-semibold inline-flex items-center justify-center gap-1 cursor-pointer"
              style={{
                backgroundColor: copiedNoLink ? 'var(--sage-fill)' : 'var(--terracotta-soft)',
                color: copiedNoLink ? 'var(--on-sage)' : 'var(--terracotta)',
              }}
            >
              {copiedNoLink ? <Check className="w-3.5 h-3.5 shrink-0" /> : <KeyRound className="w-3.5 h-3.5 shrink-0" />}
              <span className="truncate">
                {copiedNoLink ? t(lang, '已复制 ✓', 'Copied ✓') : t(lang, '无链接房号', 'No-Link Code')}
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                triggerHaptic(8);
                onOpenInviteModal('card');
              }}
              className="min-h-[40px] px-2 rounded-xl text-[11px] font-semibold inline-flex items-center justify-center gap-1 cursor-pointer"
              style={{
                backgroundColor: 'var(--sage-soft)',
                color: 'var(--sage)',
              }}
            >
              <QrCode className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{t(lang, '二维码图', 'QR Card')}</span>
            </button>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section
      aria-label={t(lang, '邀请对方连线引导', 'Connect with your partner')}
      className="nook-card rounded-[22px] p-4 sm:p-5 space-y-3.5"
      style={{
        backgroundColor: 'var(--bg-card)',
        border: `1.5px solid ${hasPendingQuiz ? 'var(--sage)' : 'var(--terracotta)'}`,
      }}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="space-y-0.5">
          <div
            className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full"
            style={{
              backgroundColor: hasPendingQuiz ? 'var(--sage-soft)' : 'var(--terracotta-soft)',
              color: hasPendingQuiz ? 'var(--sage)' : 'var(--terracotta)',
            }}
          >
            {hasPendingQuiz ? <Sparkles className="w-3 h-3" /> : <Share2 className="w-3 h-3" />}
            {hasPendingQuiz
              ? t(lang, '✨ 你的 5 题答案已封存 · 随时可异步揭晓', '✨ Your 5 answers are sealed · Ready for async reveal')
              : t(lang, '当前 1/2 人 · 等待 TA 推门进来', '1/2 seated · Waiting for your +1')}
          </div>
          <h2 className="font-serif-editorial text-lg font-semibold pt-0.5">
            {hasPendingQuiz
              ? t(lang, '现在发给 TA，20 秒就能当场看合拍度', 'Send it now — they unlock the match report in 20s')
              : t(lang, '把链接发给 TA，3 秒同屏连线', 'Send the link to connect in 3s')}
          </h2>
        </div>
      </div>

      {/* Step 1: Primary Copy Link + No-Link Room Code / QR Invite */}
      <div className="space-y-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleQuickCopy}
            className="flex-1 min-h-[46px] px-4 rounded-2xl text-sm font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-transform active:scale-[0.98]"
            style={{ backgroundColor: 'var(--terracotta-fill)', color: 'var(--on-terracotta)' }}
          >
            {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
            <span>
              {copied
                ? t(lang, '悬念邀请已复制 ✓ 去粘贴发给 TA', 'Copied ✓ Paste to them')
                : hasPendingQuiz
                ? t(lang, '复制悬念邀请发给 TA', 'Copy Suspense Invite')
                : t(lang, '复制链接发给 TA', 'Copy Invite Link')}
            </span>
          </button>
          <button
            type="button"
            onClick={() => {
              triggerHaptic(8);
              onOpenInviteModal('card');
            }}
            className="min-h-[46px] px-3.5 rounded-2xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0 transition-transform active:scale-95"
            style={{
              backgroundColor: 'var(--bg-muted)',
              color: 'var(--ink)',
              border: '1px solid var(--border-warm)',
            }}
          >
            <QrCode className="w-4 h-4" style={{ color: 'var(--sage)' }} />
            <span>{isIcebreaker ? t(lang, '二维码图', 'QR Card') : t(lang, '邀请卡', 'QR Card')}</span>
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
                ? t(lang, '防屏蔽纯文字版已复制 ✓（不含链接，适合私信）', 'No-link room code invite copied ✓')
                : t(
                    lang,
                    `发交友软件/小红书？复制无链接防屏蔽版（房号 #${roomId.toUpperCase()}）`,
                    `On dating apps? Copy no-link text (Code #${roomId.toUpperCase()})`
                  )}
            </span>
          </button>
        )}
      </div>

      {/* Step 2: Optional Warm-up Hook While Waiting */}
      {!hasPendingQuiz && (
        <div className="space-y-2 pt-0.5">
          <p className="text-[11px] font-medium" style={{ color: 'var(--ink-soft)' }}>
            {t(lang, '等 TA 来之前，先留个小惊喜给对方：', 'Or leave a fun hook before they arrive:')}
          </p>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                triggerHaptic(8);
                onStartQuizFirst();
              }}
              className="min-h-[42px] px-3 py-2 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-transform active:scale-[0.98]"
              style={{
                backgroundColor: 'var(--terracotta-soft)',
                color: 'var(--terracotta)',
              }}
            >
              <Zap className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{t(lang, '先答 5 题等 TA 揭晓', 'Take 5-Q Sync first')}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                triggerHaptic(8);
                onStartDrawFirst();
              }}
              className="min-h-[42px] px-3 py-2 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-transform active:scale-[0.98]"
              style={{
                backgroundColor: 'var(--sage-soft)',
                color: 'var(--sage)',
              }}
            >
              <Brush className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{t(lang, '先画一笔给 TA 猜', 'Draw a clue first')}</span>
            </button>
          </div>
        </div>
      )}

      {/* Calm 1-line explanation */}
      <p
        className="text-[11px] leading-relaxed pt-2"
        style={{ color: 'var(--ink-faint)', borderTop: '1px dashed var(--border-warm)' }}
      >
        {isIcebreaker
          ? t(
              lang,
              '无论微信、QQ、小红书还是交友软件：支持发链接、发无链接房号口令或发二维码图，对方免注册 20 秒揭晓。',
              'Works in any chat app or SMS: send the link, the anti-block room code text, or the QR card image.'
            )
          : t(
              lang,
              '免下载免注册 · TA 点开填个昵称就会坐进你对面，两人在各自手机上实时同步。',
              'No app or signup — they just enter a nickname to sit across from you in real time.'
            )}
      </p>
    </section>
  );
}

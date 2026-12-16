import { useState } from 'react';
import { t } from '@shared/i18n';
import type { Lang, RelationshipVibe } from '@shared/protocol';
import { triggerHaptic } from '@web/lib/storage';
import { Brush, Check, Copy, QrCode, Share2, Zap } from 'lucide-react';

interface SoloConnectCardProps {
  lang: Lang;
  roomId: string;
  roomVibe?: RelationshipVibe;
  onOpenInviteModal: () => void;
  onStartQuizFirst: () => void;
  onStartDrawFirst: () => void;
}

export function SoloConnectCard({
  lang,
  roomId,
  roomVibe,
  onOpenInviteModal,
  onStartQuizFirst,
  onStartDrawFirst,
}: SoloConnectCardProps) {
  const [copied, setCopied] = useState(false);
  const isIcebreaker = roomVibe === 'icebreaker';

  const handleQuickCopy = async () => {
    const url = `${window.location.origin}/r/${roomId}`;
    const text =
      lang === 'zh'
        ? isIcebreaker
          ? `别干聊查户口啦！点开这个 3 秒免下载的小角落，花 30 秒玩个破冰 5 连测看看咱俩合不合拍 → ${url}`
          : `我开了一间「两个人的安静角落」，免下载 3 秒进来，陪我听雨或测 5 题默契吧 → ${url}`
        : isIcebreaker
        ? `Skip the awkward small talk — tap in (no app!) for a fun 30s 5-question icebreaker → ${url}`
        : `I opened a quiet TwoNook for us — no app needed, step inside in 3s → ${url}`;
    try {
      await navigator.clipboard.writeText(text);
      triggerHaptic(12);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2400);
    } catch {
      onOpenInviteModal();
    }
  };

  return (
    <section
      aria-label={t(lang, '邀请对方连线引导', 'Connect with your partner')}
      className="nook-card rounded-[22px] p-4 sm:p-5 space-y-3.5"
      style={{
        backgroundColor: 'var(--bg-card)',
        border: '1.5px solid var(--terracotta)',
      }}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="space-y-0.5">
          <div
            className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full"
            style={{ backgroundColor: 'var(--terracotta-soft)', color: 'var(--terracotta)' }}
          >
            <Share2 className="w-3 h-3" />
            {t(lang, '当前 1/2 人 · 等待 TA 推门进来', '1/2 seated · Waiting for your +1')}
          </div>
          <h2 className="font-serif-editorial text-lg font-semibold pt-0.5">
            {isIcebreaker
              ? t(lang, '发破冰链接给新朋友，30 秒不尬聊', 'Send the icebreaker link — zero small talk')
              : t(lang, '把链接发给 TA，3 秒同屏连线', 'Send the link to connect in 3s')}
          </h2>
        </div>
      </div>

      {/* Step 1: Primary Copy Link + QR Invite */}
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
              ? t(lang, '破冰/邀请链接已复制 ✓ 去微信粘给 TA', 'Copied ✓ Paste to them')
              : isIcebreaker
              ? t(lang, '复制破冰邀请发给 TA', 'Copy Icebreaker Invite')
              : t(lang, '复制链接发给 TA', 'Copy Invite Link')}
          </span>
        </button>
        <button
          type="button"
          onClick={() => {
            triggerHaptic(8);
            onOpenInviteModal();
          }}
          className="min-h-[46px] px-3.5 rounded-2xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0 transition-transform active:scale-95"
          style={{
            backgroundColor: 'var(--bg-muted)',
            color: 'var(--ink)',
            border: '1px solid var(--border-warm)',
          }}
        >
          <QrCode className="w-4 h-4" style={{ color: 'var(--sage)' }} />
          <span>{t(lang, '邀请卡', 'QR Card')}</span>
        </button>
      </div>

      {/* Step 2: Optional Warm-up Hook While Waiting */}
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

      {/* Calm 1-line explanation */}
      <p
        className="text-[11px] leading-relaxed pt-2"
        style={{ color: 'var(--ink-faint)', borderTop: '1px dashed var(--border-warm)' }}
      >
        {t(
          lang,
          '免下载免注册 · TA 点开填个昵称就会坐进你对面，两人在各自手机上实时同步。',
          'No app or signup — they just enter a nickname to sit across from you in real time.'
        )}
      </p>
    </section>
  );
}

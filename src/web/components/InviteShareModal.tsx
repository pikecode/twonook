import { useEffect, useId, useMemo, useState } from 'react';
import {
  formatInviteClipboardText,
  formatNoLinkInviteText,
  getContextInviteHook,
  INVITE_TONES,
  type InviteToneId,
  t,
} from '@shared/i18n';
import type { Lang, RoomSnapshot } from '@shared/protocol';
import { type ExportedPolaroid, generateInviteCard } from '@web/lib/polaroidExport';
import { triggerHaptic } from '@web/lib/storage';
import { Check, Copy, Download, Image as ImageIcon, KeyRound, Link2, MessageSquareText, Share2 } from 'lucide-react';
import { ModalDialog } from './ModalDialog';
import { PartnerRejoinInviteCard } from './PartnerRejoinInviteCard';
import { SelfCarrySeatCard } from './SelfCarrySeatCard';

interface InviteShareModalProps {
  lang: Lang;
  snapshot: RoomSnapshot;
  selfId: string;
  initialTab?: 'text' | 'card';
  onCopied?: () => void;
  onShareSite?: () => void;
  onSnapshotUpdated?: (snapshot: RoomSnapshot, viewerId: string) => void;
  onClose: () => void;
}

function isWeChatBrowser(): boolean {
  return typeof navigator !== 'undefined' && /MicroMessenger/i.test(navigator.userAgent);
}

export function InviteShareModal({
  lang,
  snapshot,
  selfId,
  initialTab,
  onCopied,
  onShareSite,
  onSnapshotUpdated,
  onClose,
}: InviteShareModalProps) {
  const self = snapshot.members.find((m) => m.id === selfId);
  const partner = snapshot.members.find((m) => m.id !== selfId);
  const isFullRoom = snapshot.members.length >= 2;
  const isIcebreaker = snapshot.vibe === 'icebreaker';
  const hasPendingQuiz = Boolean(
    snapshot.quizRound &&
      !snapshot.quizRound.revealed &&
      snapshot.quizRound.submittedIds.includes(selfId)
  );
  const nickname = self?.nickname ?? (lang === 'zh' ? '我' : 'Someone');
  const avatar = self?.avatar ?? 'cat';
  const roomUrl = `${window.location.origin}/r/${snapshot.roomId}`;

  const contextHook = useMemo(
    () =>
      getContextInviteHook(lang, {
        vibe: snapshot.vibe,
        hasPendingQuiz,
        hasPendingPrompt: Boolean(
          snapshot.promptRound &&
            !snapshot.promptRound.revealed &&
            snapshot.promptRound.submittedIds.includes(selfId)
        ),
        hasStrokes: snapshot.doodleStrokes.length > 0,
        soundscapeActive: snapshot.soundscape.active,
        hasWhisper: (snapshot.whispers ?? []).some((w) => w.authorId === selfId),
      }),
    [lang, snapshot, selfId, hasPendingQuiz]
  );

  const defaultTone: InviteToneId = contextHook
    ? 'context'
    : snapshot.vibe === 'couple'
    ? 'warm'
    : snapshot.vibe === 'besties'
    ? 'bestie'
    : snapshot.vibe === 'study'
    ? 'focus'
    : 'casual';

  const getBodyForTone = (toneId: InviteToneId): string => {
    if (toneId === 'context' && contextHook) return contextHook.body;
    const preset = INVITE_TONES.find((x) => x.id === toneId) ?? INVITE_TONES[0];
    return lang === 'zh' ? preset.bodyZh : preset.bodyEn;
  };

  const [tab, setTab] = useState<'text' | 'card'>(initialTab ?? 'text');
  const [selectedTone, setSelectedTone] = useState<InviteToneId>(defaultTone);
  const [messageBody, setMessageBody] = useState<string>(() => getBodyForTone(defaultTone));
  const [copiedFull, setCopiedFull] = useState(false);
  const [copiedNoLink, setCopiedNoLink] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [manualFallback, setManualFallback] = useState(false);
  const [card, setCard] = useState<ExportedPolaroid | null>(null);
  const [cardLoading, setCardLoading] = useState(false);
  const [savedCard, setSavedCard] = useState(false);
  const [canShareFile, setCanShareFile] = useState(false);

  const msgId = useId();
  const inWeChat = isWeChatBrowser();
  const fullClipboardText = formatInviteClipboardText(
    lang,
    messageBody || getBodyForTone('casual'),
    roomUrl,
    snapshot.hasPasscode
  );
  const noLinkClipboardText = formatNoLinkInviteText(
    lang,
    messageBody || getBodyForTone('casual'),
    snapshot.roomId,
    snapshot.hasPasscode
  );

  useEffect(() => {
    if (tab !== 'card') return;
    let active = true;
    setCardLoading(true);
    void generateInviteCard({
      lang,
      nickname,
      avatar,
      roomId: snapshot.roomId,
      url: roomUrl,
      message: messageBody.trim() || getBodyForTone('casual'),
      hasPasscode: snapshot.hasPasscode,
      vibe: snapshot.vibe,
      hasPendingQuiz,
    }).then((result) => {
      if (!active) return;
      setCard(result);
      setCardLoading(false);
    });
    return () => {
      active = false;
    };
  }, [tab, lang, nickname, avatar, snapshot.roomId, snapshot.vibe, roomUrl, messageBody, snapshot.hasPasscode, hasPendingQuiz]);

  useEffect(() => {
    if (!card || inWeChat) {
      setCanShareFile(false);
      return;
    }
    if (typeof navigator === 'undefined' || typeof navigator.canShare !== 'function') {
      setCanShareFile(false);
      return;
    }
    try {
      const dummy = new File([new Uint8Array([0])], card.filename, { type: 'image/png' });
      setCanShareFile(navigator.canShare({ files: [dummy] }));
    } catch {
      setCanShareFile(false);
    }
  }, [card, inWeChat]);

  const handleSelectTone = (toneId: InviteToneId) => {
    setSelectedTone(toneId);
    setMessageBody(getBodyForTone(toneId));
    setManualFallback(false);
  };

  const handleCopyFull = async () => {
    try {
      await navigator.clipboard.writeText(fullClipboardText);
      setCopiedFull(true);
      setManualFallback(false);
      triggerHaptic(14);
      onCopied?.();
      window.setTimeout(() => setCopiedFull(false), 2400);
    } catch {
      setManualFallback(true);
    }
  };

  const handleCopyNoLink = async () => {
    try {
      await navigator.clipboard.writeText(noLinkClipboardText);
      setCopiedNoLink(true);
      setManualFallback(false);
      triggerHaptic(14);
      onCopied?.();
      window.setTimeout(() => setCopiedNoLink(false), 2600);
    } catch {
      setManualFallback(true);
    }
  };

  const handleCopyUrlOnly = async () => {
    try {
      await navigator.clipboard.writeText(roomUrl);
      setCopiedUrl(true);
      triggerHaptic(12);
      onCopied?.();
      window.setTimeout(() => setCopiedUrl(false), 2200);
    } catch {
      setManualFallback(true);
    }
  };

  const handleNativeTextShare = async () => {
    if (typeof navigator === 'undefined' || typeof navigator.share !== 'function') return;
    try {
      await navigator.share({
        title: t(lang, `${nickname} 在 TwoNook 等你`, `${nickname} invited you to TwoNook`),
        text: messageBody.trim() || getBodyForTone('casual'),
        url: roomUrl,
      });
      onCopied?.();
    } catch {
      // user cancelled
    }
  };

  const handleDownloadCard = () => {
    if (!card) return;
    const link = document.createElement('a');
    link.href = card.dataUrl;
    link.download = card.filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setSavedCard(true);
    window.setTimeout(() => setSavedCard(false), 2200);
  };

  const handleShareCardFile = async () => {
    if (!card || !canShareFile) return;
    try {
      const res = await fetch(card.dataUrl);
      const blob = await res.blob();
      const file = new File([blob], card.filename, { type: 'image/png' });
      await navigator.share({
        title: card.title,
        files: [file],
      });
    } catch {
      // user cancelled
    }
  };

  const supportsNativeShare = !inWeChat && typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  return (
    <ModalDialog
      lang={lang}
      title={
        isFullRoom
          ? t(lang, `喊 ${partner?.nickname ?? 'TA'} 回来 / 分享`, `Nudge ${partner?.nickname ?? '+1'} / Share`)
          : isIcebreaker
          ? t(lang, '把破冰小测发给新朋友', 'Send icebreaker invite')
          : t(lang, '邀请 TA 推门进来', 'Invite your +1')
      }
      subtitle={
        isFullRoom
          ? t(
              lang,
              '给 TA 发一句带悬念的话喊回窗台，或顺手把 TwoNook 安利给别的朋友',
              'Send a quick nudge back to this nook, or recommend TwoNook to other friends'
            )
          : isIcebreaker
          ? t(
              lang,
              '交友软件不方便发链接时，切右侧「破冰二维码图」直接发图更自然不突兀',
              'On dating apps that block links, switch to "Icebreaker QR Card" to send an image instead'
            )
          : t(
              lang,
              '免下载免注册，发一条自然的话或一张二维码邀请函，3 秒就能同屏',
              'No download or signup — send a natural note or a scannable invite card'
            )
      }
      onClose={onClose}
    >
      {isFullRoom && partner && (
        <PartnerRejoinInviteCard
          lang={lang}
          snapshot={snapshot}
          selfId={selfId}
          onSnapshotUpdated={onSnapshotUpdated}
        />
      )}
      <SelfCarrySeatCard
        lang={lang}
        snapshot={snapshot}
        selfId={selfId}
        onSnapshotUpdated={onSnapshotUpdated}
      />
      {onShareSite && (
        <button
          type="button"
          onClick={onShareSite}
          className="w-full min-h-[42px] px-3.5 rounded-2xl text-xs font-semibold flex items-center justify-between gap-2 cursor-pointer transition-transform active:scale-[0.99]"
          style={{
            backgroundColor: 'var(--sage-soft)',
            color: 'var(--sage)',
            border: '1px solid var(--sage)',
          }}
        >
          <span>{t(lang, '想把 TwoNook 安利给别的朋友 / 发朋友圈？', 'Want to share TwoNook with other friends?')}</span>
          <span className="shrink-0 underline underline-offset-2">
            {t(lang, '生成安利文案/海报 →', 'Share site →')}
          </span>
        </button>
      )}
      {/* 2-Tab Segmented Switcher */}
      <div
        role="tablist"
        aria-label={t(lang, '分享方式', 'Invite format')}
        className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl"
        style={{ backgroundColor: 'var(--bg-muted)', border: '1px solid var(--border-warm)' }}
      >
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'text'}
          onClick={() => setTab('text')}
          className="min-h-[40px] rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-all"
          style={{
            backgroundColor: tab === 'text' ? 'var(--bg-card)' : 'transparent',
            color: tab === 'text' ? 'var(--ink)' : 'var(--ink-soft)',
            boxShadow: tab === 'text' ? '0 1px 6px rgba(0,0,0,0.06)' : 'none',
          }}
        >
          <MessageSquareText className="w-3.5 h-3.5" />
          {t(lang, '发文字链接', 'Text & Link')}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'card'}
          onClick={() => setTab('card')}
          className="min-h-[40px] rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-all"
          style={{
            backgroundColor: tab === 'card' ? 'var(--bg-card)' : 'transparent',
            color: tab === 'card' ? 'var(--ink)' : 'var(--ink-soft)',
            boxShadow: tab === 'card' ? '0 1px 6px rgba(0,0,0,0.06)' : 'none',
          }}
        >
          <ImageIcon className="w-3.5 h-3.5" />
          {isIcebreaker ? t(lang, '破冰二维码图', 'Icebreaker QR Card') : t(lang, '二维码邀请函', 'QR Invite Card')}
        </button>
      </div>

      {tab === 'text' ? (
        <div className="space-y-3.5">
          {/* Smart Context Hook (if active) + 4 Human Tones */}
          <div className="space-y-2">
            <span className="text-xs font-semibold block" style={{ color: 'var(--ink-soft)' }}>
              {t(lang, '选一句像你说话的开场白', 'Pick a tone that sounds like you')}
            </span>

            {contextHook && (
              <button
                type="button"
                aria-pressed={selectedTone === 'context'}
                onClick={() => handleSelectTone('context')}
                className="w-full min-h-[40px] px-3 py-2 rounded-xl text-xs font-semibold text-left flex items-center justify-between gap-2 cursor-pointer transition-all"
                style={{
                  backgroundColor: selectedTone === 'context' ? 'var(--terracotta-soft)' : 'var(--bg-muted)',
                  color: selectedTone === 'context' ? 'var(--terracotta)' : 'var(--ink)',
                  border: `1.5px solid ${selectedTone === 'context' ? 'var(--terracotta)' : 'transparent'}`,
                }}
              >
                <span>{contextHook.label}</span>
                <span className="text-[11px] opacity-80">{t(lang, '推荐 · 最容易点开', 'Recommended')}</span>
              </button>
            )}

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              {INVITE_TONES.map((tone) => {
                const active = selectedTone === tone.id;
                return (
                  <button
                    key={tone.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => handleSelectTone(tone.id)}
                    className="min-h-[38px] px-2.5 rounded-xl text-xs font-medium inline-flex items-center justify-center gap-1 cursor-pointer transition-all"
                    style={{
                      backgroundColor: active ? 'var(--sage-soft)' : 'var(--bg-muted)',
                      color: active ? 'var(--sage)' : 'var(--ink-soft)',
                      border: `1.5px solid ${active ? 'var(--sage)' : 'transparent'}`,
                      fontWeight: active ? 600 : 400,
                    }}
                  >
                    <span aria-hidden="true">{tone.emoji}</span>
                    <span>{t(lang, tone.zh, tone.en)}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Editable Warm Invite Message Preview */}
          <div className="space-y-1.5">
            <label htmlFor={msgId} className="text-xs font-semibold block" style={{ color: 'var(--ink-soft)' }}>
              {t(lang, '发送文案（可直接微调）', 'Message preview (editable)')}
            </label>
            <textarea
              id={msgId}
              rows={3}
              maxLength={140}
              value={messageBody}
              onChange={(e) => setMessageBody(e.target.value)}
              className="w-full p-3 rounded-2xl text-base sm:text-sm leading-relaxed resize-none"
              style={{
                backgroundColor: 'var(--bg-muted)',
                color: 'var(--ink)',
                border: '1px solid var(--border-warm)',
              }}
            />
            <div
              className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs"
              style={{ backgroundColor: 'var(--bg-muted)' }}
            >
              <span className="font-mono truncate" style={{ color: 'var(--ink-soft)' }}>
                {roomUrl}
              </span>
              <span
                className="text-[11px] font-mono font-semibold px-2 py-0.5 rounded-full shrink-0"
                style={{ backgroundColor: 'var(--bg-card)', color: 'var(--sage)' }}
              >
                #{snapshot.roomId.toUpperCase()}
              </span>
            </div>
          </div>

          {/* Primary + Secondary Share Actions */}
          <div className="space-y-2 pt-0.5">
            <button
              type="button"
              onClick={handleCopyFull}
              className="w-full min-h-[46px] rounded-2xl text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-transform active:scale-[0.99]"
              style={{
                backgroundColor: copiedFull ? 'var(--sage-fill)' : 'var(--terracotta-fill)',
                color: copiedFull ? 'var(--on-sage)' : 'var(--on-terracotta)',
              }}
            >
              {copiedFull ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              <span>
                {copiedFull
                  ? t(lang, '已复制，去聊天窗口粘贴发给 TA 吧 ✓', 'Copied! Paste & send to your +1 ✓')
                  : t(lang, '复制带链接文案发给 TA', 'Copy message with link')}
              </span>
            </button>

            <button
              type="button"
              onClick={handleCopyNoLink}
              className="w-full min-h-[42px] px-3 rounded-2xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-transform active:scale-[0.99]"
              style={{
                backgroundColor: copiedNoLink ? 'var(--sage-fill)' : 'var(--sage-soft)',
                color: copiedNoLink ? 'var(--on-sage)' : 'var(--sage)',
                border: '1px solid var(--sage)',
              }}
            >
              {copiedNoLink ? <Check className="w-3.5 h-3.5 shrink-0" /> : <KeyRound className="w-3.5 h-3.5 shrink-0" />}
              <span>
                {copiedNoLink
                  ? t(lang, '防屏蔽纯文字版已复制 ✓（不含链接，适合私信）', 'No-link room code invite copied ✓')
                  : t(
                      lang,
                      '复制防屏蔽纯文字版（无链接 · 输房号进，适合交友软件/小红书）',
                      'Copy no-link text with room code (anti-block for dating apps)'
                    )}
              </span>
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCopyUrlOnly}
                className="flex-1 min-h-[42px] rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                style={{
                  backgroundColor: 'var(--bg-muted)',
                  color: copiedUrl ? 'var(--sage)' : 'var(--ink-soft)',
                  border: '1px solid var(--border-warm)',
                }}
              >
                {copiedUrl ? <Check className="w-3.5 h-3.5" /> : <Link2 className="w-3.5 h-3.5" />}
                {copiedUrl ? t(lang, '纯链接已复制 ✓', 'Link copied ✓') : t(lang, '只复制链接', 'Copy link only')}
              </button>

              {supportsNativeShare && (
                <button
                  type="button"
                  onClick={handleNativeTextShare}
                  className="flex-1 min-h-[42px] rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  style={{
                    backgroundColor: 'var(--sage-soft)',
                    color: 'var(--sage)',
                    border: '1px solid var(--sage)',
                  }}
                >
                  <Share2 className="w-3.5 h-3.5" />
                  {t(lang, '系统转发', 'Share')}
                </button>
              )}
            </div>

            {manualFallback && (
              <div className="space-y-1 pt-1">
                <p className="text-[11px]" style={{ color: 'var(--ink-soft)' }}>
                  {t(lang, '请长按或全选下方文字手动复制：', 'Select and copy the message below:')}
                </p>
                <textarea
                  readOnly
                  rows={3}
                  value={fullClipboardText}
                  onFocus={(e) => e.currentTarget.select()}
                  className="w-full p-2.5 rounded-xl text-base sm:text-xs leading-relaxed resize-none"
                  style={{
                    backgroundColor: 'var(--bg-card)',
                    color: 'var(--ink)',
                    border: '1px solid var(--border-warm)',
                  }}
                />
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-3.5">
          {/* Hand-drawn Paper QR Invitation Card Preview */}
          <div
            className="rounded-2xl p-2.5 flex items-center justify-center min-h-[300px]"
            style={{ backgroundColor: 'var(--bg-muted)', border: '1px solid var(--border-warm)' }}
          >
            {cardLoading || !card ? (
              <p className="text-xs" style={{ color: 'var(--ink-soft)' }}>
                {t(lang, '正在手绘专属二维码邀请函…', 'Crafting your invite card...')}
              </p>
            ) : (
              <img
                src={card.dataUrl}
                alt={card.title}
                className="w-full max-h-[54vh] object-contain rounded-xl shadow-sm select-auto"
              />
            )}
          </div>

          {inWeChat ? (
            <div
              className="rounded-2xl px-4 py-3 text-center text-xs leading-relaxed"
              style={{
                backgroundColor: 'var(--sage-soft)',
                color: 'var(--sage)',
                border: '1px solid var(--sage)',
              }}
            >
              {t(
                lang,
                '长按上方邀请函图片，可直接「发送给朋友」或「保存到相册」发朋友圈 🌿',
                'Long-press the card above to send directly in WeChat or save to Photos 🌿'
              )}
            </div>
          ) : (
            <div className="flex items-center gap-2">
              {canShareFile && (
                <button
                  type="button"
                  onClick={handleShareCardFile}
                  className="flex-1 min-h-[46px] rounded-2xl text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  style={{ backgroundColor: 'var(--terracotta-fill)', color: 'var(--on-terracotta)' }}
                >
                  <Share2 className="w-4 h-4" />
                  {t(lang, '转发邀请函', 'Share card')}
                </button>
              )}
              <button
                type="button"
                disabled={!card}
                onClick={handleDownloadCard}
                className="flex-1 min-h-[46px] rounded-2xl text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                style={{ backgroundColor: 'var(--sage-fill)', color: 'var(--on-sage)' }}
              >
                {savedCard ? <Check className="w-4 h-4" /> : <Download className="w-4 h-4" />}
                {savedCard ? t(lang, '已保存原图 ✓', 'Saved ✓') : t(lang, '保存邀请函', 'Save card')}
              </button>
            </div>
          )}
        </div>
      )}
    </ModalDialog>
  );
}

import { useState } from 'react';
import { t } from '@shared/i18n';
import type { Lang, RoomSnapshot } from '@shared/protocol';
import { loadRoomProfile, triggerHaptic } from '@web/lib/storage';
import { Check, Copy, KeyRound, RotateCcw, ShieldCheck, X } from 'lucide-react';

interface PartnerRejoinInviteCardProps {
  lang: Lang;
  snapshot: RoomSnapshot;
  selfId: string;
  onSnapshotUpdated?: (snapshot: RoomSnapshot, viewerId: string) => void;
}

export function PartnerRejoinInviteCard({
  lang,
  snapshot,
  selfId,
  onSnapshotUpdated,
}: PartnerRejoinInviteCardProps) {
  const partner = snapshot.members.find((m) => m.id !== selfId);
  const [busy, setBusy] = useState(false);
  const [revoking, setRevoking] = useState(false);
  const [generatedText, setGeneratedText] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [manualCopy, setManualCopy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!partner) return null;

  const activeInvite =
    snapshot.partnerRejoinInvite && snapshot.partnerRejoinInvite.expiresAt > Date.now()
      ? snapshot.partnerRejoinInvite
      : null;

  const remainingMin = activeInvite
    ? Math.max(1, Math.ceil((activeInvite.expiresAt - Date.now()) / 60_000))
    : 0;

  const handleGenerate = async () => {
    if (busy) return;
    const seatToken = loadRoomProfile(snapshot.roomId)?.seatToken;
    if (!seatToken) {
      setErrorMsg(t(lang, '当前座位凭据缺失，请刷新页面后重试', 'Seat token missing — please refresh and retry'));
      return;
    }
    setBusy(true);
    setErrorMsg(null);
    setCopied(false);
    try {
      const res = await fetch(`/api/rooms/${encodeURIComponent(snapshot.roomId)}/rejoin-create`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Seat-Token': seatToken,
        },
        body: JSON.stringify({ memberId: selfId }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        token?: string;
        targetNickname?: string;
        snapshot?: RoomSnapshot;
      };
      if (!res.ok || !data.ok || !data.token) {
        setErrorMsg(t(lang, '生成回座链接失败，请稍后重试', 'Could not create return link — please retry'));
        return;
      }
      if (data.snapshot) {
        onSnapshotUpdated?.(data.snapshot, selfId);
      }
      const targetName = data.targetNickname || partner.nickname;
      const rejoinUrl = `${window.location.origin}/r/${snapshot.roomId}#rejoin=${encodeURIComponent(data.token)}`;
      const shareText = t(
        lang,
        `我在 TwoNook 给你开了专属回座链接，点开确认一下就能直接回到你原来的座位（${targetName}），画作、留言和窗台都在，15 分钟内有效、仅限点一次：\n${rejoinUrl}`,
        `Here is a one-time return link for your seat (${targetName}) in our TwoNook — tap to confirm and return with all memories intact (valid 15 min):\n${rejoinUrl}`
      );
      setGeneratedText(shareText);
      triggerHaptic(14);
      try {
        await navigator.clipboard.writeText(shareText);
        setCopied(true);
        setManualCopy(false);
        window.setTimeout(() => setCopied(false), 3200);
      } catch {
        setManualCopy(true);
      }
    } catch {
      setErrorMsg(t(lang, '网络有点慢，请稍后再试', 'Network error — please try again'));
    } finally {
      setBusy(false);
    }
  };

  const handleCopyAgain = async () => {
    if (!generatedText) return;
    try {
      await navigator.clipboard.writeText(generatedText);
      setCopied(true);
      setManualCopy(false);
      triggerHaptic(10);
      window.setTimeout(() => setCopied(false), 2600);
    } catch {
      setManualCopy(true);
    }
  };

  const handleRevoke = async () => {
    if (revoking) return;
    const seatToken = loadRoomProfile(snapshot.roomId)?.seatToken;
    if (!seatToken) return;
    setRevoking(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/rooms/${encodeURIComponent(snapshot.roomId)}/rejoin-revoke`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Seat-Token': seatToken,
        },
        body: JSON.stringify({ memberId: selfId }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; snapshot?: RoomSnapshot };
      if (res.ok && data.ok) {
        setGeneratedText(null);
        setManualCopy(false);
        setCopied(false);
        if (data.snapshot) onSnapshotUpdated?.(data.snapshot, selfId);
      } else {
        setErrorMsg(t(lang, '撤销失败，请稍后重试', 'Could not revoke right now'));
      }
    } catch {
      setErrorMsg(t(lang, '网络有点慢，请稍后再试', 'Network error — please try again'));
    } finally {
      setRevoking(false);
    }
  };

  return (
    <div
      data-testid="partner-rejoin-card"
      className="rounded-2xl p-3.5 space-y-2.5"
      style={{
        backgroundColor: 'var(--sage-soft)',
        border: '1px solid var(--sage)',
      }}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 space-y-1">
          <div className="text-xs font-semibold flex items-center gap-1.5" style={{ color: 'var(--sage)' }}>
            <KeyRound className="w-3.5 h-3.5 shrink-0" />
            <span>
              {t(
                lang,
                `带 ${partner.nickname} 回到原座位（免输座位码）`,
                `Bring ${partner.nickname} back to their seat`
              )}
            </span>
          </div>
          <p className="text-[11px] leading-relaxed" style={{ color: 'var(--ink-soft)' }}>
            {t(
              lang,
              '对方换手机、清缓存或忘了 4 位座位码时，由你发一条 15 分钟一次性回座链接，TA 点开确认即可直接回座（旧设备会自动退出，所有回忆完整保留）。',
              'If they switched phones or lost their 4-digit seat code, send a 15-min one-time link. Once they confirm, they return directly and older sessions sign out.'
            )}
          </p>
        </div>
      </div>

      {activeInvite && (
        <div
          className="rounded-xl px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px]"
          style={{ backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-warm)' }}
        >
          <span className="inline-flex items-center gap-1.5 font-medium" style={{ color: 'var(--sage)' }}>
            <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
            {t(
              lang,
              `回座链接生效中 · 约 ${remainingMin} 分钟内有效 · 仅限点击一次`,
              `Return link active · ~${remainingMin}m left · one-time use`
            )}
          </span>
          <button
            type="button"
            disabled={revoking}
            onClick={() => void handleRevoke()}
            className="inline-flex items-center gap-1 min-h-[30px] px-2.5 rounded-lg font-semibold cursor-pointer disabled:opacity-50"
            style={{ backgroundColor: 'var(--bg-muted)', color: 'var(--terracotta)' }}
          >
            <X className="w-3 h-3" />
            {revoking ? t(lang, '撤销中…', 'Revoking…') : t(lang, '撤销链接', 'Revoke')}
          </button>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={busy}
          onClick={() => void handleGenerate()}
          className="flex-1 min-h-[42px] px-3.5 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-55"
          style={{ backgroundColor: 'var(--sage-fill)', color: 'var(--on-sage)' }}
        >
          {copied ? (
            <>
              <Check className="w-3.5 h-3.5" />
              {t(lang, '已复制回座链接，直接发给 TA ✓', 'Copied return link — send to them ✓')}
            </>
          ) : busy ? (
            t(lang, '正在生成回座链接…', 'Creating return link…')
          ) : activeInvite ? (
            <>
              <RotateCcw className="w-3.5 h-3.5" />
              {t(lang, `重新生成并复制给 ${partner.nickname}`, `Generate a fresh link for ${partner.nickname}`)}
            </>
          ) : (
            <>
              <Copy className="w-3.5 h-3.5" />
              {t(lang, `生成并复制给 ${partner.nickname} 的回座链接`, `Create & copy return link for ${partner.nickname}`)}
            </>
          )}
        </button>

        {generatedText && !copied && (
          <button
            type="button"
            onClick={() => void handleCopyAgain()}
            className="min-h-[42px] px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
            style={{
              backgroundColor: 'var(--bg-card)',
              color: 'var(--ink)',
              border: '1px solid var(--border-warm)',
            }}
          >
            <Copy className="w-3.5 h-3.5" />
            {t(lang, '再复制', 'Copy')}
          </button>
        )}
      </div>

      {generatedText && (manualCopy || !copied) && (
        <div className="space-y-1">
          <p className="text-[11px]" style={{ color: 'var(--ink-soft)' }}>
            {manualCopy
              ? t(lang, '当前浏览器不支持自动复制，请长按或全选下方回座文案发给对方：', 'Select and copy the one-time return link below:')
              : t(lang, '也可以直接全选下方文案发给对方：', 'Or copy the text below directly:')}
          </p>
          <textarea
            readOnly
            rows={3}
            value={generatedText}
            onFocus={(e) => e.currentTarget.select()}
            aria-label={t(lang, '专属回座链接', 'One-time seat return link')}
            className="w-full p-2.5 rounded-xl text-base sm:text-xs leading-relaxed resize-none"
            style={{
              backgroundColor: 'var(--bg-card)',
              color: 'var(--ink)',
              border: '1px solid var(--border-warm)',
            }}
          />
        </div>
      )}

      {errorMsg && (
        <p role="alert" className="text-xs font-medium" style={{ color: 'var(--terracotta)' }}>
          {errorMsg}
        </p>
      )}
    </div>
  );
}

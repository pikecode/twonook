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

function formatRemaining(lang: Lang, expiresAt: number): string {
  const ms = Math.max(0, expiresAt - Date.now());
  const hours = Math.ceil(ms / 3_600_000);
  if (hours >= 24) {
    const days = Math.max(1, Math.ceil(ms / 86_400_000));
    return t(lang, `约 ${days} 天内有效`, `~${days}d left`);
  }
  return t(lang, `约 ${Math.max(1, hours)} 小时内有效`, `~${Math.max(1, hours)}h left`);
}

export function PartnerRejoinInviteCard({
  lang,
  snapshot,
  selfId,
  onSnapshotUpdated,
}: PartnerRejoinInviteCardProps) {
  const partner = snapshot.members.find((m) => m.id !== selfId);
  const [requireApproval, setRequireApproval] = useState<boolean>(
    () => Boolean(snapshot.partnerRejoinInvite?.requireApproval)
  );
  const [busy, setBusy] = useState(false);
  const [revoking, setRevoking] = useState(false);
  const [deciding, setDeciding] = useState<'approve' | 'reject' | null>(null);
  const [generatedText, setGeneratedText] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [manualCopy, setManualCopy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!partner) return null;

  const activeInvite =
    snapshot.partnerRejoinInvite && snapshot.partnerRejoinInvite.expiresAt > Date.now()
      ? snapshot.partnerRejoinInvite
      : null;

  const pendingReq =
    activeInvite && activeInvite.issuedById === selfId ? activeInvite.pendingRequest ?? null : null;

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
        body: JSON.stringify({ memberId: selfId, requireApproval }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        token?: string;
        targetNickname?: string;
        requireApproval?: boolean;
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
      const shareText = data.requireApproval
        ? t(
            lang,
            `我在 TwoNook 给你开了专属回座链接（需我点一下同意放行），点开申请就能回到你原来的座位（${targetName}），7 天内有效、仅限用一次：\n${rejoinUrl}`,
            `Here is a one-time return link for your seat (${targetName}) in our TwoNook — tap to request entry and I will approve right away (valid 7 days):\n${rejoinUrl}`
          )
        : t(
            lang,
            `我在 TwoNook 给你开了专属回座链接，点开确认一下就能直接回到你原来的座位（${targetName}），画作、留言和窗台都在，7 天内有效、仅限点一次：\n${rejoinUrl}`,
            `Here is a one-time return link for your seat (${targetName}) in our TwoNook — tap to confirm and return with all memories intact (valid 7 days):\n${rejoinUrl}`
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

  const handleDecide = async (decision: 'approve' | 'reject') => {
    if (deciding) return;
    const seatToken = loadRoomProfile(snapshot.roomId)?.seatToken;
    if (!seatToken) return;
    setDeciding(decision);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/rooms/${encodeURIComponent(snapshot.roomId)}/rejoin-decide`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Seat-Token': seatToken,
        },
        body: JSON.stringify({ memberId: selfId, decision }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; snapshot?: RoomSnapshot };
      if (res.ok && data.ok) {
        setGeneratedText(null);
        setManualCopy(false);
        if (data.snapshot) onSnapshotUpdated?.(data.snapshot, selfId);
      } else {
        setErrorMsg(t(lang, '处理回座申请失败，请稍后重试', 'Could not update request — please retry'));
      }
    } catch {
      setErrorMsg(t(lang, '网络有点慢，请稍后再试', 'Network error — please try again'));
    } finally {
      setDeciding(null);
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
              '对方换微信、换浏览器或忘了 4 位座位码时，除了直接敲门外，你也可以发一条 7 天内有效、仅限用一次的回座链接（新旧环境共存不互踢，随时可撤销）。',
              'Send a 7-day one-time return link (coexists with their existing browsers without kicking them out, revocable anytime).'
            )}
          </p>
        </div>
      </div>

      {pendingReq && (
        <div
          className="rounded-xl p-3 space-y-2"
          style={{ backgroundColor: 'var(--terracotta-soft)', border: '1px solid var(--terracotta)' }}
        >
          <p className="text-xs font-semibold" style={{ color: 'var(--terracotta)' }}>
            {t(
              lang,
              `有人正在申请回到「${activeInvite?.targetNickname}」的座位${pendingReq.deviceHint ? `（${pendingReq.deviceHint}）` : ''}`,
              `Someone requested to return as ${activeInvite?.targetNickname}${pendingReq.deviceHint ? ` (${pendingReq.deviceHint})` : ''}`
            )}
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={deciding !== null}
              onClick={() => void handleDecide('approve')}
              className="flex-1 min-h-[38px] px-3 rounded-xl text-xs font-semibold cursor-pointer disabled:opacity-55"
              style={{ backgroundColor: 'var(--sage-fill)', color: 'var(--on-sage)' }}
            >
              {deciding === 'approve' ? t(lang, '放行中…', 'Approving…') : t(lang, '同意回座', 'Approve')}
            </button>
            <button
              type="button"
              disabled={deciding !== null}
              onClick={() => void handleDecide('reject')}
              className="min-h-[38px] px-3 rounded-xl text-xs font-semibold cursor-pointer disabled:opacity-55"
              style={{ backgroundColor: 'var(--bg-card)', color: 'var(--terracotta)', border: '1px solid var(--border-warm)' }}
            >
              {deciding === 'reject' ? t(lang, '处理中…', 'Rejecting…') : t(lang, '拒绝并撤销', 'Reject & revoke')}
            </button>
          </div>
        </div>
      )}

      {activeInvite && (
        <div
          className="rounded-xl px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px]"
          style={{ backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-warm)' }}
        >
          <span className="inline-flex items-center gap-1.5 font-medium" style={{ color: 'var(--sage)' }}>
            <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
            {t(
              lang,
              `回座链接生效中 · ${formatRemaining(lang, activeInvite.expiresAt)} · 仅限用一次${activeInvite.requireApproval ? ' · 需你同意' : ''}`,
              `Return link active · ${formatRemaining(lang, activeInvite.expiresAt)} · one-time${activeInvite.requireApproval ? ' · approval required' : ''}`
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

      <label
        className="flex items-start gap-2 rounded-xl px-3 py-2 cursor-pointer select-none"
        style={{ backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-warm)' }}
      >
        <input
          type="checkbox"
          checked={requireApproval}
          onChange={(e) => setRequireApproval(e.target.checked)}
          className="mt-0.5 w-4 h-4 accent-[var(--sage)] shrink-0 cursor-pointer"
        />
        <span className="text-[11px] leading-relaxed" style={{ color: 'var(--ink-soft)' }}>
          <strong className="font-semibold" style={{ color: 'var(--ink)' }}>
            {t(lang, '进房前需我点同意（加一层把关）', 'Require my approval before entering')}
          </strong>
          {t(
            lang,
            ' — 开启后，对方点开链接还不能直接看历史记录，必须等你在角落里亲手点「同意回座」才会放行。',
            ' — They cannot see room history until you tap Approve inside the nook.'
          )}
        </span>
      </label>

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

import { useState } from 'react';
import { t } from '@shared/i18n';
import type { Lang, RoomSnapshot } from '@shared/protocol';
import { loadRoomProfile, triggerHaptic } from '@web/lib/storage';
import { Check, Copy, LogOut, Smartphone } from 'lucide-react';

interface SelfCarrySeatCardProps {
  lang: Lang;
  snapshot: RoomSnapshot;
  selfId: string;
  onSnapshotUpdated?: (snapshot: RoomSnapshot, viewerId: string) => void;
}

export function SelfCarrySeatCard({
  lang,
  snapshot,
  selfId,
  onSnapshotUpdated,
}: SelfCarrySeatCardProps) {
  const [busy, setBusy] = useState(false);
  const [carryUrl, setCarryUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [manualCopy, setManualCopy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmRevoke, setConfirmRevoke] = useState(false);
  const [revoking, setRevoking] = useState(false);
  const [revokedNotice, setRevokedNotice] = useState(false);

  const deviceCount = snapshot.coexistingDeviceCount ?? 1;

  const handleCreateCarryLink = async () => {
    if (busy) return;
    const seatToken = loadRoomProfile(snapshot.roomId)?.seatToken;
    if (!seatToken) {
      setErrorMsg(t(lang, '当前座位凭据缺失，请刷新页面后重试', 'Seat token missing — please refresh'));
      return;
    }
    setBusy(true);
    setErrorMsg(null);
    setCopied(false);
    setRevokedNotice(false);
    try {
      const res = await fetch(`/api/rooms/${encodeURIComponent(snapshot.roomId)}/carry-create`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Seat-Token': seatToken,
        },
        body: JSON.stringify({ memberId: selfId }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; token?: string };
      if (!res.ok || !data.ok || !data.token) {
        setErrorMsg(t(lang, '生成跨端直达链接失败，请稍后重试', 'Could not create transfer link — please retry'));
        return;
      }
      const url = `${window.location.origin}/r/${snapshot.roomId}#carry=${encodeURIComponent(data.token)}`;
      setCarryUrl(url);
      triggerHaptic(12);
      try {
        await navigator.clipboard.writeText(url);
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

  const handleRevokeOthers = async () => {
    if (revoking) return;
    const seatToken = loadRoomProfile(snapshot.roomId)?.seatToken;
    if (!seatToken) return;
    setRevoking(true);
    setErrorMsg(null);
    try {
      const res = await fetch(
        `/api/rooms/${encodeURIComponent(snapshot.roomId)}/seat-devices/revoke-others`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Seat-Token': seatToken,
          },
          body: JSON.stringify({ memberId: selfId }),
        }
      );
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        snapshot?: RoomSnapshot;
      };
      if (res.ok && data.ok) {
        setConfirmRevoke(false);
        setRevokedNotice(true);
        if (data.snapshot) onSnapshotUpdated?.(data.snapshot, selfId);
        window.setTimeout(() => setRevokedNotice(false), 3600);
      } else {
        setErrorMsg(t(lang, '操作失败，请稍后重试', 'Could not sign out other devices'));
      }
    } catch {
      setErrorMsg(t(lang, '网络有点慢，请稍后再试', 'Network error — please try again'));
    } finally {
      setRevoking(false);
    }
  };

  return (
    <div
      data-testid="self-carry-card"
      className="rounded-2xl p-3.5 space-y-2.5"
      style={{
        backgroundColor: 'var(--bg-muted)',
        border: '1px solid var(--border-warm)',
      }}
    >
      <div className="space-y-1">
        <div className="text-xs font-semibold flex items-center gap-1.5" style={{ color: 'var(--ink)' }}>
          <Smartphone className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--sage)' }} />
          <span>{t(lang, '把我的座位带去别的浏览器（微信 ↔ Safari ↔ 电脑）', 'Carry my seat to another browser')}</span>
        </div>
        <p className="text-[11px] leading-relaxed" style={{ color: 'var(--ink-soft)' }}>
          {t(
            lang,
            '想从微信切到 Safari、加到主屏幕或换电脑打开？点一下生成 5 分钟本人专属直达链接，粘贴打开即自动入座，原浏览器也不会掉线。',
            'Switching between Safari, Chrome, Home Screen, or desktop? Create a 5-minute private link to sign in there too without logging out here.'
          )}
        </p>
      </div>

      <button
        type="button"
        disabled={busy}
        onClick={() => void handleCreateCarryLink()}
        className="w-full min-h-[42px] px-3 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-55"
        style={{ backgroundColor: 'var(--sage-fill)', color: 'var(--on-sage)' }}
      >
        {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
        <span>
          {busy
            ? t(lang, '正在生成专属直达链接…', 'Creating link…')
            : copied
            ? t(lang, '直达链接已复制 ✓ 去目标浏览器粘贴打开', 'Link copied ✓ Paste in your other browser')
            : carryUrl
            ? t(lang, '重新生成 5 分钟直达链接（仅自己用）', 'Create a fresh 5-min link (private)')
            : t(lang, '生成我的跨端直达链接（5 分钟 · 仅限本人）', 'Copy 5-min seat link for my other browser')}
        </span>
      </button>

      {carryUrl && (manualCopy || copied) && (
        <div className="space-y-1">
          <p className="text-[11px]" style={{ color: 'var(--ink-soft)' }}>
            {t(lang, '仅限本人使用（请勿发给别人），在目标浏览器粘贴打开即可：', 'Private to you — paste into Safari, Chrome, or desktop:')}
          </p>
          <input
            type="text"
            readOnly
            data-testid="self-carry-url-input"
            value={carryUrl}
            onFocus={(e) => e.currentTarget.select()}
            aria-label={t(lang, '我的跨端直达链接', 'My cross-browser seat link')}
            className="w-full min-h-[38px] px-3 rounded-xl text-base sm:text-xs font-mono"
            style={{
              backgroundColor: 'var(--bg-card)',
              color: 'var(--ink)',
              border: '1px solid var(--border-warm)',
            }}
          />
        </div>
      )}

      {deviceCount > 1 && (
        <div
          className="rounded-xl px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px]"
          style={{ backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-warm)' }}
        >
          <span style={{ color: 'var(--sage)' }}>
            {t(
              lang,
              `当前已记住 ${deviceCount} 个常用环境（微信 / 浏览器互不踢下线）`,
              `${deviceCount} signed-in browsers/devices active together`
            )}
          </span>
          {!confirmRevoke ? (
            <button
              type="button"
              onClick={() => setConfirmRevoke(true)}
              className="inline-flex items-center gap-1 min-h-[30px] px-2.5 rounded-lg font-semibold cursor-pointer"
              style={{ backgroundColor: 'var(--bg-muted)', color: 'var(--terracotta)' }}
            >
              <LogOut className="w-3 h-3" />
              {t(lang, '退出其他设备', 'Sign out others')}
            </button>
          ) : (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setConfirmRevoke(false)}
                className="min-h-[30px] px-2 rounded-lg font-medium cursor-pointer"
                style={{ backgroundColor: 'var(--bg-muted)', color: 'var(--ink-soft)' }}
              >
                {t(lang, '取消', 'Cancel')}
              </button>
              <button
                type="button"
                disabled={revoking}
                onClick={() => void handleRevokeOthers()}
                className="min-h-[30px] px-2.5 rounded-lg font-semibold cursor-pointer disabled:opacity-55"
                style={{ backgroundColor: 'var(--terracotta-fill)', color: 'var(--on-terracotta)' }}
              >
                {revoking ? t(lang, '处理中…', 'Signing out…') : t(lang, '确认仅保留本机', 'Keep only this one')}
              </button>
            </div>
          )}
        </div>
      )}

      {revokedNotice && (
        <p role="status" className="text-[11px] font-medium" style={{ color: 'var(--sage)' }}>
          {t(lang, '已退出其他所有设备，仅保留当前浏览器 ✓', 'Signed out all other devices — only this browser stays active ✓')}
        </p>
      )}

      {errorMsg && (
        <p role="alert" className="text-[11px] font-medium" style={{ color: 'var(--terracotta)' }}>
          {errorMsg}
        </p>
      )}
    </div>
  );
}

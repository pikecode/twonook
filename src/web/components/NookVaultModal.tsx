import { useId, useState } from 'react';
import { t } from '@shared/i18n';
import type { Lang } from '@shared/protocol';
import {
  clearVaultCode,
  createCloudVault,
  loadRecentRooms,
  loadVaultCode,
  syncCloudVault,
  triggerHaptic,
} from '@web/lib/storage';
import { Check, Cloud, CloudOff, Copy, KeyRound, Link2, RefreshCw } from 'lucide-react';
import { ModalDialog } from './ModalDialog';

interface NookVaultModalProps {
  lang: Lang;
  onSynced?: (count: number) => void;
  onClose: () => void;
}

function formatCodeInput(raw: string): string {
  const clean = raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
  return clean.length > 4 ? `${clean.slice(0, 4)}-${clean.slice(4)}` : clean;
}

export function NookVaultModal({ lang, onSynced, onClose }: NookVaultModalProps) {
  const [vaultCode, setVaultCode] = useState<string | null>(() => loadVaultCode());
  const [restoreInput, setRestoreInput] = useState('');
  const [busy, setBusy] = useState<'create' | 'sync' | 'restore' | null>(null);
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [showManualCopy, setShowManualCopy] = useState(false);
  const [showSwitchInput, setShowSwitchInput] = useState(false);
  const [confirmUnlink, setConfirmUnlink] = useState(false);

  const restoreId = useId();
  const localCount = loadRecentRooms().length;
  const restoreUrl = vaultCode ? `${window.location.origin}/?sync=${encodeURIComponent(vaultCode)}` : '';

  const handleCreateVault = async () => {
    setBusy('create');
    setStatusMsg(null);
    try {
      const res = await createCloudVault();
      if (!res.ok || !res.code) {
        setStatusMsg({
          type: 'err',
          text: t(lang, '生成云端恢复码失败，请稍后重试', 'Could not create backup code — please retry'),
        });
        return;
      }
      triggerHaptic(14);
      setVaultCode(res.code);
      const count = res.rooms?.length ?? localCount;
      setStatusMsg({
        type: 'ok',
        text: t(
          lang,
          `已开启云端角落簿，当前 ${count} 个角落已备份 ✓ 请把恢复码或恢复链接存到微信收藏！`,
          `Cloud Nook Book enabled (${count} nooks backed up) ✓ Save your code or link somewhere safe!`
        ),
      });
      onSynced?.(count);
    } catch {
      setStatusMsg({
        type: 'err',
        text: t(lang, '网络有点慢，请稍后再试', 'Network error — please retry'),
      });
    } finally {
      setBusy(null);
    }
  };

  const handleManualSync = async () => {
    if (!vaultCode) return;
    setBusy('sync');
    setStatusMsg(null);
    try {
      const res = await syncCloudVault(vaultCode, { createIfMissing: true });
      if (!res.ok) {
        setStatusMsg({
          type: 'err',
          text: t(lang, '同步失败，请稍后再试', 'Sync failed — please retry'),
        });
        return;
      }
      triggerHaptic(12);
      const count = res.rooms?.length ?? 0;
      setStatusMsg({
        type: 'ok',
        text: t(
          lang,
          `同步完成 ✓ 云端与本机已合并共 ${count} 个角落与座位身份`,
          `Synced ✓ ${count} nooks & seats merged cleanly`
        ),
      });
      onSynced?.(count);
    } catch {
      setStatusMsg({
        type: 'err',
        text: t(lang, '网络有点慢，请稍后再试', 'Network error — please retry'),
      });
    } finally {
      setBusy(null);
    }
  };

  const handleRestore = async (e: React.FormEvent) => {
    e.preventDefault();
    const formatted = formatCodeInput(restoreInput);
    if (formatted.replace('-', '').length !== 8) {
      setStatusMsg({
        type: 'err',
        text: t(lang, '请输入完整的 8 位云端恢复码（例如 K7M9-P4X2）', 'Enter a complete 8-character code (e.g. K7M9-P4X2)'),
      });
      return;
    }
    setBusy('restore');
    setStatusMsg(null);
    try {
      const res = await syncCloudVault(formatted, { createIfMissing: false });
      if (!res.ok || !res.code) {
        setStatusMsg({
          type: 'err',
          text:
            res.errorCode === 'VAULT_NOT_FOUND'
              ? t(lang, '没有找到这个恢复码对应的角落簿，请核对字母和数字', 'No Cloud Nook Book found for this code — please double-check')
              : t(lang, '恢复码格式不对，请检查是否少输了字符', 'Invalid recovery code format'),
        });
        return;
      }
      triggerHaptic([14, 30, 14]);
      setVaultCode(res.code);
      setRestoreInput('');
      setShowSwitchInput(false);
      const count = res.rooms?.length ?? 0;
      setStatusMsg({
        type: 'ok',
        text: t(
          lang,
          `找回成功 ✓ 已同步 ${count} 个 1 对 1 角落及你的原座位身份`,
          `Restored ✓ ${count} nooks and your original seats are back`
        ),
      });
      onSynced?.(count);
    } catch {
      setStatusMsg({
        type: 'err',
        text: t(lang, '网络有点慢，请稍后再试', 'Network error — please retry'),
      });
    } finally {
      setBusy(null);
    }
  };

  const handleCopyText = async (text: string, which: 'code' | 'link') => {
    try {
      await navigator.clipboard.writeText(text);
      triggerHaptic(10);
      setShowManualCopy(false);
      if (which === 'code') {
        setCopiedCode(true);
        window.setTimeout(() => setCopiedCode(false), 2200);
      } else {
        setCopiedLink(true);
        window.setTimeout(() => setCopiedLink(false), 2200);
      }
    } catch {
      setShowManualCopy(true);
    }
  };

  return (
    <ModalDialog
      lang={lang}
      title={t(lang, '云端角落簿（免注册同步）', 'Cloud Nook Book (Zero-Signup Sync)')}
      subtitle={t(
        lang,
        '防微信清缓存丢失，也能在手机与电脑间一键找回全部 1 对 1 角落与座位',
        'Never lose your nooks when WeChat clears cache — sync all nooks & seats across devices'
      )}
      onClose={onClose}
    >
      {vaultCode ? (
        <div className="space-y-4">
          {/* Active Vault Card */}
          <div
            className="rounded-2xl p-4 space-y-3"
            style={{ backgroundColor: 'var(--sage-soft)', border: '1px solid var(--sage)' }}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold" style={{ color: 'var(--sage)' }}>
                <Cloud className="w-4 h-4" />
                {t(lang, '已开启自动云端备份', 'Cloud auto-sync active')}
              </span>
              <button
                type="button"
                disabled={busy !== null}
                onClick={handleManualSync}
                className="inline-flex items-center gap-1 min-h-[30px] px-2.5 rounded-full text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                style={{ backgroundColor: 'var(--bg-card)', color: 'var(--sage)' }}
              >
                <RefreshCw className={`w-3 h-3 ${busy === 'sync' ? 'animate-spin' : ''}`} />
                {t(lang, '立即同步', 'Sync now')}
              </button>
            </div>

            <div
              className="rounded-xl px-3.5 py-3 flex items-center justify-between gap-2"
              style={{ backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-warm)' }}
            >
              <div className="min-w-0">
                <div className="text-[11px]" style={{ color: 'var(--ink-soft)' }}>
                  {t(lang, '你的专属恢复码（请勿发给别人）', 'Your private recovery code (do not share)')}
                </div>
                <div className="text-xl font-mono font-bold tracking-[0.2em] mt-0.5" style={{ color: 'var(--ink)' }}>
                  {vaultCode}
                </div>
              </div>
              <button
                type="button"
                onClick={() => void handleCopyText(vaultCode, 'code')}
                className="min-h-[38px] px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0"
                style={{ backgroundColor: 'var(--sage-fill)', color: 'var(--on-sage)' }}
              >
                {copiedCode ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedCode ? t(lang, '已复制', 'Copied') : t(lang, '复制码', 'Copy')}
              </button>
            </div>

            <button
              type="button"
              onClick={() => void handleCopyText(restoreUrl, 'link')}
              className="w-full min-h-[42px] px-3.5 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              style={{
                backgroundColor: 'var(--bg-card)',
                color: 'var(--ink)',
                border: '1px solid var(--border-warm)',
              }}
            >
              {copiedLink ? <Check className="w-3.5 h-3.5" style={{ color: 'var(--sage)' }} /> : <Link2 className="w-3.5 h-3.5" style={{ color: 'var(--sage)' }} />}
              {copiedLink
                ? t(lang, '一键恢复链接已复制 ✓ 建议存进微信收藏', 'Restore link copied ✓ Save to Favorites')
                : t(lang, '复制一键恢复链接（存到微信收藏最省心）', 'Copy 1-tap restore link (save in Notes/Favorites)')}
            </button>

            {showManualCopy && (
              <div className="space-y-1">
                <p className="text-[11px]" style={{ color: 'var(--ink-soft)' }}>
                  {t(lang, '长按下方链接手动复制并收藏：', 'Select and copy your private restore link:')}
                </p>
                <input
                  type="text"
                  readOnly
                  value={restoreUrl}
                  onFocus={(e) => e.currentTarget.select()}
                  className="w-full min-h-[40px] px-3 rounded-xl text-base sm:text-xs font-mono"
                  style={{ backgroundColor: 'var(--bg-card)', color: 'var(--ink)', border: '1px solid var(--border-warm)' }}
                />
              </div>
            )}

            <p className="text-[11px] leading-relaxed" style={{ color: 'var(--ink-soft)' }}>
              {t(
                lang,
                '今后每次新建或加入角落都会自动增量同步。就算微信清缓存或换新手机，点开收藏的恢复链接即可瞬间找回全部角落与座位。',
                'Every new or joined nook syncs automatically. If cache clears or you switch devices, tap your saved restore link to recover everything instantly.'
              )}
            </p>
          </div>

          {statusMsg && (
            <p
              role="status"
              className="text-xs font-medium px-3.5 py-2.5 rounded-xl leading-relaxed"
              style={{
                backgroundColor: statusMsg.type === 'ok' ? 'var(--sage-soft)' : 'var(--terracotta-soft)',
                color: statusMsg.type === 'ok' ? 'var(--sage)' : 'var(--terracotta)',
              }}
            >
              {statusMsg.text}
            </p>
          )}

          {/* Switch to another recovery code / Unlink */}
          <div className="space-y-2 pt-2" style={{ borderTop: '1px solid var(--border-warm)' }}>
            {!showSwitchInput ? (
              <button
                type="button"
                onClick={() => {
                  setShowSwitchInput(true);
                  setStatusMsg(null);
                }}
                className="w-full min-h-[40px] rounded-xl text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
                style={{ backgroundColor: 'var(--bg-muted)', color: 'var(--ink-soft)' }}
              >
                <KeyRound className="w-3.5 h-3.5" />
                {t(lang, '切换 / 合并另一个云端恢复码', 'Switch / merge another recovery code')}
              </button>
            ) : (
              <form onSubmit={handleRestore} className="space-y-2">
                <div className="flex gap-2">
                  <input
                    id={restoreId}
                    type="text"
                    maxLength={9}
                    value={restoreInput}
                    onChange={(e) => setRestoreInput(formatCodeInput(e.target.value))}
                    placeholder={t(lang, '输入 8 位恢复码，如 K7M9-P4X2', 'Enter 8-char code (K7M9-P4X2)')}
                    className="flex-1 min-w-0 min-h-[42px] px-3 rounded-xl text-base sm:text-sm font-mono tracking-wider uppercase"
                    style={{
                      backgroundColor: 'var(--bg-muted)',
                      color: 'var(--ink)',
                      border: '1px solid var(--border-warm)',
                    }}
                  />
                  <button
                    type="submit"
                    disabled={busy !== null}
                    className="min-h-[42px] px-4 rounded-xl text-xs font-semibold cursor-pointer disabled:opacity-50 shrink-0"
                    style={{ backgroundColor: 'var(--terracotta-fill)', color: 'var(--on-terracotta)' }}
                  >
                    {busy === 'restore' ? t(lang, '同步中…', 'Syncing...') : t(lang, '合并找回', 'Merge')}
                  </button>
                </div>
              </form>
            )}

            {!confirmUnlink ? (
              <button
                type="button"
                onClick={() => setConfirmUnlink(true)}
                className="w-full min-h-[38px] rounded-xl text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
                style={{ color: 'var(--ink-faint)' }}
              >
                <CloudOff className="w-3.5 h-3.5" />
                {t(lang, '解除本机绑定（保留云端与本机角落）', 'Unlink this browser (keeps rooms safe)')}
              </button>
            ) : (
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmUnlink(false)}
                  className="flex-1 min-h-[38px] rounded-xl text-xs font-semibold cursor-pointer"
                  style={{ backgroundColor: 'var(--bg-muted)', color: 'var(--ink-soft)' }}
                >
                  {t(lang, '取消', 'Cancel')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    clearVaultCode();
                    setVaultCode(null);
                    setConfirmUnlink(false);
                    setStatusMsg(null);
                  }}
                  className="flex-1 min-h-[38px] rounded-xl text-xs font-semibold cursor-pointer"
                  style={{ backgroundColor: 'var(--terracotta-fill)', color: 'var(--on-terracotta)' }}
                >
                  {t(lang, '确认解绑本机', 'Unlink now')}
                </button>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Option 1: Create new Cloud Nook Book */}
          <div
            className="rounded-2xl p-4 space-y-3"
            style={{ backgroundColor: 'var(--bg-muted)', border: '1px solid var(--border-warm)' }}
          >
            <div className="space-y-1">
              <div className="text-sm font-semibold flex items-center gap-1.5">
                <Cloud className="w-4 h-4" style={{ color: 'var(--sage)' }} />
                {t(lang, '第一次使用？生成你的云端恢复码', 'New here? Create your cloud backup code')}
              </div>
              <p className="text-xs leading-relaxed" style={{ color: 'var(--ink-soft)' }}>
                {localCount > 0
                  ? t(
                      lang,
                      `一键把本机当前的 ${localCount} 个角落及座位身份加密备份到云端，以后新增角落自动同步，不怕微信清缓存。`,
                      `Back up your ${localCount} local nooks & seats to the cloud. Future nooks sync automatically.`
                    )
                  : t(
                      lang,
                      '免手机号注册，生成一串 8 位专属恢复码，今后新建或加入的每个角落都会自动备份到云端。',
                      'No signup required — get an 8-character backup code so every nook you create or join syncs automatically.'
                    )}
              </p>
            </div>
            <button
              type="button"
              disabled={busy !== null}
              onClick={handleCreateVault}
              className="w-full min-h-[44px] rounded-xl text-xs font-semibold cursor-pointer disabled:opacity-50"
              style={{ backgroundColor: 'var(--sage-fill)', color: 'var(--on-sage)' }}
            >
              {busy === 'create'
                ? t(lang, '正在生成专属恢复码…', 'Creating backup code...')
                : t(lang, '一键开启云端角落簿', 'Enable Cloud Nook Book')}
            </button>
          </div>

          {/* Option 2: Restore existing Cloud Nook Book */}
          <form
            onSubmit={handleRestore}
            className="rounded-2xl p-4 space-y-3"
            style={{ backgroundColor: 'var(--bg-muted)', border: '1px solid var(--border-warm)' }}
          >
            <div className="space-y-1">
              <label htmlFor={restoreId} className="text-sm font-semibold flex items-center gap-1.5">
                <KeyRound className="w-4 h-4" style={{ color: 'var(--terracotta)' }} />
                {t(lang, '已有恢复码？立即找回全部角落', 'Already have a code? Restore your nooks')}
              </label>
              <p className="text-xs leading-relaxed" style={{ color: 'var(--ink-soft)' }}>
                {t(
                  lang,
                  '输入之前保存的 8 位恢复码，立即把你所有的 1 对 1 角落与原座位找回本机。',
                  'Enter your saved 8-character code to pull all your 1-on-1 nooks and seats onto this browser.'
                )}
              </p>
            </div>
            <div className="flex gap-2">
              <input
                id={restoreId}
                type="text"
                maxLength={9}
                value={restoreInput}
                onChange={(e) => {
                  setRestoreInput(formatCodeInput(e.target.value));
                  if (statusMsg) setStatusMsg(null);
                }}
                placeholder={t(lang, '例如：K7M9-P4X2', 'e.g. K7M9-P4X2')}
                className="flex-1 min-w-0 min-h-[44px] px-3.5 rounded-xl text-base sm:text-sm font-mono tracking-wider uppercase"
                style={{
                  backgroundColor: 'var(--bg-card)',
                  color: 'var(--ink)',
                  border: '1px solid var(--border-warm)',
                }}
              />
              <button
                type="submit"
                disabled={busy !== null || restoreInput.replace('-', '').length !== 8}
                className="min-h-[44px] px-4 rounded-xl text-xs font-semibold cursor-pointer disabled:opacity-45 shrink-0"
                style={{ backgroundColor: 'var(--terracotta-fill)', color: 'var(--on-terracotta)' }}
              >
                {busy === 'restore' ? t(lang, '找回中…', 'Restoring...') : t(lang, '立即找回', 'Restore')}
              </button>
            </div>
          </form>

          {statusMsg && (
            <p
              role="alert"
              className="text-xs font-medium px-3.5 py-2.5 rounded-xl leading-relaxed"
              style={{
                backgroundColor: statusMsg.type === 'ok' ? 'var(--sage-soft)' : 'var(--terracotta-soft)',
                color: statusMsg.type === 'ok' ? 'var(--sage)' : 'var(--terracotta)',
              }}
            >
              {statusMsg.text}
            </p>
          )}
        </div>
      )}
    </ModalDialog>
  );
}

import { lazy, Suspense, useId, useState } from 'react';
import { t } from '@shared/i18n';
import type { Lang } from '@shared/protocol';
import { type ExportedPolaroid, generateVaultBackupCard } from '@web/lib/polaroidExport';
import {
  bindCloudVaultAlias,
  clearVaultCode,
  createCloudVault,
  loadGlobalProfile,
  loadRecentRooms,
  loadVaultAlias,
  loadVaultCode,
  restoreCloudVaultByAlias,
  syncCloudVault,
  triggerHaptic,
} from '@web/lib/storage';
import {
  Check,
  Cloud,
  CloudOff,
  Copy,
  Image as ImageIcon,
  KeyRound,
  Link2,
  RefreshCw,
  UserCheck,
} from 'lucide-react';
import { ModalDialog } from './ModalDialog';

const PolaroidPreviewModal = lazy(() =>
  import('./PolaroidPreviewModal').then((m) => ({ default: m.PolaroidPreviewModal }))
);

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
  const localCount = loadRecentRooms().length;
  const globalNick = loadGlobalProfile()?.nickname ?? '';

  const [vaultCode, setVaultCode] = useState<string | null>(() => loadVaultCode());
  const [vaultAlias, setVaultAlias] = useState<string | null>(() => loadVaultAlias());

  // Unlinked view tab: default to "restore" when this browser has 0 rooms (e.g. cache cleared / new phone!)
  const [unlinkedTab, setUnlinkedTab] = useState<'backup' | 'restore'>(
    localCount === 0 ? 'restore' : 'backup'
  );
  const [restoreMethod, setRestoreMethod] = useState<'alias' | 'code'>('alias');

  // Alias + PIN form fields
  const [aliasInput, setAliasInput] = useState(vaultAlias || globalNick);
  const [pinInput, setPinInput] = useState('');
  const [restoreAliasInput, setRestoreAliasInput] = useState('');
  const [restorePinInput, setRestorePinInput] = useState('');
  const [restoreCodeInput, setRestoreCodeInput] = useState('');

  const [busy, setBusy] = useState<'create' | 'bind' | 'sync' | 'restore' | 'card' | null>(null);
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [showManualCopy, setShowManualCopy] = useState(false);
  const [showBindForm, setShowBindForm] = useState(false);
  const [showSwitchForm, setShowSwitchForm] = useState(false);
  const [confirmUnlink, setConfirmUnlink] = useState(false);
  const [backupCard, setBackupCard] = useState<ExportedPolaroid | null>(null);

  const aliasFieldId = useId();
  const pinFieldId = useId();
  const restoreAliasId = useId();
  const restorePinId = useId();
  const restoreCodeId = useId();

  const restoreUrl = vaultCode ? `${window.location.origin}/?sync=${encodeURIComponent(vaultCode)}` : '';

  const mapErrorText = (errorCode?: string): string => {
    switch (errorCode) {
      case 'ALIAS_TAKEN':
        return t(
          lang,
          '这个专属名已被别人占用了，换一个更独特的名字（比如加后缀），或者核对是不是你自己设的密码',
          'That name is already taken with a different PIN — try a more unique name or check your PIN'
        );
      case 'ALIAS_NOT_FOUND':
        return t(
          lang,
          '没有找到这个专属名对应的云端角落簿，请检查名字是否拼写一致',
          'No Cloud Nook Book found for that name — double-check spelling'
        );
      case 'PIN_INVALID':
        return t(lang, '数字密码不正确，请再确认一下', 'Incorrect numeric PIN — please try again');
      case 'RATE_LIMITED':
        return t(
          lang,
          '连续输错次数较多，为保护你的隐私已暂时锁定 15 分钟（也可改用 8 位恢复码或备份二维码立即找回）',
          'Too many wrong attempts — locked for 15 minutes (you can still use your 8-char code or QR card)'
        );
      case 'VAULT_NOT_FOUND':
        return t(
          lang,
          '没有找到这个 8 位恢复码对应的角落簿，请核对字母和数字',
          'No Cloud Nook Book found for this 8-char code'
        );
      case 'INVALID_ALIAS':
        return t(lang, '专属名需要 2–24 个字', 'Name must be 2–24 characters');
      case 'INVALID_PIN':
        return t(lang, '密码需要 4–6 位纯数字', 'PIN must be 4–6 digits');
      default:
        return t(lang, '操作失败，请检查输入后重试', 'Something went wrong — please retry');
    }
  };

  const handleBindAlias = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanAlias = aliasInput.trim();
    const cleanPin = pinInput.trim();
    if (cleanAlias.length < 2) {
      setStatusMsg({ type: 'err', text: mapErrorText('INVALID_ALIAS') });
      return;
    }
    if (!/^\d{4,6}$/.test(cleanPin)) {
      setStatusMsg({ type: 'err', text: mapErrorText('INVALID_PIN') });
      return;
    }
    setBusy('bind');
    setStatusMsg(null);
    try {
      const res = await bindCloudVaultAlias(cleanAlias, cleanPin);
      if (!res.ok || !res.code) {
        setStatusMsg({ type: 'err', text: mapErrorText(res.errorCode) });
        return;
      }
      triggerHaptic([14, 28, 14]);
      setVaultCode(res.code);
      setVaultAlias(res.alias ?? cleanAlias);
      setPinInput('');
      setShowBindForm(false);
      const count = res.rooms?.length ?? localCount;
      setStatusMsg({
        type: 'ok',
        text: t(
          lang,
          `绑定成功 ✓ 已备份 ${count} 个角落！以后换设备或清缓存，输入「${res.alias ?? cleanAlias}」+ 你的数字密码即可随时找回。`,
          `Saved ✓ ${count} nooks backed up! Enter “${res.alias ?? cleanAlias}” + your PIN on any device to restore.`
        ),
      });
      onSynced?.(count);
    } catch {
      setStatusMsg({ type: 'err', text: t(lang, '网络有点慢，请稍后再试', 'Network error — please retry') });
    } finally {
      setBusy(null);
    }
  };

  const handleCreateRandomVault = async () => {
    setBusy('create');
    setStatusMsg(null);
    try {
      const res = await createCloudVault();
      if (!res.ok || !res.code) {
        setStatusMsg({ type: 'err', text: mapErrorText(res.errorCode) });
        return;
      }
      triggerHaptic(14);
      setVaultCode(res.code);
      const count = res.rooms?.length ?? localCount;
      setStatusMsg({
        type: 'ok',
        text: t(
          lang,
          `已开启云端角落簿（已备份 ${count} 个角落）✓ 建议顺手存一张备份二维码到相册或设个好记的名字+密码！`,
          `Cloud Nook Book enabled (${count} nooks backed up) ✓ Save the QR card or add a memorable name + PIN!`
        ),
      });
      onSynced?.(count);
    } catch {
      setStatusMsg({ type: 'err', text: t(lang, '网络有点慢，请稍后再试', 'Network error — please retry') });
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
        setStatusMsg({ type: 'err', text: mapErrorText(res.errorCode) });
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
      setStatusMsg({ type: 'err', text: t(lang, '网络有点慢，请稍后再试', 'Network error — please retry') });
    } finally {
      setBusy(null);
    }
  };

  const handleRestoreByAlias = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanAlias = restoreAliasInput.trim();
    const cleanPin = restorePinInput.trim();
    if (cleanAlias.length < 2) {
      setStatusMsg({ type: 'err', text: mapErrorText('INVALID_ALIAS') });
      return;
    }
    if (!/^\d{4,6}$/.test(cleanPin)) {
      setStatusMsg({ type: 'err', text: mapErrorText('INVALID_PIN') });
      return;
    }
    setBusy('restore');
    setStatusMsg(null);
    try {
      const res = await restoreCloudVaultByAlias(cleanAlias, cleanPin);
      if (!res.ok || !res.code) {
        setStatusMsg({ type: 'err', text: mapErrorText(res.errorCode) });
        return;
      }
      triggerHaptic([14, 30, 14]);
      setVaultCode(res.code);
      setVaultAlias(res.alias ?? cleanAlias);
      setRestoreAliasInput('');
      setRestorePinInput('');
      setShowSwitchForm(false);
      const count = res.rooms?.length ?? 0;
      setStatusMsg({
        type: 'ok',
        text: t(
          lang,
          `欢迎回来，${res.alias ?? cleanAlias} ✓ 已找回 ${count} 个 1 对 1 角落及你的原座位！`,
          `Welcome back, ${res.alias ?? cleanAlias} ✓ Restored ${count} nooks & seats!`
        ),
      });
      onSynced?.(count);
    } catch {
      setStatusMsg({ type: 'err', text: t(lang, '网络有点慢，请稍后再试', 'Network error — please retry') });
    } finally {
      setBusy(null);
    }
  };

  const handleRestoreByCode = async (e: React.FormEvent) => {
    e.preventDefault();
    const formatted = formatCodeInput(restoreCodeInput);
    if (formatted.replace('-', '').length !== 8) {
      setStatusMsg({
        type: 'err',
        text: t(lang, '请输入完整的 8 位恢复码（例如 K7M9-P4X2）', 'Enter a complete 8-character code (e.g. K7M9-P4X2)'),
      });
      return;
    }
    setBusy('restore');
    setStatusMsg(null);
    try {
      const res = await syncCloudVault(formatted, { createIfMissing: false });
      if (!res.ok || !res.code) {
        setStatusMsg({ type: 'err', text: mapErrorText(res.errorCode) });
        return;
      }
      triggerHaptic([14, 30, 14]);
      setVaultCode(res.code);
      setRestoreCodeInput('');
      setShowSwitchForm(false);
      const count = res.rooms?.length ?? 0;
      setStatusMsg({
        type: 'ok',
        text: t(
          lang,
          `找回成功 ✓ 已同步 ${count} 个 1 对 1 角落及原座位身份`,
          `Restored ✓ ${count} nooks & seats are back`
        ),
      });
      onSynced?.(count);
    } catch {
      setStatusMsg({ type: 'err', text: t(lang, '网络有点慢，请稍后再试', 'Network error — please retry') });
    } finally {
      setBusy(null);
    }
  };

  const handleOpenBackupCard = async () => {
    if (!vaultCode) return;
    setBusy('card');
    try {
      const card = await generateVaultBackupCard({
        lang,
        code: vaultCode,
        alias: vaultAlias,
        url: restoreUrl,
        count: loadRecentRooms().length,
      });
      if (card) {
        triggerHaptic(12);
        setBackupCard(card);
      }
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

  const renderRestoreBlock = () => (
    <div className="space-y-3">
      <div
        className="grid grid-cols-2 gap-1 p-1 rounded-xl"
        style={{ backgroundColor: 'var(--bg-muted)', border: '1px solid var(--border-warm)' }}
      >
        <button
          type="button"
          onClick={() => {
            setRestoreMethod('alias');
            setStatusMsg(null);
          }}
          className="min-h-[36px] rounded-lg text-xs font-semibold cursor-pointer transition-all"
          style={{
            backgroundColor: restoreMethod === 'alias' ? 'var(--bg-card)' : 'transparent',
            color: restoreMethod === 'alias' ? 'var(--ink)' : 'var(--ink-soft)',
          }}
        >
          {t(lang, '专属名 + 密码（好记）', 'Name + PIN')}
        </button>
        <button
          type="button"
          onClick={() => {
            setRestoreMethod('code');
            setStatusMsg(null);
          }}
          className="min-h-[36px] rounded-lg text-xs font-semibold cursor-pointer transition-all"
          style={{
            backgroundColor: restoreMethod === 'code' ? 'var(--bg-card)' : 'transparent',
            color: restoreMethod === 'code' ? 'var(--ink)' : 'var(--ink-soft)',
          }}
        >
          {t(lang, '8 位恢复码', '8-Char Code')}
        </button>
      </div>

      {restoreMethod === 'alias' ? (
        <form onSubmit={handleRestoreByAlias} className="space-y-2.5">
          <div className="space-y-1.5">
            <label htmlFor={restoreAliasId} className="text-xs font-semibold block" style={{ color: 'var(--ink-soft)' }}>
              {t(lang, '你设定的专属名', 'Your memorable name')}
            </label>
            <input
              id={restoreAliasId}
              type="text"
              maxLength={24}
              value={restoreAliasInput}
              onChange={(e) => {
                setRestoreAliasInput(e.target.value);
                if (statusMsg) setStatusMsg(null);
              }}
              placeholder={t(lang, '例如：peak', 'e.g. peak')}
              className="w-full min-h-[44px] px-3.5 rounded-xl text-base sm:text-sm"
              style={{
                backgroundColor: 'var(--bg-card)',
                color: 'var(--ink)',
                border: '1px solid var(--border-warm)',
              }}
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor={restorePinId} className="text-xs font-semibold block" style={{ color: 'var(--ink-soft)' }}>
              {t(lang, '你的 4–6 位数字密码', 'Your 4–6 digit PIN')}
            </label>
            <input
              id={restorePinId}
              type="password"
              inputMode="numeric"
              maxLength={6}
              value={restorePinInput}
              onChange={(e) => {
                setRestorePinInput(e.target.value.replace(/\D/g, '').slice(0, 6));
                if (statusMsg) setStatusMsg(null);
              }}
              placeholder={t(lang, '输入 4–6 位数字密码', '4–6 digits')}
              className={`w-full min-h-[44px] px-3.5 rounded-xl text-base sm:text-sm ${
                restorePinInput ? 'tracking-[0.25em] font-mono' : ''
              }`}
              style={{
                backgroundColor: 'var(--bg-card)',
                color: 'var(--ink)',
                border: '1px solid var(--border-warm)',
              }}
            />
          </div>
          <button
            type="submit"
            disabled={busy !== null || restoreAliasInput.trim().length < 2 || restorePinInput.length < 4}
            className="w-full min-h-[44px] rounded-xl text-xs font-semibold cursor-pointer disabled:opacity-45"
            style={{ backgroundColor: 'var(--terracotta-fill)', color: 'var(--on-terracotta)' }}
          >
            {busy === 'restore' ? t(lang, '正在找回角落…', 'Restoring...') : t(lang, '立即找回全部角落与座位', 'Restore all nooks & seats')}
          </button>
        </form>
      ) : (
        <form onSubmit={handleRestoreByCode} className="space-y-2.5">
          <label htmlFor={restoreCodeId} className="text-xs font-semibold block" style={{ color: 'var(--ink-soft)' }}>
            {t(lang, '输入 8 位恢复码（或直接扫描备份卡二维码）', 'Enter 8-char recovery code (or scan your QR backup card)')}
          </label>
          <div className="flex gap-2">
            <input
              id={restoreCodeId}
              type="text"
              maxLength={9}
              value={restoreCodeInput}
              onChange={(e) => {
                setRestoreCodeInput(formatCodeInput(e.target.value));
                if (statusMsg) setStatusMsg(null);
              }}
              placeholder={t(lang, '例如：K7M9-P4X2', 'e.g. K7M9-P4X2')}
              className={`flex-1 min-w-0 min-h-[44px] px-3.5 rounded-xl text-base sm:text-sm ${
                restoreCodeInput ? 'font-mono tracking-wider uppercase' : ''
              }`}
              style={{
                backgroundColor: 'var(--bg-card)',
                color: 'var(--ink)',
                border: '1px solid var(--border-warm)',
              }}
            />
            <button
              type="submit"
              disabled={busy !== null || restoreCodeInput.replace('-', '').length !== 8}
              className="min-h-[44px] px-4 rounded-xl text-xs font-semibold cursor-pointer disabled:opacity-45 shrink-0"
              style={{ backgroundColor: 'var(--terracotta-fill)', color: 'var(--on-terracotta)' }}
            >
              {busy === 'restore' ? t(lang, '找回中…', 'Restoring...') : t(lang, '找回', 'Restore')}
            </button>
          </div>
        </form>
      )}
    </div>
  );

  return (
    <>
      <ModalDialog
        lang={lang}
        title={t(lang, '云端角落簿（免注册防丢失）', 'Cloud Nook Book (Zero-Signup Sync)')}
        subtitle={t(
          lang,
          '免手机号，设个自己忘不了的「名字 + 数字密码」或存二维码到相册，微信清缓存也能 1 秒找回全部角落',
          'No phone number — set a memorable Name + PIN or save a QR card to recover every nook & seat anytime'
        )}
        onClose={onClose}
      >
        {vaultCode ? (
          <div className="space-y-4">
            {/* Active Vault Summary */}
            <div
              className="rounded-2xl p-4 space-y-3"
              style={{ backgroundColor: 'var(--sage-soft)', border: '1px solid var(--sage)' }}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold" style={{ color: 'var(--sage)' }}>
                  <Cloud className="w-4 h-4" />
                  {t(lang, '已开启自动云端同步', 'Cloud auto-sync active')}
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

              {/* Memorable Alias + PIN Status */}
              {vaultAlias && !showBindForm ? (
                <div
                  className="rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-2"
                  style={{ backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-warm)' }}
                >
                  <div className="min-w-0">
                    <div className="text-[11px]" style={{ color: 'var(--ink-soft)' }}>
                      {t(lang, '好记口令已绑定（忘记随机码就用它找回）', 'Memorable login linked (use if you forget code)')}
                    </div>
                    <div className="text-sm font-semibold mt-0.5 flex items-center gap-1.5" style={{ color: 'var(--ink)' }}>
                      <UserCheck className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--sage)' }} />
                      <span className="truncate">{vaultAlias}</span>
                      <span className="text-xs font-normal" style={{ color: 'var(--ink-faint)' }}>
                        + {t(lang, '你的数字密码', 'your PIN')}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setAliasInput(vaultAlias);
                      setShowBindForm(true);
                      setStatusMsg(null);
                    }}
                    className="min-h-[32px] px-2.5 rounded-lg text-[11px] font-semibold cursor-pointer shrink-0"
                    style={{ backgroundColor: 'var(--bg-muted)', color: 'var(--ink-soft)' }}
                  >
                    {t(lang, '改密码', 'Edit PIN')}
                  </button>
                </div>
              ) : (
                <form
                  onSubmit={handleBindAlias}
                  className="rounded-xl p-3 space-y-2.5"
                  style={{ backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-warm)' }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold" style={{ color: 'var(--ink)' }}>
                      {vaultAlias
                        ? t(lang, '修改专属名或数字密码', 'Update name or PIN')
                        : t(lang, '怕忘掉随机码？顺手绑一个好记的「名字 + 密码」', 'Add a memorable Name + PIN so you never forget')}
                    </span>
                    {vaultAlias && (
                      <button
                        type="button"
                        onClick={() => setShowBindForm(false)}
                        className="text-[11px] cursor-pointer"
                        style={{ color: 'var(--ink-faint)' }}
                      >
                        {t(lang, '取消', 'Cancel')}
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      id={aliasFieldId}
                      type="text"
                      maxLength={24}
                      value={aliasInput}
                      onChange={(e) => setAliasInput(e.target.value)}
                      placeholder={t(lang, '专属名（如 peak）', 'Name (e.g. peak)')}
                      className="min-h-[42px] px-3 rounded-xl text-base sm:text-sm"
                      style={{
                        backgroundColor: 'var(--bg-muted)',
                        color: 'var(--ink)',
                        border: '1px solid var(--border-warm)',
                      }}
                    />
                    <input
                      id={pinFieldId}
                      type="password"
                      inputMode="numeric"
                      maxLength={6}
                      value={pinInput}
                      onChange={(e) => setPinInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      placeholder={t(lang, '4–6 位数字密码', '4–6 digit PIN')}
                      className={`min-h-[42px] px-3 rounded-xl text-base sm:text-sm ${
                        pinInput ? 'font-mono tracking-widest' : ''
                      }`}
                      style={{
                        backgroundColor: 'var(--bg-muted)',
                        color: 'var(--ink)',
                        border: '1px solid var(--border-warm)',
                      }}
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={busy !== null || aliasInput.trim().length < 2 || pinInput.length < 4}
                    className="w-full min-h-[40px] rounded-xl text-xs font-semibold cursor-pointer disabled:opacity-45"
                    style={{ backgroundColor: 'var(--sage-fill)', color: 'var(--on-sage)' }}
                  >
                    {busy === 'bind'
                      ? t(lang, '正在绑定…', 'Saving...')
                      : t(lang, '绑定好记口令', 'Save Name + PIN')}
                  </button>
                </form>
              )}

              {/* Recovery Code + 1-Tap Actions */}
              <div
                className="rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-2"
                style={{ backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-warm)' }}
              >
                <div className="min-w-0">
                  <div className="text-[11px]" style={{ color: 'var(--ink-soft)' }}>
                    {t(lang, '备用 8 位恢复码（切勿发给别人）', 'Backup 8-char code (keep private)')}
                  </div>
                  <div className="text-lg font-mono font-bold tracking-[0.2em] mt-0.5" style={{ color: 'var(--ink)' }}>
                    {vaultCode}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void handleCopyText(vaultCode, 'code')}
                  className="min-h-[36px] px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0"
                  style={{ backgroundColor: 'var(--bg-muted)', color: 'var(--ink)' }}
                >
                  {copiedCode ? <Check className="w-3.5 h-3.5" style={{ color: 'var(--sage)' }} /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedCode ? t(lang, '已复制', 'Copied') : t(lang, '复制码', 'Copy')}
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={busy === 'card'}
                  onClick={handleOpenBackupCard}
                  className="min-h-[42px] px-3 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                  style={{ backgroundColor: 'var(--sage-fill)', color: 'var(--on-sage)' }}
                >
                  <ImageIcon className="w-3.5 h-3.5" />
                  {busy === 'card'
                    ? t(lang, '生成卡片中…', 'Rendering...')
                    : t(lang, '存二维码备份卡到相册', 'Save QR backup card')}
                </button>
                <button
                  type="button"
                  onClick={() => void handleCopyText(restoreUrl, 'link')}
                  className="min-h-[42px] px-3 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  style={{
                    backgroundColor: 'var(--bg-card)',
                    color: 'var(--ink)',
                    border: '1px solid var(--border-warm)',
                  }}
                >
                  {copiedLink ? <Check className="w-3.5 h-3.5" style={{ color: 'var(--sage)' }} /> : <Link2 className="w-3.5 h-3.5" style={{ color: 'var(--sage)' }} />}
                  {copiedLink
                    ? t(lang, '恢复链接已复制 ✓', 'Link copied ✓')
                    : t(lang, '复制一键恢复链接', 'Copy 1-tap link')}
                </button>
              </div>

              {showManualCopy && (
                <input
                  type="text"
                  readOnly
                  value={restoreUrl}
                  onFocus={(e) => e.currentTarget.select()}
                  className="w-full min-h-[40px] px-3 rounded-xl text-base sm:text-xs font-mono"
                  style={{ backgroundColor: 'var(--bg-card)', color: 'var(--ink)', border: '1px solid var(--border-warm)' }}
                />
              )}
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

            {/* Switch / Merge Another Vault or Unlink */}
            <div className="space-y-2 pt-2" style={{ borderTop: '1px solid var(--border-warm)' }}>
              {!showSwitchForm ? (
                <button
                  type="button"
                  onClick={() => {
                    setShowSwitchForm(true);
                    setStatusMsg(null);
                  }}
                  className="w-full min-h-[40px] rounded-xl text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  style={{ backgroundColor: 'var(--bg-muted)', color: 'var(--ink-soft)' }}
                >
                  <KeyRound className="w-3.5 h-3.5" />
                  {t(lang, '切换 / 合并另一个云端角落簿', 'Switch / merge another Nook Book')}
                </button>
              ) : (
                <div
                  className="rounded-2xl p-3.5 space-y-2.5"
                  style={{ backgroundColor: 'var(--bg-muted)', border: '1px solid var(--border-warm)' }}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold">{t(lang, '合并另一个角落簿', 'Merge another Nook Book')}</span>
                    <button
                      type="button"
                      onClick={() => setShowSwitchForm(false)}
                      className="text-[11px] cursor-pointer"
                      style={{ color: 'var(--ink-faint)' }}
                    >
                      {t(lang, '收起', 'Close')}
                    </button>
                  </div>
                  {renderRestoreBlock()}
                </div>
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
                      setVaultAlias(null);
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
            {/* Segmented Mode: Backup vs Restore */}
            <div
              className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl"
              style={{ backgroundColor: 'var(--bg-muted)', border: '1px solid var(--border-warm)' }}
            >
              <button
                type="button"
                onClick={() => {
                  setUnlinkedTab('backup');
                  setStatusMsg(null);
                }}
                className="min-h-[40px] rounded-xl text-xs font-semibold cursor-pointer transition-all"
                style={{
                  backgroundColor: unlinkedTab === 'backup' ? 'var(--bg-card)' : 'transparent',
                  color: unlinkedTab === 'backup' ? 'var(--ink)' : 'var(--ink-soft)',
                }}
              >
                {t(lang, '开启云端备份', 'Enable Backup')}
              </button>
              <button
                type="button"
                onClick={() => {
                  setUnlinkedTab('restore');
                  setStatusMsg(null);
                }}
                className="min-h-[40px] rounded-xl text-xs font-semibold cursor-pointer transition-all"
                style={{
                  backgroundColor: unlinkedTab === 'restore' ? 'var(--bg-card)' : 'transparent',
                  color: unlinkedTab === 'restore' ? 'var(--ink)' : 'var(--ink-soft)',
                }}
              >
                {t(lang, '找回我的角落', 'Restore Nooks')}
              </button>
            </div>

            {unlinkedTab === 'backup' ? (
              <div className="space-y-3">
                <form
                  onSubmit={handleBindAlias}
                  className="rounded-2xl p-4 space-y-3"
                  style={{ backgroundColor: 'var(--bg-muted)', border: '1px solid var(--border-warm)' }}
                >
                  <div className="space-y-1">
                    <div className="text-sm font-semibold flex items-center gap-1.5">
                      <Cloud className="w-4 h-4" style={{ color: 'var(--sage)' }} />
                      {t(lang, '设一个忘不了的「专属名 + 数字密码」', 'Pick a memorable Name + PIN')}
                    </div>
                    <p className="text-xs leading-relaxed" style={{ color: 'var(--ink-soft)' }}>
                      {localCount > 0
                        ? t(
                            lang,
                            `立刻同步本机当前的 ${localCount} 个角落与座位身份。以后换手机或微信清缓存，直接输名字+密码就能找回（同时附赠相册备份二维码）。`,
                            `Syncs your ${localCount} local nooks & seats now. Enter your Name + PIN on any device to recover (plus a scannable QR card).`
                          )
                        : t(
                            lang,
                            '无需手机号，自己定一个好记的名字 + 4~6 位数字密码，今后新建或加入的每个角落都会自动备份到云端。',
                            'No phone needed — pick a memorable Name + 4–6 digit PIN and every future nook backs up automatically.'
                          )}
                    </p>
                  </div>

                  <div className="space-y-2">
                    <div className="space-y-1">
                      <label htmlFor={aliasFieldId} className="text-xs font-semibold block" style={{ color: 'var(--ink-soft)' }}>
                        {t(lang, '你的专属名（2–24 字）', 'Your unique name (2–24 chars)')}
                      </label>
                      <input
                        id={aliasFieldId}
                        type="text"
                        maxLength={24}
                        value={aliasInput}
                        onChange={(e) => {
                          setAliasInput(e.target.value);
                          if (statusMsg) setStatusMsg(null);
                        }}
                        placeholder={t(lang, '例如：peak 或 peak01', 'e.g. peak')}
                        className="w-full min-h-[44px] px-3.5 rounded-xl text-base sm:text-sm"
                        style={{
                          backgroundColor: 'var(--bg-card)',
                          color: 'var(--ink)',
                          border: '1px solid var(--border-warm)',
                        }}
                      />
                    </div>
                    <div className="space-y-1">
                      <label htmlFor={pinFieldId} className="text-xs font-semibold block" style={{ color: 'var(--ink-soft)' }}>
                        {t(lang, '4–6 位数字密码（只有你知道）', '4–6 digit numeric PIN (private)')}
                      </label>
                      <input
                        id={pinFieldId}
                        type="password"
                        inputMode="numeric"
                        maxLength={6}
                        value={pinInput}
                        onChange={(e) => {
                          setPinInput(e.target.value.replace(/\D/g, '').slice(0, 6));
                          if (statusMsg) setStatusMsg(null);
                        }}
                        placeholder={t(lang, '输入你习惯的 4–6 位数字', '4–6 digits you remember')}
                        className={`w-full min-h-[44px] px-3.5 rounded-xl text-base sm:text-sm ${
                          pinInput ? 'font-mono tracking-[0.25em]' : ''
                        }`}
                        style={{
                          backgroundColor: 'var(--bg-card)',
                          color: 'var(--ink)',
                          border: '1px solid var(--border-warm)',
                        }}
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={busy !== null || aliasInput.trim().length < 2 || pinInput.length < 4}
                    className="w-full min-h-[44px] rounded-xl text-xs font-semibold cursor-pointer disabled:opacity-45"
                    style={{ backgroundColor: 'var(--sage-fill)', color: 'var(--on-sage)' }}
                  >
                    {busy === 'bind'
                      ? t(lang, '正在加密备份…', 'Setting up backup...')
                      : t(lang, '开启云端角落簿并立即备份', 'Enable & Back Up Now')}
                  </button>
                </form>

                <button
                  type="button"
                  disabled={busy !== null}
                  onClick={handleCreateRandomVault}
                  className="w-full min-h-[38px] text-xs font-medium cursor-pointer disabled:opacity-50"
                  style={{ color: 'var(--ink-soft)' }}
                >
                  {busy === 'create'
                    ? t(lang, '正在生成随机恢复码…', 'Generating...')
                    : t(lang, '不想设密码？直接生成 8 位随机恢复码 →', 'Skip PIN — generate random 8-char code →')}
                </button>
              </div>
            ) : (
              <div
                className="rounded-2xl p-4 space-y-3"
                style={{ backgroundColor: 'var(--bg-muted)', border: '1px solid var(--border-warm)' }}
              >
                {renderRestoreBlock()}
              </div>
            )}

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

      {backupCard && (
        <Suspense fallback={null}>
          <PolaroidPreviewModal
            lang={lang}
            polaroid={backupCard}
            onClose={() => setBackupCard(null)}
          />
        </Suspense>
      )}
    </>
  );
}

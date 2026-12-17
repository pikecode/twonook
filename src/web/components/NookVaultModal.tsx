import { lazy, Suspense, useEffect, useId, useState } from 'react';
import { t } from '@shared/i18n';
import type { Lang, VaultSeatStatus, VaultSyncResponse } from '@shared/protocol';
import { type ExportedPolaroid, generateVaultBackupCard } from '@web/lib/polaroidExport';
import {
  bindCloudVaultAlias,
  changeLegacyPin,
  clearVaultCode,
  createCloudVault,
  loadGlobalProfile,
  loadRecentRooms,
  loadVaultAlias,
  loadVaultCode,
  previewCloudVault,
  saveVaultAlias,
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
  Loader2,
  RefreshCw,
  UserCheck,
} from 'lucide-react';
import { isSession, normalizeRecovery } from '@shared/personalKey';
import { PersonalKeyModal } from './PersonalKeyModal';
import { SeatReport } from './SeatReport';
import { ModalLoadingFallback } from './ModalLoadingFallback';
import { ModalDialog } from './ModalDialog';

const PolaroidPreviewModal = lazy(() =>
  import('./PolaroidPreviewModal').then((m) => ({ default: m.PolaroidPreviewModal }))
);

interface NookVaultModalProps {
  lang: Lang;
  initialCode?: string;
  initialRestore?: boolean;
  targetRoomId?: string;
  onSynced?: (count: number) => void;
  onRestored?: (result: VaultSyncResponse, targetSeat?: VaultSeatStatus) => void;
  onClose: () => void;
}

function formatCodeInput(raw: string): string {
  const clean = raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
  return clean.length > 4 ? `${clean.slice(0, 4)}-${clean.slice(4)}` : clean;
}

function backupSummary(lang: Lang, data: VaultSyncResponse, managing = false) {
  const count = data.count ?? 0;
  const keys = data.credentialCount;
  const status = data.targetSeat;
  const hint = status === 'verified'
    ? t(lang, '这个角落的座位已验证，可以直接回座。', 'This seat is verified. You can return directly.')
    : managing && (status === 'missing' || status === 'needs_key' || status === 'expired')
    ? t(lang, '这个座位还没备份好。点「立即同步」更新备份。', 'This seat needs a backup. Choose “Sync now” to update it.')
    : status === 'missing'
    ? t(lang, '这本角落簿没有收录当前角落。', 'This nook is missing from the backup.')
    : status === 'needs_key'
    ? t(lang, '已找到角落，合并时会检查本机能否补齐座位。', 'Nook found. We’ll also check this device for your seat when merging.')
    : status === 'expired'
    ? t(lang, '这个角落的座位凭据已失效，合并时会检查本机。', 'The saved seat expired. This device will be checked when merging.')
    : status === 'unchecked'
    ? t(lang, '暂时无法核验这个座位，回座时会再次尝试。', 'Seat check unavailable. We’ll try again when you return.')
    : null;
  return (
    <div className="space-y-1 text-sm leading-relaxed">
      {hint && <p className="font-semibold">{hint}</p>}
      {keys !== undefined && count > 0 && (
        <p className="text-xs" style={{ color: 'var(--ink-soft)' }}>
          {t(lang, `已备份 ${count} 个角落，其中 ${keys} 个带有座位凭据。`,
            `${keys} of ${count} backed-up nooks include seat credentials.`)}
          {!hint && (keys < count
            ? t(lang, '合并时会自动检查可用座位。', 'Available seats will be checked when merging.')
            : t(lang, '回座时会逐一验证。', 'Each seat is verified when you return.'))}
        </p>
      )}
      {!count && !hint && <p>{t(lang, '云端还没有角落。', 'No nooks backed up yet.')}</p>}
    </div>
  );
}

type LegacyPreview = VaultSyncResponse & { code: string };

export function NookVaultModal(props: NookVaultModalProps) {
  const [checkedBook, setCheckedBook] = useState<LegacyPreview | null>(null);
  const [upgrade, setUpgrade] = useState(false);
  const [legacy, setLegacy] = useState(() => {
    const code = loadVaultCode();
    if (isSession(code)) return false;
    if (props.initialCode) return !normalizeRecovery(props.initialCode);
    return !!code && !props.initialRestore;
  });
  if (!legacy || upgrade || isSession(loadVaultCode())) {
    return <PersonalKeyModal {...props} initialRestore={!upgrade && props.initialRestore}
      initialCode={upgrade ? undefined : props.initialCode}
      onLegacy={(preview) => {
        setCheckedBook(preview ?? null);
        setLegacy(true);
        setUpgrade(false);
      }} />;
  }
  return <LegacyVault {...props} checkedBook={checkedBook} upgrade={() => setUpgrade(true)} />;
}

function LegacyVault({
  upgrade, checkedBook,
  lang, initialCode, initialRestore, targetRoomId, onSynced, onRestored, onClose,
}: NookVaultModalProps & { upgrade: () => void; checkedBook: LegacyPreview | null }) {
  const localCount = loadRecentRooms().length;
  const globalNick = loadGlobalProfile()?.nickname ?? '';

  const [vaultCode, setVaultCode] = useState<string | null>(() => loadVaultCode());
  const [vaultAlias, setVaultAlias] = useState<string | null>(() => loadVaultAlias());

  // Unlinked view tab: default to "restore" when this browser has 0 rooms (e.g. cache cleared / new phone!)
  const [unlinkedTab, setUnlinkedTab] = useState<'backup' | 'restore'>(
    initialCode || initialRestore || localCount === 0 ? 'restore' : 'backup'
  );
  const [restoreMethod, setRestoreMethod] = useState<'alias' | 'code'>(initialCode ? 'code' : 'alias');

  // Alias + PIN form fields
  const [aliasInput, setAliasInput] = useState(vaultAlias || globalNick);
  const [pinInput, setPinInput] = useState('');
  const [restoreAliasInput, setRestoreAliasInput] = useState('');
  const [restorePinInput, setRestorePinInput] = useState('');
  const [restoreCodeInput, setRestoreCodeInput] = useState(() => formatCodeInput(initialCode ?? ''));
  const [preview, setPreview] = useState<LegacyPreview | null>(checkedBook);

  const [busy, setBusy] = useState<'create' | 'bind' | 'sync' | 'restore' | 'merge' | 'card' | null>(null);
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [showManualCopy, setShowManualCopy] = useState(false);
  const [editingPin, setEditingPin] = useState(false);
  const [pinChanged, setPinChanged] = useState(false);
  const [showBindForm, setShowBindForm] = useState(false);
  const [showSwitchForm, setShowSwitchForm] = useState(Boolean(initialCode || initialRestore));
  const [confirmUnlink, setConfirmUnlink] = useState(false);
  const [backupCard, setBackupCard] = useState<ExportedPolaroid | null>(null);

  const [report, setReport] = useState<VaultSyncResponse | null>(null);
  const [health, setHealth] = useState<VaultSyncResponse | null>(null);
  const checkingBook = (!busy || busy === 'card') && !showSwitchForm && !preview && vaultCode;
  useEffect(() => {
    if (!checkingBook) return;
    let active = true;
    setHealth(null);
    void previewCloudVault({ code: checkingBook }, targetRoomId)
      .then((data) => { if (active) setHealth(data); })
      .catch(() => { if (active) setHealth({ ok: false }); });
    return () => { active = false; };
  }, [checkingBook, targetRoomId]);

  const aliasFieldId = useId();
  const pinFieldId = useId();
  const restoreAliasId = useId();
  const restorePinId = useId();
  const restoreCodeId = useId();

  const restoreUrl = vaultCode ? `${window.location.origin}/#sync=${encodeURIComponent(vaultCode)}` : '';

  const mapErrorText = (errorCode?: string): string => {
    switch (errorCode) {
      case 'LOCAL_STORAGE':
        return t(lang, '云端已合并，但本机保存失败。请允许浏览器存储后重试。', 'Merged in the cloud. Allow browser storage and retry to save on this device.');
      case 'ALIAS_TAKEN':
        return t(
          lang,
          '此专属名已绑定。若是你的备份，请选择「找回」预览后合并。',
          'Name already linked. For your own backup, choose Restore to preview and merge.'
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
          `绑定成功 ✓ 已备份 ${count} 个角落！以后换设备或清缓存，输入「${res.alias ?? cleanAlias}」+ 你的数字密码即可预览备份。`,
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
      const res = await syncCloudVault(vaultCode, {checkSeats: true, targetRoomId});
      if (!res.ok) {
        setStatusMsg({ type: 'err', text: mapErrorText(res.errorCode) });
        return;
      }
      triggerHaptic(12);
      const count = res.rooms?.length ?? 0;
      setReport({ok:true,seatStates:res.seatStates});
      setStatusMsg({
        type: 'ok',
        text: t(
          lang,
          `同步完成 ✓ 云端与本机已合并共 ${count} 个角落`,
          `Synced ✓ ${count} nooks merged`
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
      const res = await previewCloudVault({ alias: cleanAlias, pin: cleanPin }, targetRoomId);
      if (!res.ok || !res.code) {
        setStatusMsg({ type: 'err', text: mapErrorText(res.errorCode) });
        return;
      }
      setPinChanged(false);
      setPreview({ ...res, code: res.code });
      setRestorePinInput('');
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
      const res = await previewCloudVault({ code: formatted }, targetRoomId);
      if (!res.ok || !res.code) {
        setStatusMsg({ type: 'err', text: mapErrorText(res.errorCode) });
        return;
      }
      setPinChanged(false);
      setPreview({ ...res, code: res.code });
      setRestorePinInput('');
    } catch {
      setStatusMsg({ type: 'err', text: t(lang, '网络有点慢，请稍后再试', 'Network error — please retry') });
    } finally {
      setBusy(null);
    }
  };

  const confirmMerge = async () => {
    if (!preview || busy) return;
    if (loadVaultCode() !== vaultCode) {
      setStatusMsg({type:'err',text:t(lang,'本机绑定已变化，请重新打开找回页面。','The linked book changed. Reopen recovery.')});
      return;
    }
    setBusy('merge');
    setStatusMsg(null);
    try {
      const result = await syncCloudVault(preview.code, { confirmMerge: true, targetRoomId });
      if (!result.ok || !result.code || !Array.isArray(result.rooms)) {
        setStatusMsg({ type: 'err', text: mapErrorText(result.errorCode) });
        return;
      }
      if (preview.alias) {
        saveVaultAlias(preview.alias);
        setAliasInput(preview.alias);
      }
      setVaultCode(result.code);
      setVaultAlias(loadVaultAlias());
      setPreview(null);
      setRestoreCodeInput('');
      setShowSwitchForm(false);
      setStatusMsg({ type: 'ok', text: t(lang, '已合并并绑定角落簿。', 'Nook Book merged and linked.') });
      onSynced?.(result.rooms?.length ?? 0);
      setReport({ok:true,seatStates:result.seatStates});
      onRestored?.(result, targetRoomId ? result.seatStates?.[targetRoomId] ?? 'missing' : undefined);
    } catch {
      setStatusMsg({ type: 'err', text: t(lang, '未确认合并，请检查网络后重试。', 'Merge unconfirmed. Please retry.') });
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
            {busy === 'restore' ? t(lang, '正在检查备份…', 'Checking backup…') : t(lang, '预览角落簿', 'Preview Nook Book')}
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
              {busy === 'restore' ? t(lang, '正在检查备份…', 'Checking backup…') : t(lang, '预览', 'Preview')}
            </button>
          </div>
        </form>
      )}
    </div>
  );

  const pinAlias = preview ? preview.alias : vaultAlias;
  const pinCode = preview ? preview.code : vaultCode;
  const editPinButton = pinAlias && pinCode && !showBindForm && (
    <button type="button" disabled={!!busy} onClick={() => {
      setStatusMsg(null);
      setEditingPin(true);
    }} className="min-h-11 w-full rounded-xl px-3 py-2 text-sm font-semibold cursor-pointer"
      style={{ backgroundColor:'var(--bg-muted)',color:'var(--ink)' }}>
      {t(lang,'修改旧版数字密码','Change legacy PIN')}
    </button>
  );
  if (editingPin && pinAlias && pinCode) {
    return <LegacyPinEditor lang={lang} alias={pinAlias} code={pinCode}
      onClose={() => setEditingPin(false)}
      onSaved={() => {
        setEditingPin(false);
        setPinChanged(true);
        setStatusMsg({type:'ok',text:t(lang,'数字密码已修改，旧密码已失效。','PIN changed. Your old PIN no longer works.')});
      }}/>;
  }

  if (backupCard) {
    return (
      <Suspense fallback={<ModalLoadingFallback />}>
        <PolaroidPreviewModal lang={lang} polaroid={backupCard} onClose={() => setBackupCard(null)} />
      </Suspense>
    );
  }

  if (preview) {
    return (
      <ModalDialog lang={lang} title={t(lang, '确认合并角落簿', 'Review before merging')} closeDisabled={!!busy} onClose={onClose}>
        <div className="space-y-4 text-sm leading-relaxed">
          <p>{t(lang, `本机有 ${localCount} 个角落，目标角落簿有 ${preview.count} 个。`,
            `This device has ${localCount} nooks. The selected book has ${preview.count}.`)}</p>
          <div className="rounded-xl p-3 space-y-1" style={{ backgroundColor: 'var(--sage-soft)' }}>
            <p className="font-semibold break-all">{preview.alias || preview.code}</p>
            {backupSummary(lang, preview)}
          </div>
          <p>{t(lang, '确认后，本机角落和座位凭据会上传到这本角落簿，合并后保留最近 30 个，并切换到它自动同步。持有恢复码的人也能回到这些角落。请只合并你自己的备份。', 'Your nooks and seat keys will be uploaded to this book. The latest 30 will be kept and synced here. Anyone with its recovery code can return to these nooks. Only merge your own backup.')}</p>
          {statusMsg && <p role={statusMsg.type === 'ok' ? 'status':'alert'}>{statusMsg.text}</p>}
          <div role="status">
            <button
              className="min-h-[44px] w-full rounded-xl font-semibold"
              style={{ backgroundColor: 'var(--sage-fill)', color: 'var(--on-sage)' }}
              disabled={!!busy}
              onClick={() => void confirmMerge()}
            >
              <span className="inline-flex items-center gap-2 align-middle">
                {busy === 'merge' && <Loader2 aria-hidden="true" className="size-4 motion-safe:animate-spin" />}
                {busy === 'merge' ? t(lang, '正在合并角落簿…', 'Merging Nook Book…') : t(lang, '确认合并并绑定', 'Merge and link')}
              </span>
            </button>
          </div>
          {!pinChanged && editPinButton}
          <button className="min-h-[44px] w-full disabled:opacity-50" disabled={!!busy} onClick={onClose}>
            {pinChanged ? t(lang,'关闭，暂不合并','Close without merging') : statusMsg ? t(lang, '关闭', 'Close') : t(lang, '取消，不做更改', 'Cancel without changes')}
          </button>
        </div>
      </ModalDialog>
    );
  }

  if ((initialRestore || initialCode) && showSwitchForm) {
    return (
      <ModalDialog lang={lang} title={t(lang, '找回云端角落簿', 'Restore Nook Book')}
        subtitle={t(lang, '先检查角落和座位，确认后才会合并本机记录。', 'Review your nooks and seats before merging.')}
        onClose={onClose}>
        {renderRestoreBlock()}
        {statusMsg && <p role="alert" className="text-xs" style={{ color: 'var(--terracotta)' }}>{statusMsg.text}</p>}
      </ModalDialog>
    );
  }

  return (
      <ModalDialog
        lang={lang}
        title={t(lang, '云端角落簿', 'Cloud Nook Book')}
        subtitle={t(
          lang,
          '备份角落与个人座位，恢复前会先确认。角落簿和专属名分别在 180 天未使用后清理。',
          'Restore after review. Books and aliases expire separately after 180 days of inactivity.'
        )}
        onClose={onClose}
      >
        {vaultCode ? (
          <div className="space-y-4">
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

            {report?.seatStates && <SeatReport lang={lang} states={report.seatStates} />}
            <button type="button" disabled={!!busy} onClick={upgrade}
              className="min-h-11 w-full rounded-xl px-3 py-2 text-sm font-semibold"
              style={{ background: 'var(--sage-fill)', color: 'var(--on-sage)' }}>
              {t(lang,'升级为一把个人钥匙','Upgrade to a personal key')}
            </button>
            {editPinButton}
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
                  className="inline-flex items-center gap-1 min-h-[40px] px-3 rounded-full text-xs font-semibold cursor-pointer disabled:opacity-50"
                  style={{ backgroundColor: 'var(--bg-card)', color: 'var(--sage)' }}
                >
                  <RefreshCw className={`w-3 h-3 ${busy === 'sync' ? 'animate-spin' : ''}`} />
                  {t(lang, '立即同步', 'Sync now')}
                </button>
              </div>

              {checkingBook && !report && (
                <div role="status">
                  {!health ? t(lang, '正在检查备份…', 'Checking backup…') : health.ok
                    ? backupSummary(lang, health, true)
                    : t(lang, '暂时无法检查备份，请稍后再试。', 'Backup check unavailable. Try again later.')}
                </div>
              )}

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
                      setAliasInput('');
                      setPinInput('');
                      setShowBindForm(true);
                      setStatusMsg(null);
                    }}
                    className="min-h-[32px] px-2.5 rounded-lg text-[11px] font-semibold cursor-pointer shrink-0"
                    style={{ backgroundColor: 'var(--bg-muted)', color: 'var(--ink-soft)' }}
                  >
                    {t(lang, '另绑专属名', 'Add name')}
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
                        ? t(lang, '另绑专属名后，原专属名和密码仍然有效。', 'Adding a name keeps your existing name and PIN active.')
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
                    : t(lang, '复制恢复链接', 'Copy restore link')}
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
                      setReport(null);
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
                            `立刻同步本机当前的 ${localCount} 个角落。以后换手机或微信清缓存，直接输名字+密码就能找回（同时附赠相册备份二维码）。`,
                            `Syncs your ${localCount} local nooks & seats now. Enter your Name + PIN on any device to recover (plus a scannable QR card).`
                          )
                        : t(
                            lang,
                            '无需手机号。设一个好记的名字和 4~6 位数字密码，自动备份最近 30 个角落与座位。',
                            'Choose a name and a 4–6 digit PIN to back up your 30 most recent nooks and seats. No phone needed.'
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
  );
}

function LegacyPinEditor({ lang, alias, code, onClose, onSaved }: {
  lang: Lang;
  alias: string;
  code: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [nextPin, setNextPin] = useState('');
  const [repeat, setRepeat] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const tr = (zh: string, en: string) => t(lang,zh,en);
  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busy || nextPin.length < 4 || repeat.length < 4) return;
    if (nextPin !== repeat) {
      setError(tr('两次输入不一致，请再确认。','The PINs do not match.'));
      return;
    }
    setBusy(true);
    setError('');
    try {
      const result = await changeLegacyPin(alias,code,nextPin);
      if (result.ok) {
        onSaved();
        return;
      }
      setError(result.errorCode === 'PIN_UNCHANGED'
        ? tr('请设置一个与原密码不同的新密码。','Choose a different PIN.')
        : tr('修改未完成，请重新预览旧角落簿。','Unable to save. Preview the previous book again.'));
    } catch {
      setError(tr('暂时无法确认修改结果，请检查网络。','Could not confirm the change. Check your connection.'));
    } finally {
      setBusy(false);
    }
  };
  const field = (label:string, value:string, change:(v:string)=>void) => (
    <label className="block space-y-1.5 text-xs font-semibold">
      <span>{label}</span>
      <input type="password" autoComplete="new-password" inputMode="numeric" maxLength={6}
        value={value} disabled={busy}
        onChange={e=>{change(e.target.value.replace(/[^0-9]/g,''));setError('');}}
        className="w-full min-h-12 rounded-xl px-3 text-base sm:text-sm tracking-widest"
        style={{backgroundColor:'var(--bg-muted)', border:'1px solid var(--border-warm)'}} />
    </label>
  );
  return (
    <ModalDialog lang={lang} title={tr('修改旧版数字密码','Change legacy PIN')} closeDisabled={busy} onClose={onClose}>
      <form onSubmit={submit} className="space-y-3 text-sm">
        <p className="break-words">{tr('专属名','Personal name')} · <strong>{alias}</strong></p>
        {field(tr('新数字密码（4–6 位）','New PIN (4–6 digits)'),nextPin,setNextPin)}
        {field(tr('再次输入新数字密码','Repeat new PIN'),repeat,setRepeat)}
        <p className="text-xs leading-relaxed" style={{color:'var(--ink-soft)'}}>
          {tr('只修改这本旧角落簿的数字密码。已绑定的设备、恢复码和单房座位码仍然有效。','Only this book’s PIN changes. Linked devices, recovery codes and seat codes remain valid.')}
        </p>
        {error && <p role="alert" style={{color:'var(--terracotta)'}}>{error}</p>}
        <button type="submit" disabled={busy || nextPin.length < 4 || repeat.length < 4}
          className="w-full min-h-12 rounded-xl font-semibold cursor-pointer disabled:opacity-50"
          style={{backgroundColor:'var(--sage-fill)',color:'var(--on-sage)'}}>
          {busy ? tr('正在保存…','Saving…') : tr('保存新密码','Save new PIN')}
        </button>
      </form>
    </ModalDialog>
  );
}

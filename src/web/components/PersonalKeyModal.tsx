import { useEffect, useState, type ReactNode } from 'react';
import {
  startAuthentication,
  startRegistration,
  browserSupportsWebAuthn,
  type PublicKeyCredentialRequestOptionsJSON,
  type PublicKeyCredentialCreationOptionsJSON,
} from '@simplewebauthn/browser';
import { Eye, EyeOff, KeyRound, Fingerprint, Loader2, Smartphone, Image as Photo } from 'lucide-react';
import { t } from '@shared/i18n';
import type { Lang, VaultSeatStatus, VaultSyncResponse } from '@shared/protocol';
import {
  personalName,
  validPassword,
  isSession,
  normalizeRecovery,
  type KeyResult,
} from '@shared/personalKey';
import {
  loadRecentRooms,
  loadVaultCode,
  loadRoomProfile,
  loadVaultAlias,
  syncCloudVault,
  previewCloudVault,
} from '@web/lib/storage';
import { keyRequest, bindPersonal, exitPersonal, syncPersonal } from '@web/lib/personalSync';
import { generateVaultBackupCard, type ExportedPolaroid } from '@web/lib/polaroidExport';
import { seatReason, SeatReport } from './SeatReport';
import { ModalDialog } from './ModalDialog';
import { PolaroidPreviewModal } from './PolaroidPreviewModal';

interface Props {
  lang: Lang;
  initialRestore?: boolean;
  initialCode?: string;
  targetRoomId?: string;
  onClose: () => void;
  onLegacy: (preview?: VaultSyncResponse & { code: string }) => void;
  onSynced?: (count: number) => void;
  onRestored?: (result: VaultSyncResponse, status?: VaultSeatStatus) => void;
}
type Task = {
  action: 'set-password' | 'register' | 'rotate' | 'revoke' | 'forget' | 'logout' | 'import';
  label: string;
  device?: string;
  credential?: string;
};

async function authenticate() {
  const { options } = await keyRequest<{ options: PublicKeyCredentialRequestOptionsJSON }>('options');
  const authentication = await startAuthentication({ optionsJSON: options });
  return keyRequest('authenticate', { authentication, challenge: options.challenge });
}

export function PersonalKeyModal({
  lang,
  initialRestore,
  initialCode,
  targetRoomId,
  onClose,
  onLegacy,
  onSynced,
  onRestored,
}: Props) {
  const tr = (zh: string, en: string) => t(lang, zh, en);
  const [before] = useState(loadVaultCode);
  const [session, setSession] = useState(isSession(before) ? before : '');
  const [restore, setRestore] = useState(
    !!initialRestore || !!initialCode || (!before && !loadRecentRooms().length)
  );
  const [input, setInput] = useState(initialCode || '');
  const [name, setName] = useState(() =>
    before && !isSession(before) && !initialRestore ? personalName(loadVaultAlias() || '') : ''
  );
  const [legacyCheck, setLegacyCheck] = useState<VaultSyncResponse | null>(null);
  const [password, setPassword] = useState('');
  // A legacy PIN or pasted 48-char recovery code is only meaningful on the recovery form.
  const digits = password.trim().replace(/[０-９]/g, (ch) => String(ch.charCodeAt(0) - 0xff10));
  const legacyPin = restore && /^\d{4,6}$/.test(digits) ? digits : '';
  const pastedRecovery = restore ? normalizeRecovery(password) : '';
  const [current, setCurrent] = useState('');
  const [shownField, setShownField] = useState<boolean | null>(null);
  const [retryRestore, setRetryRestore] = useState(false);
  const resetPasswords = () => {
    setCurrent('');
    setPassword('');
    setShownField(null);
  };
  const [preview, setPreview] = useState<KeyResult | null>(null);
  const [book, setBook] = useState<KeyResult | null>(null);
  const [secret, setSecret] = useState('');
  const [task, setTask] = useState<Task | null>(null);
  const [image, setImage] = useState<ExportedPolaroid | null>(null);
  const [busy, setBusy] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [restored, setRestored] = useState(false);
  const [expired, setExpired] = useState(false);
  const [warn, setWarn] = useState(false);
  const passkeys = browserSupportsWebAuthn() && window.isSecureContext;
  const n = loadRecentRooms().length;
  const saveHint = tr(
    '这张卡能打开所有已关联的角落。请私密保存，切勿转发。关闭后无法再次查看原码。',
    'Anyone with this card can access your linked nooks. Keep it private. This code is shown only once.'
  );
  const close = () => {
    if (secret && !warn) {
      setWarn(true);
      return;
    }
    onClose();
  };
  const run = async (label: string, fn: () => Promise<void>) => {
    if (busy) return;
    setBusy(label);
    setError('');
    setMessage('');
    try {
      await fn();
    } catch (e) {
      const code = e instanceof Error ? e.message : '';
      if (code === 'SESSION') setExpired(true);
      if (code === 'INVALID' && preview) setPreview(null);
      const errors: Record<string, string> = {
        NO_SEATS: tr(
          '暂时没有可关联的座位，已保留旧角落簿。请用原设备打开首页后再试。',
          'No seats ready to link. Your original book is still linked. Open Home on the original device and retry.'
        ),
        ALREADY_LINKED: tr(
          '座位已关联其他个人钥匙，请找回原来的钥匙。',
          'These seats already have a key. Recover your existing key.'
        ),
        NAME: tr(
          '专属名可用 2–24 个汉字、字母、数字、短横线或下划线。',
          'Use 2–24 letters, numbers, hyphens or underscores.'
        ),
        NAME_TAKEN: tr(
          '这个专属名已被使用，请换一个或找回已有的角落。',
          'Name taken. Try another or recover your nooks.'
        ),
        PASSWORD: tr(
          '请使用 12–128 个字符，避免纯数字、重复字符或专属名。',
          'Use 12–128 characters. Avoid digits alone, repeated characters or your name.'
        ),
        LEGACY_LOGIN: tr(
          '请核对旧版专属名和数字密码。如果输入的是座位码，请从「仅找回一个角落」进入。',
          'Check your previous name and PIN. For a seat code, choose Recover just one nook.'
        ),
        LEGACY_NAME: tr('旧版专属名需要 2–24 个字。', 'Your previous name must have 2–24 characters.'),
        LEGACY_MISSING: tr(
          '旧角落簿已不可用，请在原设备上检查备份。',
          'This book is unavailable. Check the backup on the original device.'
        ),
        LENGTH: tr(
          '请输入 4–6 位旧版数字密码，或至少 12 个字符的个人密码。',
          'Enter a 4–6 digit legacy PIN or a personal password of at least 12 characters.'
        ),
        CHANGED: tr(
          '本机绑定已变化，请重新打开找回页面。',
          'This device’s linked book changed. Reopen recovery.'
        ),
        CREDENTIALS: tr('专属名或密码不正确，请检查后重试。', 'Check your personal name and password.'),
        THROTTLED: tr(
          '尝试次数过多，请在 15 分钟后重试。',
          'Too many attempts. Try again in 15 minutes.'
        ),
      };
      if (errors[code]) {
        setError(errors[code]);
        return;
      }
      setError(
        code === 'SESSION'
          ? tr(
              '本机授权已失效。请清除本机授权后重新找回。',
              'This device has been signed out. Clear its session to recover again.'
            )
          : code === 'DEVICE_LIMIT'
            ? tr(
                '设备或通行密钥数量已达上限。请先移除不用的记录。',
                'Remove an unused device or passkey first.'
              )
            : code === 'LOCAL_STORAGE'
              ? tr('本机保存失败，请允许浏览器存储后重试。', 'Allow browser storage and try again.')
              : code === 'PROOF' || code === 'INVALID'
                ? tr('验证未通过，请检查恢复码或重新验证。', 'Check your code or verify again.')
                : e instanceof DOMException || code.includes('ceremony') || code.startsWith('ERROR_')
                  ? tr(
                      '系统验证未完成。可以重试或改用恢复码。',
                      'System verification did not finish. Retry or use your code.'
                    )
                  : tr(
                      '暂时未完成，请检查网络后重试。',
                      'Unable to finish. Check your connection and retry.'
                    )
      );
    } finally {
      setBusy('');
    }
  };
  const finish = (data: KeyResult, restoring = false) => {
    setBook(data);
    setRestored(restoring);
    setRetryRestore(false);
    const count = data.rooms?.length ?? 0;
    const failed = data.failed?.length ?? 0;
    const summary = restoring
      ? tr(`已恢复 ${count} 个座位。`, `Restored ${count} seats.`)
      : tr(`已关联 ${data.count} 个角落。`, `${data.count} nooks linked.`);
    setMessage(
      summary +
        (failed
          ? tr(
              `还有 ${failed} 个未完成，请核对座位或在原角落补验。`,
              ` ${failed} not confirmed. Check the original seat or retry.`
            )
          : '') +
        (failed && data.count === 100
          ? tr('已达到 100 个角落的上限。', 'You’ve reached the 100-nook limit.')
          : '')
    );
    onSynced?.(data.count ?? 0);
    if (restoring && onRestored) {
      const rooms = data.rooms ?? [];
      onRestored(
        { ok: true, rooms, count: data.count },
        targetRoomId && data.conflicts?.includes(targetRoomId)
          ? 'conflict'
          : targetRoomId && !data.ids?.includes(targetRoomId)
            ? 'missing'
            : undefined
      );
    }
  };
  useEffect(() => {
    if (!isSession(before)) return;
    let active = true;
    void (
      targetRoomId && !initialRestore
        ? syncPersonal(before, { check: targetRoomId })
        : keyRequest('status', { session: before })
    )
      .then((data) => {
        if (active) setBook(data);
      })
      .catch((e) => {
        if (!active) return;
        if (e.message === 'SESSION') setExpired(true);
        setError(
          tr(
            '无法读取个人钥匙，请检查网络或本机授权。',
            'Could not load your key. Check this device or connection.'
          )
        );
      });
    return () => {
      active = false;
    };
  }, [before]);
  const checkNewPassword = () => {
    const chosen = personalName(book?.name || name);
    if (!chosen) throw Error('NAME');
    if (!validPassword(chosen, password)) throw Error('PASSWORD');
    return { name: chosen, password };
  };
  const setup = () =>
    run(tr('正在关联本机座位…', 'Linking seats…'), async () => {
      const credentials = checkNewPassword();
      let eligible: string[] | undefined;
      let skipped: string[] = [];
      if (before && !isSession(before)) {
        setBusy(tr('正在核对旧角落簿…', 'Checking your previous book…'));
        const checked = await syncCloudVault(before, { checkSeats: true, targetRoomId });
        if (!checked.ok || !checked.seatStates) throw Error('RETRY');
        setLegacyCheck({
          ok: true,
          seatStates: checked.seatStates,
          linkedElsewhere: checked.linkedElsewhere,
        });
        if (Object.values(checked.seatStates).includes('unchecked')) throw Error('RETRY');
        eligible = [];
        for (const [id, status] of Object.entries(checked.seatStates)) {
          if (
            status === 'verified' &&
            !checked.linkedElsewhere?.includes(id) &&
            loadRecentRooms().some((room) => room.roomId === id) &&
            loadRoomProfile(id)?.seatToken
          )
            eligible.push(id);
          else skipped.push(id);
        }
        if (!eligible.length)
          throw Error(checked.linkedElsewhere?.length ? 'ALREADY_LINKED' : 'NO_SEATS');
        setBusy(tr('正在关联已验证的座位…', 'Linking verified seats…'));
      }
      if (loadVaultCode() !== before) throw Error('CHANGED');
      const data = await keyRequest('setup', credentials);
      resetPasswords();
      bindPersonal(data.session!, before);
      setSession(data.session!);
      const linked = await syncPersonal(data.session!, { importAll: true, eligible });
      finish({ ...linked, failed: [...new Set([...(linked.failed || []), ...skipped])] });
    });
  const restoreLabel = tr('正在恢复你的座位…', 'Restoring seats…');
  const confirm = async (pending: KeyResult) => {
    const data = await keyRequest('confirm', {
      ticket: pending.ticket,
      replaceDevice: pending.replaceDevice?.id,
    });
    bindPersonal(data.session!, before);
    setSession(data.session!);
    setInput('');
    setPreview(null);
    setRetryRestore(true);
    finish(await syncPersonal(data.session!, { restore: true }), true);
  };
  const recover = () =>
    run(
      legacyPin
        ? tr('正在检查旧角落簿…', 'Checking your previous book…')
        : tr('正在验证…', 'Verifying…'),
      async () => {
        setShownField(null);
        if (pastedRecovery) {
          const pending = await keyRequest('preview', { recovery: pastedRecovery });
          resetPasswords();
          setPreview(pending);
          return;
        }
        if (legacyPin) {
          const alias = name.trim();
          if (alias.length < 2 || alias.length > 24) throw Error('LEGACY_NAME');
          const result = await previewCloudVault({ alias, pin: legacyPin }, targetRoomId);
          if (loadVaultCode() !== before) throw Error('CHANGED');
          if (!result.ok || !result.code) {
            if (result.errorCode === 'RATE_LIMITED') throw Error('THROTTLED');
            if (result.errorCode === 'VAULT_NOT_FOUND') throw Error('LEGACY_MISSING');
            if (result.errorCode === 'INVALID_ALIAS') throw Error('LEGACY_NAME');
            if (result.errorCode === 'ALIAS_NOT_FOUND' || result.errorCode === 'PIN_INVALID')
              throw Error('LEGACY_LOGIN');
            throw Error('RETRY');
          }
          resetPasswords();
          onLegacy({ ...result, code: result.code });
          return;
        }
        if (Array.from(password).length < 12 || Array.from(password).length > 128) throw Error('LENGTH');
        const pending = await keyRequest('password-preview', { name, password });
        resetPasswords();
        if (pending.replaceDevice || before) {
          setPreview(pending);
          return;
        }
        setBusy(restoreLabel);
        await confirm(pending);
      }
    );
  const sync = () =>
    run(retryRestore ? restoreLabel : tr('正在核对座位…', 'Checking seats…'), async () => {
      const restoring = retryRestore || restored || !!onRestored;
      finish(await syncPersonal(session, restoring ? { restore: true } : { refresh: true }), restoring);
    });
  const exportCard = () =>
    run(tr('正在生成恢复卡…', 'Preparing card…'), async () => {
      const card = await generateVaultBackupCard({
        lang,
        code: secret,
        url: location.origin + '/#sync=' + encodeURIComponent(secret),
        count: book?.count ?? 0,
        personal: true,
      });
      if (!card) throw Error();
      setImage(card);
    });
  const perform = (usePasskey = false) =>
    run(tr('正在处理…', 'Working…'), async () => {
      if (!task) return;
      const { action, device, credential } = task;
      if (action === 'import') {
        finish(await syncPersonal(session, { importAll: true, refresh: true }));
        setTask(null);
        return;
      }
      const changes = action === 'set-password' ? checkNewPassword() : {};
      const proof =
        action === 'logout'
          ? {}
          : usePasskey
            ? { ticket: (await authenticate()).ticket }
            : { currentPassword: current, recovery: secret || input };
      let data = await keyRequest(action, { session, device, credential, ...changes, ...proof });
      resetPasswords();
      if (action === 'register') {
        const options = (data as KeyResult & { options: PublicKeyCredentialCreationOptionsJSON })
          .options;
        const registration = await startRegistration({ optionsJSON: options });
        data = await keyRequest('registered', { session, registration });
      }
      if (action === 'rotate') {
        setBook((prev) => ({ ...prev, ok: true, hasRecovery: true }));
        setSecret(data.recovery!);
        setWarn(false);
      } else {
        for (let i = 0; data.pending && i < 7; i++) {
          data = await keyRequest(action === 'logout' ? 'logout' : 'continue', { session, device });
        }
        if (data.pending) throw Error('RETRY');
        if (action === 'logout') {
          exitPersonal(session);
          onClose();
          window.location.assign('/');
          return;
        }
        setBook((prev) => ({ ...prev, ...data }));
      }
      setMessage(
        action === 'set-password'
          ? tr('个人密码已保存。', 'Password saved.')
          : action === 'register'
            ? tr('通行密钥已添加。', 'Passkey added.')
            : action === 'rotate'
              ? tr('恢复卡已生成。', 'Recovery card ready.')
              : tr('已移除。', 'Removed.')
      );
      setInput('');
      setTask(null);
    });
  const action = (item: Task) => {
    resetPasswords();
    setTask(item);
    setInput('');
    setError('');
    setMessage('');
  };
  const button = (label: ReactNode, click: () => void, primary = false, disabled = false) => (
    <button
      type="button"
      disabled={!!busy || disabled}
      onClick={click}
      className="w-full min-h-11 rounded-xl px-3 py-2 text-sm font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
      style={{
        background: primary ? 'var(--sage-fill)' : 'var(--bg-muted)',
        color: primary ? 'var(--on-sage)' : 'var(--ink)',
      }}
    >
      {label}
    </button>
  );
  const fieldStyle = { background: 'var(--bg-muted)', border: '1px solid var(--border-warm)' };
  const fieldClass = 'block w-full rounded-xl px-3 min-h-12 text-base sm:text-sm font-normal';
  const nameField = (
    <label className="block space-y-1.5 text-xs font-semibold">
      <span>{tr('专属名', 'Personal name')}</span>
      <input
        name="username"
        autoComplete="username"
        autoCapitalize="none"
        spellCheck={false}
        value={name}
        maxLength={48}
        disabled={!!busy}
        className={fieldClass}
        style={fieldStyle}
        onChange={(e) => {
          setName(e.target.value);
          setError('');
        }}
        placeholder={tr('例如 林间晚风', 'e.g. QuietWillow')}
      />
    </label>
  );
  const passwordField = (existing: boolean, changing = false) => {
    const visible = shownField === existing;
    return (
      <div className="space-y-1.5">
        <label
          className="block text-xs font-semibold"
          htmlFor={existing ? 'current-password' : 'new-password'}
        >
          {changing
            ? existing
              ? tr('当前密码', 'Current password')
              : tr('新密码', 'New password')
            : existing && restore
              ? tr('个人密码或旧版数字密码', 'Password or legacy PIN')
              : tr('个人密码', 'Personal password')}
        </label>
        <div className="relative">
          <input
            id={existing ? 'current-password' : 'new-password'}
            type={visible ? 'text' : 'password'}
            autoComplete={existing ? 'current-password' : 'new-password'}
            autoCapitalize="none"
            spellCheck={false}
            value={changing && existing ? current : password}
            maxLength={256}
            disabled={!!busy}
            className={fieldClass + ' pr-12'}
            style={fieldStyle}
            onChange={(e) => {
              (changing && existing ? setCurrent : setPassword)(e.target.value);
              setError('');
            }}
            placeholder={
              existing
                ? !changing && restore
                  ? tr('输入密码或 4–6 位旧版数字密码', 'Password or 4–6 digit legacy PIN')
                  : tr('输入个人密码', 'Enter your password')
                : tr('至少 12 个字符，可用一句话', '12+ characters, try a phrase')
            }
          />
          <button
            type="button"
            className="absolute top-0 right-0 grid place-items-center h-12 w-12"
            aria-label={visible ? tr('隐藏密码', 'Hide password') : tr('显示密码', 'Show password')}
            onClick={() => setShownField(visible ? null : existing)}
          >
            {visible ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        </div>
      </div>
    );
  };
  const codeInput = (
    <label className="block space-y-1.5 text-xs font-semibold">
      {tr('恢复卡上的备用恢复码', 'Backup code on your recovery card')}
      <input
        type="password"
        autoComplete="off"
        value={input}
        maxLength={100}
        spellCheck={false}
        onChange={(e) => {
          setInput(e.target.value);
          setError('');
        }}
        placeholder={tr('粘贴或输入恢复码', 'Paste or enter your code')}
        className="w-full rounded-xl min-h-12 px-3 text-base sm:text-sm font-mono font-normal"
        style={{ background: 'var(--bg-muted)', border: '1px solid var(--border-warm)' }}
      />
    </label>
  );
  const system = (
    <>
      <Fingerprint size={19} />
      {tr('使用通行密钥', 'Use a passkey')}
    </>
  );
  const manage = !!session;
  const needsProof = !!task && !['logout', 'import'].includes(task.action) && !secret;
  const changeLabel = book?.name
    ? tr('更改个人密码', 'Change password')
    : tr('设置专属名和个人密码', 'Set up name and password');
  const cardLabel = book?.hasRecovery
    ? tr('更换恢复码', 'Replace recovery code')
    : tr('生成恢复卡', 'Create recovery card');
  const backupProof = (
    <>
      {passkeys && !!book?.passkeys?.length && button(system, () => void perform(true))}
      {book?.hasRecovery && codeInput}
    </>
  );
  if (image) return <PolaroidPreviewModal lang={lang} polaroid={image} onClose={() => setImage(null)} />;
  return (
    <ModalDialog
      lang={lang}
      onClose={close}
      closeDisabled={!!busy}
      title={
        task?.label ??
        (manage
          ? tr('我的个人钥匙', 'My personal key')
          : restore
            ? tr('找回我的所有角落', 'Recover my nooks')
            : tr('一把钥匙，找回所有角落', 'One key for your nooks'))
      }
    >
      <div className="space-y-3 text-sm leading-relaxed">
        {busy && (
          <div role="status" className="flex items-center gap-2">
            <Loader2 size={16} className="motion-safe:animate-spin" />
            {busy}
          </div>
        )}
        {message && (
          <p role="status" className="font-medium">
            {message}
          </p>
        )}
        {error && (
          <p role="alert" style={{ color: 'var(--terracotta)' }}>
            {error}
          </p>
        )}
        {expired ? (
          button(tr('清除本机授权', 'Clear this session'), () => {
            exitPersonal(session);
            window.location.assign('/');
          })
        ) : task ? (
          <>
            <p>
              {task.action === 'set-password'
                ? book?.name
                  ? tr('修改后，已登录的设备会保持登录。', 'Existing devices will stay signed in.')
                  : tr(
                      '请用原有方式验证一次。以后用专属名和个人密码就能找回所有已关联的角落。',
                      'Verify once with your existing method. Then use your name and password to recover linked nooks.'
                    )
                : task.action === 'logout'
                  ? tr(
                      '将清除这台设备关联的座位。请先确认你能在其他设备找回。',
                      'Linked seats will be cleared here. Make sure you can recover on another device.'
                    )
                  : task.action === 'import'
                    ? tr(
                        `将上传并尝试关联本机 ${n} 个角落，包括曾主动移除的备份。只在自己的设备上继续。`,
                        `Upload and link ${n} local nooks, including previously removed backups. Continue only on your own device.`
                      )
                    : task.action === 'rotate'
                      ? !book?.hasRecovery
                        ? tr(
                            '这张卡可在忘记密码时找回角落。请私密保管。',
                            'Keep this card private. It can recover your nooks if you forget your password.'
                          )
                        : tr(
                            '换码后旧卡失效。已授权的设备与通行密钥需单独移除。',
                            'This invalidates the old card. Remove devices and passkeys separately.'
                          )
                      : task.action === 'register'
                        ? tr(
                            '下次可以用设备解锁方式找回角落。请只在自己的设备上添加。',
                            'Use your device unlock to return. Add only on your own device.'
                          )
                        : tr(
                            '移除后无法再通过此项访问。已保存的恢复卡、通行密钥和其他设备需单独管理。',
                            'This revokes the selected access. Manage other devices, cards and passkeys separately.'
                          )}
            </p>
            {task.action === 'set-password' && !book?.name && nameField}
            {needsProof && book?.name && passwordField(true, true)}
            {task.action === 'set-password' && passwordField(false, !!book?.name)}
            {needsProof &&
              (book?.name
                ? (book.hasRecovery || !!book.passkeys?.length) && (
                    <details>
                      <summary className="min-h-11 py-3 cursor-pointer">
                        {tr('其他验证方式', 'Other verification options')}
                      </summary>
                      {backupProof}
                    </details>
                  )
                : backupProof)}
            {button(
              tr('确认', 'Confirm'),
              () => void perform(),
              true,
              needsProof && !current && !normalizeRecovery(input)
            )}
            {button(tr('取消', 'Cancel'), () => {
              setInput('');
              resetPasswords();
              setTask(null);
              setError('');
            })}
          </>
        ) : manage ? (
          <>
            {secret && (
              <>
                <p>{saveHint}</p>
                <div
                  className="rounded-xl p-3 text-center font-mono break-all select-all"
                  style={{ background: 'var(--sage-soft)' }}
                  data-testid="recovery-code"
                >
                  {secret}
                </div>
                {button(
                  <>
                    <Photo size={17} />
                    {tr('保存个人恢复卡', 'Save private recovery card')}
                  </>,
                  () => void exportCard(),
                  true
                )}
                {warn && (
                  <p role="alert">
                    {tr('请先保存好这张恢复卡。', 'Save your recovery card before closing.')}
                  </p>
                )}
                {button(tr('我已保存', 'I’ve saved it'), () => {
                  setSecret('');
                  setWarn(false);
                })}
              </>
            )}
            {restored && !!book?.rooms?.length && (
              <>
                {button(
                  tr('回到上次的角落', 'Return to my last nook'),
                  () => window.location.assign('/r/' + book.rooms![0].roomId),
                  true
                )}
                <div className="max-h-48 overflow-y-auto">
                  {book.rooms.map((room) => (
                    <a
                      key={room.roomId}
                      className="min-h-11 flex items-center justify-between gap-2 text-sm"
                      style={{ borderBottom: '1px solid var(--border-warm)' }}
                      href={'/r/' + room.roomId}
                    >
                      <span className="truncate">
                        {room.customLabel || room.partnerName || room.nickname}
                      </span>
                      <span className="font-mono text-xs">{room.roomId.toUpperCase()}</span>
                    </a>
                  ))}
                </div>
                {button(tr('查看我的角落簿', 'View my Nook Book'), onClose)}
              </>
            )}
            {!secret && !!book?.failed?.length && (
              <details>
                <summary className="min-h-11 cursor-pointer py-3 text-xs font-semibold">
                  {tr('查看未完成的角落', 'Review unconfirmed nooks')}
                </summary>
                <p className="text-xs">
                  {tr(
                    '请先核对房号。其他成员的座位不会被覆盖。',
                    'Check the room code first. A different seat on this device is kept intact.'
                  )}
                </p>
                {book.failed.map((id) => {
                  const state = book.conflicts?.includes(id)
                    ? 'conflict'
                    : legacyCheck?.seatStates?.[id];
                  const reason = legacyCheck?.linkedElsewhere?.includes(id)
                    ? tr('已关联其他个人钥匙', 'Linked to another key')
                    : state && state !== 'verified'
                      ? seatReason(lang, state)
                      : tr('检查座位', 'Check seat');
                  return state === 'conflict' || legacyCheck?.linkedElsewhere?.includes(id) ? (
                    <p key={id} className="py-3 text-xs">
                      {id.toUpperCase()} · {reason}
                    </p>
                  ) : (
                    <a
                      key={id}
                      className="flex min-h-11 items-center justify-between"
                      href={'/r/' + id + '#reclaim=check'}
                    >
                      {id.toUpperCase()}
                      <span>{reason}</span>
                    </a>
                  );
                })}
              </details>
            )}
            {!secret && !restored && !message && !error && (
              <p>
                {book
                  ? tr(
                      `已关联 ${book.count} 个角落。以后新加入的角落会自动关联。`,
                      `${book.count} nooks linked. New nooks link automatically.`
                    )
                  : tr('正在读取角落簿…', 'Loading your nooks…')}
              </p>
            )}
            {targetRoomId && !initialRestore && book && (
              <p className="text-xs">
                {book.rooms?.some(
                  (r) =>
                    r.roomId === targetRoomId && r.seatToken === loadRoomProfile(targetRoomId)?.seatToken
                )
                  ? tr('当前角落已关联。', 'This nook is linked.')
                  : tr(
                      '当前座位待核验，请同步或用本房座位码补验。',
                      'Sync or verify this seat with its room seat code.'
                    )}
              </p>
            )}
            {!restored && !secret && book && (
              <>
                {book.name && (
                  <p className="break-words">
                    {tr('专属名', 'Personal name')} · <strong>{book.name}</strong>
                  </p>
                )}
                {button(
                  changeLabel,
                  () => action({ action: 'set-password', label: changeLabel }),
                  !book.name
                )}
              </>
            )}
            {(!restored || !!book?.failed?.length) &&
              button(
                retryRestore
                  ? tr('继续恢复座位', 'Resume recovery')
                  : onRestored
                    ? tr('恢复已关联的座位', 'Restore linked seats')
                    : tr('立即同步', 'Sync now'),
                () => void sync(),
                retryRestore || !!onRestored
              )}
            {!secret && !restored && book && (
              <>
                <details>
                  <summary className="cursor-pointer py-3 font-semibold">
                    {tr('设备管理', 'Manage devices')}
                  </summary>
                  <p className="text-xs">
                    {tr(
                      '退出设备会收回已关联座位的访问权，无法删除已下载的内容。',
                      'Signing out revokes linked seats. Downloaded content stays on the device.'
                    )}
                  </p>
                  {book?.devices?.map((d) => (
                    <div key={d.id} className="flex justify-between items-center gap-2 py-2 text-xs">
                      <Smartphone size={16} />
                      <div className="flex-1">
                        {d.label}
                        <br />
                        {new Date(d.lastSeen).toLocaleString(lang === 'zh' ? 'zh-CN' : 'en')}
                      </div>
                      {d.current ? (
                        tr('本机', 'This device')
                      ) : (
                        <button
                          className="min-h-11 px-2 font-semibold"
                          onClick={() =>
                            action({
                              action: 'revoke',
                              device: d.id,
                              label: tr('退出其他设备', 'Sign out device'),
                            })
                          }
                        >
                          {d.revoked ? tr('重试', 'Retry') : tr('退出设备', 'Sign out')}
                        </button>
                      )}
                    </div>
                  ))}
                </details>
                <details>
                  <summary className="cursor-pointer py-3 font-semibold">
                    {tr('备用找回方式', 'Backup options')}
                  </summary>
                  <div className="space-y-2">
                    {passkeys &&
                      button(tr('添加通行密钥', 'Add passkey'), () =>
                        action({ action: 'register', label: tr('添加通行密钥', 'Add passkey') })
                      )}
                    {button(cardLabel, () => action({ action: 'rotate', label: cardLabel }))}
                  </div>
                  {book?.passkeys?.map((k) => (
                    <div key={k.id} className="flex justify-between items-center text-xs">
                      {tr('通行密钥', 'Passkey')} · {new Date(k.createdAt).toLocaleString()}
                      <button
                        className="min-h-11 px-2 font-semibold"
                        onClick={() =>
                          action({
                            action: 'forget',
                            credential: k.id,
                            label: tr('移除通行密钥', 'Remove passkey'),
                          })
                        }
                      >
                        {tr('移除', 'Remove')}
                      </button>
                    </div>
                  ))}
                </details>
                <details>
                  <summary className="cursor-pointer py-3 font-semibold">
                    {tr('本机设置', 'Device settings')}
                  </summary>
                  <div className="space-y-2">
                    {button(tr('关联本机已有角落', 'Link existing local nooks'), () =>
                      action({ action: 'import', label: tr('关联本机角落', 'Link local nooks') })
                    )}
                    {button(tr('退出本机', 'Sign out here'), () =>
                      action({ action: 'logout', label: tr('退出本机', 'Sign out here') })
                    )}
                  </div>
                </details>
              </>
            )}
            {restored &&
              button(tr('管理个人钥匙', 'Manage my key'), () => {
                setRestored(false);
                setMessage('');
              })}
          </>
        ) : preview ? (
          <>
            <p>
              {tr(
                `已找到 ${preview.count} 个关联角落。确认后会将有效座位保存到这台设备，已有的其他角落不会上传。`,
                `Found ${preview.count} linked nooks. Save valid seats here without uploading other local nooks.`
              )}
            </p>
            {before && (
              <p>
                {tr(
                  '确认后将停止同步本机的旧角落簿。',
                  'Continuing stops sync with your previous book on this device.'
                )}
              </p>
            )}
            {preview.replaceDevice && (
              <p>
                {tr(
                  '已达到 20 台设备上限。继续将退出最久未使用的设备。',
                  'The 20-device limit is reached. Continuing will sign out the least recently used device.'
                )}
                <br />
                {preview.replaceDevice.label} ·{' '}
                {new Date(preview.replaceDevice.lastSeen).toLocaleString()}
              </p>
            )}
            {button(
              preview.replaceDevice
                ? tr('退出上述设备并恢复', 'Sign out that device and restore')
                : tr('确认恢复到本机', 'Restore on this device'),
              () => void run(restoreLabel, () => confirm(preview)),
              true
            )}
            {button(tr('返回', 'Back'), () => {
              setPreview(null);
              setError('');
            })}
          </>
        ) : (
          <>
            {restore && !!initialCode && (
              <div
                className="rounded-2xl p-3.5 space-y-2.5"
                style={{ background: 'var(--sage-soft)', border: '1px solid var(--sage)' }}
              >
                <p className="text-xs font-semibold" style={{ color: 'var(--sage)' }}>
                  {tr('已从恢复卡识别到备用恢复码', 'Recovery code detected from your card')}
                </p>
                {codeInput}
                {button(
                  tr('预览我的角落', 'Preview my nooks'),
                  () =>
                    void run(tr('正在验证…', 'Verifying…'), async () =>
                      setPreview(await keyRequest('preview', { recovery: input }))
                    ),
                  true,
                  !normalizeRecovery(input)
                )}
              </div>
            )}
            <form
              className="space-y-3"
              onSubmit={(e) => {
                e.preventDefault();
                void (restore ? recover() : setup());
              }}
            >
              <p>
                {restore
                  ? pastedRecovery
                    ? tr(
                        '已识别到 48 位个人恢复码，直接点下方预览关联的角落即可。',
                        '48-character recovery code detected. Preview your linked nooks below.'
                      )
                    : legacyPin
                    ? tr(
                        '将先预览旧角落簿。确认合并后，才会同步本机和云端的角落。',
                        'Preview your previous book first. Local and cloud nooks sync only after you confirm.'
                      )
                    : tr(
                        '找回已关联的有效座位并保存在这台设备上。本机其他角落不会上传。',
                        'Save your linked seats on this device. Other local nooks stay private.'
                      )
                  : before
                    ? tr(
                        '自动核对旧角落簿和本机座位，关联所有可用的座位。',
                        'Check this device and your previous book, then link all available seats.'
                      )
                    : tr(
                        `关联本机 ${n} 个角落中的有效座位。之后新加入的角落会自动关联。`,
                        `Link valid seats from ${n} local nooks. New nooks link automatically.`
                      )}
              </p>
              {!restore && legacyCheck?.seatStates && (
                <SeatReport lang={lang} states={legacyCheck.seatStates} />
              )}
              {nameField}
              {passwordField(restore)}
              {!restore && (
                <>
                  <p className="text-xs" style={{ color: 'var(--ink-soft)' }}>
                    {tr(
                      '请记住专属名和密码。没有备用方式时，忘记密码将无法重置。',
                      'Keep both safe. Without a backup method, a forgotten password can’t be reset.'
                    )}
                  </p>
                  {before && (
                    <p className="text-xs">
                      {tr(
                        '升级后本机停止同步旧簿，原数字密码和备份仍然有效。如需修改，请在升级前返回旧簿修改。',
                        'Your previous book will stop syncing here. Its PIN and backups still work. Change the PIN before upgrading if needed.'
                      )}
                    </p>
                  )}
                </>
              )}
              {legacyPin.length === 4 && (
                <p className="text-xs">
                  {tr(
                    '如果这是本房座位码，请从首页「仅找回一个角落」进入。',
                    'If this is a seat code, choose Recover just one nook on Home.'
                  )}
                </p>
              )}
              <button
                type="submit"
                disabled={!!busy || (!pastedRecovery && !name.trim()) || !password}
                className="w-full min-h-12 rounded-xl px-3 py-2 text-sm font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
                style={{ background: 'var(--sage-fill)', color: 'var(--on-sage)' }}
              >
                <KeyRound size={17} />
                {pastedRecovery
                  ? tr('用恢复码预览角落', 'Preview with recovery code')
                  : legacyPin
                  ? tr('预览旧角落簿', 'Preview previous book')
                  : restore
                    ? tr('找回所有角落', 'Recover my nooks')
                    : tr('开启个人钥匙', 'Set up my key')}
              </button>
            </form>
            {restore ? (
              <details>
                <summary className="cursor-pointer min-h-11 py-3 font-semibold">
                  {tr('其他找回方式', 'Other recovery options')}
                </summary>
                <div className="space-y-3">
                  {passkeys &&
                    button(
                      system,
                      () =>
                        void run(tr('正在验证…', 'Verifying…'), async () =>
                          setPreview(await authenticate())
                        ),
                      true
                    )}
                  {!initialCode && codeInput}
                  {!initialCode &&
                    button(
                      tr('预览我的角落', 'Preview my nooks'),
                      () =>
                        void run(tr('正在验证…', 'Verifying…'), async () =>
                          setPreview(await keyRequest('preview', { recovery: input }))
                        ),
                      !passkeys,
                      !normalizeRecovery(input)
                    )}
                  <button
                    className="min-h-11 w-full text-xs font-semibold"
                    onClick={() => onLegacy()}
                    disabled={!!busy}
                  >
                    {tr('用旧版专属名或 8 位恢复码找回', 'Use legacy name or 8-character code')}
                  </button>
                </div>
              </details>
            ) : (
              <>
                {button(tr('已有个人钥匙，去找回', 'I already have a key'), () => {
                  resetPasswords();
                  setError('');
                  setRestore(true);
                })}
                <p className="text-xs" style={{ color: 'var(--ink-soft)' }}>
                  {tr(
                    '最多关联 100 个角落。角落静默 90 天、个人钥匙闲置 180 天后清理。仅在自己的设备上开启。',
                    'Up to 100 nooks. Inactive nooks expire after 90 days and personal keys after 180 days. Only use your own device.'
                  )}
                </p>
              </>
            )}
          </>
        )}
      </div>
    </ModalDialog>
  );
}

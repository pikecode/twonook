import { reportRoom } from '@web/lib/report';
import { lazy, Suspense, useEffect, useId, useState } from 'react';
import { APP_VERSION } from '@shared/version';
import { AVATARS, buildInviteMessage, t, VIBES } from '@shared/i18n';
import type { AvatarId, Lang, RelationshipVibe, RoomSnapshot } from '@shared/protocol';
import { WINDOWSILL_MILESTONES } from '@shared/windowsill';
import { isSession } from '@shared/personalKey';
import { checkForAppUpdate, reloadToLatestVersion } from '@web/lib/appUpdate';
import { getPwaInstallSteps, usePwaInstallGuide } from '@web/lib/pwaInstall';
import {
  roomPushSettings,
  enableRoomWebPush,
  fetchPushConfig,
  getPushSupportState,
} from '@web/lib/webPushClient';
import { hasUnreadChangelog, loadRoomProfile, loadVaultAlias, loadVaultCode } from '@web/lib/storage';
import {
  ArrowLeftRight,
  Bell,
  BellOff,
  Check,
  Cloud,
  Copy,
  Flag,
  Globe,
  Link2,
  Image as ImageIcon,
  Lock,
  MessageSquareHeart,
  Moon,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Sun,
  Trash2,
  Unlock,
} from 'lucide-react';
import { AvatarIcon } from './AvatarIcon';
import { FeedbackModal } from './FeedbackModal';
import { ModalLoadingFallback } from './ModalLoadingFallback';
import { ModalDialog } from './ModalDialog';
import { PartnerRejoinInviteCard } from './PartnerRejoinInviteCard';
import { SelfCarrySeatCard } from './SelfCarrySeatCard';
import type { ExportedPolaroid } from '@web/lib/polaroidExport';

const ChangelogModal = lazy(() =>
  import('./ChangelogModal').then((m) => ({ default: m.ChangelogModal }))
);
const PolaroidPreviewModal = lazy(() =>
  import('./PolaroidPreviewModal').then(m => ({ default: m.PolaroidPreviewModal }))
);

interface KeepsakesModalProps {
  lang: Lang;
  warmthPoints: number;
  onClose: () => void;
}

export function KeepsakesModal({ lang, warmthPoints, onClose }: KeepsakesModalProps) {
  return (
    <ModalDialog
      lang={lang}
      title={
        <span className="inline-flex items-center gap-2">
          <Sparkles className="w-4 h-4" style={{ color: 'var(--terracotta)' }} />
          {t(lang, '窗台记忆标本', 'Windowsill Keepsakes')}
        </span>
      }
      subtitle={t(
        lang,
        '没有断签惩罚，也没有需要完成的打卡任务。你们待在一起的时光会悄悄留在窗台上，永不枯萎。',
        'No broken streaks, no chores to grind. Your quiet moments naturally stay on the sill and never wilt.'
      )}
      onClose={onClose}
    >
      <div className="space-y-2.5">
        {WINDOWSILL_MILESTONES.map((m) => {
          const unlocked = warmthPoints >= m.points;
          return (
            <div
              key={m.id}
              className="flex items-start gap-3 p-3.5 rounded-2xl"
              style={{
                backgroundColor: unlocked ? 'var(--sage-soft)' : 'var(--bg-muted)',
                border: `1px solid ${unlocked ? 'var(--sage)' : 'var(--border-warm)'}`,
                opacity: unlocked ? 1 : 0.78,
              }}
            >
              <div
                className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-semibold shrink-0 mt-0.5"
                style={{
                  backgroundColor: unlocked ? 'var(--sage-fill)' : 'var(--bg-card)',
                  color: unlocked ? 'var(--on-sage)' : 'var(--ink-faint)',
                }}
              >
                {unlocked ? <Check className="w-3.5 h-3.5" /> : '·'}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold">{t(lang, m.title.zh, m.title.en)}</span>
                  <span
                    className="text-xs font-medium"
                    style={{ color: unlocked ? 'var(--sage)' : 'var(--ink-faint)' }}
                  >
                    {unlocked ? t(lang, '已长出', 'Bloomed') : t(lang, '静候时光', 'In time')}
                  </span>
                </div>
                <p className="text-xs mt-0.5 leading-relaxed" style={{ color: 'var(--ink-soft)' }}>
                  {t(lang, m.desc.zh, m.desc.en)}
                </p>
              </div>
            </div>
          );
        })}
      </div>
    </ModalDialog>
  );
}

interface SettingsModalProps {
  lang: Lang;
  isDark: boolean;
  snapshot: RoomSnapshot;
  selfId: string;
  customLabel: string;
  initialTab?: 'me' | 'nook';
  showInviteFallback?: boolean;
  onToggleLang: () => void;
  onToggleTheme: () => void;
  onUpdateCustomLabel: (label: string) => void;
  onUpdateProfile: (nickname: string, avatar: AvatarId) => void;
  onUpdateSettings: (settings: { locked?: boolean; passcode?: string; vibe?: RelationshipVibe }) => void;
  onReleasePartnerSeat?: () => void;
  onSwitchSeat?: () => void;
  onCloseRoom?: () => Promise<void> | void;
  onForgetRoom: () => void;
  onOpenInviteModal?: () => void;
  onOpenVaultModal?: () => void;
  onSnapshotUpdated?: (snapshot: RoomSnapshot, viewerId: string) => void;
  onClose: () => void;
}

export function SettingsModal({
  lang,
  isDark,
  snapshot,
  selfId,
  customLabel,
  initialTab = 'me',
  showInviteFallback = false,
  onToggleLang,
  onToggleTheme,
  onUpdateCustomLabel,
  onUpdateProfile,
  onUpdateSettings,
  onReleasePartnerSeat,
  onSwitchSeat,
  onCloseRoom,
  onForgetRoom,
  onOpenInviteModal,
  onOpenVaultModal,
  onSnapshotUpdated,
  onClose,
}: SettingsModalProps) {
  const vaultCode = loadVaultCode();
  const vaultAlias = loadVaultAlias();
  const self = snapshot.members.find((m) => m.id === selfId);
  const partner = snapshot.members.find((m) => m.id !== selfId);
  const hasDuplicatePartnerName = Boolean(
    self && partner && self.nickname.trim().toLowerCase() === partner.nickname.trim().toLowerCase()
  );
  const [seatCard, setSeatCard] = useState<ExportedPolaroid | null>(null);
  const [cardError, setCardError] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [copiedSeatCode, setCopiedSeatCode] = useState(false);
  const [showReleasePanel, setShowReleasePanel] = useState(hasDuplicatePartnerName);
  const [confirmReleaseSeat, setConfirmReleaseSeat] = useState(false);
  const [releasedNotice, setReleasedNotice] = useState(false);
  const [tab, setTab] = useState<'me' | 'nook'>(initialTab);
  const [nickname, setNickname] = useState(self?.nickname ?? '');
  const [avatar, setAvatar] = useState<AvatarId>(self?.avatar ?? 'cat');
  const [labelDraft, setLabelDraft] = useState(customLabel);
  const [passcodeInput, setPasscodeInput] = useState('');
  const [passcodeFeedback, setPasscodeFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [copiedReclaim, setCopiedReclaim] = useState(false);
  const [inviteManualCopy, setInviteManualCopy] = useState(showInviteFallback);
  const [reclaimManualCopy, setReclaimManualCopy] = useState(false);
  const [savedProfile, setSavedProfile] = useState(false);
  const [confirmForget, setConfirmForget] = useState(false);
  const [confirmCloseRoom, setConfirmCloseRoom] = useState(false);
  const [closingRoom, setClosingRoom] = useState(false);
  const [closeFailed, setCloseFailed] = useState(false);
  const [confirmReport, setConfirmReport] = useState(false);
  const [showFeedback, setShowFeedback] = useState(false);
  const [showChangelog, setShowChangelog] = useState(false);
  const [showPwaGuide, setShowPwaGuide] = useState(false);
  const [unreadChangelog, setUnreadChangelog] = useState<boolean>(() => hasUnreadChangelog());
  const pwaInstall = usePwaInstallGuide();
  const [pushConfig, setPushConfig] = useState<{ enabled: boolean; publicKey: string | null }>({
    enabled: false,
    publicKey: null,
  });
  const [pushSubscribed, setPushSubscribed] = useState(false);
  const [hasPush, setHasPush] = useState(false);
  const [confirmAll, setConfirmAll] = useState(false);
  const [pushCheck, setPushCheck] = useState<'checking' | 'ready' | 'error'>('checking');
  const [pushRefresh, setPushRefresh] = useState(0);
  const [pushBusy, setPushBusy] = useState(false);
  const [pushFeedback, setPushFeedback] = useState<string | null>(null);
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [updateMsg, setUpdateMsg] = useState<string | null>(null);
  const pushSupport = getPushSupportState();

  useEffect(() => {
    if (!pushConfig.enabled) return;
    let cancelled = false;
    setPushCheck('checking');
    const roomId = snapshot.roomId;
    void roomPushSettings({ roomId, memberId: selfId, seatToken: loadRoomProfile(roomId)?.seatToken }, 'status').then(res => {
      if (cancelled) return;
      setPushCheck(res ? 'ready' : 'error');
      setPushSubscribed(Boolean(res?.subscribed));
      setHasPush(Boolean(res?.hasAny));
      if (res?.needsRenewal) setPushFeedback(t(lang, '请在本机重新开启提醒，确认设备归属。', 'Turn alerts back on to confirm this device.'));
    });
    return () => { cancelled = true; };
  }, [pushConfig.enabled, snapshot.roomId, selfId, lang, pushRefresh]);

  useEffect(() => {
    let cancelled = false;
    void fetchPushConfig().then((cfg) => {
      if (!cancelled) setPushConfig(cfg);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleTogglePush = async (all = false) => {
    if (pushBusy) return;
    const prof = loadRoomProfile(snapshot.roomId);
    const seatToken = prof?.seatToken;
    setPushBusy(true);
    setConfirmAll(false);
    setPushFeedback(null);
    try {
      if (pushSubscribed || all) {
        const res = await roomPushSettings({
          roomId: snapshot.roomId,
          memberId: selfId,
          seatToken,
        }, all ? 'all' : 'unsubscribe');
        if (res?.ok) {
          setPushSubscribed(false);
          if (res.snapshot) onSnapshotUpdated?.(res.snapshot, selfId);
          setPushFeedback(all ? t(lang, '本角落所有设备的提醒已关闭。', 'Alerts off for all your devices in this nook.')
            : t(lang, '已关闭本机在此角落的提醒。', 'Alerts off on this device for this nook.'));
        } else {
          setPushFeedback(t(lang, '关闭失败，请稍后再试', 'Could not pause right now, please retry'));
        }
      } else if (pushConfig.publicKey) {
        const res = await enableRoomWebPush({
          roomId: snapshot.roomId,
          memberId: selfId,
          seatToken,
          vapidPublicKey: pushConfig.publicKey, lang,
        });
        if (res.ok) {
          setPushSubscribed(true);
          if (res.snapshot) onSnapshotUpdated?.(res.snapshot, selfId);
          setPushFeedback(
            t(lang, '已开启本机提醒，锁屏隐藏昵称和正文。', 'Alerts on for this device. Notifications hide names and message text.')
          );
        } else if (res.reason === 'denied') {
          setPushFeedback(
            t(
              lang,
              '通知权限已被系统关闭，请到手机设置或浏览器地址栏权限里允许通知后再试',
              'Notification permission is blocked — enable it in browser or device settings, then retry'
            )
          );
        } else {
          setPushFeedback(
            t(lang, '当前浏览器环境暂不支持开启推送，建议在桌面 PWA 或 Chrome/Safari 中开启', 'Push notifications are unavailable in this browser')
          );
        }
      }
    } finally {
      setPushBusy(false);
      setPushRefresh(n => n + 1);
    }
  };

  const labelId = useId();
  const nickId = useId();
  const passId = useId();

  const roomUrl = `${window.location.origin}/r/${snapshot.roomId}`;
  const inviteText = buildInviteMessage(lang, self?.nickname ?? 'Someone', roomUrl, snapshot.hasPasscode, {
    vibe: snapshot.vibe,
  });
  const reclaimUrl = `${window.location.origin}/r/${snapshot.roomId}#reclaim=verify`;

  const handleCopyInvite = async () => {
    try {
      await navigator.clipboard.writeText(inviteText);
      setCopied(true);
      setInviteManualCopy(false);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setInviteManualCopy(true);
    }
  };

  const handleCopyReclaim = async () => {
    try {
      await navigator.clipboard.writeText(reclaimUrl);
      setCopiedReclaim(true);
      setReclaimManualCopy(false);
      window.setTimeout(() => setCopiedReclaim(false), 2400);
    } catch {
      setReclaimManualCopy(true);
    }
  };

  const handleSaveProfile = () => {
    const clean = nickname.trim();
    if (!clean) {
      setProfileError(t(lang, '昵称不能为空哦', 'Nickname cannot be empty'));
      return;
    }
    setProfileError(null);
    onUpdateCustomLabel(labelDraft);
    onUpdateProfile(clean, avatar);
    setSavedProfile(true);
    window.setTimeout(() => setSavedProfile(false), 1800);
  };

  const handleSavePasscode = () => {
    const clean = passcodeInput.trim();
    if (clean === '') {
      if (!snapshot.hasPasscode) {
        setPasscodeFeedback({ type: 'err', text: t(lang, '请输入 4 位数字口令', 'Enter a 4-digit passcode') });
        return;
      }
      onUpdateSettings({ passcode: '' });
      setPasscodeFeedback({ type: 'ok', text: t(lang, '已清除口令 ✓', 'Passcode cleared ✓') });
      window.setTimeout(() => setPasscodeFeedback(null), 2200);
      return;
    }
    if (!/^\d{4}$/.test(clean)) {
      setPasscodeFeedback({ type: 'err', text: t(lang, '口令必须是 4 位纯数字', 'Passcode must be exactly 4 digits') });
      return;
    }
    onUpdateSettings({ passcode: clean });
    setPasscodeInput('');
    setPasscodeFeedback({ type: 'ok', text: t(lang, '4 位口令已生效 ✓', '4-digit passcode saved ✓') });
    window.setTimeout(() => setPasscodeFeedback(null), 2200);
  };

  const previewSeatCard = async () => {
    if (!self?.seatCode || generating) return;
    setGenerating(true);
    setCardError(false);
    try {
      const { generateSeatRecoveryCard } = await import('@web/lib/polaroidExport');
      const card = generateSeatRecoveryCard(lang, snapshot.roomId, self.seatCode, snapshot.hasPasscode);
      if (!card) throw new Error('Image unavailable');
      setSeatCard(card);
    } catch {
      setCardError(true);
    } finally {
      setGenerating(false);
    }
  };

  if (seatCard) {
    return (
      <Suspense fallback={<ModalLoadingFallback />}>
        <PolaroidPreviewModal lang={lang} polaroid={seatCard} onClose={() => setSeatCard(null)} />
      </Suspense>
    );
  }

  return (
    <ModalDialog
      lang={lang}
      title={t(lang, '角落设置', 'Nook Settings')}
      subtitle={
        <span>
          {t(lang, '房号', 'Room ID')}: <span className="font-mono font-semibold">{snapshot.roomId}</span>
        </span>
      }
      onClose={onClose}
      closeDisabled={closingRoom}
    >
      {/* 2-Tab Segmented Switcher */}
      <div
        role="tablist"
        aria-label={t(lang, '设置分类', 'Settings sections')}
        className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl"
        style={{ backgroundColor: 'var(--bg-muted)', border: '1px solid var(--border-warm)' }}
      >
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'me'}
          onClick={() => setTab('me')}
          className="min-h-[40px] rounded-xl text-xs font-semibold cursor-pointer transition-all"
          style={{
            backgroundColor: tab === 'me' ? 'var(--bg-card)' : 'transparent',
            color: tab === 'me' ? 'var(--ink)' : 'var(--ink-soft)',
            boxShadow: tab === 'me' ? '0 1px 6px rgba(0,0,0,0.06)' : 'none',
          }}
        >
          {t(lang, '我的与外观', 'Me & Display')}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'nook'}
          onClick={() => setTab('nook')}
          className="min-h-[40px] rounded-xl text-xs font-semibold cursor-pointer transition-all"
          style={{
            backgroundColor: tab === 'nook' ? 'var(--bg-card)' : 'transparent',
            color: tab === 'nook' ? 'var(--ink)' : 'var(--ink-soft)',
            boxShadow: tab === 'nook' ? '0 1px 6px rgba(0,0,0,0.06)' : 'none',
          }}
        >
          {t(lang, '角落与隐私', 'Nook & Privacy')}
        </button>
      </div>

      {tab === 'me' ? (
        <div className="space-y-4">
          {/* Cloud Nook Book Peace-of-Mind Sync Status */}
          {onOpenVaultModal && (
            <button
              type="button"
              onClick={onOpenVaultModal}
              className="w-full rounded-2xl px-3.5 py-3 flex items-center justify-between gap-2.5 text-left cursor-pointer transition-transform active:scale-[0.99]"
              style={{
                backgroundColor: vaultCode ? 'var(--sage-soft)' : 'var(--bg-muted)',
                border: `1px solid ${vaultCode ? 'var(--sage)' : 'var(--border-warm)'}`,
              }}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <Cloud className="w-4 h-4 shrink-0" style={{ color: vaultCode ? 'var(--sage)' : 'var(--ink-soft)' }} />
                <div className="min-w-0">
                  <div className="text-xs font-semibold truncate" style={{ color: 'var(--ink)' }}>
                    {isSession(vaultCode) ? t(lang, '我的个人钥匙', 'My personal key') : vaultCode
                      ? vaultAlias
                        ? t(lang, `云端角落簿已绑定（别名：${vaultAlias}）`, `Cloud Nook Book linked (${vaultAlias})`)
                        : t(lang, '云端角落簿已绑定 ✓', 'Cloud Nook Book linked ✓')
                      : t(lang, '设置个人钥匙', 'Set up a personal key')}
                  </div>
                  <div className="text-xs leading-relaxed" style={{ color: 'var(--ink-soft)' }}>
                    {isSession(vaultCode) ? t(lang, '防丢账号（仅自己用）：管理邮箱、暗号与设备', 'Backup account (private): manage email, phrase & devices') : vaultCode
                      ? t(lang, '换设备时可用恢复码或已绑定的专属名找回', 'Restore with your recovery code or linked name')
                      : t(lang, '防丢备份（仅自己用）：邮箱收 6 位码，或给小朋友设 3 词暗号', 'Backup account (private): 6-digit email code or kid-friendly 3-word phrase')}
                  </div>
                </div>
              </div>
              <span
                className="text-[11px] font-semibold px-2.5 py-1 rounded-full shrink-0"
                style={{
                  backgroundColor: 'var(--bg-card)',
                  color: vaultCode ? 'var(--sage)' : 'var(--terracotta)',
                }}
              >
                {vaultCode ? t(lang, '管理', 'Manage') : t(lang, '去设置', 'Set up')}
              </span>
            </button>
          )}

          <details>
            <summary className="min-h-11 py-3 text-xs font-semibold cursor-pointer">{t(lang,'单房应急座位码','Emergency seat code for this nook')}</summary>
          {/* Personal 4-Digit Seat Code & Cross-Browser Return Link */}
          <div
            className="rounded-2xl p-3.5 space-y-2.5 text-xs"
            style={{ backgroundColor: 'var(--sage-soft)', color: 'var(--sage)' }}
          >
            {self?.seatCode && (
              <div
                className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl"
                style={{ backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-warm)' }}
              >
                <div className="min-w-0">
                  <div className="text-xs font-medium" style={{ color: 'var(--ink-soft)' }}>
                    {t(lang, '本房的 4 位座位码', 'My seat code')}
                  </div>
                  <div className="text-lg font-mono font-bold tracking-[0.28em] mt-0.5" style={{ color: 'var(--ink)' }}>
                    {self.seatCode}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(self.seatCode!);
                      setCopiedSeatCode(true);
                      window.setTimeout(() => setCopiedSeatCode(false), 2000);
                    } catch {
                      // user can read the 4 digits directly
                    }
                  }}
                  className="min-h-[44px] px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0"
                  style={{ backgroundColor: 'var(--sage-fill)', color: 'var(--on-sage)' }}
                >
                  {copiedSeatCode ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedSeatCode ? t(lang, '已复制', 'Copied') : t(lang, '复制', 'Copy')}
                </button>
              </div>
            )}
            <div className="flex items-start gap-2">
              <Smartphone aria-hidden="true" className="w-4 h-4 shrink-0 mt-0.5" />
              <p className="leading-relaxed">
                {t(
                  lang,
                  '请勿转发。换设备时，在首页选「找回角落」，输入房号和座位码。',
                  'Keep this key private. Choose Recover on the homepage and enter your room code and key.'
                )}
              </p>
            </div>
            {self?.seatCode && (
              <button type="button" disabled={generating} onClick={() => void previewSeatCard()}
                className="w-full min-h-[44px] rounded-xl font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
                style={{ backgroundColor: 'var(--sage-fill)', color: 'var(--on-sage)' }}>
                <ImageIcon size={16} aria-hidden="true" />
                {generating ? t(lang, '正在生成…', 'Preparing…') : t(lang, '生成单房恢复卡', 'Create a private recovery card')}
              </button>
            )}
            {cardError && <p role="alert">{t(lang, '生成失败，请重试或单独记下房号和钥匙。', 'Try again or write down your room code and key.')}</p>}
            <button
              type="button"
              onClick={handleCopyReclaim}
              className="w-full min-h-[40px] rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              style={{ backgroundColor: 'var(--bg-card)', color: 'var(--sage)', border: '1px solid var(--sage)' }}
            >
              {copiedReclaim ? <Check className="w-3.5 h-3.5" /> : <Link2 className="w-3.5 h-3.5" />}
              {copiedReclaim
                ? t(lang, '专属回归链接已复制 ✓（请勿转发）', 'Personal link copied ✓ (keep private)')
                : t(lang, '复制回座链接（不含钥匙）', 'Copy return link without key')}
            </button>
            {reclaimManualCopy && (
              <div className="space-y-1 pt-1">
                <p className="text-[11px]">{t(lang, '长按或全选下方链接复制：', 'Select and copy your private link:')}</p>
                <input
                  type="text"
                  readOnly
                  value={reclaimUrl}
                  onFocus={(e) => e.currentTarget.select()}
                  aria-label={t(lang, '我的专属回归链接', 'My personal return link')}
                  className="w-full min-h-[40px] px-3 rounded-xl text-base sm:text-xs font-mono"
                  style={{
                    backgroundColor: 'var(--bg-card)',
                    color: 'var(--ink)',
                    border: '1px solid var(--border-warm)',
                  }}
                />
              </div>
            )}
          </div>

          </details>

          {/* Layer 1 & 3: Carry Own Seat to WeChat / Safari / PC + Multi-Device Management */}
          <SelfCarrySeatCard
            lang={lang}
            snapshot={snapshot}
            selfId={selfId}
            onSnapshotUpdated={onSnapshotUpdated}
          />
          {/* Display Preferences */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onToggleLang}
              className="min-h-[44px] px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
              style={{
                backgroundColor: 'var(--bg-muted)',
                color: 'var(--ink)',
                border: '1px solid var(--border-warm)',
              }}
            >
              <Globe className="w-3.5 h-3.5" />
              {lang === 'zh' ? '语言：中文 → EN' : 'Lang: EN → 中文'}
            </button>

            <button
              type="button"
              onClick={onToggleTheme}
              className="min-h-[44px] px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
              style={{
                backgroundColor: 'var(--bg-muted)',
                color: 'var(--ink)',
                border: '1px solid var(--border-warm)',
              }}
            >
              {isDark ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
              {isDark ? t(lang, '切到暖日纸感', 'Switch to Day') : t(lang, '切到暖灯夜色', 'Switch to Night')}
            </button>
          </div>

          {/* Unified Profile + Local Label */}
          <div className="space-y-2.5 pt-2" style={{ borderTop: '1px solid var(--border-warm)' }}>
            <label htmlFor={nickId} className="text-xs font-semibold block">
              {t(lang, '我的昵称与手绘头像', 'My Nickname & Avatar')}
            </label>
            <input
              id={nickId}
              type="text"
              maxLength={24}
              value={nickname}
              onChange={(e) => {
                setNickname(e.target.value);
                if (profileError) setProfileError(null);
              }}
              className="w-full min-h-[44px] px-3.5 rounded-xl text-base sm:text-sm"
              style={{
                backgroundColor: 'var(--bg-muted)',
                color: 'var(--ink)',
                border: '1px solid var(--border-warm)',
              }}
            />
            {profileError && (
              <p role="alert" className="text-xs" style={{ color: 'var(--terracotta)' }}>
                {profileError}
              </p>
            )}
            <div className="grid grid-cols-6 gap-1.5">
              {AVATARS.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => setAvatar(a.id)}
                  aria-pressed={avatar === a.id}
                  aria-label={t(lang, a.zh, a.en)}
                  className="min-h-[54px] p-1 rounded-xl flex flex-col items-center justify-center gap-0.5 cursor-pointer"
                  style={{
                    backgroundColor: avatar === a.id ? 'var(--sage-soft)' : 'var(--bg-muted)',
                    border: `1.5px solid ${avatar === a.id ? 'var(--sage)' : 'transparent'}`,
                  }}
                >
                  <AvatarIcon avatar={a.id} size={28} />
                  <span className="text-[11px]">{t(lang, a.zh, a.en)}</span>
                </button>
              ))}
            </div>

            <div className="space-y-1.5 pt-1">
              <label htmlFor={labelId} className="text-xs font-semibold block" style={{ color: 'var(--ink-soft)' }}>
                {t(lang, '角落备注名（仅自己可见，区分不同的人）', 'Local Nook Label (private to you)')}
              </label>
              <input
                id={labelId}
                type="text"
                maxLength={20}
                value={labelDraft}
                onChange={(e) => setLabelDraft(e.target.value)}
                placeholder={t(lang, '例如：和小满 / 深夜学习搭子', 'e.g. With Mia / Study Buddy')}
                className="w-full min-h-[44px] px-3.5 rounded-xl text-base sm:text-sm"
                style={{
                  backgroundColor: 'var(--bg-muted)',
                  color: 'var(--ink)',
                  border: '1px solid var(--border-warm)',
                }}
              />
            </div>

            <button
              type="button"
              onClick={handleSaveProfile}
              className="w-full min-h-[44px] rounded-xl text-xs font-semibold cursor-pointer"
              style={{
                backgroundColor: 'var(--sage-fill)',
                color: 'var(--on-sage)',
              }}
            >
              {savedProfile ? t(lang, '已保存更新 ✓', 'Saved ✓') : t(lang, '保存我的资料与备注', 'Save profile & label')}
            </button>
          </div>

          {/* Feedback & Forget Room on This Device */}
          <div className="pt-2 space-y-1.5" style={{ borderTop: '1px solid var(--border-warm)' }}>
            <button
              type="button"
              onClick={() => setShowFeedback(true)}
              className="w-full min-h-[44px] rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              style={{
                backgroundColor: 'var(--bg-muted)',
                color: 'var(--ink)',
                border: '1px solid var(--border-warm)',
              }}
            >
              <MessageSquareHeart className="w-3.5 h-3.5" style={{ color: 'var(--terracotta)' }} />
              {t(lang, '给 TwoNook 提点建议 / 反馈问题', 'Send feedback or report an issue')}
            </button>

            <button
              type="button"
              onClick={() => {
                setUnreadChangelog(false);
                setShowChangelog(true);
              }}
              className="w-full min-h-[42px] rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              style={{
                backgroundColor: 'var(--bg-muted)',
                color: 'var(--ink)',
                border: '1px solid var(--border-warm)',
              }}
            >
              <Sparkles className="w-3.5 h-3.5" style={{ color: 'var(--sage)' }} />
              <span>{t(lang, `查看最近更新日志（${APP_VERSION}）`, `What’s new in TwoNook (${APP_VERSION})`)}</span>
              {unreadChangelog && (
                <span
                  className="w-2 h-2 rounded-full"
                  style={{ backgroundColor: 'var(--terracotta-fill)' }}
                  aria-hidden="true"
                />
              )}
            </button>

            {onSwitchSeat && (
              <button
                type="button"
                onClick={onSwitchSeat}
                className="w-full min-h-[42px] rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                style={{
                  backgroundColor: 'var(--bg-muted)',
                  color: 'var(--ink)',
                  border: '1px solid var(--border-warm)',
                }}
              >
                <ArrowLeftRight className="w-3.5 h-3.5" style={{ color: 'var(--sage)' }} />
                {t(
                  lang,
                  `退出当前身份（重新用座位码 / 云端角落簿验证 · 当前：${self?.nickname ?? ''}）`,
                  `Sign out this seat & re-verify (now: ${self?.nickname ?? ''})`
                )}
              </button>
            )}

            {!pwaInstall.standalone && (
              <div
                className="rounded-2xl p-3 space-y-2"
                style={{ backgroundColor: 'var(--bg-muted)', border: '1px solid var(--border-warm)' }}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <Smartphone className="w-4 h-4 shrink-0" style={{ color: 'var(--sage)' }} />
                    <div className="min-w-0">
                      <p className="text-xs font-semibold truncate">
                        {t(lang, '放到手机桌面 · 像 App 一样秒开', 'Pin to Home Screen')}
                      </p>
                      <p className="text-[11px] truncate" style={{ color: 'var(--ink-soft)' }}>
                        {t(lang, '不用每次翻聊天记录找链接', 'Open straight into your nook in one tap')}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      if (pwaInstall.canNativeInstall) {
                        const res = await pwaInstall.triggerNativeInstall();
                        if (res === 'unavailable') setShowPwaGuide((v) => !v);
                      } else {
                        setShowPwaGuide((v) => !v);
                      }
                    }}
                    className="min-h-[34px] px-3 rounded-xl text-xs font-semibold shrink-0 cursor-pointer"
                    style={{ backgroundColor: 'var(--sage-fill)', color: 'var(--on-sage)' }}
                  >
                    {t(lang, '放到桌面', 'Install')}
                  </button>
                </div>
                {showPwaGuide && (
                  <ol
                    className="rounded-xl px-3 py-2 text-xs leading-relaxed space-y-1 list-decimal pl-6"
                    style={{ backgroundColor: 'var(--bg-card)', color: 'var(--ink-soft)' }}
                  >
                    {getPwaInstallSteps(lang).steps.map((step, idx) => (
                      <li key={idx}>{step}</li>
                    ))}
                  </ol>
                )}
              </div>
            )}

            {pushConfig.enabled && (
              <div
                data-testid="web-push-settings-card"
                className="rounded-2xl p-3 space-y-2"
                style={{
                  backgroundColor: pushSubscribed ? 'var(--sage-soft)' : 'var(--bg-muted)',
                  border: `1px solid ${pushSubscribed ? 'var(--sage)' : 'var(--border-warm)'}`,
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    {pushSubscribed ? (
                      <Bell className="w-4 h-4 shrink-0" style={{ color: 'var(--sage)' }} />
                    ) : (
                      <BellOff className="w-4 h-4 shrink-0" style={{ color: 'var(--ink-soft)' }} />
                    )}
                    <div className="min-w-0">
                      <p className="text-xs font-semibold truncate">
                        {t(lang, '本机离屏提醒', 'Alerts on this device')}
                      </p>
                      <p className="text-xs leading-relaxed" style={{ color: 'var(--ink-soft)' }}>
                        {t(
                          lang,
                          '微碰、纸条、语音、照片、书信、默契与今晚小事。通知隐藏昵称和正文。',
                          'Nudges, notes, voice, photos, letters, games and daily exchanges. Names and text stay hidden.'
                        )}
                      </p>
                    </div>
                  </div>
                  {pushSupport === 'supported' && (
                    <button
                      type="button"
                      disabled={pushBusy || pushCheck === 'checking'}
                      onClick={() => pushCheck === 'error' ? setPushRefresh(n => n + 1) : void handleTogglePush()}
                      className="min-h-[34px] px-3 rounded-xl text-xs font-semibold shrink-0 cursor-pointer disabled:opacity-55"
                      style={{
                        backgroundColor: pushSubscribed ? 'var(--bg-card)' : 'var(--sage-fill)',
                        color: pushSubscribed ? 'var(--ink-soft)' : 'var(--on-sage)',
                        border: pushSubscribed ? '1px solid var(--border-warm)' : 'none',
                      }}
                    >
                      {pushCheck === 'error' ? t(lang, '重试检查', 'Retry')
                        : pushBusy || pushCheck === 'checking'
                        ? t(lang, '处理中…', 'Saving...')
                        : pushSubscribed
                        ? t(lang, '关闭本机', 'Turn off here')
                        : t(lang, '开启提醒', 'Turn On')}
                    </button>
                  )}
                </div>

                {pushSupport === 'wechat_unsupported' && (
                  <p className="text-[11px] leading-relaxed" style={{ color: 'var(--ink-soft)' }}>
                    {t(
                      lang,
                      '微信内不支持网页系统通知：请点右上角「···」用默认浏览器打开，放到手机桌面后即可开启。',
                      'WeChat WebView does not support system alerts. Open in Safari/Chrome and pin to Home Screen to enable.'
                    )}
                  </p>
                )}
                {pushSupport === 'needs_ios_homescreen' && (
                  <p className="text-[11px] leading-relaxed" style={{ color: 'var(--ink-soft)' }}>
                    {t(
                      lang,
                      'iPhone 需先点上方「放到桌面」，再从主屏幕图标推门进来即可一键开启锁屏通知。',
                      'On iPhone, tap “Install” above to add to Home Screen first, then open from the icon to turn on alerts.'
                    )}
                  </p>
                )}
                {pushSupport === 'unsupported' && (
                  <p className="text-[11px] leading-relaxed" style={{ color: 'var(--ink-soft)' }}>
                    {t(
                      lang,
                      '当前浏览器暂不支持网页推送，建议使用 iOS 主屏 PWA、Chrome、Edge 或 Safari 打开。',
                      'Web Push is not supported in this browser — try iOS Home Screen PWA, Chrome, Edge, or Safari.'
                    )}
                  </p>
                )}
                {hasPush && (
                  <div className="flex items-center gap-3">
                    <button type="button" className="min-h-11 text-xs underline" disabled={pushBusy}
                      onClick={() => confirmAll ? void handleTogglePush(true) : setConfirmAll(true)}>
                      {confirmAll ? t(lang, '确认关闭本角落全部设备提醒', 'Confirm for all devices')
                        : t(lang, '关闭我在此角落所有设备的提醒', 'Turn off alerts on all my devices for this nook')}
                    </button>
                    {confirmAll && <button type="button" className="min-h-11 text-xs" onClick={() => setConfirmAll(false)}>{t(lang,'取消','Cancel')}</button>}
                  </div>
                )}
                {pushFeedback && (
                  <p role="status" className="text-[11px] leading-relaxed font-medium" style={{ color: 'var(--sage)' }}>
                    {pushFeedback}
                  </p>
                )}
              </div>
            )}

            {/* Manual Refresh & Update Check (essential for standalone iOS Home Screen PWA with no address bar) */}
            <div
              className="rounded-2xl p-3 flex flex-wrap items-center justify-between gap-2"
              style={{ backgroundColor: 'var(--bg-muted)', border: '1px solid var(--border-warm)' }}
            >
              <div className="min-w-0">
                <p className="text-xs font-semibold truncate">
                  {t(lang, `刷新与版本检查（${APP_VERSION}）`, `Reload & Updates (${APP_VERSION})`)}
                </p>
                <p className="text-[11px] truncate" style={{ color: 'var(--ink-soft)' }}>
                  {updateMsg ?? t(lang, '主屏无地址栏时，随时一键刷新获取最新功能', 'Refresh anytime inside Home Screen PWA')}
                </p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  disabled={checkingUpdate}
                  onClick={async () => {
                    setCheckingUpdate(true);
                    const res = await checkForAppUpdate();
                    setCheckingUpdate(false);
                    setUpdateMsg(
                      !res.latestVersion
                        ? t(lang, '暂时无法核实版本，请稍后重试。', 'Could not verify the version. Please retry.')
                        : res.hasUpdate
                        ? t(lang, `发现新版本 ${res.latestVersion}，点右侧立即刷新`, `New ${res.latestVersion} ready — tap Reload`)
                        : t(lang, `当前已是最新版（${APP_VERSION}）✓`, `Up to date (${APP_VERSION}) ✓`)
                    );
                  }}
                  className="min-h-[34px] px-2.5 rounded-xl text-xs font-medium cursor-pointer disabled:opacity-55"
                  style={{ backgroundColor: 'var(--bg-card)', color: 'var(--ink-soft)', border: '1px solid var(--border-warm)' }}
                >
                  {checkingUpdate ? t(lang, '检查中…', 'Checking…') : t(lang, '查更新', 'Check')}
                </button>
                <button
                  type="button"
                  onClick={() => void reloadToLatestVersion()}
                  className="inline-flex items-center gap-1 min-h-[34px] px-3 rounded-xl text-xs font-semibold cursor-pointer"
                  style={{ backgroundColor: 'var(--sage-fill)', color: 'var(--on-sage)' }}
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>{t(lang, '刷新', 'Reload')}</span>
                </button>
              </div>
            </div>

            {!confirmForget ? (
              <button
                type="button"
                onClick={() => setConfirmForget(true)}
                className="w-full min-h-[42px] rounded-xl text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
                style={{ color: 'var(--ink-faint)' }}
              >
                <Trash2 className="w-3.5 h-3.5" />
                {t(lang, '从本设备移除这个角落记录', 'Forget this nook on this device')}
              </button>
            ) : (
              <div
                className="rounded-2xl p-3 space-y-2.5"
                style={{ backgroundColor: 'var(--terracotta-soft)', border: '1px solid var(--terracotta)' }}
              >
                <p className="text-xs leading-relaxed" style={{ color: 'var(--ink)' }}>
                  {t(
                    lang,
                    '这会清除本设备上的座位凭证和列表记录（保留云端备份和房间，之后可凭个人座位码回来）。确认移除吗？',
                    'This clears your local seat and list entry on this device (the room itself remains intact). Remove?'
                  )}
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmForget(false)}
                    className="flex-1 min-h-[40px] rounded-xl text-xs font-semibold cursor-pointer"
                    style={{ backgroundColor: 'var(--bg-card)', color: 'var(--ink-soft)' }}
                  >
                    {t(lang, '先留着', 'Cancel')}
                  </button>
                  <button
                    type="button"
                    onClick={onForgetRoom}
                    className="flex-1 min-h-[40px] rounded-xl text-xs font-semibold cursor-pointer"
                    style={{ backgroundColor: 'var(--terracotta-fill)', color: 'var(--on-terracotta)' }}
                  >
                    {t(lang, '确认移除', 'Yes, forget')}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Room Relationship Vibe Switcher (e.g. Graduate from Icebreaker -> Study / Besties / Couple!) */}
          <div className="rounded-2xl p-3.5 space-y-2.5" style={{ backgroundColor: 'var(--bg-muted)' }}>
            <div>
              <div className="text-xs font-semibold">
                {t(lang, '角落相处氛围（随时可升级切换）', 'Nook Relationship Vibe')}
              </div>
              <p className="text-[11px] mt-0.5" style={{ color: 'var(--ink-soft)' }}>
                {t(
                  lang,
                  '不同氛围会切换专属的指尖微碰和默契推荐题包，初见破冰熟了后可随时升级',
                  'Tailors gentle nudges & recommended quizzes — upgrade anytime as you get closer'
                )}
              </p>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
              {VIBES.map((v) => {
                const active = snapshot.vibe === v.id;
                return (
                  <button
                    key={v.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      if (!active) onUpdateSettings({ vibe: v.id });
                    }}
                    className="min-h-[38px] px-2.5 py-1.5 rounded-xl text-xs font-semibold cursor-pointer transition-all"
                    style={{
                      backgroundColor: active ? 'var(--sage-fill)' : 'var(--bg-card)',
                      color: active ? 'var(--on-sage)' : 'var(--ink)',
                      border: `1px solid ${active ? 'var(--sage-fill)' : 'var(--border-warm)'}`,
                    }}
                  >
                    {t(lang, v.zh, v.en)}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Invite Link Card */}
          <div className="rounded-2xl p-3.5 space-y-2.5" style={{ backgroundColor: 'var(--bg-muted)' }}>
            <div className="text-xs font-semibold">{t(lang, '邀请另一位（免下载 3 秒进入）', 'Invite your +1 (3s browser join)')}</div>
            <div className="text-xs font-mono truncate px-3 py-2 rounded-xl" style={{ backgroundColor: 'var(--bg-card)' }}>
              {roomUrl}
            </div>
            <button
              type="button"
              onClick={handleCopyInvite}
              className="w-full min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl text-xs font-semibold cursor-pointer"
              style={{ backgroundColor: 'var(--sage-fill)', color: 'var(--on-sage)' }}
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copied
                ? t(lang, '已复制温暖邀请文案 ✓', 'Warm invite copied ✓')
                : t(lang, '一键复制邀请文案（支持任意聊天软件）', 'Copy warm invite message')}
            </button>
            {onOpenInviteModal && (
              <button
                type="button"
                onClick={onOpenInviteModal}
                className="w-full min-h-[40px] inline-flex items-center justify-center gap-1.5 rounded-xl text-xs font-semibold cursor-pointer"
                style={{
                  backgroundColor: 'var(--bg-card)',
                  color: 'var(--terracotta)',
                  border: '1px solid var(--border-warm)',
                }}
              >
                {t(lang, '换语气文案 / 生成二维码邀请函 →', 'Custom tones & QR invite card →')}
              </button>
            )}
            {inviteManualCopy && (
              <div className="space-y-1 pt-1">
                <p className="text-[11px]" style={{ color: 'var(--ink-soft)' }}>
                  {t(lang, '当前浏览器不支持自动复制，请长按或全选下方文案：', 'Select and copy the invite message below:')}
                </p>
                <textarea
                  readOnly
                  rows={3}
                  value={inviteText}
                  onFocus={(e) => e.currentTarget.select()}
                  aria-label={t(lang, '邀请文案', 'Invite message')}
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

          {partner && (
            <PartnerRejoinInviteCard
              lang={lang}
              snapshot={snapshot}
              selfId={selfId}
              onSnapshotUpdated={onSnapshotUpdated}
            />
          )}

          {/* Icebreaker -> Long-Term Nook Promotion */}
          {snapshot.vibe === 'icebreaker' && (
            <div
              className="rounded-2xl p-3.5 space-y-2"
              style={{ backgroundColor: 'var(--sage-soft)', border: '1px solid var(--border-warm)' }}
            >
              <div className="text-xs font-semibold" style={{ color: 'var(--sage)' }}>
                {t(lang, '聊得投缘？转为长期角落', 'Clicking well? Keep this nook long-term')}
              </div>
              <p className="text-xs leading-relaxed" style={{ color: 'var(--ink-soft)' }}>
                {t(
                  lang,
                  '转为普通两人角落后，不再显示破冰引导，随时可一起听雨、画画、攒窗台记忆。',
                  'Switch out of icebreaker mode to unlock the calm everyday windowsill and shared timeline.'
                )}
              </p>
              <button
                type="button"
                onClick={() => onUpdateSettings({ vibe: 'justus' })}
                className="w-full min-h-[42px] rounded-xl text-xs font-semibold cursor-pointer"
                style={{ backgroundColor: 'var(--sage-fill)', color: 'var(--on-sage)' }}
              >
                {t(lang, '转为长期安静角落', 'Switch to a long-term nook')}
              </button>
            </div>
          )}

          {/* Privacy & Room Lock */}
          <div className="space-y-3 pt-2" style={{ borderTop: '1px solid var(--border-warm)' }}>
            <div className="text-xs font-semibold flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5" style={{ color: 'var(--sage)' }} />
              {t(lang, '隐私与访问保护', 'Privacy & Protection')}
            </div>

            <button
              type="button"
              onClick={() => onUpdateSettings({ locked: !snapshot.locked })}
              className="w-full flex items-center justify-between gap-2 p-3 min-h-[54px] rounded-2xl text-left cursor-pointer"
              style={{ backgroundColor: 'var(--bg-muted)' }}
            >
              <div className="flex items-center gap-2.5">
                {snapshot.locked ? (
                  <Lock className="w-4 h-4 shrink-0" style={{ color: 'var(--terracotta)' }} />
                ) : (
                  <Unlock className="w-4 h-4 shrink-0" style={{ color: 'var(--sage)' }} />
                )}
                <div>
                  <div className="text-xs font-semibold">
                    {snapshot.locked
                      ? t(lang, '角落已锁定（仅现有成员可进）', 'Nook is locked (members only)')
                      : t(lang, '满 2 人后锁定角落', 'Lock nook to current members')}
                  </div>
                  <div className="text-[11px]" style={{ color: 'var(--ink-soft)' }}>
                    {t(lang, '开启后即使链接转发也不会有陌生人闯入', 'Blocks any new visitor even with the URL')}
                  </div>
                </div>
              </div>
              <span
                className="text-xs font-semibold px-2.5 py-1 rounded-full shrink-0"
                style={{
                  backgroundColor: snapshot.locked ? 'var(--terracotta-fill)' : 'var(--bg-card)',
                  color: snapshot.locked ? 'var(--on-terracotta)' : 'var(--ink-soft)',
                }}
              >
                {snapshot.locked ? t(lang, '已开启', 'ON') : t(lang, '未开启', 'OFF')}
              </span>
            </button>

            <div className="space-y-1.5">
              <div className="text-[11px]" style={{ color: 'var(--ink-soft)' }}>
                {t(
                  lang,
                  '进房门锁（仅用于防外人误进，设置后需告诉对方；与你自己的防丢账号无关）',
                  'Room entry lock (share this with your partner to join — separate from your personal backup account)'
                )}
              </div>
              <label htmlFor={passId} className="sr-only">
                {t(lang, '4 位数字口令', '4-digit passcode')}
              </label>
              <div className="flex gap-2">
                <input
                  id={passId}
                  type="text"
                  inputMode="numeric"
                  maxLength={4}
                  value={passcodeInput}
                  onChange={(e) => {
                    setPasscodeInput(e.target.value.replace(/\D/g, '').slice(0, 4));
                    if (passcodeFeedback) setPasscodeFeedback(null);
                  }}
                  placeholder={
                    snapshot.hasPasscode
                      ? t(lang, '输入新 4 位口令，留空点清除', 'New 4-digit code (blank clears)')
                      : t(lang, '可选：设置 4 位数字入房口令', 'Optional: set 4-digit passcode')
                  }
                  className="flex-1 min-w-0 min-h-[44px] px-3.5 rounded-xl text-base sm:text-sm"
                  style={{
                    backgroundColor: 'var(--bg-muted)',
                    color: 'var(--ink)',
                    border: '1px solid var(--border-warm)',
                  }}
                />
                <button
                  type="button"
                  onClick={handleSavePasscode}
                  className="min-h-[44px] px-4 rounded-xl text-xs font-semibold cursor-pointer shrink-0"
                  style={{ backgroundColor: 'var(--bg-muted)', color: 'var(--ink)', border: '1px solid var(--border-warm)' }}
                >
                  {passcodeInput ? t(lang, '设置', 'Set') : snapshot.hasPasscode ? t(lang, '清除', 'Clear') : t(lang, '保存', 'Save')}
                </button>
              </div>
              {passcodeFeedback && (
                <p
                  role="status"
                  className="text-xs px-1"
                  style={{ color: passcodeFeedback.type === 'ok' ? 'var(--sage)' : 'var(--terracotta)' }}
                >
                  {passcodeFeedback.text}
                </p>
              )}
            </div>

            {partner && !snapshot.canReleaseSeat && (
              <p className="text-xs leading-relaxed" style={{ color: 'var(--ink-soft)' }}>
                {t(lang, '为了保护共同记忆，这里的座位已保留给你们两人。想邀请其他朋友，请另开角落。', 'These seats belong to the two of you. Start a separate nook for someone else.')}
              </p>
            )}
            {/* Self-Rescue: Prominently shown only for duplicate seats; discretely collapsed for normal 2-person rooms */}
            {onReleasePartnerSeat && partner && snapshot.canReleaseSeat && (
              hasDuplicatePartnerName || showReleasePanel ? (
                <div
                  className="rounded-2xl p-3.5 space-y-2"
                  style={{
                    backgroundColor: hasDuplicatePartnerName ? 'var(--terracotta-soft)' : 'var(--bg-muted)',
                    border: `1px solid ${hasDuplicatePartnerName ? 'var(--terracotta)' : 'var(--border-warm)'}`,
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-xs font-semibold" style={{ color: hasDuplicatePartnerName ? 'var(--terracotta)' : 'var(--ink)' }}>
                      {hasDuplicatePartnerName
                        ? t(lang, `检测到重复座位（两个「${partner.nickname}」）`, `Duplicate seat detected (two “${partner.nickname}”)`)
                        : t(lang, '换设备误占了第 2 个座位？原地释放空位', 'Accidentally occupied Seat 2? Free it safely')}
                    </div>
                    {!hasDuplicatePartnerName && (
                      <button
                        type="button"
                        onClick={() => {
                          setShowReleasePanel(false);
                          setConfirmReleaseSeat(false);
                        }}
                        className="text-[11px] cursor-pointer"
                        style={{ color: 'var(--ink-faint)' }}
                      >
                        {t(lang, '收起', 'Close')}
                      </button>
                    )}
                  </div>
                  <p className="text-[11px] leading-relaxed" style={{ color: 'var(--ink-soft)' }}>
                    {t(
                      lang,
                      '仅限还没有互动过的角落。请确认这是你自己误占的座位，释放后原凭据会失效。',
                      'Only before any interaction. Release only your own duplicate seat. Its key will stop working.'
                    )}
                  </p>
                  {!confirmReleaseSeat ? (
                    <button
                      type="button"
                      disabled={partner.online}
                      onClick={() => setConfirmReleaseSeat(true)}
                      className="w-full min-h-[40px] rounded-xl text-xs font-semibold cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                      style={{
                        backgroundColor: 'var(--bg-card)',
                        color: hasDuplicatePartnerName ? 'var(--terracotta)' : 'var(--ink)',
                        border: '1px solid var(--border-warm)',
                      }}
                    >
                      {partner.online
                        ? t(lang, `「${partner.nickname}」此刻在线，无法释放`, `${partner.nickname} is online right now`)
                        : t(lang, `释放「${partner.nickname}」的座位（保留全部记录）`, `Release ${partner.nickname}’s seat (keep history)`)}
                    </button>
                  ) : (
                    <div className="flex gap-2 pt-0.5">
                      <button
                        type="button"
                        onClick={() => setConfirmReleaseSeat(false)}
                        className="flex-1 min-h-[38px] rounded-xl text-xs font-semibold cursor-pointer"
                        style={{ backgroundColor: 'var(--bg-card)', color: 'var(--ink-soft)' }}
                      >
                        {t(lang, '取消', 'Cancel')}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onReleasePartnerSeat();
                          setConfirmReleaseSeat(false);
                          setReleasedNotice(true);
                          window.setTimeout(() => setReleasedNotice(false), 3200);
                        }}
                        className="flex-1 min-h-[38px] rounded-xl text-xs font-semibold cursor-pointer"
                        style={{ backgroundColor: 'var(--terracotta-fill)', color: 'var(--on-terracotta)' }}
                      >
                        {t(lang, '确认释放空位', 'Yes, release seat')}
                      </button>
                    </div>
                  )}
                  {releasedNotice && (
                    <p role="status" className="text-[11px] font-medium" style={{ color: 'var(--sage)' }}>
                      {t(lang, '正在确认，座位空出后即可重新邀请。', 'Checking availability. Invite again when the seat is empty.')}
                    </p>
                  )}
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowReleasePanel(true)}
                  className="w-full min-h-[38px] rounded-xl text-xs font-medium cursor-pointer"
                  style={{ color: 'var(--ink-faint)' }}
                >
                  {t(lang, '换设备误占了第 2 个座位？点此原地释放空位 ⌄', 'Accidentally filled Seat 2 on another device? Release it ⌄')}
                </button>
              )
            )}

            {/* Gentle Encounter Closure (Non-punitive exit for icebreakers & any nook) */}
            {onCloseRoom && (
              <div className="pt-2 space-y-2" style={{ borderTop: '1px solid var(--border-warm)' }}>
                {!confirmCloseRoom ? (
                  <button
                    type="button"
                    onClick={() => setConfirmCloseRoom(true)}
                    className="w-full min-h-[42px] rounded-xl text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    style={{
                      backgroundColor: 'var(--bg-muted)',
                      color: 'var(--ink-soft)',
                    }}
                  >
                    <Lock className="w-3.5 h-3.5" />
                    {t(lang, '和平结束本次相遇（关闭此角落）', 'End encounter gently (close nook)')}
                  </button>
                ) : (
                  <div
                    className="rounded-2xl p-3 space-y-2.5"
                    style={{ backgroundColor: 'var(--bg-muted)', border: '1px solid var(--border-warm)' }}
                  >
                    <p className="text-xs leading-relaxed" style={{ color: 'var(--ink)' }}>
                      {t(
                        lang,
                        '关闭后，这个角落将不再接受新的消息、画作或互动，对方再次打开时会看到温和的结束提示。你的本机记录会立即清除，房间数据将在 7 天后自动彻底清理。',
                        'Once closed, no new notes or interactions can be sent and the other person will see a gentle goodbye notice. Your local records are cleared now and room data is wiped after 7 days.'
                      )}
                    </p>
                    {closeFailed && (
                      <p role="alert" className="text-sm" style={{ color: 'var(--terracotta)' }}>
                        {t(lang, '还没确认角落是否关闭。本机座位已保留，请检查网络后重试。',
                          'Closure could not be confirmed. Your seat is saved here. Check your connection and retry.')}
                      </p>
                    )}
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={closingRoom}
                        onClick={() => { setCloseFailed(false); setConfirmCloseRoom(false); }}
                        className="flex-1 min-h-[40px] rounded-xl text-xs font-semibold cursor-pointer"
                        style={{ backgroundColor: 'var(--bg-card)', color: 'var(--ink-soft)' }}
                      >
                        {t(lang, '再留一会儿', 'Keep open')}
                      </button>
                      <button
                        type="button"
                        disabled={closingRoom}
                        onClick={async () => {
                          setClosingRoom(true);
                          setCloseFailed(false);
                          try {
                            await onCloseRoom();
                          } catch {
                            setCloseFailed(true);
                          } finally {
                            setClosingRoom(false);
                          }
                        }}
                        className="flex-1 min-h-[40px] rounded-xl text-xs font-semibold cursor-pointer disabled:opacity-50"
                        style={{ backgroundColor: 'var(--terracotta-fill)', color: 'var(--on-terracotta)' }}
                      >
                        {closingRoom
                          ? t(lang, '正在关闭…', 'Closing…')
                          : closeFailed ? t(lang, '重试关闭', 'Retry closing') : t(lang, '确认结束并关闭', 'Close this nook')}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Safe Stranger Guardrail: Report & Leave */}
            <div className="pt-2" style={{ borderTop: '1px solid var(--border-warm)' }}>
              {!confirmReport ? (
                <button
                  type="button"
                  onClick={() => setConfirmReport(true)}
                  className="w-full min-h-[42px] rounded-xl text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  style={{ color: 'var(--ink-faint)' }}
                >
                  <Flag className="w-3.5 h-3.5" />
                  {t(lang, '遇到骚扰或不当内容？举报并离开', 'Uncomfortable? Report & leave gently')}
                </button>
              ) : (
                <div
                  className="rounded-2xl p-3 space-y-2.5"
                  style={{ backgroundColor: 'var(--terracotta-soft)', border: '1px solid var(--terracotta)' }}
                >
                  <p className="text-xs leading-relaxed" style={{ color: 'var(--ink)' }}>
                    {t(
                      lang,
                      '确认向管理员举报这个角落并立刻离开吗？举报内容只包含房号。清除本机记录后，可在首页查看是否送达。',
                      'Report the room ID and leave now? Local records will be cleared. Check delivery on Home.'
                    )}
                  </p>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmReport(false)}
                      className="flex-1 min-h-[40px] rounded-xl text-xs font-semibold cursor-pointer"
                      style={{ backgroundColor: 'var(--bg-card)', color: 'var(--ink-soft)' }}
                    >
                      {t(lang, '取消', 'Cancel')}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        void reportRoom(snapshot.roomId, lang);
                        onForgetRoom();
                      }}
                      className="flex-1 min-h-[40px] rounded-xl text-xs font-semibold cursor-pointer disabled:opacity-50"
                      style={{ backgroundColor: 'var(--terracotta-fill)', color: 'var(--on-terracotta)' }}
                    >
                      {t(lang, '确认举报并离开', 'Report & leave')}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {showFeedback && (
        <FeedbackModal lang={lang} page="room" onClose={() => setShowFeedback(false)} />
      )}

      {showChangelog && (
        <Suspense fallback={<ModalLoadingFallback />}>
          <ChangelogModal lang={lang} onClose={() => setShowChangelog(false)} />
        </Suspense>
      )}
    </ModalDialog>
  );
}

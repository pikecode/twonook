import { lazy, Suspense, useEffect, useId, useMemo, useRef, useState } from 'react';
import { AVATARS, t, VIBES } from '@shared/i18n';
import type { AvatarId, Lang, RoomMetaResponse } from '@shared/protocol';
import { createMemberId, loadGlobalProfile, loadRoomProfile } from '@web/lib/storage';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Cloud,
  Dices,
  Globe,
  KeyRound,
  Lock,
  Moon,
  Pencil,
  ShieldCheck,
  Sun,
  UserCheck,
} from 'lucide-react';
import { AvatarIcon } from './AvatarIcon';
import { LandingWindowsillHero } from './LandingWindowsillHero';

const NookVaultModal = lazy(() =>
  import('./NookVaultModal').then((m) => ({ default: m.NookVaultModal }))
);

interface JoinRoomViewProps {
  roomId: string;
  lang: Lang;
  isDark: boolean;
  initialError?: string | null;
  initialShowReclaim?: boolean;
  onToggleLang: () => void;
  onToggleTheme: () => void;
  onBackHome: () => void;
  onConfirmJoin: (identity: {
    memberId: string;
    nickname: string;
    avatar: AvatarId;
    passcode?: string;
    reclaim?: boolean;
    allowDuplicateName?: boolean;
  }) => void;
}

const RANDOM_ALIASES_ZH: { name: string; avatar: AvatarId }[] = [
  { name: '晚风橘猫', avatar: 'cat' },
  { name: '半糖小兔', avatar: 'rabbit' },
  { name: '路过的拿铁', avatar: 'teacup' },
  { name: '云朵吐司', avatar: 'cloud' },
  { name: '窗边小熊', avatar: 'bear' },
  { name: '星光碎碎冰', avatar: 'star' },
  { name: '热茶微风', avatar: 'teacup' },
  { name: '发呆小云', avatar: 'cloud' },
];

const RANDOM_ALIASES_EN: { name: string; avatar: AvatarId }[] = [
  { name: 'Cozy Cat', avatar: 'cat' },
  { name: 'Oolong Bunny', avatar: 'rabbit' },
  { name: 'Latte Bear', avatar: 'bear' },
  { name: 'Cloud Drift', avatar: 'cloud' },
  { name: 'Starry Tea', avatar: 'star' },
  { name: 'Warm Mug', avatar: 'teacup' },
];

export function JoinRoomView({
  roomId,
  lang,
  isDark,
  initialError,
  initialShowReclaim = false,
  onToggleLang,
  onToggleTheme,
  onBackHome,
  onConfirmJoin,
}: JoinRoomViewProps) {
  const saved = useMemo(() => loadGlobalProfile(), []);
  const [meta, setMeta] = useState<RoomMetaResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [nickname, setNickname] = useState(saved?.nickname ?? '');
  const [avatar, setAvatar] = useState<AvatarId>(saved?.avatar ?? 'rabbit');
  const [showAvatarPicker, setShowAvatarPicker] = useState(false);
  const [passcode, setPasscode] = useState('');
  const [formError, setFormError] = useState<string | null>(initialError ?? null);
  const [duplicateHostGuard, setDuplicateHostGuard] = useState(false);

  // Strict Verified Seat Reclaim State (4-digit personal seat code OR Cloud Nook Book)
  const [showReclaim, setShowReclaim] = useState(initialShowReclaim);
  const [seatCodeInput, setSeatCodeInput] = useState('');
  const [reclaimPasscode, setReclaimPasscode] = useState('');
  const [reclaiming, setReclaiming] = useState(false);
  const [reclaimError, setReclaimError] = useState<string | null>(null);
  const [showVaultModal, setShowVaultModal] = useState(false);

  const nicknameInputRef = useRef<HTMLInputElement | null>(null);
  const nicknameId = useId();
  const passcodeId = useId();
  const reclaimPassId = useId();
  const seatCodeId = useId();

  useEffect(() => {
    setFormError(initialError ?? null);
  }, [initialError]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    const win = window as unknown as {
      __TWONOOK_PRELOAD__?: {
        kind: 'meta' | 'join';
        roomId: string;
        promise: Promise<Response>;
      };
    };
    let reqPromise: Promise<Response>;
    if (
      win.__TWONOOK_PRELOAD__?.kind === 'meta' &&
      win.__TWONOOK_PRELOAD__.roomId === roomId.toLowerCase()
    ) {
      reqPromise = win.__TWONOOK_PRELOAD__.promise;
      delete win.__TWONOOK_PRELOAD__;
    } else {
      reqPromise = fetch(`/api/rooms/${encodeURIComponent(roomId)}`);
    }
    reqPromise
      .then((r) => r.json() as Promise<RoomMetaResponse>)
      .then((data) => {
        if (!active) return;
        setMeta(data);
        setLoading(false);
        // Prevent a host opening their own 1-person invite link on another browser
        // from accidentally pre-filling their own nickname and occupying Seat 2!
        if (
          data.exists &&
          (data.memberCount ?? 0) === 1 &&
          data.memberNames?.[0] &&
          saved?.nickname &&
          saved.nickname.trim().toLowerCase() === data.memberNames[0].trim().toLowerCase()
        ) {
          setNickname('');
          setDuplicateHostGuard(true);
        }
      })
      .catch(() => {
        if (active) {
          setMeta({ exists: false, roomId });
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [roomId, saved?.nickname]);

  const hostName = meta?.memberNames?.[0] ?? '';

  const submitNewJoin = (allowDuplicateName = false) => {
    const clean = nickname.trim();
    if (!clean) {
      setFormError(t(lang, '请先填一个属于你的昵称', 'Please enter your own nickname'));
      return;
    }
    if (meta?.hasPasscode && !/^\d{4}$/.test(passcode.trim())) {
      setFormError(t(lang, '请输入 4 位数字口令', 'Please enter the 4-digit passcode'));
      return;
    }

    // Guard: On a 1-person room, intercept identical nickname as host to prevent self-occupying Seat 2
    if (
      !allowDuplicateName &&
      (meta?.memberCount ?? 0) === 1 &&
      hostName &&
      clean.toLowerCase() === hostName.trim().toLowerCase()
    ) {
      setDuplicateHostGuard(true);
      setFormError(null);
      return;
    }

    // Always generate a fresh per-room memberId so identities never bleed across rooms
    onConfirmJoin({
      memberId: createMemberId(),
      nickname: clean,
      avatar,
      passcode: passcode.trim() || undefined,
      allowDuplicateName,
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    submitNewJoin(false);
  };

  const handleReclaimSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCode = seatCodeInput.trim();
    if (!/^\d{4}$/.test(cleanCode)) {
      setReclaimError(t(lang, '请输入你的 4 位个人座位码', 'Enter your 4-digit personal seat code'));
      return;
    }
    if (meta?.hasPasscode && !/^\d{4}$/.test(reclaimPasscode.trim())) {
      setReclaimError(t(lang, '请输入 4 位角落口令进行验证', 'Enter the 4-digit room passcode to verify'));
      return;
    }

    setReclaiming(true);
    setReclaimError(null);
    try {
      const res = await fetch(`/api/rooms/${encodeURIComponent(roomId)}/reclaim`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          seatCode: cleanCode,
          passcode: reclaimPasscode.trim() || undefined,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        memberId?: string;
        nickname?: string;
        avatar?: AvatarId;
        code?: string;
      };
      if (!res.ok || !data.ok || !data.memberId || !data.nickname) {
        setReclaimError(
          data.code === 'PASSCODE_INVALID'
            ? t(lang, '4 位角落口令不正确，请再确认一下', 'Incorrect 4-digit room passcode')
            : data.code === 'RATE_LIMITED'
            ? t(
                lang,
                '连续输错次数较多，为防陌生人猜测已锁定 15 分钟（可用下方「云端角落簿」或原浏览器专属回归链接立即进入）',
                'Too many failed attempts — locked for 15 minutes (use Cloud Nook Book or your personal return link)'
              )
            : data.code === 'SEAT_CODE_INVALID'
            ? t(
                lang,
                '4 位个人座位码不匹配（可在原浏览器「右上角设置 → 我的座位码」查看）',
                'Personal 4-digit seat code did not match (check Settings → My seat code in your original browser)'
              )
            : t(lang, '验证未通过，请确认座位码后重试', 'Verification failed — please check your seat code')
        );
        return;
      }
      onConfirmJoin({
        memberId: data.memberId,
        nickname: data.nickname,
        avatar: data.avatar ?? 'cat',
        passcode: reclaimPasscode.trim() || undefined,
        reclaim: true,
      });
    } catch {
      setReclaimError(t(lang, '网络有点慢，请稍后再试', 'Network error — please try again'));
    } finally {
      setReclaiming(false);
    }
  };

  const handleVaultSynced = () => {
    const restored = loadRoomProfile(roomId);
    if (restored?.memberId && restored?.nickname) {
      setShowVaultModal(false);
      onConfirmJoin({
        memberId: restored.memberId,
        nickname: restored.nickname,
        avatar: restored.avatar,
        reclaim: true,
      });
    } else {
      setShowVaultModal(false);
      setReclaimError(
        t(
          lang,
          '你的云端角落簿已恢复，但该角落未包含在备份记录中——请输入本房间的 4 位个人座位码或从原浏览器打开专属回归链接。',
          'Cloud Nook Book restored, but this specific room wasn’t in it yet — use your 4-digit seat code or personal return link.'
        )
      );
    }
  };

  const vibeMeta = meta?.vibe ? VIBES.find((v) => v.id === meta.vibe) : null;
  const currentAvatarLabel = AVATARS.find((a) => a.id === avatar);
  const hostWaiting = Boolean(meta?.exists && (meta.onlineCount ?? 0) >= 1 && hostName);

  const renderVerifiedReclaimForm = () => (
    <div
      className="rounded-2xl p-4 space-y-3.5 text-left"
      style={{
        backgroundColor: 'var(--bg-muted)',
        border: '1px solid var(--border-warm)',
      }}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold flex items-center gap-1.5">
          <ShieldCheck className="w-3.5 h-3.5" style={{ color: 'var(--sage)' }} />
          {t(lang, '验证本人身份回到原座位', 'Verify identity to return')}
        </span>
        <button
          type="button"
          onClick={() => {
            setShowReclaim(false);
            setReclaimError(null);
          }}
          className="text-[11px] font-medium cursor-pointer"
          style={{ color: 'var(--ink-soft)' }}
        >
          {t(lang, '收起', 'Close')}
        </button>
      </div>

      {/* Method 1 (Primary & Most Memorable): Cloud Nook Book (Name + PIN or 8-Char Code) */}
      <div className="space-y-2">
        <div className="text-xs font-semibold" style={{ color: 'var(--ink)' }}>
          {t(lang, '方式 1：用云端角落簿恢复（推荐）', 'Option 1: Cloud Nook Book (Recommended)')}
        </div>
        <button
          type="button"
          onClick={() => setShowVaultModal(true)}
          className="w-full min-h-[44px] px-3.5 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
          style={{
            backgroundColor: 'var(--sage-fill)',
            color: 'var(--on-sage)',
          }}
        >
          <Cloud className="w-4 h-4" />
          {t(lang, '输入专属名 + 密码一键找回', 'Restore with Name + PIN')}
        </button>
      </div>

      {/* Method 2: Personal 4-Digit Room Seat Key */}
      <form onSubmit={handleReclaimSubmit} className="pt-3 space-y-2.5" style={{ borderTop: '1px solid var(--border-warm)' }}>
        <div className="space-y-1.5">
          <label htmlFor={seatCodeId} className="text-xs font-semibold block" style={{ color: 'var(--ink-soft)' }}>
            {t(lang, '方式 2：输入本房 4 位个人钥匙', 'Option 2: 4-digit personal room key')}
          </label>
          <input
            id={seatCodeId}
            type="text"
            inputMode="numeric"
            maxLength={4}
            value={seatCodeInput}
            onChange={(e) => {
              setSeatCodeInput(e.target.value.replace(/\D/g, '').slice(0, 4));
              if (reclaimError) setReclaimError(null);
            }}
            placeholder={t(lang, '输入 4 位数字（如 4829）', 'Enter 4 digits (e.g. 4829)')}
            className={`w-full min-h-[44px] px-3.5 rounded-xl text-base sm:text-sm text-center ${
              seatCodeInput ? 'font-mono tracking-[0.35em]' : ''
            }`}
            style={{
              backgroundColor: 'var(--bg-card)',
              color: 'var(--ink)',
              border: '1px solid var(--border-warm)',
            }}
          />
          <p className="text-[11px] leading-relaxed" style={{ color: 'var(--ink-faint)' }}>
            {t(
              lang,
              '原浏览器「右上角设置 → 我的个人钥匙」可查看；连错 5 次将自动锁定防猜测。',
              'Shown under Settings → My room key in your original browser. Rate-limited after 5 fails.'
            )}
          </p>
        </div>

        {meta?.hasPasscode && (
          <div className="space-y-1.5">
            <label
              htmlFor={reclaimPassId}
              className="text-xs font-semibold flex items-center gap-1.5"
              style={{ color: 'var(--ink-soft)' }}
            >
              <KeyRound className="w-3.5 h-3.5" />
              {t(lang, '同时输入 4 位角落口令', 'Plus 4-digit room passcode')}
            </label>
            <input
              id={reclaimPassId}
              type="text"
              inputMode="numeric"
              maxLength={4}
              value={reclaimPasscode}
              onChange={(e) => {
                setReclaimPasscode(e.target.value.replace(/\D/g, '').slice(0, 4));
                if (reclaimError) setReclaimError(null);
              }}
              placeholder={t(lang, '输入 4 位角落口令', '4-digit room passcode')}
              className={`w-full min-h-[44px] px-3.5 rounded-xl text-base sm:text-sm ${
                reclaimPasscode ? 'font-mono tracking-widest' : ''
              }`}
              style={{
                backgroundColor: 'var(--bg-card)',
                color: 'var(--ink)',
                border: '1px solid var(--border-warm)',
              }}
            />
          </div>
        )}

        {reclaimError && (
          <p role="alert" className="text-xs leading-relaxed" style={{ color: 'var(--terracotta)' }}>
            {reclaimError}
          </p>
        )}

        <button
          type="submit"
          disabled={reclaiming || seatCodeInput.trim().length !== 4}
          className="w-full min-h-[42px] rounded-xl text-xs font-semibold cursor-pointer disabled:opacity-45"
          style={{ backgroundColor: 'var(--terracotta-fill)', color: 'var(--on-terracotta)' }}
        >
          {reclaiming
            ? t(lang, '正在验证钥匙…', 'Verifying key...')
            : t(lang, '凭 4 位个人钥匙回到座位', 'Reclaim seat with key')}
        </button>
      </form>
    </div>
  );

  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-4 py-6">
      <div className="w-full max-w-md space-y-3.5">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={onBackHome}
            className="inline-flex items-center gap-1.5 min-h-[40px] px-2 text-xs font-medium cursor-pointer"
            style={{ color: 'var(--ink-soft)' }}
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            {t(lang, '返回 TwoNook 首页', 'Back to TwoNook')}
          </button>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onToggleLang}
              className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 rounded-full text-xs font-medium cursor-pointer"
              style={{
                backgroundColor: 'var(--bg-card)',
                border: '1px solid var(--border-warm)',
                color: 'var(--ink-soft)',
              }}
            >
              <Globe className="w-3.5 h-3.5" />
              {lang === 'zh' ? 'EN' : '中文'}
            </button>
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={t(lang, '切换昼夜氛围', 'Toggle day and night theme')}
              className="w-10 h-10 rounded-full flex items-center justify-center cursor-pointer"
              style={{
                backgroundColor: 'var(--bg-card)',
                border: '1px solid var(--border-warm)',
                color: 'var(--ink-soft)',
              }}
            >
              {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </div>

        <div className="nook-stage rounded-[24px] p-5 sm:p-7 space-y-5">
          {loading ? (
            <div className="py-10 text-center text-sm" style={{ color: 'var(--ink-soft)' }}>
              {t(lang, '正在推开窗台的门…', 'Opening the nook door...')}
            </div>
          ) : !meta?.exists ? (
            <div className="py-6 text-center space-y-4">
              <h2 className="font-serif-editorial text-2xl font-semibold">
                {t(lang, '没有找到这个角落', 'Nook not found')}
              </h2>
              <p className="text-xs leading-relaxed" style={{ color: 'var(--ink-soft)' }}>
                {t(
                  lang,
                  `房号 ${roomId} 似乎不存在，你可以直接留一个新的两人角落。`,
                  `Room "${roomId}" doesn’t exist yet. You can create a fresh nook in 3 seconds.`
                )}
              </p>
              <button
                type="button"
                onClick={onBackHome}
                className="min-h-[44px] px-6 rounded-full text-sm font-semibold cursor-pointer"
                style={{ backgroundColor: 'var(--sage-fill)', color: 'var(--on-sage)' }}
              >
                {t(lang, '去留一个新角落', 'Create a new nook')}
              </button>
            </div>
          ) : meta.locked || (meta.memberCount ?? 0) >= 2 ? (
            <div className="py-4 text-center space-y-4">
              <div
                className="w-12 h-12 rounded-2xl mx-auto flex items-center justify-center"
                style={{ backgroundColor: 'var(--terracotta-soft)', color: 'var(--terracotta)' }}
              >
                <Lock className="w-5 h-5" />
              </div>
              <h2 className="font-serif-editorial text-2xl font-semibold text-balance">
                {meta.locked
                  ? t(lang, '这扇两人窗台已锁定', 'This nook is locked')
                  : t(lang, '这扇两人窗台已坐满', 'This nook is full')}
              </h2>
              <p className="text-xs leading-relaxed" style={{ color: 'var(--ink-soft)' }}>
                {t(
                  lang,
                  '仅限里面的两位成员进入。如果你本来就在里面（换了手机或清了缓存），点下方验证即可回到原座位。',
                  'Private to its two members. If you already belong here, verify below to return to your seat.'
                )}
              </p>

              <div className="pt-1">
                {!showReclaim ? (
                  <button
                    type="button"
                    onClick={() => setShowReclaim(true)}
                    className="w-full min-h-[44px] px-4 rounded-2xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    style={{
                      backgroundColor: 'var(--bg-muted)',
                      color: 'var(--ink)',
                      border: '1px solid var(--border-warm)',
                    }}
                  >
                    <UserCheck className="w-4 h-4" style={{ color: 'var(--sage)' }} />
                    {t(lang, '我是房间里的成员，验证找回座位', 'I’m a member — verify & reclaim seat')}
                  </button>
                ) : (
                  renderVerifiedReclaimForm()
                )}
              </div>

              <button
                type="button"
                onClick={onBackHome}
                className="w-full min-h-[46px] px-6 rounded-2xl text-sm font-semibold cursor-pointer"
                style={{ backgroundColor: 'var(--sage-fill)', color: 'var(--on-sage)' }}
              >
                {t(lang, '留一个属于我们的新角落', 'Create your own nook')}
              </button>
            </div>
          ) : showReclaim ? (
            <div className="space-y-4">
              <div className="space-y-1">
                <h1 className="font-serif-editorial text-xl font-semibold">
                  {t(lang, `验证找回房主「${hostName}」的原座位`, `Verify host seat (${hostName})`)}
                </h1>
                <p className="text-xs leading-relaxed" style={{ color: 'var(--ink-soft)' }}>
                  {t(
                    lang,
                    '凭个人座位码或云端角落簿直接回到原座位，不会白白占掉留给朋友的第 2 个位置。',
                    'Verify with your personal code or Cloud Nook Book so Seat 2 stays open for your friend.'
                  )}
                </p>
              </div>
              {renderVerifiedReclaimForm()}
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <LandingWindowsillHero
                lang={lang}
                isDark={isDark}
                initialRain={Boolean(meta.soundscapeActive && meta.soundscapeTrack === 'rain')}
                compact
                frameless
                showRainToggle={false}
              />

              <div className="space-y-1.5">
                <div className="flex items-center gap-2 flex-wrap">
                  {vibeMeta && (
                    <span
                      className="inline-block text-xs font-semibold px-2.5 py-0.5 rounded-full"
                      style={{ backgroundColor: 'var(--sage-soft)', color: 'var(--sage)' }}
                    >
                      {t(lang, vibeMeta.zh, vibeMeta.en)}
                    </span>
                  )}
                  {hostWaiting && (
                    <span
                      className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-0.5 rounded-full"
                      style={{ backgroundColor: 'var(--terracotta-soft)', color: 'var(--terracotta)' }}
                    >
                      <span className="w-1.5 h-1.5 rounded-full bg-current" aria-hidden="true" />
                      {t(
                        lang,
                        `${hostName} 此刻正在窗台等你`,
                        `${hostName} is waiting by the window`
                      )}
                    </span>
                  )}
                </div>
                <h1 className="font-serif-editorial text-2xl font-semibold">
                  {meta.vibe === 'icebreaker'
                    ? hostName
                      ? t(lang, `${hostName} 邀你 30 秒破冰不尬聊`, `${hostName} invited you to a 30s icebreaker`)
                      : t(lang, '30 秒破冰小角落', '30s Icebreaker Nook')
                    : hostName
                    ? t(lang, `${hostName} 在角落里等你`, `${hostName} invited you in`)
                    : t(lang, '欢迎来到两人角落', 'Step into the nook')}
                </h1>
                {meta.activeChallenge === 'quiz' ? (
                  <div
                    className="rounded-xl px-3.5 py-2.5 text-xs font-semibold leading-relaxed"
                    style={{
                      backgroundColor: 'var(--terracotta-soft)',
                      color: 'var(--terracotta)',
                      border: '1px solid var(--terracotta)',
                    }}
                  >
                    {meta.vibe === 'icebreaker'
                      ? t(
                          lang,
                          `✨ ${hostName || '对方'} 已封存好 5 道破冰题，填个代号 20 秒就能当场揭晓合拍度与 TA 的选择！`,
                          `✨ ${hostName || 'They'} sealed 5 icebreaker picks — jump in with any alias to unlock your match score in 20s!`
                        )
                      : t(
                          lang,
                          `⚡ ${hostName || '对方'} 已答好 5 道默契题，填个昵称 20 秒马上解锁你们的合拍分！`,
                          `⚡ ${hostName || 'Your friend'} already sealed a 5-Q sync quiz — jump in to unlock your score in 20s!`
                        )}
                  </div>
                ) : meta.activeChallenge === 'pictionary' ? (
                  <div
                    className="rounded-xl px-3.5 py-2.5 text-xs font-semibold leading-relaxed"
                    style={{
                      backgroundColor: 'var(--sage-soft)',
                      color: 'var(--sage)',
                      border: '1px solid var(--sage)',
                    }}
                  >
                    {t(
                      lang,
                      `🎨 ${hostName || '对方'} 刚画了一幅灵魂画作，填昵称马上来猜 TA 画了啥！`,
                      `🎨 ${hostName || 'Your friend'} just sketched a mystery word — jump in and guess it!`
                    )}
                  </div>
                ) : (
                  <p className="text-xs leading-relaxed" style={{ color: 'var(--ink-soft)' }}>
                    {meta.vibe === 'icebreaker'
                      ? t(
                          lang,
                          '不用下载、不查户口，填个昵称就能一起测合拍度、抽救场话题或玩小游戏',
                          'No app, no awkward small talk — pick a nickname to play a 5-Q sync test or draw rescue topics'
                        )
                      : t(
                          lang,
                          '填一个属于【你自己】的昵称，3 秒就能同屏听雨聊天',
                          'Pick YOUR OWN nickname & avatar — 3 seconds to join live'
                        )}
                  </p>
                )}
              </div>

              {/* Duplicate Name / Returning Host Guard — stops host from self-occupying Seat 2! */}
              {duplicateHostGuard && hostName && (
                <div
                  role="alert"
                  className="rounded-2xl p-3.5 space-y-2.5"
                  style={{
                    backgroundColor: 'var(--terracotta-soft)',
                    border: '1px solid var(--terracotta)',
                  }}
                >
                  <div className="flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" style={{ color: 'var(--terracotta)' }} />
                    <div className="text-xs leading-relaxed space-y-1" style={{ color: 'var(--ink)' }}>
                      <div className="font-semibold">
                        {t(
                          lang,
                          `角落里已经有一位「${hostName}」啦，你是谁呢？`,
                          `“${hostName}” is already sitting here — who are you?`
                        )}
                      </div>
                      <p className="text-[11px]" style={{ color: 'var(--ink-soft)' }}>
                        {t(
                          lang,
                          '如果你就是房主本人换了手机/浏览器，请点「验证回到原座位」，否则会把自己占成第 2 个位置哦！',
                          'If you are the host on another browser, verify to reclaim your original seat so Seat 2 stays open!'
                        )}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setDuplicateHostGuard(false);
                        setShowReclaim(true);
                      }}
                      className="flex-1 min-h-[40px] px-3 rounded-xl text-xs font-semibold cursor-pointer"
                      style={{ backgroundColor: 'var(--terracotta-fill)', color: 'var(--on-terracotta)' }}
                    >
                      {t(lang, `我是房主 ${hostName}，验证回原座位`, `I’m ${hostName} — verify seat`)}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setDuplicateHostGuard(false);
                        setNickname('');
                        window.setTimeout(() => nicknameInputRef.current?.focus(), 30);
                      }}
                      className="flex-1 min-h-[40px] px-3 rounded-xl text-xs font-semibold cursor-pointer"
                      style={{
                        backgroundColor: 'var(--bg-card)',
                        color: 'var(--ink)',
                        border: '1px solid var(--border-warm)',
                      }}
                    >
                      {t(lang, '我是新朋友，填我的昵称', 'I’m a friend — type my name')}
                    </button>
                  </div>
                  {nickname.trim().toLowerCase() === hostName.trim().toLowerCase() && (
                    <button
                      type="button"
                      onClick={() => submitNewJoin(true)}
                      className="w-full text-[11px] underline cursor-pointer text-center pt-0.5"
                      style={{ color: 'var(--ink-soft)' }}
                    >
                      {t(lang, '我们俩真的刚好同名，仍以第 2 人身份进入', 'We truly share the same name — join as Seat 2 anyway')}
                    </button>
                  )}
                </div>
              )}

              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor={nicknameId} className="text-xs font-semibold" style={{ color: 'var(--ink-soft)' }}>
                    {meta.vibe === 'icebreaker'
                      ? t(lang, '你的代号或昵称（随便起一个）', 'Pick any alias or nickname')
                      : t(lang, '你的昵称与头像（请填自己的名字）', 'Your nickname & avatar (your own name)')}
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      const pool = (lang === 'zh' ? RANDOM_ALIASES_ZH : RANDOM_ALIASES_EN).filter(
                        (item) =>
                          item.name.toLowerCase() !== nickname.trim().toLowerCase() &&
                          item.name.toLowerCase() !== hostName.trim().toLowerCase()
                      );
                      const pick = pool[Math.floor(Math.random() * pool.length)] ?? RANDOM_ALIASES_ZH[0];
                      setNickname(pick.name);
                      setAvatar(pick.avatar);
                      setFormError(null);
                      setDuplicateHostGuard(false);
                    }}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold cursor-pointer transition-transform active:scale-95 shrink-0"
                    style={{ backgroundColor: 'var(--sage-soft)', color: 'var(--sage)' }}
                  >
                    <Dices className="w-3 h-3" />
                    <span>{t(lang, '随个代号', 'Random alias')}</span>
                  </button>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowAvatarPicker((v) => !v)}
                    aria-expanded={showAvatarPicker}
                    aria-label={t(
                      lang,
                      `切换头像（当前：${currentAvatarLabel?.zh ?? '小兔'}）`,
                      `Change avatar (current: ${currentAvatarLabel?.en ?? 'Bunny'})`
                    )}
                    className="w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 cursor-pointer transition-transform active:scale-95 relative"
                    style={{
                      backgroundColor: 'var(--sage-soft)',
                      border: '1.5px solid var(--sage)',
                    }}
                  >
                    <AvatarIcon avatar={avatar} size={36} />
                    <span
                      aria-hidden="true"
                      className="w-[18px] h-[18px] rounded-full flex items-center justify-center absolute -bottom-1 -right-1 shadow-sm"
                      style={{
                        backgroundColor: 'var(--bg-card)',
                        border: '1px solid var(--border-warm)',
                        color: 'var(--ink-soft)',
                      }}
                    >
                      <Pencil className="w-2.5 h-2.5" />
                    </span>
                  </button>

                  <input
                    ref={nicknameInputRef}
                    id={nicknameId}
                    type="text"
                    maxLength={24}
                    value={nickname}
                    onChange={(e) => {
                      setNickname(e.target.value);
                      if (formError) setFormError(null);
                      if (duplicateHostGuard) setDuplicateHostGuard(false);
                    }}
                    placeholder={t(lang, '输入你自己的名字或昵称', 'Your own name or nickname')}
                    className="flex-1 min-w-0 min-h-[48px] px-3.5 rounded-2xl text-base sm:text-sm"
                    style={{
                      backgroundColor: 'var(--bg-muted)',
                      color: 'var(--ink)',
                      border: '1px solid var(--border-warm)',
                    }}
                  />
                </div>

                {showAvatarPicker && (
                  <div className="grid grid-cols-6 gap-1.5 pt-1.5">
                    {AVATARS.map((a) => {
                      const selected = avatar === a.id;
                      return (
                        <button
                          key={a.id}
                          type="button"
                          onClick={() => {
                            setAvatar(a.id);
                            setShowAvatarPicker(false);
                          }}
                          aria-label={t(lang, a.zh, a.en)}
                          aria-pressed={selected}
                          className="min-h-[48px] p-1 rounded-xl flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-all"
                          style={{
                            backgroundColor: selected ? 'var(--sage-soft)' : 'var(--bg-muted)',
                            border: `1.5px solid ${selected ? 'var(--sage)' : 'transparent'}`,
                          }}
                        >
                          <AvatarIcon avatar={a.id} size={28} />
                          <span className="text-[11px]" style={{ color: 'var(--ink-soft)' }}>
                            {t(lang, a.zh, a.en)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {meta.hasPasscode && (
                <div className="space-y-1.5">
                  <label htmlFor={passcodeId} className="text-xs font-semibold flex items-center gap-1.5" style={{ color: 'var(--ink-soft)' }}>
                    <KeyRound className="w-3.5 h-3.5" />
                    {t(lang, '4 位角落口令', '4-digit passcode')}
                  </label>
                  <input
                    id={passcodeId}
                    type="text"
                    inputMode="numeric"
                    maxLength={4}
                    value={passcode}
                    onChange={(e) => {
                      setPasscode(e.target.value.replace(/\D/g, '').slice(0, 4));
                      if (formError) setFormError(null);
                    }}
                    placeholder={t(lang, '输入对方告诉你的 4 位数字', 'Enter 4-digit passcode')}
                    className="w-full min-h-[48px] px-4 rounded-2xl text-base sm:text-sm tracking-widest"
                    style={{
                      backgroundColor: 'var(--bg-muted)',
                      color: 'var(--ink)',
                      border: '1px solid var(--border-warm)',
                    }}
                  />
                </div>
              )}

              {formError && (
                <p
                  role="alert"
                  className="text-xs font-medium px-3 py-2 rounded-xl"
                  style={{ backgroundColor: 'var(--terracotta-soft)', color: 'var(--terracotta)' }}
                >
                  {formError}
                </p>
              )}

              <button
                type="submit"
                className="w-full min-h-[48px] rounded-2xl text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer transition-transform active:scale-[0.99]"
                style={{ backgroundColor: 'var(--sage-fill)', color: 'var(--on-sage)' }}
              >
                <span>
                  {meta.vibe === 'icebreaker' && meta.activeChallenge === 'quiz'
                    ? t(lang, '20 秒揭晓合拍度', 'Unlock Match Score (20s)')
                    : meta.vibe === 'icebreaker'
                    ? t(lang, '推门开始破冰', 'Start Icebreaker')
                    : t(lang, '推门进入角落', 'Enter the Nook')}
                </span>
                <ArrowRight className="w-4 h-4" />
              </button>

              {meta.vibe === 'icebreaker' && (
                <div
                  className="flex items-center justify-center gap-1.5 text-xs text-center leading-relaxed px-2"
                  style={{ color: 'var(--ink-faint)' }}
                >
                  <ShieldCheck className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--sage)' }} />
                  <span>
                    {t(
                      lang,
                      '纯网页小游戏 · 免注册不留手机号 · 仅对这一扇破冰页可见',
                      'Browser mini-game · No signup or phone · Private to this single page'
                    )}
                  </span>
                </div>
              )}
            </form>
          )}
        </div>

        {!loading && meta?.exists && !meta.locked && (meta.memberCount ?? 0) < 2 && !showReclaim && hostName && (
          <button
            type="button"
            onClick={() => setShowReclaim(true)}
            className="w-full min-h-[38px] text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
            style={{ color: 'var(--ink-faint)' }}
          >
            <UserCheck className="w-3.5 h-3.5" style={{ color: 'var(--sage)' }} />
            {t(lang, `我就是房主「${hostName}」换了浏览器回来？验证回原座位`, `Are you ${hostName} on a new browser? Verify seat`)}
          </button>
        )}
      </div>

      {showVaultModal && (
        <Suspense fallback={null}>
          <NookVaultModal
            lang={lang}
            onSynced={handleVaultSynced}
            onClose={() => setShowVaultModal(false)}
          />
        </Suspense>
      )}
    </div>
  );
}

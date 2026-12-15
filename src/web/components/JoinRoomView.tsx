import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { AVATARS, t, VIBES } from '@shared/i18n';
import type { AvatarId, Lang, RoomMetaResponse } from '@shared/protocol';
import { createMemberId, loadGlobalProfile } from '@web/lib/storage';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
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

  // Hardened Seat Reclaim State
  const [showReclaim, setShowReclaim] = useState(initialShowReclaim);
  const [reclaimMode, setReclaimMode] = useState<'code' | 'seat'>('code');
  const [seatCodeInput, setSeatCodeInput] = useState('');
  const [selectedSeatIndex, setSelectedSeatIndex] = useState<number | null>(null);
  const [confirmedSelf, setConfirmedSelf] = useState(false);
  const [reclaimPasscode, setReclaimPasscode] = useState('');
  const [reclaiming, setReclaiming] = useState(false);
  const [reclaimError, setReclaimError] = useState<string | null>(null);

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
    fetch(`/api/rooms/${encodeURIComponent(roomId)}`)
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

  const seatPreviews = useMemo(() => {
    if (!meta?.exists) return [];
    if (meta.memberPreviews && meta.memberPreviews.length > 0) {
      return meta.memberPreviews.map((m, idx) => ({
        seatIndex: typeof m.seatIndex === 'number' ? m.seatIndex : idx,
        nickname: m.nickname,
        avatar: m.avatar,
        online: m.online,
        lastSeenAt: m.lastSeenAt,
      }));
    }
    return (meta.memberNames ?? []).map((n, idx) => ({
      seatIndex: idx,
      nickname: n,
      avatar: 'cat' as AvatarId,
      online: false,
      lastSeenAt: undefined,
    }));
  }, [meta]);

  const hasDuplicateSeatNames =
    seatPreviews.length >= 2 &&
    seatPreviews[0].nickname.trim().toLowerCase() === seatPreviews[1].nickname.trim().toLowerCase();

  const selectedSeat =
    selectedSeatIndex !== null
      ? seatPreviews.find((s) => s.seatIndex === selectedSeatIndex) ?? null
      : null;
  const otherSeat =
    selectedSeatIndex !== null
      ? seatPreviews.find((s) => s.seatIndex !== selectedSeatIndex) ?? null
      : null;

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
    if (meta?.hasPasscode && !/^\d{4}$/.test(reclaimPasscode.trim())) {
      setReclaimError(t(lang, '请输入 4 位角落口令进行验证', 'Enter the 4-digit room passcode to verify'));
      return;
    }

    let payload: Record<string, unknown>;
    if (reclaimMode === 'code') {
      const cleanCode = seatCodeInput.trim();
      if (!/^\d{4}$/.test(cleanCode)) {
        setReclaimError(t(lang, '请输入你的 4 位个人座位码', 'Enter your 4-digit personal seat code'));
        return;
      }
      payload = {
        seatCode: cleanCode,
        passcode: reclaimPasscode.trim() || undefined,
      };
    } else {
      if (selectedSeatIndex === null || !selectedSeat) {
        setReclaimError(t(lang, '请先选择属于你的离线座位', 'Please select your offline seat first'));
        return;
      }
      if (selectedSeat.online) {
        setReclaimError(
          t(
            lang,
            '该座位此刻正有人在线，为防误进对方身份已禁止直接认领。请改用「4 位个人座位码」或专属回归链接。',
            'This seat is currently online and cannot be hijacked. Use your 4-digit personal seat code or return link instead.'
          )
        );
        return;
      }
      if (!confirmedSelf) {
        setReclaimError(
          t(lang, '请先勾选确认这是你本人的座位', 'Please check the confirmation box first')
        );
        return;
      }
      payload = {
        seatIndex: selectedSeat.seatIndex,
        nickname: selectedSeat.nickname,
        passcode: reclaimPasscode.trim() || undefined,
        confirmedSelf: true,
      };
    }

    setReclaiming(true);
    setReclaimError(null);
    try {
      const res = await fetch(`/api/rooms/${encodeURIComponent(roomId)}/reclaim`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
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
            : data.code === 'SEAT_CODE_INVALID'
            ? t(
                lang,
                '4 位个人座位码不匹配（可在原浏览器「角落设置 → 我的座位码」查看）',
                'Personal 4-digit seat code did not match (check Settings → My seat code in your original browser)'
              )
            : data.code === 'SEAT_CURRENTLY_ONLINE'
            ? t(
                lang,
                '这个座位此刻正在角落里在线，大概率是对方！为防串身份已拦截；若确为你自己另一台设备忘关，请改用「4 位个人座位码」或关闭另一台设备 15 秒后再试。',
                'This seat is currently online (likely your partner!). Use your 4-digit personal seat code or close your other tab for 15s.'
              )
            : data.code === 'ROOM_LOCKED'
            ? t(
                lang,
                '这个角落已手动锁定且未设房间口令，请改用「4 位个人座位码」或原浏览器里的专属回归链接进入',
                'Locked without room passcode — use your 4-digit personal seat code or personal return link'
              )
            : t(lang, '没有匹配到该座位，请确认后重试', 'Could not verify seat, please try again')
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

  const vibeMeta = meta?.vibe ? VIBES.find((v) => v.id === meta.vibe) : null;
  const currentAvatarLabel = AVATARS.find((a) => a.id === avatar);
  const hostWaiting = Boolean(meta?.exists && (meta.onlineCount ?? 0) >= 1 && hostName);
  const isLockedNoPasscode = Boolean(meta?.locked && !meta?.hasPasscode);

  const renderReclaimForm = () => (
    <form
      onSubmit={handleReclaimSubmit}
      className="rounded-2xl p-4 space-y-3.5 text-left"
      style={{
        backgroundColor: 'var(--bg-muted)',
        border: '1px solid var(--border-warm)',
      }}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold flex items-center gap-1.5">
          <ShieldCheck className="w-3.5 h-3.5" style={{ color: 'var(--sage)' }} />
          {t(lang, '安全找回我的座位', 'Safely reclaim your seat')}
        </span>
        <button
          type="button"
          onClick={() => {
            setShowReclaim(false);
            setReclaimError(null);
            setConfirmedSelf(false);
          }}
          className="text-[11px] font-medium cursor-pointer"
          style={{ color: 'var(--ink-soft)' }}
        >
          {t(lang, '收起', 'Close')}
        </button>
      </div>

      {/* Mode Switcher: Personal 4-Digit Seat Code (Default & Safest) vs Offline Seat Selection */}
      <div
        className="grid grid-cols-2 gap-1 p-1 rounded-xl"
        style={{ backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-warm)' }}
      >
        <button
          type="button"
          onClick={() => {
            setReclaimMode('code');
            setReclaimError(null);
          }}
          className="min-h-[36px] rounded-lg text-[11px] font-semibold cursor-pointer transition-all"
          style={{
            backgroundColor: reclaimMode === 'code' ? 'var(--sage-fill)' : 'transparent',
            color: reclaimMode === 'code' ? 'var(--on-sage)' : 'var(--ink-soft)',
          }}
        >
          {t(lang, '4 位个人座位码（推荐）', '4-Digit Seat Code')}
        </button>
        <button
          type="button"
          disabled={isLockedNoPasscode}
          onClick={() => {
            setReclaimMode('seat');
            setReclaimError(null);
          }}
          className="min-h-[36px] rounded-lg text-[11px] font-semibold cursor-pointer transition-all disabled:opacity-40 disabled:cursor-not-allowed"
          style={{
            backgroundColor: reclaimMode === 'seat' ? 'var(--sage-fill)' : 'transparent',
            color: reclaimMode === 'seat' ? 'var(--on-sage)' : 'var(--ink-soft)',
          }}
        >
          {t(lang, '忘带码 · 选离线座位', 'Pick Offline Seat')}
        </button>
      </div>

      {reclaimMode === 'code' ? (
        <div className="space-y-1.5">
          <label htmlFor={seatCodeId} className="text-xs font-semibold block" style={{ color: 'var(--ink-soft)' }}>
            {t(lang, '输入你本人的 4 位个人座位码', 'Enter your personal 4-digit seat code')}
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
            placeholder={t(lang, '例如：4829', 'e.g. 4829')}
            className="w-full min-h-[46px] px-3.5 rounded-xl text-base sm:text-sm font-mono tracking-[0.35em] text-center"
            style={{
              backgroundColor: 'var(--bg-card)',
              color: 'var(--ink)',
              border: '1px solid var(--border-warm)',
            }}
          />
          <p className="text-[11px] leading-relaxed" style={{ color: 'var(--ink-faint)' }}>
            {t(
              lang,
              '每人各自独立一串 4 位码，可在原浏览器「右上角设置 → 我的座位码」查看。绝不会误进对方身份。',
              'Each person has a private 4-digit code under Settings → My seat code in your original browser. Zero risk of entering your partner’s seat.'
            )}
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          <div className="space-y-1">
            <span className="text-xs font-semibold block" style={{ color: 'var(--ink-soft)' }}>
              {t(lang, '点选【你自己】的离线座位（在线座位不可顶号）', 'Pick YOUR OWN offline seat (online seats are protected)')}
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {seatPreviews.map((member) => {
                const selected = selectedSeatIndex === member.seatIndex;
                const disabled = member.online;
                const displayName = hasDuplicateSeatNames
                  ? t(lang, `座位 ${member.seatIndex + 1} · ${member.nickname}`, `Seat ${member.seatIndex + 1} · ${member.nickname}`)
                  : member.nickname;
                return (
                  <button
                    key={member.seatIndex}
                    type="button"
                    disabled={disabled}
                    aria-pressed={selected}
                    onClick={() => {
                      setSelectedSeatIndex(member.seatIndex);
                      setConfirmedSelf(false);
                      if (reclaimError) setReclaimError(null);
                    }}
                    className={`min-h-[56px] px-3 py-2 rounded-xl flex items-center gap-2.5 text-left transition-all ${
                      disabled ? 'opacity-55 cursor-not-allowed' : 'cursor-pointer'
                    }`}
                    style={{
                      backgroundColor: selected ? 'var(--sage-soft)' : 'var(--bg-card)',
                      color: selected ? 'var(--sage)' : 'var(--ink)',
                      border: `1.5px solid ${selected ? 'var(--sage)' : 'var(--border-warm)'}`,
                    }}
                  >
                    <AvatarIcon avatar={member.avatar} size={28} />
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-semibold truncate">{displayName}</div>
                      <div
                        className="text-[10px] flex items-center gap-1 truncate"
                        style={{ color: member.online ? 'var(--terracotta)' : 'var(--ink-faint)' }}
                      >
                        <span
                          className="w-1.5 h-1.5 rounded-full shrink-0"
                          style={{ backgroundColor: member.online ? '#4D8B66' : '#8E8A82' }}
                        />
                        <span>
                          {member.online
                            ? t(lang, '在线中 · 不可顶号', 'Online · protected')
                            : t(lang, '当前离线 · 可认领', 'Offline · available')}
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {selectedSeat && !selectedSeat.online && (
            <label
              className="flex items-start gap-2.5 p-3 rounded-xl cursor-pointer"
              style={{
                backgroundColor: 'var(--terracotta-soft)',
                border: '1px solid var(--terracotta)',
              }}
            >
              <input
                type="checkbox"
                checked={confirmedSelf}
                onChange={(e) => {
                  setConfirmedSelf(e.target.checked);
                  if (reclaimError) setReclaimError(null);
                }}
                className="mt-0.5 w-4 h-4 shrink-0 accent-[var(--terracotta-fill)] cursor-pointer"
              />
              <span className="text-[11px] leading-relaxed" style={{ color: 'var(--ink)' }}>
                {otherSeat
                  ? t(
                      lang,
                      `我确认本人就是「${selectedSeat.nickname}」（不是「${otherSeat.nickname}」）。我知道进入后会以「${selectedSeat.nickname}」的身份查看私密盲答与留言。`,
                      `I confirm I am ${selectedSeat.nickname} (NOT ${otherSeat.nickname}), and I should see ${selectedSeat.nickname}’s private view.`
                    )
                  : t(
                      lang,
                      `我确认本人就是房主「${selectedSeat.nickname}」，现在回到我原来的座位。`,
                      `I confirm I am ${selectedSeat.nickname}, returning to my own seat.`
                    )}
              </span>
            </label>
          )}
        </div>
      )}

      {meta?.hasPasscode && (
        <div className="space-y-1.5">
          <label
            htmlFor={reclaimPassId}
            className="text-xs font-semibold flex items-center gap-1.5"
            style={{ color: 'var(--ink-soft)' }}
          >
            <KeyRound className="w-3.5 h-3.5" />
            {t(lang, '输入 4 位角落口令验证', 'Enter 4-digit room passcode to verify')}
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
            placeholder={t(lang, '输入 4 位数字口令', '4-digit room passcode')}
            className="w-full min-h-[44px] px-3.5 rounded-xl text-base sm:text-sm tracking-widest"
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
        disabled={
          reclaiming ||
          (reclaimMode === 'code'
            ? seatCodeInput.trim().length !== 4
            : !selectedSeat || selectedSeat.online || !confirmedSelf)
        }
        className="w-full min-h-[44px] rounded-xl text-xs font-semibold cursor-pointer disabled:opacity-45"
        style={{ backgroundColor: 'var(--terracotta-fill)', color: 'var(--on-terracotta)' }}
      >
        {reclaiming
          ? t(lang, '正在验证并回到座位…', 'Verifying & reclaiming...')
          : reclaimMode === 'code'
          ? t(lang, '凭座位码回到我的座位', 'Reclaim seat with code')
          : selectedSeat
          ? t(lang, `确认以「${selectedSeat.nickname}」身份进入`, `Enter as ${selectedSeat.nickname}`)
          : t(lang, '确认回到我的座位', 'Reclaim my seat')}
      </button>
    </form>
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

        <div className="nook-card rounded-[24px] p-5 sm:p-7 space-y-5">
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
              <h2 className="font-serif-editorial text-2xl font-semibold">
                {meta.locked
                  ? t(lang, '这个两人角落已锁定', 'This nook is locked')
                  : t(lang, '这个角落已经坐满 2 人啦', 'This nook already has two members')}
              </h2>
              <p className="text-xs leading-relaxed" style={{ color: 'var(--ink-soft)' }}>
                {isLockedNoPasscode
                  ? t(
                      lang,
                      '这个角落已开启锁定。如果你换了浏览器（如微信切到 Safari），可以用你的「4 位个人座位码」或原浏览器里的专属回归链接安全回到座位。',
                      'This nook is locked. Use your 4-digit personal seat code or personal return link from your original browser.'
                    )
                  : t(
                      lang,
                      'TwoNook 每个角落只属于两个人。如果你本来就在里面（换了手机或清了缓存），可在下方安全找回你的座位。',
                      'Each TwoNook belongs to two people. If you switched devices or cleared cache, safely reclaim your own seat below.'
                    )}
              </p>

              {/* Hardened Member Seat Reclaim Flow */}
              {seatPreviews.length > 0 && (
                <div className="pt-1">
                  {!showReclaim ? (
                    <button
                      type="button"
                      onClick={() => {
                        setShowReclaim(true);
                        setReclaimMode(isLockedNoPasscode ? 'code' : 'code');
                      }}
                      className="w-full min-h-[44px] px-4 rounded-2xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      style={{
                        backgroundColor: 'var(--bg-muted)',
                        color: 'var(--ink)',
                        border: '1px solid var(--border-warm)',
                      }}
                    >
                      <UserCheck className="w-4 h-4" style={{ color: 'var(--sage)' }} />
                      {t(lang, '我是房间里的成员，找回我的座位', 'I’m already in this nook — reclaim seat')}
                    </button>
                  ) : (
                    renderReclaimForm()
                  )}
                </div>
              )}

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
                  {t(lang, `找回房主「${hostName}」的原座位`, `Reclaim host seat (${hostName})`)}
                </h1>
                <p className="text-xs leading-relaxed" style={{ color: 'var(--ink-soft)' }}>
                  {t(
                    lang,
                    '直接找回原座位，不会白白占掉留给朋友的第 2 个位置。',
                    'Return to your original seat so Seat 2 stays open for your friend.'
                  )}
                </p>
              </div>
              {renderReclaimForm()}
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <LandingWindowsillHero
                lang={lang}
                isDark={isDark}
                initialRain={Boolean(meta.soundscapeActive && meta.soundscapeTrack === 'rain')}
                compact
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
                  {hostName
                    ? t(lang, `${hostName} 在角落里等你`, `${hostName} invited you in`)
                    : t(lang, '欢迎来到两人角落', 'Step into the nook')}
                </h1>
                <p className="text-xs" style={{ color: 'var(--ink-soft)' }}>
                  {t(lang, '填一个属于【你自己】的昵称，3 秒就能同屏听雨聊天', 'Pick YOUR OWN nickname & avatar — 3 seconds to join live')}
                </p>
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
                          '如果你就是房主本人换了手机/浏览器，请点「回到原座位」，否则会把自己占成第 2 个位置哦！',
                          'If you are the host on another browser, reclaim your original seat so Seat 2 stays open for your friend!'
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
                        setSelectedSeatIndex(0);
                      }}
                      className="flex-1 min-h-[40px] px-3 rounded-xl text-xs font-semibold cursor-pointer"
                      style={{ backgroundColor: 'var(--terracotta-fill)', color: 'var(--on-terracotta)' }}
                    >
                      {t(lang, `我是房主 ${hostName}，回到原座位`, `I’m ${hostName} — reclaim seat`)}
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
                <label htmlFor={nicknameId} className="text-xs font-semibold block" style={{ color: 'var(--ink-soft)' }}>
                  {t(lang, '你的昵称与头像（请填自己的名字）', 'Your nickname & avatar (your own name)')}
                </label>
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
                          <span className="text-[10px]" style={{ color: 'var(--ink-soft)' }}>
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
                <span>{t(lang, '推门进入角落', 'Enter the Nook')}</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              {hostName && (
                <button
                  type="button"
                  onClick={() => {
                    setShowReclaim(true);
                    setSelectedSeatIndex(0);
                  }}
                  className="w-full min-h-[38px] text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  style={{ color: 'var(--ink-soft)' }}
                >
                  <UserCheck className="w-3.5 h-3.5" style={{ color: 'var(--sage)' }} />
                  {t(lang, `我就是房主「${hostName}」换了浏览器回来？找回原座位`, `Are you ${hostName} on a new browser? Reclaim original seat`)}
                </button>
              )}
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

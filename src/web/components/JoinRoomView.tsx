import { useEffect, useId, useState } from 'react';
import { AVATARS, t, VIBES } from '@shared/i18n';
import type { AvatarId, Lang, RoomMetaResponse } from '@shared/protocol';
import { createMemberId, loadGlobalProfile } from '@web/lib/storage';
import { ArrowLeft, ArrowRight, Globe, KeyRound, Lock, Moon, Pencil, Sun, UserCheck } from 'lucide-react';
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
  const saved = loadGlobalProfile();
  const [meta, setMeta] = useState<RoomMetaResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [nickname, setNickname] = useState(saved?.nickname ?? '');
  const [avatar, setAvatar] = useState<AvatarId>(saved?.avatar ?? 'rabbit');
  const [showAvatarPicker, setShowAvatarPicker] = useState(false);
  const [passcode, setPasscode] = useState('');
  const [formError, setFormError] = useState<string | null>(initialError ?? null);
  const [showReclaim, setShowReclaim] = useState(initialShowReclaim);
  const [reclaimName, setReclaimName] = useState('');
  const [reclaimPasscode, setReclaimPasscode] = useState('');
  const [reclaiming, setReclaiming] = useState(false);
  const [reclaimError, setReclaimError] = useState<string | null>(null);

  const nicknameId = useId();
  const passcodeId = useId();
  const reclaimPassId = useId();

  useEffect(() => {
    setFormError(initialError ?? null);
  }, [initialError]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetch(`/api/rooms/${encodeURIComponent(roomId)}`)
      .then((r) => r.json() as Promise<RoomMetaResponse>)
      .then((data) => {
        if (active) {
          setMeta(data);
          setLoading(false);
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
  }, [roomId]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = nickname.trim();
    if (!clean) {
      setFormError(t(lang, '请先填一个昵称', 'Please enter your nickname'));
      return;
    }
    if (meta?.hasPasscode && !/^\d{4}$/.test(passcode.trim())) {
      setFormError(t(lang, '请输入 4 位数字口令', 'Please enter the 4-digit passcode'));
      return;
    }

    onConfirmJoin({
      memberId: saved?.memberId || createMemberId(),
      nickname: clean,
      avatar,
      passcode: passcode.trim() || undefined,
    });
  };

  const handleReclaimSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const chosen = reclaimName.trim();
    if (!chosen) {
      setReclaimError(t(lang, '请先点选你在这个角落里的名字', 'Please select your nickname first'));
      return;
    }
    if (meta?.hasPasscode && !/^\d{4}$/.test(reclaimPasscode.trim())) {
      setReclaimError(t(lang, '请输入 4 位角落口令进行验证', 'Enter the 4-digit passcode to verify'));
      return;
    }
    setReclaiming(true);
    setReclaimError(null);
    try {
      const res = await fetch(`/api/rooms/${encodeURIComponent(roomId)}/reclaim`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nickname: chosen,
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
            ? t(lang, '4 位口令不正确，请再确认一下', 'Incorrect 4-digit passcode')
            : data.code === 'ROOM_LOCKED'
            ? t(lang, '这个角落已手动锁定且未设口令，需使用原浏览器里的专属回归链接', 'Locked without passcode — use your personal return link')
            : t(lang, '没有匹配到该座位，请重试', 'Could not verify seat, please try again')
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
  const hostWaiting = Boolean(meta?.exists && (meta.onlineCount ?? 0) >= 1 && meta.memberNames?.[0]);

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
                {meta.locked && !meta.hasPasscode
                  ? t(
                      lang,
                      '这个角落已开启锁定且未设口令。如果你换了浏览器（如微信切到 Safari），请从原浏览器的「角落设置」复制专属回归链接打开。',
                      'This nook is locked without a passcode. Copy your personal return link from Settings in your original browser.'
                    )
                  : t(
                      lang,
                      'TwoNook 每个角落只属于两个人。如果你本来就在里面（换了手机或清了缓存），可以在下方直接认领回你的座位。',
                      'Each TwoNook belongs to two people. If you switched devices or cleared cache, you can reclaim your seat below.'
                    )}
              </p>

              {/* Lightweight Member Seat Reclaim Flow (when unlocked or passcode-protected) */}
              {!(meta.locked && !meta.hasPasscode) && meta.memberNames && meta.memberNames.length > 0 && (
                <div className="pt-1 text-left">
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
                      {t(lang, '我是房间里的成员，找回我的座位', 'I’m already in this nook — reclaim seat')}
                    </button>
                  ) : (
                    <form
                      onSubmit={handleReclaimSubmit}
                      className="rounded-2xl p-4 space-y-3"
                      style={{
                        backgroundColor: 'var(--bg-muted)',
                        border: '1px solid var(--border-warm)',
                      }}
                    >
                      <div className="space-y-1.5">
                        <span className="text-xs font-semibold block" style={{ color: 'var(--ink-soft)' }}>
                          {t(lang, '选一下你在角落里的名字', 'Choose your nickname in this nook')}
                        </span>
                        <div className="grid grid-cols-2 gap-2">
                          {(meta.memberPreviews && meta.memberPreviews.length > 0
                            ? meta.memberPreviews
                            : meta.memberNames.map((n) => ({
                                nickname: n,
                                avatar: 'cat' as AvatarId,
                                online: false,
                              }))
                          ).map((member) => {
                            const selected = reclaimName === member.nickname;
                            return (
                              <button
                                key={member.nickname}
                                type="button"
                                aria-pressed={selected}
                                onClick={() => {
                                  setReclaimName(member.nickname);
                                  if (reclaimError) setReclaimError(null);
                                }}
                                className="min-h-[54px] px-2.5 py-2 rounded-xl flex items-center gap-2 text-left cursor-pointer transition-all"
                                style={{
                                  backgroundColor: selected ? 'var(--sage-soft)' : 'var(--bg-card)',
                                  color: selected ? 'var(--sage)' : 'var(--ink)',
                                  border: `1.5px solid ${selected ? 'var(--sage)' : 'var(--border-warm)'}`,
                                }}
                              >
                                <AvatarIcon avatar={member.avatar} size={28} />
                                <div className="min-w-0 flex-1">
                                  <div className="text-xs font-semibold truncate">{member.nickname}</div>
                                  <div
                                    className="text-[10px] flex items-center gap-1 truncate"
                                    style={{ color: member.online ? 'var(--sage)' : 'var(--ink-faint)' }}
                                  >
                                    <span
                                      className="w-1.5 h-1.5 rounded-full shrink-0"
                                      style={{ backgroundColor: member.online ? '#4D8B66' : '#8E8A82' }}
                                    />
                                    <span>
                                      {member.online
                                        ? t(lang, '此刻在线', 'Online')
                                        : t(lang, '当前离线', 'Offline')}
                                    </span>
                                  </div>
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {meta.hasPasscode && (
                        <div className="space-y-1.5">
                          <label
                            htmlFor={reclaimPassId}
                            className="text-xs font-semibold flex items-center gap-1.5"
                            style={{ color: 'var(--ink-soft)' }}
                          >
                            <KeyRound className="w-3.5 h-3.5" />
                            {t(lang, '输入 4 位角落口令验证', 'Enter 4-digit passcode to verify')}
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
                            placeholder={t(lang, '输入 4 位数字口令', '4-digit passcode')}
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
                        <p role="alert" className="text-xs" style={{ color: 'var(--terracotta)' }}>
                          {reclaimError}
                        </p>
                      )}

                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setShowReclaim(false);
                            setReclaimError(null);
                          }}
                          className="min-h-[42px] px-3.5 rounded-xl text-xs font-medium cursor-pointer"
                          style={{ backgroundColor: 'var(--bg-card)', color: 'var(--ink-soft)' }}
                        >
                          {t(lang, '取消', 'Cancel')}
                        </button>
                        <button
                          type="submit"
                          disabled={reclaiming || !reclaimName}
                          className="flex-1 min-h-[42px] rounded-xl text-xs font-semibold cursor-pointer disabled:opacity-50"
                          style={{ backgroundColor: 'var(--terracotta-fill)', color: 'var(--on-terracotta)' }}
                        >
                          {reclaiming
                            ? t(lang, '正在找回座位…', 'Reclaiming...')
                            : t(lang, '确认回到我的座位', 'Reclaim my seat')}
                        </button>
                      </div>
                    </form>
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
                        `${meta.memberNames![0]} 此刻正在窗台等你`,
                        `${meta.memberNames![0]} is waiting by the window`
                      )}
                    </span>
                  )}
                </div>
                <h1 className="font-serif-editorial text-2xl font-semibold">
                  {meta.memberNames && meta.memberNames.length > 0
                    ? t(lang, `${meta.memberNames[0]} 在角落里等你`, `${meta.memberNames[0]} invited you in`)
                    : t(lang, '欢迎来到两人角落', 'Step into the nook')}
                </h1>
                <p className="text-xs" style={{ color: 'var(--ink-soft)' }}>
                  {t(lang, '填个昵称选个小头像，3 秒就能同屏听雨聊天', 'Pick a nickname & avatar — 3 seconds to join live')}
                </p>
              </div>

              <div className="space-y-1.5">
                <label htmlFor={nicknameId} className="text-xs font-semibold block" style={{ color: 'var(--ink-soft)' }}>
                  {t(lang, '你的昵称与头像', 'Your nickname & avatar')}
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
                    id={nicknameId}
                    type="text"
                    maxLength={24}
                    value={nickname}
                    onChange={(e) => {
                      setNickname(e.target.value);
                      if (formError) setFormError(null);
                    }}
                    placeholder={t(lang, '输入你的名字或昵称', 'Your name or nickname')}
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
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

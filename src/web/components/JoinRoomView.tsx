import { useEffect, useId, useState } from 'react';
import { AVATARS, t, VIBES } from '@shared/i18n';
import type { AvatarId, Lang, RoomMetaResponse } from '@shared/protocol';
import { createMemberId, loadGlobalProfile } from '@web/lib/storage';
import { ArrowLeft, ArrowRight, Globe, KeyRound, Lock, Moon, Pencil, Sun } from 'lucide-react';
import { AvatarIcon } from './AvatarIcon';
import { LandingWindowsillHero } from './LandingWindowsillHero';

interface JoinRoomViewProps {
  roomId: string;
  lang: Lang;
  isDark: boolean;
  initialError?: string | null;
  onToggleLang: () => void;
  onToggleTheme: () => void;
  onBackHome: () => void;
  onConfirmJoin: (identity: {
    memberId: string;
    nickname: string;
    avatar: AvatarId;
    passcode?: string;
  }) => void;
}

export function JoinRoomView({
  roomId,
  lang,
  isDark,
  initialError,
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

  const nicknameId = useId();
  const passcodeId = useId();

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
            <div className="py-6 text-center space-y-4">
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
                {t(
                  lang,
                  'TwoNook 每个角落只属于两个人。如果你换了浏览器（例如从微信切到 Safari），请先在原浏览器的「角落设置」里复制你的专属回归链接打开。',
                  'Each TwoNook belongs to two people. If you switched browsers (e.g. WeChat to Safari), copy your personal return link from Settings in your original browser.'
                )}
              </p>
              <button
                type="button"
                onClick={onBackHome}
                className="min-h-[44px] px-6 rounded-full text-sm font-semibold cursor-pointer"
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

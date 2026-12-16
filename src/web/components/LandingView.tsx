import { lazy, Suspense, useCallback, useEffect, useId, useState } from 'react';
import { APP_VERSION } from '@shared/changelog';
import { AVATARS, t, VIBES } from '@shared/i18n';
import type {
  AvatarId,
  CreateRoomResponse,
  Lang,
  RelationshipVibe,
  RoomMetaResponse,
} from '@shared/protocol';
import { audioEngine } from '@web/lib/audioEngine';
import {
  hasUnreadChangelog,
  loadGlobalProfile,
  loadRecentRooms,
  loadRoomMemberIdMap,
  loadVaultAlias,
  loadVaultCode,
  recordRecentRoom,
  removeRecentRoom,
  saveRoomProfile,
  syncCloudVault,
  type RecentRoom,
} from '@web/lib/storage';
import { ArrowRight, Brush, Cloud, Globe, KeyRound, MessageSquareHeart, Moon, Pencil, Share2, Sparkles, Sun, Zap } from 'lucide-react';
import { AvatarIcon } from './AvatarIcon';
import { HallwaySection } from './HallwaySection';
import { LandingWindowsillHero } from './LandingWindowsillHero';
import { NookListContent } from './NookListContent';

const FeedbackModal = lazy(() =>
  import('./FeedbackModal').then((m) => ({ default: m.FeedbackModal }))
);
const ShareSiteModal = lazy(() =>
  import('./ShareSiteModal').then((m) => ({ default: m.ShareSiteModal }))
);
const NookVaultModal = lazy(() =>
  import('./NookVaultModal').then((m) => ({ default: m.NookVaultModal }))
);
const ChangelogModal = lazy(() =>
  import('./ChangelogModal').then((m) => ({ default: m.ChangelogModal }))
);

interface LandingViewProps {
  lang: Lang;
  isDark: boolean;
  onToggleLang: () => void;
  onToggleTheme: () => void;
  onEnterRoom: (roomId: string, startMode?: 'quiz' | 'pictionary') => void;
}

export function LandingView({
  lang,
  isDark,
  onToggleLang,
  onToggleTheme,
  onEnterRoom,
}: LandingViewProps) {
  const savedProfile = loadGlobalProfile();
  const [recentRooms, setRecentRooms] = useState<RecentRoom[]>(() => loadRecentRooms());
  const [roomStatuses, setRoomStatuses] = useState<Record<string, RoomMetaResponse>>({});
  const [refreshingStatuses, setRefreshingStatuses] = useState(false);

  const [nickname, setNickname] = useState(savedProfile?.nickname ?? '');
  const [avatar, setAvatar] = useState<AvatarId>(savedProfile?.avatar ?? 'cat');
  const [showAvatarPicker, setShowAvatarPicker] = useState(false);
  const [vibe, setVibe] = useState<RelationshipVibe>('justus');
  const [showPasscode, setShowPasscode] = useState(false);
  const [passcode, setPasscode] = useState('');
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  const [cardMode, setCardMode] = useState<'create' | 'join'>('create');
  const [joinCode, setJoinCode] = useState('');
  const [joiningByCode, setJoiningByCode] = useState(false);
  const [joinError, setJoinError] = useState<string | null>(null);
  const [showFeedback, setShowFeedback] = useState(false);
  const [showShareSite, setShowShareSite] = useState(false);
  const [showVault, setShowVault] = useState(false);
  const [showChangelog, setShowChangelog] = useState(false);
  const [unreadChangelog, setUnreadChangelog] = useState<boolean>(() => hasUnreadChangelog());
  const [vaultCode, setVaultCode] = useState<string | null>(() => loadVaultCode());
  const [vaultAlias, setVaultAlias] = useState<string | null>(() => loadVaultAlias());

  const nicknameId = useId();
  const joinId = useId();

  useEffect(() => {
    return () => {
      audioEngine.stop();
    };
  }, []);

  const refreshRoomStatuses = useCallback(async (roomsToQuery: RecentRoom[]) => {
    if (roomsToQuery.length === 0) return;
    setRefreshingStatuses(true);
    try {
      const roomIds = roomsToQuery.map((r) => r.roomId);
      const res = await fetch('/api/rooms/status', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          roomIds,
          memberIds: loadRoomMemberIdMap(roomIds),
        }),
      });
      const data = (await res.json()) as { rooms?: RoomMetaResponse[] };
      if (Array.isArray(data.rooms)) {
        const map: Record<string, RoomMetaResponse> = {};
        for (const item of data.rooms) map[item.roomId] = item;
        setRoomStatuses(map);
      }
    } catch {
      // ignore transient network errors
    } finally {
      setRefreshingStatuses(false);
    }
  }, []);

  useEffect(() => {
    const syncAndReload = () => {
      const latest = loadRecentRooms();
      setRecentRooms(latest);
      setVaultCode(loadVaultCode());
      setVaultAlias(loadVaultAlias());
      if (latest.length > 0) {
        void refreshRoomStatuses(latest);
      }
    };
    window.addEventListener('twonook:vault-updated', syncAndReload);
    // If Cloud Nook Book is linked, silently pull any nooks added on another device
    const linkedCode = loadVaultCode();
    if (linkedCode) {
      void syncCloudVault(linkedCode, { createIfMissing: true }).catch(() => {});
    }
    return () => window.removeEventListener('twonook:vault-updated', syncAndReload);
  }, [refreshRoomStatuses]);

  useEffect(() => {
    if (recentRooms.length === 0) return;
    void refreshRoomStatuses(recentRooms);
    const onVisible = () => {
      if (!document.hidden) {
        const latest = loadRecentRooms();
        setRecentRooms(latest);
        void refreshRoomStatuses(latest);
      }
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [recentRooms.length, refreshRoomStatuses]);

  const createNookWithMode = async (initialMode?: 'quiz' | 'pictionary') => {
    const cleanName = nickname.trim();
    if (!cleanName) {
      setCreateError(t(lang, '先给自己取个温柔的昵称吧', 'Please enter a nickname first'));
      return;
    }
    if (passcode && !/^\d{4}$/.test(passcode)) {
      setCreateError(t(lang, '口令需要是 4 位数字哦', 'Passcode must be 4 digits'));
      return;
    }

    audioEngine.stop();
    setCreating(true);
    setCreateError(null);
    try {
      const res = await fetch('/api/rooms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nickname: cleanName,
          avatar,
          vibe,
          passcode: passcode || undefined,
          initialMode,
        }),
      });
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(err.error || t(lang, '创建失败，请稍后再试', 'Could not open nook, please retry'));
      }
      const data = (await res.json()) as CreateRoomResponse;
      saveRoomProfile(data.roomId, {
        memberId: data.memberId,
        nickname: cleanName,
        avatar,
      });
      recordRecentRoom(data.roomId, { vibe });
      onEnterRoom(data.roomId, initialMode);
    } catch (err) {
      setCreateError(
        err instanceof Error
          ? err.message
          : t(lang, '创建失败，请稍后重试', 'Could not create nook, please try again')
      );
    } finally {
      setCreating(false);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    await createNookWithMode(undefined);
  };

  const extractRoomIdFromInput = (raw: string): string | null => {
    const trimmed = raw.trim();
    if (!trimmed) return null;
    // 1. Full URL like https://twonook.com/r/nmgs2c4b
    const urlMatch = trimmed.match(/\/r\/([a-z0-9]{6,12})/i);
    if (urlMatch) return urlMatch[1].toLowerCase();
    // 2. Explicit #CODE marker like #NMGS2C4B
    const hashMatch = trimmed.match(/#([a-z0-9]{6,12})\b/i);
    if (hashMatch) return hashMatch[1].toLowerCase();
    // 3. Pure code with optional spaces/dashes like "nmgs-2c4b" or "NMGS 2C4B"
    const compact = trimmed.replace(/[\s\-_#]+/g, '');
    if (/^[a-z0-9]{6,12}$/i.test(compact)) return compact.toLowerCase();
    // 4. Whole pasted message from dating apps / Xiaohongshu / SMS
    const tokens = trimmed.match(/\b[a-z0-9]{6,12}\b/gi) ?? [];
    const candidate =
      tokens.find(
        (tok) =>
          tok.toLowerCase() !== 'twonook' &&
          tok.toLowerCase() !== 'https' &&
          /[a-z]/i.test(tok) &&
          /\d/.test(tok)
      ) ?? tokens.find((tok) => tok.toLowerCase() !== 'twonook' && tok.length === 8);
    return candidate ? candidate.toLowerCase() : null;
  };

  const handleJoinByCode = async (e: React.FormEvent) => {
    e.preventDefault();
    const roomId = extractRoomIdFromInput(joinCode);
    if (!roomId) {
      setJoinError(
        t(
          lang,
          '没识别到有效房号，试试输入 8 位字母数字房号或整段粘贴邀请文案',
          'No valid room code found — enter the 8-character code or paste the invite message'
        )
      );
      return;
    }
    setJoiningByCode(true);
    setJoinError(null);
    try {
      const res = await fetch(`/api/rooms/${encodeURIComponent(roomId)}`);
      if (res.ok) {
        const meta = (await res.json()) as RoomMetaResponse;
        if (!meta.exists) {
          setJoinError(
            t(
              lang,
              `没找到房号 #${roomId.toUpperCase()}，请核对一下有没有输错哦`,
              `Room #${roomId.toUpperCase()} was not found — please double-check the code`
            )
          );
          return;
        }
      }
      audioEngine.stop();
      onEnterRoom(roomId);
    } catch {
      audioEngine.stop();
      onEnterRoom(roomId);
    } finally {
      setJoiningByCode(false);
    }
  };

  const handleForgetRoom = (roomId: string) => {
    removeRecentRoom(roomId);
    setRecentRooms((prev) => prev.filter((r) => r.roomId !== roomId));
  };

  const currentAvatarLabel = AVATARS.find((a) => a.id === avatar);

  return (
    <div className="min-h-screen flex flex-col">
      {/* Compact Header */}
      <header className="w-full max-w-5xl mx-auto px-4 pt-3.5 pb-1 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <img src="/icon.svg" alt="TwoNook" className="w-8 h-8 rounded-xl" />
          <span className="font-serif-editorial text-lg font-semibold tracking-tight">TwoNook</span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShowShareSite(true)}
            className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 rounded-full text-xs font-semibold cursor-pointer transition-transform active:scale-95"
            style={{
              backgroundColor: 'var(--terracotta-soft)',
              border: '1px solid var(--terracotta)',
              color: 'var(--terracotta)',
            }}
          >
            <Share2 className="w-3.5 h-3.5" />
            <span>{t(lang, '分享', 'Share')}</span>
          </button>
          <button
            type="button"
            onClick={onToggleLang}
            className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 rounded-full text-xs font-medium cursor-pointer transition-colors"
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
            className="w-10 h-10 rounded-full flex items-center justify-center cursor-pointer transition-colors"
            style={{
              backgroundColor: 'var(--bg-card)',
              border: '1px solid var(--border-warm)',
              color: 'var(--ink-soft)',
            }}
          >
            {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>
      </header>

      {/* Main Editorial Two-Column Sanctuary (Single Column on Mobile, Above-the-Fold CTA on Both!) */}
      <main className="flex-1 w-full max-w-5xl mx-auto px-4 py-3 sm:py-6 space-y-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-8 items-start">
          {/* Left Stage: Living Windowsill Hero + Calm Editorial Copy */}
          <section className="lg:col-span-7 space-y-4">
            <LandingWindowsillHero lang={lang} isDark={isDark} />

            <div className="space-y-2 px-0.5">
              <h1 className="font-serif-editorial text-2xl sm:text-4xl font-semibold leading-[1.18]">
                {t(lang, '两个人的安静角落', 'A quiet nook for two.')}
              </h1>
              <p
                className="text-sm sm:text-base leading-relaxed max-w-xl"
                style={{ color: 'var(--ink-soft)' }}
              >
                {t(
                  lang,
                  '免下载发链接 3 秒进入。同听一场窗外细雨、轻碰水波纹、玩几道盲盒默契翻牌、一起涂鸦，静静养一扇永不枯萎的治愈窗台。',
                  'Share a link and step inside in 3 seconds. Listen to rain together, send soft ripples, flip blind prompts, sketch side by side, and grow a windowsill that never wilts.'
                )}
              </p>
            </div>

            {/* Understated Editorial Cues (Desktop only above fold, no icon-tile SaaS boxes) */}
            <dl
              className="hidden lg:grid grid-cols-3 gap-5 pt-3"
              style={{ borderTop: '1px solid var(--border-warm)' }}
            >
              <div>
                <dt className="font-serif-editorial text-sm font-semibold">
                  {t(lang, '同听声音与轻碰', 'Ambience & soft ripples')}
                </dt>
                <dd className="text-xs mt-1 leading-relaxed" style={{ color: 'var(--ink-soft)' }}>
                  {t(
                    lang,
                    '10 条立体声白噪音与运动节拍（雨声/海浪/颂钵/圣诞八音盒/慢跑韵律），支持手机锁屏播放。',
                    '10 stereo soundscapes & workout beats (rain, ocean, singing bowl, jog rhythm) with lock-screen play.'
                  )}
                </dd>
              </div>
              <div>
                <dt className="font-serif-editorial text-sm font-semibold">
                  {t(lang, '双人一起玩 & 出图', 'Play & export Polaroids')}
                </dt>
                <dd className="text-xs mt-1 leading-relaxed" style={{ color: 'var(--ink-soft)' }}>
                  {t(
                    lang,
                    '30 秒默契 5 连测、你画我猜、五子棋荣誉奖牌与自由画板，一键存 3:4 拍立得长图。',
                    '30s 5-round quiz, Pictionary, Gomoku medals & shared canvas — all saved as 3:4 Polaroids.'
                  )}
                </dd>
              </div>
              <div>
                <dt className="font-serif-editorial text-sm font-semibold">
                  {t(lang, '零焦虑自律与记忆', 'Calm routine & keepsakes')}
                </dt>
                <dd className="text-xs mt-1 leading-relaxed" style={{ color: 'var(--ink-soft)' }}>
                  {t(
                    lang,
                    '一起运动、晒健康餐、写慢递信，没有断签惩罚，相处久了窗台自然长出风景。',
                    'Move together, share meals & seal slow letters — zero streak guilt, keepsakes only grow.'
                  )}
                </dd>
              </div>
            </dl>
          </section>

          {/* Right Column: Compact 3-Second Create Form (CTA Above the Fold!) */}
          <section className="lg:col-span-5 space-y-3.5">
            <div className="nook-card rounded-[20px] p-4 sm:p-5 space-y-3.5">
              {/* Top 2-Mode Switcher: Create Nook vs Enter by Room Code (above the fold!) */}
              <div
                role="tablist"
                aria-label={t(lang, '开房或输房号进入', 'Create or join by room code')}
                className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl"
                style={{ backgroundColor: 'var(--bg-muted)', border: '1px solid var(--border-warm)' }}
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={cardMode === 'create'}
                  onClick={() => setCardMode('create')}
                  className="min-h-[38px] rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-all"
                  style={{
                    backgroundColor: cardMode === 'create' ? 'var(--bg-card)' : 'transparent',
                    color: cardMode === 'create' ? 'var(--ink)' : 'var(--ink-soft)',
                    boxShadow: cardMode === 'create' ? '0 1px 6px rgba(0,0,0,0.06)' : 'none',
                  }}
                >
                  <Sparkles className="w-3.5 h-3.5" style={{ color: 'var(--terracotta)' }} />
                  <span>{t(lang, '点亮新角落', 'Create a Nook')}</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={cardMode === 'join'}
                  onClick={() => setCardMode('join')}
                  className="min-h-[38px] rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-all"
                  style={{
                    backgroundColor: cardMode === 'join' ? 'var(--bg-card)' : 'transparent',
                    color: cardMode === 'join' ? 'var(--ink)' : 'var(--ink-soft)',
                    boxShadow: cardMode === 'join' ? '0 1px 6px rgba(0,0,0,0.06)' : 'none',
                  }}
                >
                  <KeyRound className="w-3.5 h-3.5" style={{ color: 'var(--sage)' }} />
                  <span>{t(lang, '输房号进入', 'Enter Room Code')}</span>
                </button>
              </div>

              {cardMode === 'join' ? (
                <form onSubmit={(e) => void handleJoinByCode(e)} className="space-y-3.5 pt-1">
                  <div className="space-y-1">
                    <h2 className="font-serif-editorial text-lg font-semibold">
                      {t(lang, '输入房号，3 秒推门进房', 'Enter a room code to step in')}
                    </h2>
                    <p className="text-xs leading-relaxed" style={{ color: 'var(--ink-soft)' }}>
                      {t(
                        lang,
                        '在交友软件、小红书或短信里收到房号？直接输入 8 位房号，或整段粘贴对方发来的文字都会自动识别。',
                        'Got a room code in a chat app or SMS? Enter the 8-character code or paste the whole invite message.'
                      )}
                    </p>
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor={joinId} className="text-xs font-semibold block" style={{ color: 'var(--ink-soft)' }}>
                      {t(lang, '房号 / 邀请文字 / 链接', 'Room code, pasted message, or link')}
                    </label>
                    <input
                      id={joinId}
                      type="text"
                      value={joinCode}
                      onChange={(e) => {
                        setJoinCode(e.target.value);
                        if (joinError) setJoinError(null);
                      }}
                      placeholder={t(lang, '例如：NMGS2C4B 或直接粘贴整段邀请文字', 'e.g. NMGS2C4B or paste invite text')}
                      className="w-full min-h-[48px] px-4 rounded-2xl text-base sm:text-sm font-mono tracking-wide"
                      style={{
                        backgroundColor: 'var(--bg-muted)',
                        color: 'var(--ink)',
                        border: '1px solid var(--border-warm)',
                      }}
                    />
                  </div>

                  {joinError && (
                    <p
                      role="alert"
                      className="text-xs font-medium px-3 py-2 rounded-xl"
                      style={{ backgroundColor: 'var(--terracotta-soft)', color: 'var(--terracotta)' }}
                    >
                      {joinError}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={joiningByCode || !joinCode.trim()}
                    className="w-full min-h-[48px] rounded-2xl text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer transition-transform active:scale-[0.99] disabled:opacity-55"
                    style={{ backgroundColor: 'var(--sage-fill)', color: 'var(--on-sage)' }}
                  >
                    <span>
                      {joiningByCode
                        ? t(lang, '正在寻找这扇窗台…', 'Finding this nook...')
                        : t(lang, '推门进入房间', 'Step Inside')}
                    </span>
                    <ArrowRight className="w-4 h-4" />
                  </button>

                  <p className="text-[11px] text-center" style={{ color: 'var(--ink-faint)' }}>
                    {t(
                      lang,
                      '纯网页免下载 · 无需注册登录 · 仅对你们两人可见',
                      'Browser-only · No signup needed · Private to just you two'
                    )}
                  </p>
                </form>
              ) : (
                <form onSubmit={handleCreate} className="space-y-3.5">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h2 className="font-serif-editorial text-lg font-semibold">
                    {t(lang, '点亮一扇窗台', 'Light up a window')}
                  </h2>
                  <p className="text-xs mt-0.5" style={{ color: 'var(--ink-soft)' }}>
                    {t(lang, '免注册，起个昵称就能生成专属链接与房号', 'No signup — get a private link & room code')}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowVault(true)}
                  className="inline-flex items-center gap-1 min-h-[32px] px-2.5 rounded-full text-[11px] font-semibold shrink-0 cursor-pointer transition-transform active:scale-95"
                  style={{
                    backgroundColor: vaultCode ? 'var(--sage-soft)' : 'var(--bg-muted)',
                    color: vaultCode ? 'var(--sage)' : 'var(--ink-soft)',
                    border: '1px solid var(--border-warm)',
                  }}
                >
                  <Cloud className="w-3 h-3" />
                  <span className="max-w-[110px] truncate">
                    {vaultCode
                      ? vaultAlias
                        ? t(lang, `已同步 · ${vaultAlias}`, `Synced · ${vaultAlias}`)
                        : t(lang, '云端已同步 ✓', 'Synced ✓')
                      : t(lang, '找回角落', 'Restore')}
                  </span>
                </button>
              </div>

              {/* Crystal-clear 3-step How-to-Connect Micro-Stepper */}
              <div
                className="grid grid-cols-3 gap-1.5 rounded-2xl p-2 text-center"
                style={{
                  backgroundColor: 'var(--bg-muted)',
                  border: '1px solid var(--border-warm)',
                }}
              >
                {[
                  { n: '1', zh: '起昵称开角落', en: '1. Open nook' },
                  { n: '2', zh: '发链接或房号', en: '2. Share code' },
                  { n: '3', zh: 'TA 3 秒入座', en: '3. Join in 3s' },
                ].map((s) => (
                  <div
                    key={s.n}
                    className="rounded-xl py-1.5 px-1 text-[11px] font-semibold leading-tight"
                    style={{ backgroundColor: 'var(--bg-card)', color: 'var(--ink-soft)' }}
                  >
                    <span className="inline-block mr-1 font-bold" style={{ color: 'var(--terracotta)' }}>
                      {lang === 'zh' ? `①②③`[Number(s.n) - 1] : ''}
                    </span>
                    {t(lang, s.zh, s.en)}
                  </div>
                ))}
              </div>

              {/* Nickname + Inline Tappable Avatar Badge */}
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
                      `切换头像（当前：${currentAvatarLabel?.zh ?? '小猫'}）`,
                      `Change avatar (current: ${currentAvatarLabel?.en ?? 'Cat'})`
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
                      if (createError) setCreateError(null);
                    }}
                    placeholder={t(lang, '例如：阿柚 / 小满 / Mia', 'e.g. Mia, Kai, Peaches')}
                    className="flex-1 min-w-0 min-h-[48px] px-3.5 rounded-2xl text-base sm:text-sm"
                    style={{
                      backgroundColor: 'var(--bg-muted)',
                      color: 'var(--ink)',
                      border: '1px solid var(--border-warm)',
                    }}
                  />
                </div>

                {/* Progressive Disclosure Avatar Picker */}
                {showAvatarPicker && (
                  <div className="grid grid-cols-6 gap-1.5 pt-1.5">
                    {AVATARS.map((item) => {
                      const selected = avatar === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            setAvatar(item.id);
                            setShowAvatarPicker(false);
                          }}
                          aria-label={t(lang, item.zh, item.en)}
                          aria-pressed={selected}
                          className="min-h-[48px] p-1 rounded-xl flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-all"
                          style={{
                            backgroundColor: selected ? 'var(--sage-soft)' : 'var(--bg-muted)',
                            border: `1.5px solid ${selected ? 'var(--sage)' : 'transparent'}`,
                          }}
                        >
                          <AvatarIcon avatar={item.id} size={28} />
                          <span className="text-[10px]" style={{ color: 'var(--ink-soft)' }}>
                            {t(lang, item.zh, item.en)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Compact 4-Option Relationship Vibe */}
              <div className="space-y-1.5">
                <span className="text-xs font-semibold block" style={{ color: 'var(--ink-soft)' }}>
                  {t(lang, '相处氛围（全关系友好）', 'Vibe (for any pair)')}
                </span>
                <div className="grid grid-cols-2 gap-1.5">
                  {VIBES.map((v) => {
                    const selected = vibe === v.id;
                    const isIcebreaker = v.id === 'icebreaker';
                    return (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => setVibe(v.id)}
                        aria-pressed={selected}
                        className={`${isIcebreaker ? 'col-span-2 flex items-center justify-between gap-2' : ''} min-h-[44px] px-3 py-2 rounded-xl text-left transition-all cursor-pointer active:scale-[0.98]`}
                        style={{
                          backgroundColor: selected ? 'var(--terracotta-soft)' : 'var(--bg-muted)',
                          border: `1.5px solid ${selected ? 'var(--terracotta)' : 'transparent'}`,
                        }}
                      >
                        <div className="min-w-0">
                          <div
                            className="text-xs font-semibold flex items-center gap-1.5"
                            style={{ color: selected ? 'var(--terracotta)' : 'var(--ink)' }}
                          >
                            <span>{isIcebreaker ? '👋 ' : ''}{t(lang, v.zh, v.en)}</span>
                          </div>
                          <div className="text-[11px] truncate" style={{ color: 'var(--ink-soft)' }}>
                            {t(lang, v.descZh, v.descEn)}
                          </div>
                        </div>
                        {isIcebreaker && (
                          <span
                            className="text-[10px] font-semibold px-2 py-0.5 rounded-full shrink-0"
                            style={{
                              backgroundColor: selected ? 'var(--terracotta-fill)' : 'var(--bg-card)',
                              color: selected ? 'var(--on-terracotta)' : 'var(--sage)',
                            }}
                          >
                            {t(lang, '新朋友推荐', 'New friends')}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {createError && (
                <p
                  role="alert"
                  className="text-xs font-medium px-3 py-2 rounded-xl"
                  style={{ backgroundColor: 'var(--terracotta-soft)', color: 'var(--terracotta)' }}
                >
                  {createError}
                </p>
              )}

              {/* Primary CTA — Always Visible Above the Fold! */}
              <button
                type="submit"
                disabled={creating}
                className="w-full min-h-[48px] rounded-2xl text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer transition-transform active:scale-[0.99] disabled:opacity-60"
                style={{ backgroundColor: 'var(--sage-fill)', color: 'var(--on-sage)' }}
              >
                <span>
                  {creating
                    ? t(lang, '正在点亮窗台…', 'Opening your nook...')
                    : vibe === 'icebreaker'
                    ? t(lang, '生成 30 秒破冰链接', 'Create 30s Icebreaker Link')
                    : t(lang, '留一个两人角落', 'Create a Nook')}
                </span>
                <ArrowRight className="w-4 h-4" />
              </button>

              {/* Play-First Suspense Shortcuts — finish 1 quick round & send an irresistible link! */}
              <div className="space-y-1.5 pt-0.5">
                <div className="text-[11px] font-medium text-center" style={{ color: 'var(--ink-soft)' }}>
                  {t(lang, '或者先玩一局，带着悬念甩链接给 TA ↓', 'Or play first & send a suspense challenge ↓')}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={creating}
                    onClick={() => void createNookWithMode('quiz')}
                    className="min-h-[40px] px-2.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-transform active:scale-95 disabled:opacity-55"
                    style={{
                      backgroundColor: 'var(--terracotta-soft)',
                      color: 'var(--terracotta)',
                      border: '1px solid var(--border-warm)',
                    }}
                  >
                    <Zap className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{t(lang, '先测 5 题默契', '5-Round Quiz')}</span>
                  </button>
                  <button
                    type="button"
                    disabled={creating}
                    onClick={() => void createNookWithMode('pictionary')}
                    className="min-h-[40px] px-2.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-transform active:scale-95 disabled:opacity-55"
                    style={{
                      backgroundColor: 'var(--sage-soft)',
                      color: 'var(--sage)',
                      border: '1px solid var(--border-warm)',
                    }}
                  >
                    <Brush className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{t(lang, '先画一笔给 TA 猜', 'Draw & Tease')}</span>
                  </button>
                </div>
              </div>

              {/* Optional 4-digit Passcode Toggle tucked neatly below CTA */}
              <div className="pt-0.5">
                <button
                  type="button"
                  onClick={() => setShowPasscode((v) => !v)}
                  className="inline-flex items-center gap-1.5 min-h-[40px] text-xs font-medium cursor-pointer"
                  style={{ color: 'var(--ink-soft)' }}
                >
                  <KeyRound className="w-3.5 h-3.5" />
                  {showPasscode
                    ? t(lang, '收起 4 位角落口令', 'Hide optional passcode')
                    : t(lang, '可选：加一道 4 位角落口令', 'Optional: add a 4-digit passcode')}
                </button>

                {showPasscode && (
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={4}
                    aria-label={t(lang, '4 位数字口令', '4-digit passcode')}
                    value={passcode}
                    onChange={(e) => setPasscode(e.target.value.replace(/\D/g, '').slice(0, 4))}
                    placeholder={t(lang, '输入 4 位数字（例如 1024）', '4 digits (e.g. 1024)')}
                    className="mt-1.5 w-full min-h-[44px] px-3.5 rounded-xl text-base sm:text-sm"
                    style={{
                      backgroundColor: 'var(--bg-muted)',
                      color: 'var(--ink)',
                      border: '1px solid var(--border-warm)',
                    }}
                  />
                )}
              </div>
                </form>
              )}
            </div>

            {/* Recent 1-on-1 Nooks with Smart Priority Sorting, Filters & Cloud Backup */}
            {recentRooms.length > 0 ? (
              <div className="nook-card rounded-[20px] p-4">
                <NookListContent
                  lang={lang}
                  rooms={recentRooms}
                  statuses={roomStatuses}
                  loading={refreshingStatuses}
                  vaultCode={vaultCode}
                  onOpenVault={() => setShowVault(true)}
                  onSelectRoom={(id) => {
                    audioEngine.stop();
                    onEnterRoom(id);
                  }}
                  onRemoveRoom={handleForgetRoom}
                  onRefresh={() => void refreshRoomStatuses(recentRooms)}
                />
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setShowVault(true)}
                className="w-full nook-card rounded-[20px] px-4 min-h-[46px] flex items-center justify-between gap-2 text-left cursor-pointer transition-all active:scale-[0.99]"
              >
                <span className="inline-flex items-center gap-2 min-w-0">
                  <Cloud className="w-4 h-4 shrink-0" style={{ color: 'var(--sage)' }} />
                  <span className="text-xs truncate" style={{ color: 'var(--ink-soft)' }}>
                    {t(
                      lang,
                      '之前建过角落或换了设备？用别名与专属密码找回全部列表',
                      'Had nooks on another device? Restore with your alias & PIN'
                    )}
                  </span>
                </span>
                <span className="text-xs font-semibold shrink-0" style={{ color: 'var(--terracotta)' }}>
                  {t(lang, '找回', 'Restore')}
                </span>
              </button>
            )}
          </section>
        </div>

        {/* Lit Windows Hallway (Async Stranger Serendipity — zero cold-start waiting!) */}
        <HallwaySection lang={lang} onEnterRoom={onEnterRoom} />

        {/* Mobile Editorial Summary Lines (Clean Typography, Zero Boxed SaaS Cards) */}
        <dl
          className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 lg:hidden"
          style={{ borderTop: '1px solid var(--border-warm)' }}
        >
          <div>
            <dt className="font-serif-editorial text-sm font-semibold">
              {t(lang, '同听声音与轻碰', 'Ambience & soft ripples')}
            </dt>
            <dd className="text-xs mt-1 leading-relaxed" style={{ color: 'var(--ink-soft)' }}>
              {t(
                lang,
                '10 条立体声白噪音与运动节拍（雨声/海浪/颂钵/圣诞八音盒/慢跑韵律），支持手机锁屏播放。',
                '10 stereo soundscapes & workout beats (rain, ocean, singing bowl, jog rhythm) with lock-screen play.'
              )}
            </dd>
          </div>
          <div>
            <dt className="font-serif-editorial text-sm font-semibold">
              {t(lang, '双人一起玩 & 出图', 'Play & export Polaroids')}
            </dt>
            <dd className="text-xs mt-1 leading-relaxed" style={{ color: 'var(--ink-soft)' }}>
              {t(
                lang,
                '30 秒默契 5 连测、你画我猜、五子棋荣誉奖牌与自由画板，一键存 3:4 拍立得长图。',
                '30s 5-round quiz, Pictionary, Gomoku medals & shared canvas — all saved as 3:4 Polaroids.'
              )}
            </dd>
          </div>
          <div>
            <dt className="font-serif-editorial text-sm font-semibold">
              {t(lang, '零焦虑自律与记忆', 'Calm routine & keepsakes')}
            </dt>
            <dd className="text-xs mt-1 leading-relaxed" style={{ color: 'var(--ink-soft)' }}>
              {t(
                lang,
                '一起运动、晒健康餐、写慢递信，没有断签惩罚，相处久了窗台自然长出风景。',
                'Move together, share meals & seal slow letters — zero streak guilt, keepsakes only grow.'
              )}
            </dd>
          </div>
        </dl>
      </main>

      <footer className="py-5 px-4 text-center text-xs flex flex-col sm:flex-row items-center justify-center gap-2.5" style={{ color: 'var(--ink-faint)' }}>
        <span>TwoNook · {t(lang, '无焦虑打卡 · 温柔陪伴', 'No streaks, no guilt — just quiet company')}</span>
        <div className="flex items-center gap-2 flex-wrap justify-center">
          <button
            type="button"
            onClick={() => setShowShareSite(true)}
            className="inline-flex items-center gap-1.5 min-h-[36px] px-3.5 rounded-full text-xs font-semibold cursor-pointer transition-transform active:scale-95"
            style={{
              backgroundColor: 'var(--terracotta-soft)',
              color: 'var(--terracotta)',
              border: '1px solid var(--border-warm)',
            }}
          >
            <Share2 className="w-3.5 h-3.5" />
            {t(lang, '安利给朋友', 'Share TwoNook')}
          </button>
          <button
            type="button"
            onClick={() => setShowFeedback(true)}
            className="inline-flex items-center gap-1.5 min-h-[36px] px-3.5 rounded-full text-xs font-semibold cursor-pointer transition-transform active:scale-95"
            style={{
              backgroundColor: 'var(--bg-card)',
              color: 'var(--sage)',
              border: '1px solid var(--border-warm)',
            }}
          >
            <MessageSquareHeart className="w-3.5 h-3.5" style={{ color: 'var(--terracotta)' }} />
            {t(lang, '给 TwoNook 提点建议', 'Send feedback')}
          </button>
          <button
            type="button"
            onClick={() => {
              setUnreadChangelog(false);
              setShowChangelog(true);
            }}
            className="relative inline-flex items-center gap-1.5 min-h-[36px] px-3.5 rounded-full text-xs font-semibold cursor-pointer transition-transform active:scale-95"
            style={{
              backgroundColor: 'var(--bg-card)',
              color: 'var(--ink-soft)',
              border: '1px solid var(--border-warm)',
            }}
          >
            <Sparkles className="w-3.5 h-3.5" style={{ color: 'var(--sage)' }} />
            <span>{t(lang, `最近更新 ${APP_VERSION}`, `What’s new ${APP_VERSION}`)}</span>
            {unreadChangelog && (
              <span
                className="w-2 h-2 rounded-full"
                style={{ backgroundColor: 'var(--terracotta-fill)' }}
                aria-hidden="true"
              />
            )}
          </button>
        </div>
      </footer>

      {showChangelog && (
        <Suspense fallback={null}>
          <ChangelogModal lang={lang} onClose={() => setShowChangelog(false)} />
        </Suspense>
      )}

      {showFeedback && (
        <Suspense fallback={null}>
          <FeedbackModal lang={lang} page="home" onClose={() => setShowFeedback(false)} />
        </Suspense>
      )}

      {showShareSite && (
        <Suspense fallback={null}>
          <ShareSiteModal lang={lang} onClose={() => setShowShareSite(false)} />
        </Suspense>
      )}

      {showVault && (
        <Suspense fallback={null}>
          <NookVaultModal
            lang={lang}
            onSynced={() => {
              const latest = loadRecentRooms();
              setRecentRooms(latest);
              setVaultCode(loadVaultCode());
      setVaultAlias(loadVaultAlias());
              if (latest.length > 0) void refreshRoomStatuses(latest);
            }}
            onClose={() => {
              setVaultCode(loadVaultCode());
      setVaultAlias(loadVaultAlias());
              setShowVault(false);
            }}
          />
        </Suspense>
      )}
    </div>
  );
}

import { isSession } from '@shared/personalKey';
import { dismissReport, reportRoom, useReport } from '@web/lib/report';
import { randomAlias } from '@web/lib/aliases';
import { lazy, Suspense, useCallback, useEffect, useId, useState } from 'react';
import { APP_VERSION } from '@shared/version';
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
  loadSeatTokens,
  loadVaultAlias,
  loadVaultCode,
  recordRecentRoom,
  removeRecentRoom,
  saveRoomProfile,
  syncCloudVault,
  type RecentRoom,
} from '@web/lib/storage';
import { ArrowRight, Brush, Cloud, Dices, Globe, KeyRound, MessageSquareHeart, Moon, Pencil, Share2, Sparkles, Sun, Zap } from 'lucide-react';
import { ModalLoadingFallback } from './ModalLoadingFallback';
import { AvatarIcon } from './AvatarIcon';
import { LandingWindowsillHero } from './LandingWindowsillHero';
import { NookListContent } from './NookListContent';

const SyncBurstOverlay = lazy(() =>
  import('./SyncBurstOverlay').then((m) => ({ default: m.SyncBurstOverlay }))
);

const HOME_VIBE_IDS: RelationshipVibe[] = ['justus', 'couple', 'besties', 'icebreaker'];
const HOME_VIBES = VIBES.filter((v) => HOME_VIBE_IDS.includes(v.id));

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
  onEnterRoom: (roomId: string, startMode?: 'quiz' | 'pictionary' | 'reclaim') => void;
}

export function LandingView({
  lang,
  isDark,
  onToggleLang,
  onToggleTheme,
  onEnterRoom,
}: LandingViewProps) {
  const savedProfile = loadGlobalProfile();
  const report = useReport();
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

  const [cardMode, setCardMode] = useState<'create' | 'join' | 'reclaim'>('create');
  const [returningFormOpen, setReturningFormOpen] = useState(false);
  const [closedNotice, setClosedNotice] = useState<boolean>(() => {
    try {
      const flag = sessionStorage.getItem('twonook:closed-nook-notice');
      if (flag) {
        sessionStorage.removeItem('twonook:closed-nook-notice');
        return true;
      }
    } catch {
      // ignore
    }
    return false;
  });
  const [singleRoom, setSingleRoom] = useState(false);
  const recovering = cardMode === 'reclaim';
  const [joinCode, setJoinCode] = useState('');

  const [joinError, setJoinError] = useState<string | null>(null);
  const [showFeedback, setShowFeedback] = useState(false);
  const [showShareSite, setShowShareSite] = useState(false);
  const [showVault, setShowVault] = useState(false);
  const [showChangelog, setShowChangelog] = useState(false);
  const [heroFireworks, setHeroFireworks] = useState<number | null>(null);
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

  // Warm the personal key / cloud vault modal in idle time so tapping "Recover" opens instantly.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      void import('./NookVaultModal').catch(() => {});
    }, 1400);
    return () => window.clearTimeout(timer);
  }, []);

  const refreshRoomStatuses = useCallback(async (roomsToQuery: RecentRoom[]) => {
    if (roomsToQuery.length === 0) return;
    setRefreshingStatuses(true);
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 10_000);
    try {
      const roomIds = roomsToQuery.map((r) => r.roomId);
      const res = await fetch('/api/rooms/status', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          roomIds,
          memberIds: loadRoomMemberIdMap(roomIds),
          seatTokens: loadSeatTokens(roomIds),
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
      window.clearTimeout(timer);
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
      void syncCloudVault(linkedCode).catch(() => {});
    }
    return () => window.removeEventListener('twonook:vault-updated', syncAndReload);
  }, [refreshRoomStatuses]);

  // Warm up RoomView right after Landing paints so entering/creating a nook is instant
  useEffect(() => {
    const timer = window.setTimeout(() => {
      void import('./RoomView').catch(() => {});
    }, 700);
    return () => window.clearTimeout(timer);
  }, []);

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
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 12_000);
    try {
      const res = await fetch('/api/rooms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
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
        seatToken: data.seatToken,
        nickname: cleanName,
        avatar,
      });
      recordRecentRoom(data.roomId, { vibe });
      onEnterRoom(data.roomId, initialMode);
    } catch (err) {
      const isAbort = err instanceof Error && err.name === 'AbortError';
      setCreateError(
        isAbort
          ? t(lang, '网络连接超时了，请检查网络后再点一次', 'Connection timed out — please check your network and try again')
          : err instanceof Error
          ? err.message
          : t(lang, '创建失败，请稍后重试', 'Could not create nook, please try again')
      );
    } finally {
      window.clearTimeout(timer);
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
    // JoinRoomView owns the single lookup, including retry and missing-room states.
    audioEngine.stop();
    onEnterRoom(roomId, recovering ? 'reclaim' : undefined);
  };

  const handleForgetRoom = (roomId: string) => {
    removeRecentRoom(roomId);
    setRecentRooms((prev) => prev.filter((r) => r.roomId !== roomId));
  };

  const resume = (() => {
    const alive = recentRooms.filter((r) => {
      const st = roomStatuses[r.roomId];
      return st?.exists !== false && !st?.closed;
    });
    if (alive.length === 0) return undefined;
    const now = Date.now();
    let best = alive[0];
    let bestScore = -1;
    for (const r of alive) {
      const st = roomStatuses[r.roomId];
      let score = 0;
      if (st?.partnerOnline) score += 4;
      if (st?.promptWaitingOnMe || st?.capsuleNeedsAttention) score += 3;
      if (st?.latestWhisper && now - st.latestWhisper.createdAt < 48 * 3600 * 1000) score += 2;
      if (score > bestScore) {
        bestScore = score;
        best = r;
      }
    }
    return best;
  })();

  const resumeStatus = resume ? roomStatuses[resume.roomId] : undefined;
  const resumePartnerName =
    resume?.customLabel ||
    resumeStatus?.partnerSummary?.nickname ||
    resume?.partnerName ||
    (resume ? `#${resume.roomId.toUpperCase()}` : '');
  const resumeHook = (() => {
    if (!resume) return '';
    const st = resumeStatus;
    if (st?.partnerOnline) {
      return t(lang, '此刻在线 · 正在角落里等你', 'Online now · waiting in the nook');
    }
    if (st?.promptWaitingOnMe) {
      return t(lang, 'TA 锁好了答案，等你来翻牌', 'Waiting for your answer to flip');
    }
    if (st?.capsuleNeedsAttention) {
      return t(lang, '有一封来信或回信等你查看', 'A letter or reply is waiting to open');
    }
    if (st?.latestWhisper?.text) {
      const snippet = st.latestWhisper.text.slice(0, 22);
      return t(lang, `留了纸条：「${snippet}」`, `Left a note: “${snippet}”`);
    }
    const lastSeen = st?.partnerSummary?.lastSeenAt ?? st?.lastActivityAt;
    if (lastSeen) {
      const mins = Math.max(0, Math.floor((Date.now() - lastSeen) / 60000));
      if (mins < 3) return t(lang, '刚刚还来过', 'Was just here');
      if (mins < 60) return t(lang, `${mins} 分钟前来过`, `Visited ${mins}m ago`);
      const hrs = Math.floor(mins / 60);
      if (hrs < 24) return t(lang, `${hrs} 小时前来过`, `Visited ${hrs}h ago`);
    }
    return t(lang, '窗台一切如常，随时可以推门回去', 'Everything is right where you left it');
  })();
  const isReturningUser = recentRooms.length > 0;
  const showFormCard = !isReturningUser || returningFormOpen;
  const currentAvatarLabel = AVATARS.find((a) => a.id === avatar);

  const handlePreviewFireworks = () => {
    audioEngine.unlock();
    audioEngine.playGentleChime('jingle');
    audioEngine.playGentleChime('reveal');
    setHeroFireworks((c) => (c ?? 0) + 1);
    window.setTimeout(() => setHeroFireworks(null), 3800);
  };

  return (
    <div className="min-h-screen flex flex-col">
      {heroFireworks !== null && (
        <Suspense fallback={null}>
          <SyncBurstOverlay
            lang={lang}
            burstCount={heroFireworks}
            effect="fireworks"
            preview
            isDark={isDark}
          />
        </Suspense>
      )}
      {/* Compact Header */}
      <header className="w-full max-w-5xl mx-auto px-4 pt-3.5 pb-1 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <img src="/icon.svg" alt="TwoNook" className="w-8 h-8 rounded-xl" />
          <span className="font-serif-editorial text-lg font-semibold tracking-tight">TwoNook</span>
        </div>

        <div className="flex items-center gap-1.5">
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
      <main className="flex-1 w-full max-w-5xl mx-auto px-4 py-2.5 sm:py-6 space-y-6">
        {closedNotice && (
          <div
            role="status"
            className="flex flex-wrap items-center gap-3 p-3 rounded-xl text-sm"
            style={{ backgroundColor: 'var(--sage-soft)', border: '1px solid var(--border-warm)' }}
          >
            <span className="flex-1 text-xs leading-relaxed">
              {t(
                lang,
                '已安静结束本次相遇并关闭角落，对方打开时会收到温和提示。',
                'Encounter ended gently. This nook is now closed.'
              )}
            </span>
            <button
              type="button"
              className="min-h-[40px] px-2 text-xs font-semibold cursor-pointer"
              style={{ color: 'var(--sage)' }}
              onClick={() => setClosedNotice(false)}
            >
              {t(lang, '知道了', 'Got it')}
            </button>
          </div>
        )}
        {report && (
          <div role="status" className="flex flex-wrap items-center gap-3 p-3 rounded-xl text-sm" style={{backgroundColor:'var(--bg-card)'}}>
            <span className="flex-1">{report.state === 'failed'
              ? t(lang, '已离开角落，举报未确认送达。', 'You left the nook. Report delivery unconfirmed.')
              : report.state === 'sent' ? t(lang, '已离开角落，举报已送达。', 'You left the nook. Report received.')
              : t(lang, '已离开角落，正在提交举报…', 'You left the nook. Sending report…')}</span>
            {report.state === 'failed' && <button className="min-h-[44px] px-2 font-semibold" onClick={() => void reportRoom(report.roomId, report.lang)}>{t(lang, '重试举报', 'Retry report')}</button>}
            <button className="min-h-[44px] px-2" onClick={dismissReport}>{t(lang, '关闭', 'Dismiss')}</button>
          </div>
        )}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-8 items-start">
          {/* Left Stage: Living Windowsill Hero + Calm Editorial Copy */}
          <section className="lg:col-span-7 space-y-3 sm:space-y-4">
            <LandingWindowsillHero
              lang={lang}
              isDark={isDark}
              compact
              onPreviewFireworks={handlePreviewFireworks}
            />

            <div className="space-y-1.5 px-0.5">
              <h1 className="font-serif-editorial text-2xl sm:text-4xl font-semibold leading-[1.16]">
                {t(lang, '两个人的安静角落', 'A quiet nook for two.')}
              </h1>
              <p
                className="text-xs sm:text-base leading-relaxed max-w-xl"
                style={{ color: 'var(--ink-soft)' }}
              >
                {t(
                  lang,
                  '免下载发链接 3 秒同屏。同听一场雨、玩几道默契翻牌、写慢递书信，养一扇永不枯萎的治愈窗台。',
                  'Share a link and step inside in 3 seconds. Listen to rain, flip blind prompts, exchange slow letters, and grow a windowsill that never wilts.'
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
                  {t(lang, '同听细雨与轻碰', 'Ambience & soft ripples')}
                </dt>
                <dd className="text-xs mt-1 leading-relaxed" style={{ color: 'var(--ink-soft)' }}>
                  {t(
                    lang,
                    '一起听细雨、海浪、暖炉或山泉，锁屏也能继续听。',
                    'Share rain, waves, a crackling fire or a stream, even with your screen locked.'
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
                  {t(lang, '慢递书信与窗台记忆', 'Slow letters & keepsakes')}
                </dt>
                <dd className="text-xs mt-1 leading-relaxed" style={{ color: 'var(--ink-soft)' }}>
                  {t(
                    lang,
                    '即刻寄达或约定拆封的来回书信、拍立得画墙，没有断签惩罚，相处久了窗台自然长出风景。',
                    'Instant or future-dated letters and a Polaroid memory wall — zero streak guilt, keepsakes only grow.'
                  )}
                </dd>
              </div>
            </dl>
          </section>

          {/* Right Column: Returning-User Welcome Home OR New-User 3-Second Create Form */}
          <section className="lg:col-span-5 space-y-4">
            {isReturningUser && (
              <div className="nook-stage rounded-[20px] p-4 sm:p-5 space-y-3.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <h2 className="font-serif-editorial text-lg font-semibold truncate">
                      {savedProfile?.nickname
                        ? t(lang, `${savedProfile.nickname}，欢迎回来`, `Welcome back, ${savedProfile.nickname}`)
                        : t(lang, '欢迎回到你的角落', 'Welcome back')}
                    </h2>
                    <p className="text-xs mt-0.5" style={{ color: 'var(--ink-soft)' }}>
                      {t(lang, `本机保存了 ${recentRooms.length} 个角落`, `${recentRooms.length} saved ${recentRooms.length === 1 ? 'nook' : 'nooks'} here`)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowVault(true)}
                    className="inline-flex items-center gap-1 min-h-[40px] px-2.5 rounded-full text-xs font-medium shrink-0 cursor-pointer"
                    style={{ backgroundColor: 'var(--sage-soft)', color: 'var(--sage)' }}
                  >
                    <Cloud size={14} aria-hidden="true" />
                    <span className="max-w-[100px] truncate">
                      {vaultCode
                        ? isSession(vaultCode)
                          ? t(lang, '个人钥匙', 'My key')
                          : vaultAlias || t(lang, '云端已绑定', 'Linked')
                        : t(lang, '备份/找回', 'Backup')}
                    </span>
                  </button>
                </div>

                {resume && (
                  <div
                    className="rounded-2xl p-3.5 space-y-3"
                    style={{ backgroundColor: 'var(--bg-muted)', border: '1px solid var(--border-warm)' }}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 relative"
                        style={{ backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-warm)' }}
                      >
                        <AvatarIcon
                          avatar={resumeStatus?.partnerSummary?.avatar ?? avatar}
                          size={30}
                        />
                        {resumeStatus?.partnerOnline && (
                          <span
                            aria-hidden="true"
                            className="w-2.5 h-2.5 rounded-full absolute -top-0.5 -right-0.5 ring-2 ring-white"
                            style={{ backgroundColor: 'var(--sage-fill)' }}
                          />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-semibold truncate">
                          {resume.customLabel
                            ? resume.customLabel
                            : resumeStatus?.partnerSummary?.nickname || resume.partnerName
                            ? t(lang, `与 ${resumePartnerName} 的角落`, `Nook with ${resumePartnerName}`)
                            : resumePartnerName}
                        </div>
                        <p className="text-xs truncate mt-0.5" style={{ color: 'var(--ink-soft)' }}>
                          {resumeHook}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        audioEngine.stop();
                        onEnterRoom(resume.roomId);
                      }}
                      className="w-full min-h-[46px] flex items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold cursor-pointer transition-transform active:scale-[0.99]"
                      style={{ backgroundColor: 'var(--sage-fill)', color: 'var(--on-sage)' }}
                    >
                      <span>{t(lang, '回到上次的角落', 'Continue your last nook')}</span>
                      <ArrowRight aria-hidden="true" className="w-4 h-4" />
                    </button>
                  </div>
                )}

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
            )}

            <div className={`${isReturningUser ? 'nook-card' : 'nook-stage'} rounded-[20px] p-4 sm:p-5 space-y-3`}>
              <div
                role="group"
                aria-label={t(lang, '选择进入方式', 'Choose how to enter')}
                className="grid grid-cols-3 gap-1 p-1 rounded-2xl"
                style={{ backgroundColor: 'var(--bg-muted)' }}
              >
                {(['create', 'join', 'reclaim'] as const).map((mode) => {
                  const active = showFormCard && cardMode === mode;
                  return (
                    <button
                      key={mode}
                      type="button"
                      aria-pressed={active}
                      onClick={() => {
                        if (isReturningUser && returningFormOpen && cardMode === mode) {
                          setReturningFormOpen(false);
                        } else {
                          setCardMode(mode);
                          setReturningFormOpen(true);
                        }
                        setJoinError(null);
                        setSingleRoom(false);
                      }}
                      className="min-h-[40px] rounded-xl text-xs font-semibold cursor-pointer transition-colors"
                      style={{
                        backgroundColor: active ? 'var(--bg-card)' : 'transparent',
                        color: active ? 'var(--ink)' : 'var(--ink-soft)',
                        boxShadow: active ? '0 1px 4px rgba(0,0,0,0.08)' : 'none',
                      }}
                    >
                      {mode === 'create' ? t(lang, '点亮新角落', 'Create')
                        : mode === 'join' ? t(lang, '输房号进入', 'Join')
                        : t(lang, '找回角落', 'Recover')}
                    </button>
                  );
                })}
              </div>

              {showFormCard && (cardMode !== 'create' ? (
                <form onSubmit={(e) => void handleJoinByCode(e)} className="space-y-3.5 pt-1">
                  {recovering && (<>
                    <p className="text-sm">{t(lang, '用绑定邮箱或专属名，找回已关联的角落。', 'Recover linked nooks with your email or name and password.')}</p>
                    <button type="button" onClick={() => setShowVault(true)}
                      className="w-full min-h-[44px] rounded-2xl text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
                      style={{ color: 'var(--on-sage)', backgroundColor: 'var(--sage-fill)' }}>
                      <Cloud aria-hidden="true" size={16} />
                      {t(lang, '找回我的所有角落', 'Recover all my nooks')}
                    </button>
                    <button type="button" aria-expanded={singleRoom} onClick={() => setSingleRoom(!singleRoom)} className="w-full min-h-11 font-semibold text-sm cursor-pointer">
                      {t(lang, '仅找回一个角落', 'Recover just one nook')}
                    </button>
                  </>)}
                  {(!recovering || singleRoom) && <>
                  <div className="space-y-1">
                    {!recovering && <h2 className="font-serif-editorial text-lg font-semibold">
                      {t(lang, '输入房号，3 秒推门进房', 'Enter a room code to step in')}
                    </h2>}
                    <p className="text-xs leading-relaxed" style={{ color: 'var(--ink-soft)' }}>
                      {recovering ? t(lang,
                        '没有个人钥匙？输入房号或原链接，再用本房的 4 位座位码找回。',
                        'Enter a room code or paste the original link, then use your four-digit seat code.'
                      ) : t(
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
                      placeholder={t(lang, '输入房号或粘贴链接', 'Room code or link')}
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
                    disabled={!joinCode.trim()}
                    className="w-full min-h-[48px] rounded-2xl text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer transition-transform active:scale-[0.99] disabled:opacity-55"
                    style={{ backgroundColor: 'var(--sage-fill)', color: 'var(--on-sage)' }}
                  >
                    <span>
                      {recovering ? t(lang, '下一步，验证座位码', 'Verify seat code') : t(lang, '推门进入房间', 'Step Inside')}
                    </span>
                    <ArrowRight className="w-4 h-4" />
                  </button>

                  </>}
                  {!recovering && (
                  <p className="text-xs text-center" style={{ color: 'var(--ink-faint)' }}>
                    {t(
                      lang,
                      '纯网页免下载 · 无需注册登录 · 仅对你们两人可见',
                      'Browser-only · No signup needed · Private to just you two'
                    )}
                  </p>
                  )}
                </form>
              ) : (
                <form onSubmit={handleCreate} className="space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h2 className="font-serif-editorial text-lg font-semibold">
                    {t(lang, '点亮一扇窗台', 'Light up a window')}
                  </h2>
                  <p className="text-xs mt-0.5" style={{ color: 'var(--ink-soft)' }}>
                    {t(lang, '起个昵称开房，发链接或房号给 TA 即可 3 秒同屏', 'Pick a nickname, then share the link or room code')}
                  </p>
                </div>
                {vaultCode && (
                  <button type="button" onClick={() => setShowVault(true)}
                    className="inline-flex items-center gap-1 min-h-[40px] px-2.5 rounded-full text-xs font-medium shrink-0 cursor-pointer"
                    style={{ backgroundColor: 'var(--sage-soft)', color: 'var(--sage)' }}>
                    <Cloud size={14} aria-hidden="true" />
                    <span className="max-w-[100px] truncate">
                      {isSession(vaultCode) ? t(lang, '个人钥匙', 'My key') : vaultAlias || t(lang, '云端已绑定', 'Linked')}
                    </span>
                  </button>
                )}
              </div>

              {/* Nickname + Inline Tappable Avatar Badge */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between -my-1">
                <label htmlFor={nicknameId} className="text-xs font-semibold block" style={{ color: 'var(--ink-soft)' }}>
                  {t(lang, '你的昵称与头像', 'Your nickname & avatar')}
                </label>
                <button type="button" className="min-h-[40px] inline-flex items-center gap-1 text-xs font-semibold px-2 cursor-pointer"
                  style={{ color: 'var(--sage)' }} onClick={() => {
                    const alias = randomAlias(lang, nickname);
                    setNickname(alias.name);
                    setAvatar(alias.avatar);
                    setCreateError(null);
                  }}>
                  <Dices aria-hidden="true" className="w-4 h-4" />{t(lang, '随个代号', 'Random alias')}
                </button>
                </div>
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
                          <span className="text-[11px]" style={{ color: 'var(--ink-soft)' }}>
                            {t(lang, item.zh, item.en)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Compact 1-Row Relationship Vibe Strip (saves ~160px on mobile so CTA stays above the fold!) */}
              <div className="space-y-1.5">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-xs font-semibold" style={{ color: 'var(--ink-soft)' }}>
                    {t(lang, '相处氛围', 'Vibe')}
                  </span>
                  <span className="text-xs truncate" style={{ color: 'var(--ink-faint)' }}>
                    {(() => {
                      const activeVibe = VIBES.find((item) => item.id === vibe);
                      return activeVibe ? t(lang, activeVibe.descZh, activeVibe.descEn) : '';
                    })()}
                  </span>
                </div>
                <div
                  role="group"
                  aria-label={t(lang, '选择相处氛围', 'Choose relationship vibe')}
                  className="flex flex-wrap items-center gap-1.5"
                >
                  {HOME_VIBES.map((v) => {
                    const selected = vibe === v.id;
                    const isIcebreaker = v.id === 'icebreaker';
                    return (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => setVibe(v.id)}
                        aria-pressed={selected}
                        className="min-h-[36px] px-2.5 rounded-full text-xs font-semibold whitespace-nowrap cursor-pointer transition-all active:scale-95"
                        style={{
                          backgroundColor: selected
                            ? isIcebreaker
                              ? 'var(--terracotta-soft)'
                              : 'var(--sage-soft)'
                            : 'var(--bg-muted)',
                          color: selected
                            ? isIcebreaker
                              ? 'var(--terracotta)'
                              : 'var(--sage)'
                            : 'var(--ink-soft)',
                          border: `1.5px solid ${
                            selected
                              ? isIcebreaker
                                ? 'var(--terracotta)'
                                : 'var(--sage)'
                              : 'transparent'
                          }`,
                        }}
                      >
                        {isIcebreaker ? '👋 ' : ''}{t(lang, v.zh, v.en)}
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

              {/* Primary CTA — Unmistakable #1 Action Above the Fold! */}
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

              {/* Quiet Secondary Shortcuts (Low visual weight so Primary CTA stays dominant) */}
              <div className="flex items-center justify-between gap-2 pt-0.5 text-xs">
                <div className="flex items-center gap-2 min-w-0 flex-wrap">
                  <button
                    type="button"
                    disabled={creating}
                    onClick={() => void createNookWithMode('quiz')}
                    className="inline-flex items-center gap-1 min-h-[34px] px-2.5 rounded-full text-xs font-medium cursor-pointer transition-colors disabled:opacity-55"
                    style={{ backgroundColor: 'var(--bg-muted)', color: 'var(--ink-soft)' }}
                  >
                    <Zap className="w-3 h-3 shrink-0" style={{ color: 'var(--terracotta)' }} />
                    <span>{t(lang, '先测 5 题', '5-Q first')}</span>
                  </button>
                  <button
                    type="button"
                    disabled={creating}
                    onClick={() => void createNookWithMode('pictionary')}
                    className="inline-flex items-center gap-1 min-h-[34px] px-2.5 rounded-full text-xs font-medium cursor-pointer transition-colors disabled:opacity-55"
                    style={{ backgroundColor: 'var(--bg-muted)', color: 'var(--ink-soft)' }}
                  >
                    <Brush className="w-3 h-3 shrink-0" style={{ color: 'var(--sage)' }} />
                    <span>{t(lang, '先画一笔', 'Draw first')}</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setShowPasscode((v) => !v)}
                  className="inline-flex items-center gap-1 min-h-[34px] px-2 text-xs font-medium cursor-pointer shrink-0"
                  style={{ color: 'var(--ink-faint)' }}
                >
                  <KeyRound className="w-3.5 h-3.5" />
                  <span>{showPasscode ? t(lang, '收起口令', 'Hide PIN') : t(lang, '加口令', 'PIN')}</span>
                </button>
              </div>

              {showPasscode && (
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={4}
                  aria-label={t(lang, '4 位数字口令', '4-digit passcode')}
                  value={passcode}
                  onChange={(e) => setPasscode(e.target.value.replace(/\D/g, '').slice(0, 4))}
                  placeholder={t(lang, '输入 4 位数字口令（例如 1024）', 'Optional 4-digit PIN (e.g. 1024)')}
                  className="w-full min-h-[44px] px-3.5 rounded-xl text-base sm:text-sm"
                  style={{
                    backgroundColor: 'var(--bg-muted)',
                    color: 'var(--ink)',
                  }}
                />
              )}
              <p className="text-[11px] text-center leading-relaxed" style={{ color: 'var(--ink-faint)' }}>
                {t(
                  lang,
                  '约 90 天无互动后清理，主动关闭后 7 天清理',
                  'Cleared after about 90 quiet days, or 7 days after closing'
                )}
              </p>
                </form>
              ))}
            </div>
          </section>
        </div>

        {/* Mobile Editorial Summary Lines (Clean Typography, Zero Boxed SaaS Cards) */}
        <dl
          className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 lg:hidden"
          style={{ borderTop: '1px solid var(--border-warm)' }}
        >
          <div>
            <dt className="font-serif-editorial text-sm font-semibold">
              {t(lang, '同听细雨与轻碰', 'Ambience & soft ripples')}
            </dt>
            <dd className="text-xs mt-1 leading-relaxed" style={{ color: 'var(--ink-soft)' }}>
              {t(
                lang,
                '一起听细雨、海浪、暖炉或山泉，锁屏也能继续听。',
                'Share rain, waves, a crackling fire or a stream, even with your screen locked.'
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
              {t(lang, '慢递书信与窗台记忆', 'Slow letters & keepsakes')}
            </dt>
            <dd className="text-xs mt-1 leading-relaxed" style={{ color: 'var(--ink-soft)' }}>
              {t(
                lang,
                '即刻寄达或约定拆封的来回书信、拍立得画墙，没有断签惩罚，相处久了窗台自然长出风景。',
                'Instant or future-dated letters and a Polaroid memory wall — zero streak guilt, keepsakes only grow.'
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
        <Suspense fallback={<ModalLoadingFallback />}>
          <ChangelogModal lang={lang} onClose={() => setShowChangelog(false)} />
        </Suspense>
      )}

      {showFeedback && (
        <Suspense fallback={<ModalLoadingFallback />}>
          <FeedbackModal lang={lang} page="home" onClose={() => setShowFeedback(false)} />
        </Suspense>
      )}

      {showShareSite && (
        <Suspense fallback={<ModalLoadingFallback />}>
          <ShareSiteModal lang={lang} onClose={() => setShowShareSite(false)} />
        </Suspense>
      )}

      {showVault && (
        <Suspense fallback={<ModalLoadingFallback />}>
          <NookVaultModal
            lang={lang}
            initialRestore={recovering}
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

import { lazy, Suspense, useEffect, useState } from 'react';
import type { Lang } from '@shared/protocol';
import {
  loadLang,
  loadThemePref,
  saveLang,
  saveThemePref,
  syncCloudVault,
  type ThemePreference,
} from '@web/lib/storage';
const LandingView = lazy(() =>
  import('./components/LandingView').then((m) => ({ default: m.LandingView }))
);
const RoomView = lazy(() =>
  import('./components/RoomView').then((m) => ({ default: m.RoomView }))
);
const AdminFeedbackView = lazy(() =>
  import('./components/AdminFeedbackView').then((m) => ({ default: m.AdminFeedbackView }))
);

function parseRoomIdFromPath(pathname: string): string | null {
  const match = pathname.match(/^\/r\/([a-z0-9]{6,12})\/?$/i);
  return match ? match[1].toLowerCase() : null;
}

function isAdminFeedbackPath(pathname: string): boolean {
  return /^\/admin\/feedback\/?$/i.test(pathname);
}

function resolveIsDark(pref: ThemePreference): boolean {
  if (pref === 'dark') return true;
  if (pref === 'light') return false;
  const hour = new Date().getHours();
  return hour >= 19 || hour < 6;
}

export function App() {
  const [roomId, setRoomId] = useState<string | null>(() =>
    parseRoomIdFromPath(window.location.pathname)
  );
  const [initialGoMode, setInitialGoMode] = useState<'quiz' | 'pictionary' | null>(null);
  const [isAdminFeedback, setIsAdminFeedback] = useState<boolean>(() =>
    isAdminFeedbackPath(window.location.pathname)
  );
  const [lang, setLang] = useState<Lang>(() => loadLang());
  const [themePref, setThemePref] = useState<ThemePreference>(() => loadThemePref());
  const [vaultToast, setVaultToast] = useState<string | null>(null);
  const [, setClockTick] = useState(0);
  const isDark = resolveIsDark(themePref);

  // Support 1-tap Cloud Nook Book restoration links: https://twonook.com/?sync=XXXX-XXXX
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const syncCode = params.get('sync')?.trim();
    if (!syncCode) return;
    params.delete('sync');
    const cleanQuery = params.toString();
    window.history.replaceState({}, '', `${window.location.pathname}${cleanQuery ? `?${cleanQuery}` : ''}`);
    void syncCloudVault(syncCode, { createIfMissing: false }).then((res) => {
      if (res.ok) {
        const count = res.rooms?.length ?? 0;
        setVaultToast(
          lang === 'zh'
            ? `已从云端角落簿恢复 ${count} 个 1 对 1 角落与座位 ✓`
            : `Restored ${count} nooks & seats from Cloud Nook Book ✓`
        );
      } else {
        setVaultToast(
          lang === 'zh'
            ? '云端恢复码无效或未找到对应角落簿，请核对链接'
            : 'Invalid or unknown Cloud Nook Book recovery link'
        );
      }
      window.setTimeout(() => setVaultToast(null), 5000);
    });
  }, []);

  useEffect(() => {
    if (themePref !== 'auto') return;
    const timer = window.setInterval(() => setClockTick((n) => n + 1), 5 * 60 * 1000);
    return () => window.clearInterval(timer);
  }, [themePref]);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', isDark ? 'dark' : 'light');
    // Keep mobile browser status bar / Safari top chrome synchronized with active theme
    const color = isDark ? '#1C1F1D' : '#F6F1E8';
    let meta = document.querySelector('meta[name="theme-color"]:not([media])') as HTMLMetaElement | null;
    if (!meta) {
      meta = document.createElement('meta');
      meta.name = 'theme-color';
      document.head.appendChild(meta);
    }
    meta.content = color;
  }, [isDark]);

  useEffect(() => {
    document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en';
    document.title =
      lang === 'zh' ? 'TwoNook · 两个人的安静角落' : 'TwoNook · A quiet nook for two';
  }, [lang]);

  useEffect(() => {
    const onPopState = () => {
      setRoomId(parseRoomIdFromPath(window.location.pathname));
      setIsAdminFeedback(isAdminFeedbackPath(window.location.pathname));
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigateToRoom = (id: string, startMode?: 'quiz' | 'pictionary') => {
    const clean = id.toLowerCase();
    window.history.pushState({}, '', `/r/${clean}`);
    setIsAdminFeedback(false);
    setInitialGoMode(startMode ?? null);
    setRoomId(clean);
  };

  const navigateHome = () => {
    window.history.pushState({}, '', '/');
    setIsAdminFeedback(false);
    setInitialGoMode(null);
    setRoomId(null);
  };

  const handleToggleLang = () => {
    const next: Lang = lang === 'zh' ? 'en' : 'zh';
    setLang(next);
    saveLang(next);
  };

  const handleToggleTheme = () => {
    const next: ThemePreference = isDark ? 'light' : 'dark';
    setThemePref(next);
    saveThemePref(next);
  };

  const loadingFallback = (
    <div className="min-h-screen flex flex-col items-center justify-center gap-3 px-4">
      <div
        className="w-12 h-12 rounded-2xl flex items-center justify-center animate-pulse"
        style={{ backgroundColor: 'var(--sage-soft)' }}
      >
        <svg width="26" height="26" viewBox="0 0 32 32" fill="none" aria-hidden="true">
          <path d="M7 25V14C7 9.03 11.03 5 16 5C20.97 5 25 9.03 25 14V25" stroke="var(--sage)" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M5 25H27" stroke="var(--terracotta)" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M16 5V25M7 15H25" stroke="var(--sage)" strokeWidth="1.6" opacity="0.5" />
        </svg>
      </div>
    </div>
  );

  if (isAdminFeedback) {
    return (
      <Suspense fallback={loadingFallback}>
        <AdminFeedbackView onBackHome={navigateHome} />
      </Suspense>
    );
  }

  if (roomId) {
    return (
      <Suspense fallback={loadingFallback}>
        <RoomView
          key={roomId}
          roomId={roomId}
          initialGoMode={initialGoMode}
          lang={lang}
          isDark={isDark}
          onToggleLang={handleToggleLang}
          onToggleTheme={handleToggleTheme}
          onBackHome={navigateHome}
          onSwitchRoom={navigateToRoom}
        />
      </Suspense>
    );
  }

  return (
    <>
      {vaultToast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-4 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-full text-xs font-semibold shadow-lg max-w-[92vw] text-center"
          style={{ backgroundColor: 'var(--sage-fill)', color: 'var(--on-sage)' }}
        >
          {vaultToast}
        </div>
      )}
      <Suspense fallback={loadingFallback}>
        <LandingView
          lang={lang}
          isDark={isDark}
          onToggleLang={handleToggleLang}
          onToggleTheme={handleToggleTheme}
          onEnterRoom={navigateToRoom}
        />
      </Suspense>
    </>
  );
}

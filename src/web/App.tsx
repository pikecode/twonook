import { lazy, Suspense, useEffect, useState } from 'react';
import type { Lang } from '@shared/protocol';
import { ModalLoadingFallback } from './components/ModalLoadingFallback';
import {
  loadLang,
  loadThemePref,
  saveLang,
  saveThemePref,

  type ThemePreference,
} from '@web/lib/storage';
const NookVaultModal = lazy(() =>
  import('./components/NookVaultModal').then(m => ({ default: m.NookVaultModal }))
);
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
  const [restoreCode, setRestoreCode] = useState(() =>
    new URLSearchParams(location.hash.slice(1)).get('sync') || new URLSearchParams(location.search).get('sync')
  );
  const [, setClockTick] = useState(0);
  const isDark = resolveIsDark(themePref);

  useEffect(() => {
    if (restoreCode) history.replaceState({}, '', location.pathname);
    const onHashChange = () => {
      const code = new URLSearchParams(location.hash.slice(1)).get('sync');
      if (code) setRestoreCode(code);
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, [restoreCode]);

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

  const navigateToRoom = (id: string, startMode?: 'quiz' | 'pictionary' | 'reclaim') => {
    const clean = id.toLowerCase();
    window.history.pushState({}, '', `/r/${clean}${startMode === 'reclaim' ? '#reclaim=verify' : ''}`);
    setIsAdminFeedback(false);
    setInitialGoMode(startMode === 'reclaim' ? null : startMode ?? null);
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
      {restoreCode && (
        <Suspense fallback={<ModalLoadingFallback />}>
          <NookVaultModal key={restoreCode} lang={lang} initialCode={restoreCode} onClose={() => setRestoreCode(null)} />
        </Suspense>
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

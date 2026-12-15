import { lazy, Suspense, useEffect, useState } from 'react';
import type { Lang } from '@shared/protocol';
import {
  loadLang,
  loadThemePref,
  saveLang,
  saveThemePref,
  type ThemePreference,
} from '@web/lib/storage';
import { LandingView } from './components/LandingView';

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
  const [isAdminFeedback, setIsAdminFeedback] = useState<boolean>(() =>
    isAdminFeedbackPath(window.location.pathname)
  );
  const [lang, setLang] = useState<Lang>(() => loadLang());
  const [themePref, setThemePref] = useState<ThemePreference>(() => loadThemePref());
  const [, setClockTick] = useState(0);
  const isDark = resolveIsDark(themePref);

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

  const navigateToRoom = (id: string) => {
    const clean = id.toLowerCase();
    window.history.pushState({}, '', `/r/${clean}`);
    setIsAdminFeedback(false);
    setRoomId(clean);
  };

  const navigateHome = () => {
    window.history.pushState({}, '', '/');
    setIsAdminFeedback(false);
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
      <img src="/icon.svg" alt="TwoNook" className="w-11 h-11 rounded-2xl animate-pulse" />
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
    <LandingView
      lang={lang}
      isDark={isDark}
      onToggleLang={handleToggleLang}
      onToggleTheme={handleToggleTheme}
      onEnterRoom={navigateToRoom}
    />
  );
}

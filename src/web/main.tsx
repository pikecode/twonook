import { Component, StrictMode, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import './index.css';

const RELOAD_GUARD_KEY = 'twonook:chunk-reload-at';

function isChunkLoadError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err ?? '');
  return /dynamically imported module|importing a module script|loading chunk|mime type|failed to fetch/i.test(msg);
}

function reloadFreshPage(force = false): boolean {
  try {
    const now = Date.now();
    const prev = Number(sessionStorage.getItem(RELOAD_GUARD_KEY) || '0');
    if (!force && now - prev < 15_000) return false;
    sessionStorage.setItem(RELOAD_GUARD_KEY, String(now));
  } catch {
    if (!force) return false;
  }
  const reload = () => window.location.reload();
  if ('caches' in window) {
    void caches
      .keys()
      .then((keys) => Promise.all(keys.map((k) => caches.delete(k))))
      .finally(reload);
  } else {
    reload();
  }
  return true;
}

window.addEventListener('vite:preloadError', (event) => {
  event.preventDefault();
  reloadFreshPage(false);
});

class AppErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: unknown) {
    if (isChunkLoadError(error)) {
      reloadFreshPage(false);
    }
  }

  render() {
    if (this.state.failed) {
      const isZh = typeof navigator !== 'undefined' && navigator.language.toLowerCase().startsWith('zh');
      return (
        <div className="min-h-screen flex flex-col items-center justify-center px-5 py-8 text-center">
          <div className="nook-card rounded-[24px] p-6 max-w-sm w-full space-y-4">
            <img src="/icon.svg" alt="TwoNook" className="w-12 h-12 rounded-2xl mx-auto" />
            <h1 className="font-serif-editorial text-xl font-semibold">
              {isZh ? '页面刚刚更新了' : 'A newer version is ready'}
            </h1>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--ink-soft)' }}>
              {isZh
                ? 'TwoNook 刚发布了新版本，点下面按钮刷新即可恢复正常。'
                : 'TwoNook just updated. Tap below to reload the latest version.'}
            </p>
            <button
              type="button"
              onClick={() => reloadFreshPage(true)}
              className="w-full min-h-[46px] rounded-2xl text-sm font-semibold cursor-pointer"
              style={{ backgroundColor: 'var(--sage-fill)', color: 'var(--on-sage)' }}
            >
              {isZh ? '刷新进入最新版本' : 'Reload latest version'}
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AppErrorBoundary>
      <App />
    </AppErrorBoundary>
  </StrictMode>
);

// Register lightweight static-asset Service Worker on HTTPS production so repeat visits open near-instantly
if ('serviceWorker' in navigator && window.location.protocol === 'https:') {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      // Ignore registration failures (e.g., restricted WebViews)
    });
  });
}

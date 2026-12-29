import { Component, StrictMode, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { reloadToLatestVersion } from './lib/appUpdate';
import { initPwaInstallCapture } from './lib/pwaInstall';
import './index.css';

// Capture `beforeinstallprompt` immediately on boot so entering a room later never misses it.
initPwaInstallCapture();

const RELOAD_GUARD_KEY = 'twonook:chunk-reload-at';
// Keep the guard even after removing the temporary query parameter from the address bar.
const retriedNavigation = new URLSearchParams(location.search).has('_r');

function isChunkLoadError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err ?? '');
  return /dynamically imported module|importing a module script|loading chunk|unable to preload css|mime type|failed to fetch|undefined is not an object \(evaluating '[^']*\.(LandingView|RoomView|JoinRoomView|AdminFeedbackView|NookVaultModal|Modal|Panel|Card)/i.test(
    msg
  );
}

function summarizeSafeError(err: unknown): string {
  const name = err instanceof Error ? err.name : 'Error';
  const raw = err instanceof Error ? err.message : String(err ?? 'Unknown error');
  // Strip URLs, tokens, or long query strings before showing a short diagnostic string
  const safe = raw
    .replace(/https?:\/\/\S+/gi, '[url]')
    .replace(/\b[A-Za-z0-9._-]{24,}\b/g, '[redacted]')
    .slice(0, 120);
  return `${name}: ${safe || 'Unexpected render error'}`;
}

function reloadFreshPage(force = false, targetPath?: string): boolean {
  if (!force && (retriedNavigation || !navigator.onLine)) return false;
  try {
    const now = Date.now();
    const prev = Number(sessionStorage.getItem(RELOAD_GUARD_KEY) || '0');
    if (!force && now - prev < 15_000) return false;
    sessionStorage.setItem(RELOAD_GUARD_KEY, String(now));
  } catch {
    if (!force) return false;
  }
  void reloadToLatestVersion(targetPath, { preserveCache: !force });
  return true;
}

// Only recover imports that actually fail a render. Vite also reports speculative
// prefetch failures here, and reloading on those would discard in-progress input.
interface BoundaryState {
  failed: boolean;
  isChunkError: boolean;
  summary: string;
  copied: boolean;
}

class AppErrorBoundary extends Component<{ children: ReactNode }, BoundaryState> {
  state: BoundaryState = { failed: false, isChunkError: false, summary: '', copied: false };

  static getDerivedStateFromError(error: unknown): BoundaryState {
    return {
      failed: true,
      isChunkError: isChunkLoadError(error),
      summary: summarizeSafeError(error),
      copied: false,
    };
  }

  componentDidCatch(error: unknown) {
    if (isChunkLoadError(error)) {
      reloadFreshPage(false);
    } else {
      console.error('[TwoNook] Unhandled UI error:', error);
    }
  }

  render() {
    if (this.state.failed) {
      const isZh = typeof navigator !== 'undefined' && navigator.language.toLowerCase().startsWith('zh');
      if (this.state.isChunkError) {
        return (
          <div className="min-h-screen flex flex-col items-center justify-center px-5 py-8 text-center">
            <div className="nook-card rounded-[24px] p-6 max-w-sm w-full space-y-4">
              <img src="/icon.svg" alt="TwoNook" className="w-12 h-12 rounded-2xl mx-auto" />
              <h1 className="font-serif-editorial text-xl font-semibold">
                {isZh ? '页面没能加载完成' : 'The page couldn’t finish loading'}
              </h1>
              <p className="text-xs leading-relaxed" style={{ color: 'var(--ink-soft)' }}>
                {isZh
                  ? '请检查网络后重试。本机保存的角落和座位会保留。'
                  : 'Check your connection and try again. Your saved nooks and seats will stay on this device.'}
              </p>
              <button
                type="button"
                onClick={() => reloadFreshPage(true)}
                className="w-full min-h-[46px] rounded-2xl text-sm font-semibold cursor-pointer"
                style={{ backgroundColor: 'var(--sage-fill)', color: 'var(--on-sage)' }}
              >
                {isZh ? '重试加载' : 'Try again'}
              </button>
              {location.pathname !== '/' && (
                <button type="button" className="min-h-[44px] text-sm cursor-pointer" onClick={() => reloadFreshPage(true, '/')}>
                  {isZh ? '返回首页' : 'Back home'}
                </button>
              )}
            </div>
          </div>
        );
      }

      return (
        <div className="min-h-screen flex flex-col items-center justify-center px-5 py-8 text-center">
          <div className="nook-card rounded-[24px] p-6 max-w-sm w-full space-y-4">
            <img src="/icon.svg" alt="TwoNook" className="w-12 h-12 rounded-2xl mx-auto" />
            <h1 className="font-serif-editorial text-xl font-semibold">
              {isZh ? '页面遇到一点小状况' : 'Something went unexpectedly wrong'}
            </h1>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--ink-soft)' }}>
              {isZh
                ? '你的角落数据与本机座位都还在。可以先重新加载，或回到首页再进入。'
                : 'Your nooks and local seats are safe. Try reloading or head back home.'}
            </p>
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => reloadFreshPage(true)}
                className="w-full min-h-[46px] rounded-2xl text-sm font-semibold cursor-pointer"
                style={{ backgroundColor: 'var(--sage-fill)', color: 'var(--on-sage)' }}
              >
                {isZh ? '重新加载页面' : 'Reload page'}
              </button>
              <button
                type="button"
                onClick={() => reloadFreshPage(true, '/')}
                className="w-full min-h-[44px] rounded-2xl text-sm font-medium border cursor-pointer"
                style={{ borderColor: 'var(--border-warm)', color: 'var(--ink)' }}
              >
                {isZh ? '返回首页' : 'Back to home'}
              </button>
            </div>
            {this.state.summary && (
              <div className="pt-2 border-t text-left" style={{ borderColor: 'var(--border-warm)' }}>
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span className="text-[11px]" style={{ color: 'var(--ink-soft)' }}>
                    {isZh ? '简短诊断信息' : 'Diagnostic note'}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      void navigator.clipboard?.writeText(this.state.summary).then(() => {
                        this.setState({ copied: true });
                      }).catch(() => {});
                    }}
                    className="text-[11px] font-medium underline cursor-pointer"
                    style={{ color: 'var(--sage)' }}
                  >
                    {this.state.copied ? (isZh ? '已复制' : 'Copied') : isZh ? '复制' : 'Copy'}
                  </button>
                </div>
                <p
                  className="text-[11px] font-mono break-all rounded-lg px-2 py-1.5"
                  style={{ backgroundColor: 'var(--surface-sunk)', color: 'var(--ink-soft)' }}
                >
                  {this.state.summary}
                </p>
              </div>
            )}
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

(window as Window & { __TWONOOK_MOUNTED__?: boolean }).__TWONOOK_MOUNTED__ = true;
// Clean up temporary cache-busting ?_r= param if boot rescue reloaded the page
try {
  const curUrl = new URL(window.location.href);
  if (curUrl.searchParams.has('_r')) {
    curUrl.searchParams.delete('_r');
    window.history.replaceState({}, '', curUrl.pathname + curUrl.search + curUrl.hash);
  }
} catch {
  // ignore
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

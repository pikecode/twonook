import { useCallback, useEffect, useRef, useState } from 'react';
import { APP_VERSION } from '@shared/version';

const CHECK_THROTTLE_MS = 10 * 60 * 1000;

export interface AppUpdateCheckResult {
  hasUpdate: boolean;
  latestVersion: string | null;
}

export async function checkForAppUpdate(): Promise<AppUpdateCheckResult> {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 6000);
  try {
    if ('serviceWorker' in navigator) {
      void navigator.serviceWorker
        .getRegistration('/sw.js')
        .then((reg) => reg?.update())
        .catch(() => {});
    }
    const res = await fetch('/api/health', { cache: 'no-store', signal: controller.signal });
    if (!res.ok) return { hasUpdate: false, latestVersion: null };
    const data = (await res.json()) as { version?: string };
    const latest = typeof data.version === 'string' && data.version.trim() ? data.version.trim() : null;
    if (latest && latest !== APP_VERSION) {
      return { hasUpdate: true, latestVersion: latest };
    }
    return { hasUpdate: false, latestVersion: latest };
  } catch {
    return { hasUpdate: false, latestVersion: null };
  } finally {
    window.clearTimeout(timeout);
  }
}

export async function reloadToLatestVersion(
  targetPath?: string,
  options?: { preserveCache?: boolean }
): Promise<void> {
  const tasks: Promise<unknown>[] = [];
  try {
    if (!options?.preserveCache && 'caches' in window) {
      tasks.push(
        caches
          .keys()
          .then((keys) => Promise.all(keys.filter((k) => k.startsWith('twonook-static-')).map((k) => caches.delete(k))))
          .catch(() => {})
      );
    }
    if ('serviceWorker' in navigator) {
      tasks.push(
        navigator.serviceWorker
          .getRegistrations()
          .then((regs) => Promise.all(regs.map((r) => r.update().catch(() => {}))))
          .catch(() => {})
      );
    }
  } catch {
    // ignore
  }
  if (tasks.length > 0) {
    await Promise.race([
      Promise.all(tasks),
      new Promise<void>((resolve) => window.setTimeout(resolve, 1200)),
    ]);
  }
  try {
    const nextUrl = new URL(targetPath ?? window.location.href, window.location.origin);
    nextUrl.searchParams.set('_r', String(Date.now()));
    window.location.replace(nextUrl.toString());
  } catch {
    window.location.reload();
  }
}

/**
 * Quietly checks `/api/health` when the user returns to an installed PWA / backgrounded tab
 * (throttled to at most once every 10 minutes) and surfaces a non-intrusive reload bar
 * whenever a newer release is live — never forcibly reloads mid-typing.
 */
export function useAppUpdateCheck() {
  const [availableVersion, setAvailableVersion] = useState<string | null>(null);
  const [dismissedVersion, setDismissedVersion] = useState<string | null>(null);
  const lastCheckAtRef = useRef<number>(0);

  const runCheck = useCallback(async (force = false) => {
    const now = Date.now();
    if (!force && now - lastCheckAtRef.current < CHECK_THROTTLE_MS) return;
    lastCheckAtRef.current = now;
    const res = await checkForAppUpdate();
    if (res.hasUpdate && res.latestVersion) {
      setAvailableVersion(res.latestVersion);
    }
  }, []);

  useEffect(() => {
    const bootTimer = window.setTimeout(() => {
      void runCheck(true);
    }, 4500);

    const onVisible = () => {
      if (!document.hidden) {
        void runCheck(false);
      }
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.clearTimeout(bootTimer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [runCheck]);

  return {
    availableVersion:
      availableVersion && availableVersion !== dismissedVersion ? availableVersion : null,
    dismiss: () => setDismissedVersion(availableVersion),
    reloadNow: () => void reloadToLatestVersion(),
  };
}

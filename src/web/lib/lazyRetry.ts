import { lazy, type ComponentType } from 'react';

const RETRY_DELAYS_MS = [600, 1500];

/**
 * Retries transient dynamic ES module import failures in-place before surfacing to ErrorBoundary.
 * Prevents brief mobile/WeChat/edge packet drops from crashing a route or forcing a full reload.
 */
export async function importWithRetry<T>(
  loader: () => Promise<T>,
  delaysMs: readonly number[] = RETRY_DELAYS_MS
): Promise<T> {
  let lastErr: unknown;
  for (let attempt = 0; attempt <= delaysMs.length; attempt++) {
    try {
      return await loader();
    } catch (err) {
      lastErr = err;
      if (attempt >= delaysMs.length) break;
      if (typeof navigator !== 'undefined' && navigator.onLine === false) break;
      await new Promise<void>((resolve) => globalThis.setTimeout(resolve, delaysMs[attempt]));
    }
  }
  throw lastErr;
}

export function lazyWithRetry<T extends ComponentType<any>>(
  loader: () => Promise<{ default: T }>
) {
  return lazy(() => importWithRetry(loader));
}

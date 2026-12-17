import { useSyncExternalStore } from 'react';
import type { Lang } from '@shared/protocol';

// Only keep a failed report in memory. Leaving a nook never waits for a network response.
type Receipt = { state: 'sending' | 'failed' | 'sent'; roomId: string; lang: Lang };
let receipt: Receipt | null = null;
const listeners = new Set<() => void>();

function update(next: Receipt | null) {
  receipt = next;
  listeners.forEach((notify) => notify());
}

function subscribe(notify: () => void) {
  listeners.add(notify);
  return () => {
    listeners.delete(notify);
  };
}

export function useReport() {
  return useSyncExternalStore(subscribe, () => receipt);
}

export function dismissReport() {
  update(null);
}

export async function reportRoom(roomId: string, lang: Lang) {
  const current: Receipt = { state: 'sending', roomId, lang };
  update(current);
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 10000);
  try {
    const res = await fetch('/api/feedback', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({ category: 'report', content: `[举报角落 #${roomId}]`, page: 'room', lang }),
    });
    if (!res.ok || !((await res.json()) as { ok?: boolean }).ok) throw new Error('Report unconfirmed');
    if (receipt === current) update({ ...current, state: 'sent' });
  } catch {
    if (receipt === current) update({ ...current, state: 'failed' });
  } finally {
    window.clearTimeout(timeout);
  }
}

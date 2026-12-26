import type { RoomSnapshot } from '@shared/protocol';
import { isIosBrowser, isStandaloneMode, isWechatBrowser } from './pwaInstall';

export type PushSupportState =
  | 'supported'
  | 'needs_ios_homescreen'
  | 'wechat_unsupported'
  | 'unsupported';

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function getPushSupportState(uaInput?: string, standaloneOverride?: boolean): PushSupportState {
  if (isWechatBrowser(uaInput)) return 'wechat_unsupported';
  const ios = isIosBrowser(uaInput);
  const standalone = standaloneOverride ?? isStandaloneMode();
  if (ios && !standalone) return 'needs_ios_homescreen';
  if (
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window &&
    (window.location.protocol === 'https:' || window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')
  ) {
    return 'supported';
  }
  return 'unsupported';
}

export async function fetchPushConfig(): Promise<{ enabled: boolean; publicKey: string | null }> {
  try {
    const res = await fetch('/api/push/config', { cache: 'no-store' });
    if (!res.ok) return { enabled: false, publicKey: null };
    const data = (await res.json()) as { enabled?: boolean; publicKey?: string | null };
    return {
      enabled: Boolean(data.enabled && data.publicKey),
      publicKey: data.publicKey ?? null,
    };
  } catch {
    return { enabled: false, publicKey: null };
  }
}

export async function enableRoomWebPush(params: {
  roomId: string;
  memberId: string;
  seatToken?: string;
  vapidPublicKey: string;
}): Promise<{ ok: true; snapshot?: RoomSnapshot } | { ok: false; reason: 'denied' | 'unsupported' | 'failed' }> {
  if (typeof Notification === 'undefined' || !('serviceWorker' in navigator)) {
    return { ok: false, reason: 'unsupported' };
  }
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') {
    return { ok: false, reason: 'denied' };
  }
  try {
    await navigator.serviceWorker.register('/sw.js');
    const reg = await navigator.serviceWorker.ready;
    let sub = await reg.pushManager.getSubscription();
    if (!sub) {
      const appServerKey = urlBase64ToUint8Array(params.vapidPublicKey);
      const keyBuf = new ArrayBuffer(appServerKey.byteLength);
      new Uint8Array(keyBuf).set(appServerKey);
      sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: keyBuf,
      });
    }
    const json = sub.toJSON();
    const res = await fetch(`/api/rooms/${encodeURIComponent(params.roomId)}/push/subscribe`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Seat-Token': params.seatToken ?? '',
      },
      body: JSON.stringify({
        memberId: params.memberId,
        subscription: {
          endpoint: json.endpoint,
          keys: json.keys,
        },
        deviceHint: navigator.userAgent.slice(0, 48),
      }),
    });
    const data = (await res.json()) as { ok?: boolean; snapshot?: RoomSnapshot };
    if (!res.ok || !data.ok) return { ok: false, reason: 'failed' };
    return { ok: true, snapshot: data.snapshot };
  } catch {
    return { ok: false, reason: 'failed' };
  }
}

export async function disableRoomWebPush(params: {
  roomId: string;
  memberId: string;
  seatToken?: string;
}): Promise<{ ok: boolean; snapshot?: RoomSnapshot }> {
  let endpoint: string | undefined;
  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration('/sw.js');
      const sub = await reg?.pushManager.getSubscription();
      endpoint = sub?.endpoint;
    }
  } catch {
    // ignore
  }
  try {
    const res = await fetch(`/api/rooms/${encodeURIComponent(params.roomId)}/push/unsubscribe`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Seat-Token': params.seatToken ?? '',
      },
      body: JSON.stringify({
        memberId: params.memberId,
        endpoint,
      }),
    });
    const data = (await res.json()) as { ok?: boolean; snapshot?: RoomSnapshot };
    return { ok: Boolean(res.ok && data.ok), snapshot: data.snapshot };
  } catch {
    return { ok: false };
  }
}

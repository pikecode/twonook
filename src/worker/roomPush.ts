import type { StoredPushSubscription } from './webPush';

export type DeviceTokens = Record<string, string>;

// Call only after seat verification. Never put the actual token in a subscription.
export function pushOwner(devices: DeviceTokens | undefined, token: string): string | undefined {
  if (!devices) return 'seat';
  const device = Object.keys(devices).find((id) => devices[id] === token);
  return device && 'device:' + device;
}

export function activeSubscriptions(entries: StoredPushSubscription[], devices?: DeviceTokens) {
  const owners = new Set(devices ? Object.keys(devices).map((id) => 'device:' + id) : ['seat']);
  return entries.filter((sub) => sub.owner && owners.has(sub.owner));
}

export function withoutSubscription(entries: StoredPushSubscription[], owner: string, endpoint: string) {
  return entries.filter((sub) => sub.owner !== owner || sub.endpoint !== endpoint);
}

export function lockScreenMessage(lang?: string) {
  return {
    title: 'TwoNook',
    body: lang === 'en' ? 'Something new is waiting in your nook.' : '角落里有了新动静，有空再来看看。',
  };
}

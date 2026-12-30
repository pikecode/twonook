export const MAX_COEXISTING_EXTRA_DEVICES = 5;

export interface CoexistingSeatDevice {
  id: string;
  token: string;
  hint?: string;
  addedAt: number;
}

/**
 * Adds a newly authenticated environment token to a seat's coexisting device list
 * without invalidating existing browsers/apps. Evicts the oldest extra token only
 * when the cap is exceeded, returning evicted tokens so active sockets can be closed.
 */
export function appendCoexistingDevice(
  existing: CoexistingSeatDevice[] | null | undefined,
  entry: CoexistingSeatDevice,
  maxExtra = MAX_COEXISTING_EXTRA_DEVICES
): { next: CoexistingSeatDevice[]; evictedTokens: string[] } {
  const list = Array.isArray(existing) ? existing.filter((d) => d && d.token && d.token !== entry.token) : [];
  list.push(entry);
  if (list.length <= maxExtra) {
    return { next: list, evictedTokens: [] };
  }
  const overflow = list.length - maxExtra;
  const evicted = list.slice(0, overflow);
  return {
    next: list.slice(overflow),
    evictedTokens: evicted.map((d) => d.token),
  };
}

export function countTrustedEnvironments(input: {
  primary: string | null | undefined;
  linkedDeviceCount: number;
  extraDeviceCount: number;
}): number {
  if (!input.primary || input.primary === 'released') return 0;
  const base = input.primary === 'linked' ? Math.max(0, input.linkedDeviceCount) : 1;
  return base + Math.max(0, input.extraDeviceCount);
}

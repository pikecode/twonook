import type { VaultRoomEntry, VaultSeatStatus } from '../shared/protocol';
import { clampText } from './fields';
import { hasSeatCredential, reconcileVault, type VaultRecord } from './vault';
import type { NookRoom } from './NookRoom';

const VAULT_TTL_MS = 180 * 24 * 60 * 60 * 1000;

interface AliasRecord {
  alias: string;
  pinSalt: string;
  pinHash: string;
  recoveryCode: string;
  failCount: number;
  lockedUntil: number;
  updatedAt: number;
}

export interface RoomVaultContext {
  doId: string;
  roomsNamespace?: DurableObjectNamespace<NookRoom>;
  blockConcurrencyWhile: <T>(fn: () => Promise<T>) => Promise<T>;
  getVaultRecord: <T extends { updatedAt: number }>(key: 'vault' | 'vault_alias') => T | null;
  setKV: (key: string, value: unknown) => void;
  setAlarm: (at: number) => Promise<void>;
  hashPasscode: (value: string) => Promise<string>;
}

async function handleVaultAliasRequest(
  ctx: RoomVaultContext,
  url: URL,
  request: Request
): Promise<Response> {
  if (url.pathname === '/internal/vault-alias/bind' && request.method === 'POST') {
    let body: { alias?: string; pin?: string; recoveryCode?: string; changeOnly?: boolean };
    try {
      body = (await request.json()) as {
        alias?: string;
        pin?: string;
        recoveryCode?: string;
        changeOnly?: boolean;
      };
    } catch {
      return Response.json({ ok: false, error: 'Invalid JSON' }, { status: 400 });
    }
    const alias = clampText(body.alias, 24);
    const pin = clampText(body.pin, 6);
    const recoveryCode = clampText(body.recoveryCode, 12).toUpperCase();
    if (alias.length < 2 || !/^\d{4,6}$/.test(pin) || !recoveryCode) {
      return Response.json(
        { ok: false, errorCode: 'INVALID_PIN', error: 'Invalid alias or PIN' },
        { status: 400 }
      );
    }

    const now = Date.now();
    const existing = ctx.getVaultRecord<AliasRecord>('vault_alias');
    if (body.changeOnly && (!existing || existing.recoveryCode !== recoveryCode)) {
      return Response.json({ ok: false, errorCode: 'INVALID_CODE' }, { status: 403 });
    }
    if (existing) {
      if (existing.recoveryCode === recoveryCode) {
        if (body.changeOnly && (await ctx.hashPasscode(`${existing.pinSalt}:${pin}`)) === existing.pinHash) {
          return Response.json({ ok: false, errorCode: 'PIN_UNCHANGED' }, { status: 400 });
        }
        const pinSalt = crypto.randomUUID().replace(/-/g, '').slice(0, 16);
        const pinHash = await ctx.hashPasscode(`${pinSalt}:${pin}`);
        ctx.setKV('vault_alias', {
          alias,
          pinSalt,
          pinHash,
          recoveryCode,
          failCount: 0,
          lockedUntil: 0,
          updatedAt: now,
        } satisfies AliasRecord);
        await ctx.setAlarm(now + VAULT_TTL_MS);
        if (body.changeOnly) return Response.json({ ok: true });
        return Response.json({ ok: true, alias, recoveryCode, updated: true });
      }
      // A different book must go through preview and explicit restore.
      return Response.json(
        { ok: false, errorCode: 'ALIAS_TAKEN', error: 'Alias already linked' },
        { status: 409 }
      );
    }

    const pinSalt = crypto.randomUUID().replace(/-/g, '').slice(0, 16);
    const pinHash = await ctx.hashPasscode(`${pinSalt}:${pin}`);
    ctx.setKV('vault_alias', {
      alias,
      pinSalt,
      pinHash,
      recoveryCode,
      failCount: 0,
      lockedUntil: 0,
      updatedAt: now,
    } satisfies AliasRecord);
    await ctx.setAlarm(now + VAULT_TTL_MS);
    return Response.json({ ok: true, alias, recoveryCode, created: true }, { status: 201 });
  }

  if (url.pathname === '/internal/vault-alias/resolve' && request.method === 'POST') {
    let body: { pin?: string };
    try {
      body = (await request.json()) as { pin?: string };
    } catch {
      return Response.json({ ok: false, error: 'Invalid JSON' }, { status: 400 });
    }
    const pin = clampText(body.pin, 6);
    if (!/^\d{4,6}$/.test(pin)) {
      return Response.json(
        { ok: false, errorCode: 'INVALID_PIN', error: 'PIN must be 4–6 digits' },
        { status: 400 }
      );
    }
    const now = Date.now();
    const existing = ctx.getVaultRecord<AliasRecord>('vault_alias');
    if (!existing) {
      return Response.json(
        { ok: false, errorCode: 'ALIAS_NOT_FOUND', error: 'No Cloud Nook Book found for this name' },
        { status: 404 }
      );
    }
    if (existing.lockedUntil > now) {
      return Response.json(
        {
          ok: false,
          errorCode: 'RATE_LIMITED',
          error: 'Too many wrong attempts, please wait 15 minutes',
        },
        { status: 429 }
      );
    }
    const checkHash = await ctx.hashPasscode(`${existing.pinSalt}:${pin}`);
    if (checkHash !== existing.pinHash) {
      const nextFail = (existing.failCount ?? 0) + 1;
      ctx.setKV('vault_alias', {
        ...existing,
        failCount: nextFail >= 5 ? 0 : nextFail,
        lockedUntil: nextFail >= 5 ? now + 15 * 60 * 1000 : 0,
      });
      return Response.json(
        {
          ok: false,
          errorCode: nextFail >= 5 ? 'RATE_LIMITED' : 'PIN_INVALID',
          error:
            nextFail >= 5
              ? 'Too many wrong attempts, locked for 15 minutes'
              : 'Incorrect PIN',
        },
        { status: nextFail >= 5 ? 429 : 403 }
      );
    }
    ctx.setKV('vault_alias', { ...existing, failCount: 0, lockedUntil: 0, updatedAt: now });
    await ctx.setAlarm(now + VAULT_TTL_MS);
    return Response.json({
      ok: true,
      alias: existing.alias,
      recoveryCode: existing.recoveryCode,
    });
  }

  return new Response(null, { status: 404 });
}

/**
 * Handles legacy Cloud Nook Book (`/internal/vault/*` and `/internal/vault-alias/*`) DO endpoints.
 */
export async function handleRoomVaultRequest(
  ctx: RoomVaultContext,
  url: URL,
  request: Request
): Promise<Response | null> {
  if (url.pathname === '/internal/vault/sync' && request.method === 'POST') {
    let body: {
      rooms?: VaultRoomEntry[];
      removedRoomIds?: string[];
      createIfMissing?: boolean;
      preview?: boolean;
      targetRoomId?: string;
      checkSeats?: boolean;
    };
    try {
      body = (await request.json()) as typeof body;
    } catch {
      return Response.json({ ok: false, error: 'Invalid JSON' }, { status: 400 });
    }

    const existing = ctx.getVaultRecord<VaultRecord>('vault');
    if (!existing && !body.createIfMissing) {
      return Response.json(
        { ok: false, errorCode: 'VAULT_NOT_FOUND', error: 'Recovery code not found' },
        { status: 404 }
      );
    }

    if (body.preview) {
      const rooms = existing?.rooms ?? [];
      const id = body.targetRoomId;
      let targetSeat: VaultSeatStatus | undefined;
      if (typeof id === 'string' && /^[a-z0-9]{6,12}$/i.test(id)) {
        const target = rooms.find((room) => room.roomId.toLowerCase() === id.toLowerCase());
        if (!target) targetSeat = 'missing';
        else if (!hasSeatCredential(target)) targetSeat = 'needs_key';
        else {
          targetSeat = 'unchecked';
          const ns = ctx.roomsNamespace;
          if (ns) {
            try {
              const res = await ns
                .get(ns.idFromName(id.toLowerCase()))
                .fetch('https://nook.internal/internal/seat/check', {
                  method: 'POST',
                  body: JSON.stringify({ memberId: target.memberId, seatToken: target.seatToken }),
                });
              if (res.ok) {
                targetSeat = (await res.json<{ verified: boolean }>()).verified
                  ? 'verified'
                  : 'expired';
              }
            } catch {
              // Keep the book available even when the selected room cannot be reached.
            }
          }
        }
      }
      return Response.json({
        ok: true,
        count: rooms.length,
        credentialCount: rooms.filter(hasSeatCredential).length,
        targetSeat,
      });
    }

    // Serialize read/check/write so a late merge cannot undo a removal or a newer credential.
    return ctx.blockConcurrencyWhile(async () => {
      const current = ctx.getVaultRecord<VaultRecord>('vault');
      if (!current && !body.createIfMissing) {
        return Response.json({ ok: false, errorCode: 'VAULT_NOT_FOUND' }, { status: 404 });
      }
      const full = body.checkSeats === true;
      const { record, seatStates, linkedElsewhere } = await reconcileVault(
        current,
        body.rooms,
        body.removedRoomIds,
        Date.now(),
        full,
        async (id, memberId, tokens, options) => {
          const ns = ctx.roomsNamespace!;
          const res = await ns.get(ns.idFromName(id)).fetch('https://nook.internal/internal/seat/check', {
            method: 'POST',
            body: JSON.stringify({
              memberId,
              tokens,
              resumeClaim: options?.resumeClaim,
              ...(options?.resumeClaim ? { vaultClaimId: ctx.doId } : {}),
            }),
            signal: AbortSignal.timeout(8000),
          });
          if (!res.ok) throw Error('Seat check unavailable');
          return res.json<{
            index: number;
            nickname?: string;
            linked?: boolean;
            migratedToken?: string;
          }>();
        }
      );
      ctx.setKV('vault', record);
      await ctx.setAlarm(record.updatedAt + VAULT_TTL_MS);
      return Response.json({
        ok: true,
        rooms: record.rooms,
        updatedAt: record.updatedAt,
        ...(full || Object.keys(seatStates).length ? { seatStates, linkedElsewhere } : {}),
      });
    });
  }

  if (
    request.method === 'POST' &&
    (url.pathname === '/internal/vault-alias/bind' || url.pathname === '/internal/vault-alias/resolve')
  ) {
    // An in-flight verification must not restore a superseded PIN hash after a change.
    return ctx.blockConcurrencyWhile(() => handleVaultAliasRequest(ctx, url, request));
  }

  return null;
}

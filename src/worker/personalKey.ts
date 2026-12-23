import {
  generateRegistrationOptions,
  verifyRegistrationResponse,
  generateAuthenticationOptions,
  verifyAuthenticationResponse,
  type AuthenticationResponseJSON,
  type RegistrationResponseJSON,
} from '@simplewebauthn/server';
import { isoBase64URL } from '@simplewebauthn/server/helpers';
import type { VaultRoomEntry } from '../shared/protocol';
import {
  PERSONAL_ROOM_LIMIT,
  SEAT_BATCH,
  maskEmail,
  normalizeEmail,
  normalizeRecovery,
  personalName,
  validPassword,
} from '../shared/personalKey';
import {
  emailHash,
  emailIndexName,
  sendResendOtpEmail,
  type EmailIndexRecord,
  type EmailOtpMode,
} from './emailOtp';
import type { NookRoom } from './NookRoom';
import { clampText } from './fields';

type Namespace = DurableObjectNamespace<NookRoom>;
type Device = { id: string; digest: string; label: string; lastSeen: number; pending?: string[] };
type Seat = Omit<VaultRoomEntry, 'seatToken'> & { grant: string };
type Passkey = { id: string; publicKey: string; counter: number; createdAt: number };
interface Identity {
  updatedAt: number;
  seed: string;
  recoveryHash: string;
  password?: { name: string; salt: string; digest: string; iterations: number; indexedAt: number };
  email?: { hash: string; masked: string; indexedAt: number };
  attempts?: { failures: number; until: number };
  devices: Device[];
  seats: Seat[];
  removed: string[];
  keys: Passkey[];
  tickets: { hash: string; until: number }[];
  registration?: { device: string; challenge: string; until: number };
}
interface Input {
  action: string;
  id: string;
  origin: string;
  label: string;
  name?: string;
  email?: string;
  emailHash?: string;
  emailMasked?: string;
  code?: string;
  mode?: EmailOtpMode;
  lang?: 'zh' | 'en';
  password?: string;
  currentPassword?: string;
  recovery?: string;
  session?: string;
  ticket?: string;
  device?: string;
  replaceDevice?: string;
  credential?: string;
  entries?: VaultRoomEntry[];
  ids?: string[];
  remove?: string;
  explicit?: boolean;
  authentication?: AuthenticationResponseJSON;
  registration?: RegistrationResponseJSON;
  challenge?: string;
}
const ID = /^[a-f0-9]{16}$/;
const ttl = 180 * 86400000;
// Cloudflare Workers production Web Crypto hard-caps PBKDF2 at 100,000 iterations
// (local wrangler dev does not enforce this cap, so never exceed 100_000 here).
export const PBKDF2_ITERATIONS = 100_000;
const random = (length: number) =>
  Array.from(crypto.getRandomValues(new Uint8Array(length)), (b) =>
    b.toString(16).padStart(2, '0')
  ).join('');
const hash = async (s: string) =>
  isoBase64URL.fromBuffer(
    new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))
  );
const reply = (data: object) =>
  Response.json({ ok: true, ...data }, { headers: { 'Cache-Control': 'no-store' } });
const fail = (error = 'INVALID') =>
  Response.json({ ok: false, error }, { status: 400, headers: { 'Cache-Control': 'no-store' } });
function call(ns: Namespace, name: string, route: string, data: object) {
  return ns
    .get(ns.idFromName(name))
    .fetch('https://nook.internal/internal/' + route, { method: 'POST', body: JSON.stringify(data) });
}

// The name index never receives the password or a device credential.
const nameIndex = async (name: string) => '__key_name_' + (await hash(name.toLowerCase()));
const day = 86400000;
type NameOwner = { id: string; until: number };
export async function nameRequest(storage: DurableObjectStorage, request: Request) {
  const { claim } = await request.json<{ claim?: string }>();
  const owner = await storage.get<NameOwner>('keyName');
  const active = owner && owner.until > Date.now();
  if (!claim) return active ? reply({ id: owner.id }) : fail('CREDENTIALS');
  if (!ID.test(claim) || (active && owner.id !== claim)) return fail('NAME_TAKEN');
  const until = Date.now() + ttl + 2 * day;
  await storage.put('keyName', { id: claim, until });
  await storage.setAlarm(until);
  return reply({});
}

const derive = async (password: string, salt: string, iterations: number) => {
  const bytes = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', bytes.encode(password), 'PBKDF2', false, [
    'deriveBits',
  ]);
  const bits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      hash: 'SHA-256',
      salt: bytes.encode(salt),
      iterations,
    },
    key,
    256
  );
  return isoBase64URL.fromBuffer(new Uint8Array(bits));
};

export interface KeyEmailConfig {
  apiKey?: string;
  from?: string;
  testMode?: boolean;
}

// Only the gateway selects the DO, origin, operation and challenge. No secrets in URLs.
export async function handleKeyRequest(
  request: Request,
  ns: Namespace,
  label: string,
  emailConfig?: KeyEmailConfig
) {
  try {
    const url = new URL(request.url);
    const action = url.pathname.slice('/api/key/'.length);
    const emailEnabled = Boolean(emailConfig?.apiKey || emailConfig?.testMode);

    if (action === 'capabilities' && (request.method === 'GET' || request.method === 'POST')) {
      return reply({ emailEnabled });
    }

    if (
      request.method !== 'POST' ||
      !request.headers.get('content-type')?.startsWith('application/json') ||
      (request.headers.has('Origin') && request.headers.get('Origin') !== url.origin)
    )
      return fail();
    const text = await request.text();
    if (text.length > 65536) return fail();
    const body = JSON.parse(text) as Input;
    const origin = url.origin;
    const rpID = url.hostname;

    if (action === 'email-send') {
      if (!emailEnabled) return fail('EMAIL_DISABLED');
      const email = normalizeEmail(body.email || '');
      if (!email) return fail('EMAIL_INVALID');
      const mode: EmailOtpMode =
        body.mode === 'setup' || body.mode === 'bind' || body.mode === 'recover'
          ? body.mode
          : 'recover';
      let requesterId: string | undefined;
      if (mode === 'bind') {
        const sid = body.session?.split('.')[1] || '';
        if (!ID.test(sid)) return fail('SESSION');
        const check = await call(ns, '__key_' + sid, 'personal-key', {
          action: 'status',
          id: sid,
          origin,
          label,
          session: body.session,
        });
        if (!check.ok) return fail('SESSION');
        requesterId = sid;
      }
      const idxName = await emailIndexName(email);
      const issuedRes = await call(ns, idxName, 'key-email', {
        op: 'issue',
        mode,
        requesterId,
        skipCooldown: Boolean(emailConfig?.testMode),
      });
      if (!issuedRes.ok) return issuedRes;
      const issued = await issuedRes.json<{ code: string; expiresInSec: number }>();
      const masked = maskEmail(email);

      if (emailConfig?.testMode && !emailConfig?.apiKey) {
        return reply({
          emailMasked: masked,
          expiresInSec: issued.expiresInSec,
          devCode: issued.code,
        });
      }

      const sent = await sendResendOtpEmail({
        apiKey: emailConfig!.apiKey!,
        from: emailConfig?.from || 'TwoNook <noreply@twonook.com>',
        to: email,
        code: issued.code,
        lang: body.lang === 'en' ? 'en' : 'zh',
      });
      if (!sent.ok) {
        await call(ns, idxName, 'key-email', { op: 'abort-otp' });
        return fail('EMAIL_SEND_FAILED');
      }
      return reply({ emailMasked: masked, expiresInSec: issued.expiresInSec });
    }

    if (action === 'email-verify') {
      if (!emailEnabled) return fail('EMAIL_DISABLED');
      const email = normalizeEmail(body.email || '');
      if (!email) return fail('EMAIL_INVALID');
      const mode: EmailOtpMode =
        body.mode === 'setup' || body.mode === 'bind' || body.mode === 'recover'
          ? body.mode
          : 'recover';
      const requesterId = mode === 'bind' ? body.session?.split('.')[1] || '' : undefined;
      if (mode === 'bind' && (!requesterId || !ID.test(requesterId))) return fail('SESSION');

      const idxName = await emailIndexName(email);
      const verRes = await call(ns, idxName, 'key-email', {
        op: 'verify',
        mode,
        code: body.code,
        requesterId,
      });
      if (!verRes.ok) return verRes;
      const verified = await verRes.json<{ ownerId?: string }>();
      const eHash = await emailHash(email);
      const eMasked = maskEmail(email);

      if (mode === 'setup') {
        const newId = random(8);
        const claimed = await call(ns, idxName, 'key-email', { op: 'claim', ownerId: newId });
        if (!claimed.ok) return claimed;
        return await call(ns, '__key_' + newId, 'personal-key', {
          action: 'email-setup',
          id: newId,
          origin,
          label,
          emailHash: eHash,
          emailMasked: eMasked,
        });
      }
      if (mode === 'bind') {
        const bound = await call(ns, '__key_' + requesterId, 'personal-key', {
          action: 'email-bind',
          id: requesterId,
          origin,
          label,
          session: body.session,
          emailHash: eHash,
          emailMasked: eMasked,
        });
        if (!bound.ok) return bound;
        await call(ns, idxName, 'key-email', { op: 'claim', ownerId: requesterId });
        return bound;
      }
      // mode === 'recover'
      if (!verified.ownerId || !ID.test(verified.ownerId)) return fail('EMAIL_NOT_FOUND');
      return await call(ns, '__key_' + verified.ownerId, 'personal-key', {
        action: 'email-preview',
        id: verified.ownerId,
        origin,
        label,
      });
    }

    let id = body.session?.split('.')[1] || body.ticket?.split('.')[0] || '';
    let challenge: string | undefined;
    if (action === 'create' || action === 'setup') id = random(8);
    if (action === 'password-preview') {
      const name = personalName(body.name || '');
      if (!name) return fail('CREDENTIALS');
      const owner = await call(ns, await nameIndex(name), 'key-name', {});
      if (!owner.ok) return owner;
      id = (await owner.json<{ id: string }>()).id;
    }
    if (action === 'preview') id = normalizeRecovery(body.recovery || '').slice(0, 16);
    if (action === 'options') {
      const options = await generateAuthenticationOptions({
        rpID,
        userVerification: 'required',
        timeout: 60000,
      });
      const saved = await call(ns, '__key_challenge_' + options.challenge, 'key-challenge', {
        issue: true,
      });
      return saved.ok ? reply({ options }) : fail();
    }
    if (action === 'authenticate') {
      const auth = body.authentication!;
      id = isoBase64URL.toUTF8String(auth.response.userHandle!);
      challenge = body.challenge;
      if (!challenge || !/^[\w-]{43}$/.test(challenge) || !ID.test(id)) return fail();
      const consumed = await call(ns, '__key_challenge_' + challenge, 'key-challenge', {});
      if (!consumed.ok) return fail();
    }
    if (!ID.test(id)) return fail();
    return await call(ns, '__key_' + id, 'personal-key', {
      ...body,
      action,
      origin,
      id,
      label,
      challenge,
    });
  } catch (err) {
    console.error('[personalKey] handleKeyRequest failed:', err);
    return fail();
  }
}

export async function challengeRequest(storage: DurableObjectStorage, request: Request) {
  const { issue } = await request.json<{ issue?: boolean }>();
  const until = await storage.get<number>('deadline');
  if (issue) {
    if (until) return fail();
    const deadline = Date.now() + 120000;
    await storage.put('deadline', deadline);
    await storage.setAlarm(deadline);
    return reply({});
  }
  if (!until || until < Date.now()) return fail();
  await storage.delete('deadline');
  return reply({});
}

async function seatCall(ns: Namespace, roomId: string, params: object) {
  try {
    const res = await call(ns, roomId, 'key-seat', params);
    return await res.json<{ ok: boolean; entry?: VaultRoomEntry }>();
  } catch {
    return { ok: false };
  }
}

async function drainDevice(ns: Namespace, book: Identity, target: Device) {
  if (!target.pending) return;
  const batch = target.pending.slice(0, SEAT_BATCH);
  const done = await Promise.all(
    batch.map(async (rid) => {
      const s = book.seats.find((x) => x.roomId === rid);
      return (
        !s ||
        (
          await seatCall(ns, rid, {
            op: 'revoke',
            memberId: s.memberId,
            grant: s.grant,
            device: target.id,
          })
        ).ok
      );
    })
  );
  target.pending = target.pending.filter((_, i) => !done[i]);
  if (!target.pending.length) book.devices = book.devices.filter((d) => d !== target);
}

// Finishing a sign-out must not depend on the original browser staying open.
function nextAlarm(book: Identity) {
  return book.devices.some((d) => d.pending) ? Date.now() + 30000 : book.updatedAt + ttl;
}

export async function personalAlarm(storage: DurableObjectStorage, ns: Namespace) {
  const book = await storage.get<Identity>('personal');
  if (!book) {
    const now = Date.now();
    const owner = await storage.get<NameOwner>('keyName');
    if (owner && owner.until <= now) await storage.delete('keyName');
    else if (owner) await storage.setAlarm(owner.until);

    const emailRec = await storage.get<EmailIndexRecord>('keyEmail');
    if (emailRec) {
      const ownerExpired = !emailRec.ownerUntil || emailRec.ownerUntil <= now;
      const otpExpired = !emailRec.otp || emailRec.otp.expiresAt <= now;
      const lockExpired = !emailRec.lockedUntil || emailRec.lockedUntil <= now;
      if (ownerExpired && otpExpired && lockExpired) {
        await storage.delete('keyEmail');
      } else {
        const next = Math.max(
          emailRec.ownerUntil ?? 0,
          emailRec.otp?.expiresAt ?? 0,
          emailRec.lockedUntil ?? 0
        );
        if (next > now) await storage.setAlarm(next);
      }
    }
    return;
  }
  const target = book.devices.find((d) => d.pending);
  if (target) {
    await drainDevice(ns, book, target);
    await storage.put('personal', book);
  }
  if (book.updatedAt + ttl <= Date.now()) await storage.delete('personal');
  else await storage.setAlarm(nextAlarm(book));
}

export async function personalRequest(storage: DurableObjectStorage, ns: Namespace, request: Request) {
  const input = await request.json<Input>();
  const { action, id, origin, label } = input;
  const rpID = new URL(origin).hostname;
  const now = Date.now();
  const existing = await storage.get<Identity>('personal');
  if (['create', 'setup', 'email-setup'].includes(action) ? !!existing : !existing || existing.updatedAt + ttl <= now)
    return fail(action === 'password-preview' ? 'CREDENTIALS' : input.session ? 'SESSION' : 'INVALID');
  const book: Identity = existing ?? {
    seed: random(32),
    updatedAt: now,
    recoveryHash: '',
    devices: [],
    seats: [],
    removed: [],
    keys: [],
    tickets: [],
  };
  const verifyPassword = async (value?: string) => {
    const p = book.password;
    if (!p || !value || typeof value !== 'string' || value.length > 256) return fail('CREDENTIALS');
    // A failed attempt cannot keep an idle identity alive.
    const tries =
      book.attempts && book.attempts.until > now ? book.attempts : { failures: 0, until: now + 900000 };
    if (tries.failures >= 5) return fail('THROTTLED');
    const digest = await derive(value, p.salt, p.iterations);
    if (!crypto.subtle.timingSafeEqual(isoBase64URL.toBuffer(digest), isoBase64URL.toBuffer(p.digest))) {
      tries.failures++;
      book.attempts = tries;
      await storage.put('personal', book);
      return fail(tries.failures >= 5 ? 'THROTTLED' : 'CREDENTIALS');
    }
    delete book.attempts;
    return null;
  };
  const setPassword = async () => {
    const name = personalName(input.name || '');
    if (!name || (book.password && book.password.name !== name)) return fail('NAME');
    if (!validPassword(name, input.password!)) return fail('PASSWORD');
    const salt = random(16);
    const iterations = PBKDF2_ITERATIONS;
    const digest = await derive(input.password!, salt, iterations);
    book.password = { name, salt, iterations, digest, indexedAt: 0 };
    book.tickets = [];
    delete book.registration;
    delete book.attempts;
    return null;
  };
  const save = async (data: object) => {
    const p = book.password;
    if (p && p.indexedAt + day <= now) {
      const claim = await call(ns, await nameIndex(p.name), 'key-name', { claim: id });
      if (!claim.ok) return claim;
      p.indexedAt = now;
    }
    if (book.email && book.email.indexedAt + day <= now) {
      await call(ns, '__key_email_' + book.email.hash, 'key-email', { op: 'claim', ownerId: id });
      book.email.indexedAt = now;
    }
    book.updatedAt = now;
    await storage.put('personal', book);
    await storage.setAlarm(nextAlarm(book));
    return reply(data);
  };
  const recovery = async () => {
    const code = id + random(16);
    book.recoveryHash = await hash(code);
    book.tickets = [];
    delete book.registration;
    return code.match(/.{4}/g)!.join('-').toUpperCase();
  };
  const activeDevices = book.devices.filter((d) => !d.pending).sort((a, b) => a.lastSeen - b.lastSeen);
  const oldest = activeDevices.length >= 20 ? activeDevices[0] : undefined;
  const enroll = async (extra: object) => {
    if (oldest) {
      // Never evict a different device if the list changed after preview.
      if (input.replaceDevice !== oldest.id || book.devices.length >= 24) return fail('DEVICE_LIMIT');
      oldest.digest = '';
      oldest.pending = book.seats.map((seat) => seat.roomId);
      await storage.setAlarm(now + 30000);
      await storage.put('personal', book);
      await drainDevice(ns, book, oldest);
    }
    const session = 'K.' + id + '.' + random(32);
    book.devices.push({ id: random(12), label, digest: await hash(session), lastSeen: now });
    return save({ session, ...extra });
  };
  if (action === 'setup') {
    const error = await setPassword();
    return error ?? enroll({ name: book.password!.name });
  }
  if (action === 'email-setup') {
    if (!input.emailHash || !input.emailMasked) return fail('INVALID');
    book.email = { hash: input.emailHash, masked: input.emailMasked, indexedAt: now };
    return enroll({ emailMasked: input.emailMasked });
  }
  if (action === 'create') return enroll({ recovery: await recovery() });
  book.tickets = book.tickets.filter((t) => t.until > now);
  const code = normalizeRecovery(input.recovery || '');
  const hasCode = !!code && (await hash(code)) === book.recoveryHash;
  if (
    action === 'preview' ||
    action === 'authenticate' ||
    action === 'password-preview' ||
    action === 'email-preview'
  ) {
    if (action === 'password-preview') {
      if (book.password?.name.toLowerCase() !== personalName(input.name || '').toLowerCase())
        return fail('CREDENTIALS');
      const error = await verifyPassword(input.password);
      if (error) return error;
    }
    if (action === 'preview' && !hasCode) return fail();
    if (action === 'authenticate') {
      const response = input.authentication!;
      const key = book.keys.find((k) => k.id === response.id);
      if (!key || !input.challenge) return fail();
      const verified = await verifyAuthenticationResponse({
        response,
        expectedChallenge: input.challenge,
        expectedOrigin: origin,
        expectedRPID: rpID,
        requireUserVerification: true,
        credential: {
          id: key.id,
          counter: key.counter,
          publicKey: isoBase64URL.toBuffer(key.publicKey),
        },
      });
      if (!verified.verified) return fail();
      key.counter = verified.authenticationInfo.newCounter;
    }
    const ticket = id + '.' + random(32);
    book.tickets.push({ hash: await hash(ticket), until: now + 300000 });
    book.tickets = book.tickets.slice(-10);
    return save({
      ticket,
      count: book.seats.length,
      replaceDevice: oldest
        ? { id: oldest.id, label: oldest.label, lastSeen: oldest.lastSeen }
        : undefined,
    });
  }
  const proof = await hash(input.ticket || '');
  const hasTicket = book.tickets.some((t) => t.hash === proof);
  if (hasTicket) book.tickets = book.tickets.filter((t) => t.hash !== proof);
  if (action === 'confirm') return hasTicket ? enroll({}) : fail();
  const digest = await hash(input.session || '');
  const device = book.devices.find((d) => (!d.pending || action === 'logout') && d.digest === digest);
  if (!device) return fail('SESSION');
  device.lastSeen = now;
  const summary = () => ({
    name: book.password?.name,
    emailMasked: book.email?.masked,
    hasRecovery: !!book.recoveryHash,
    count: book.seats.length,
    ids: book.seats.map((s) => s.roomId),
    removed: book.removed,
    devices: book.devices.map((d) => ({
      id: d.id,
      label: d.label,
      lastSeen: d.lastSeen,
      current: d === device,
      revoked: !!d.pending,
    })),
    passkeys: book.keys.map((k) => ({ id: k.id, createdAt: k.createdAt })),
  });
  if (action === 'status') return save(summary());
  if (action === 'email-bind') {
    if (!input.emailHash || !input.emailMasked) return fail('INVALID');
    book.email = { hash: input.emailHash, masked: input.emailMasked, indexedAt: now };
    return save(summary());
  }
  if (
    ['rotate', 'register', 'forget', 'revoke', 'set-password'].includes(action) &&
    !hasCode &&
    !hasTicket
  ) {
    if (!input.currentPassword || !book.password) return fail('PROOF');
    const error = await verifyPassword(input.currentPassword);
    if (error) return error;
  }
  if (action === 'set-password') {
    const error = await setPassword();
    return error ?? save(summary());
  }
  if (action === 'rotate') return save({ recovery: await recovery() });
  if (action === 'forget') {
    book.keys = book.keys.filter((k) => k.id !== input.credential);
    book.tickets = [];
    return save(summary());
  }
  if (action === 'register') {
    if (book.keys.length >= 10) return fail('DEVICE_LIMIT');
    const options = await generateRegistrationOptions({
      rpName: 'TwoNook',
      rpID,
      userID: new Uint8Array(new TextEncoder().encode(id)),
      userName: 'TwoNook ' + id.slice(-6),
      attestationType: 'none',
      excludeCredentials: book.keys.map((k) => ({ id: k.id })),
      authenticatorSelection: { residentKey: 'required', userVerification: 'required' },
      timeout: 60000,
    });
    book.registration = { challenge: options.challenge, device: device.id, until: now + 120000 };
    return save({ options });
  }
  if (action === 'registered') {
    const registration = book.registration;
    if (!registration || registration.device !== device.id || registration.until < now) return fail();
    delete book.registration;
    await storage.put('personal', book);
    const result = await verifyRegistrationResponse({
      response: input.registration!,
      expectedChallenge: registration.challenge,
      expectedOrigin: origin,
      expectedRPID: rpID,
      requireUserVerification: true,
    });
    if (!result.verified) return fail();
    const c = result.registrationInfo.credential;
    if (book.keys.some((k) => k.id === c.id)) return fail();
    book.keys.push({
      id: c.id,
      publicKey: isoBase64URL.fromBuffer(c.publicKey),
      counter: c.counter,
      createdAt: now,
    });
    return save(summary());
  }

  if (action === 'revoke' || action === 'logout' || action === 'continue') {
    const target = action === 'logout' ? device : book.devices.find((d) => d.id === input.device);
    if (!target || (action === 'continue' && !target.pending)) return fail();
    if (!target.pending) {
      target.pending = book.seats.map((s) => s.roomId);
      if (action !== 'logout') target.digest = '';
      await storage.setAlarm(now + 30000);
      await storage.put('personal', book);
    }
    await drainDevice(ns, book, target);
    return save({ ...summary(), pending: target.pending.length });
  }
  if (action === 'remove') {
    const s = book.seats.find((x) => x.roomId === input.remove);
    if (s) {
      if (
        !(
          await seatCall(ns, s.roomId, {
            op: 'remove',
            memberId: s.memberId,
            grant: s.grant,
            device: device.id,
          })
        ).ok
      )
        return fail('RETRY');
      book.seats = book.seats.filter((x) => x !== s);
      book.removed = [...book.removed, s.roomId].slice(-200);
    }
    return save(summary());
  }
  if (action !== 'link' && action !== 'pull') return fail();
  const items =
    action === 'link' ? input.entries : input.ids?.map((roomId) => ({ roomId }) as VaultRoomEntry);
  if (!Array.isArray(items) || items.length > SEAT_BATCH) return fail();
  const seen = new Set<string>();
  const rooms: VaultRoomEntry[] = [],
    failed: string[] = [];
  const work: { item: VaultRoomEntry; seat: Seat; fresh: boolean }[] = [];
  for (const item of items) {
    const rid = item.roomId;
    if (typeof rid !== 'string' || !/^[a-z0-9]{6,12}$/.test(rid) || seen.has(rid)) return fail();
    seen.add(rid);
    const prev = book.seats.find((s) => s.roomId === rid);
    if (action === 'pull' && !prev) return fail();
    if (
      action === 'link' &&
      (!item.memberId ||
        !item.seatToken ||
        !/^([a-zA-Z0-9]{8,48})$/.test(item.memberId) ||
        (prev && prev.memberId !== item.memberId) ||
        (!input.explicit && book.removed.includes(rid)))
    ) {
      failed.push(rid);
      continue;
    }
    if (!prev && book.seats.length + work.filter((x) => x.fresh).length >= PERSONAL_ROOM_LIMIT) {
      failed.push(rid);
      continue;
    }
    const seat = prev ?? {
      roomId: rid,
      grant: await hash(book.seed + ':' + rid + ':' + item.memberId),
      lastVisitedAt: now,
      memberId: item.memberId,
    };
    work.push({ item, seat, fresh: !prev });
  }
  await Promise.all(
    work.map(async ({ item, seat, fresh }) => {
      const rid = seat.roomId;
      const result = await seatCall(ns, rid, {
        op: action,
        memberId: seat.memberId,
        grant: seat.grant,
        device: device.id,
        token: item.seatToken,
      });
      if (!result.ok || !result.entry) {
        failed.push(rid);
        return;
      }
      if (fresh) {
        book.seats.push(seat);
        book.removed = book.removed.filter((x) => x !== rid);
      }
      if (
        action === 'link' &&
        Number.isFinite(item.lastVisitedAt) &&
        (fresh || item.lastVisitedAt >= seat.lastVisitedAt)
      ) {
        seat.lastVisitedAt = Math.min(now, item.lastVisitedAt);
        seat.customLabel = clampText(item.customLabel, 20) || undefined;
      }
      rooms.push({
        ...result.entry,
        roomId: rid,
        lastVisitedAt: seat.lastVisitedAt,
        customLabel: seat.customLabel,
      });
    })
  );
  book.seats.sort((a, b) => b.lastVisitedAt - a.lastVisitedAt);
  return save({ ...summary(), rooms, failed });
}

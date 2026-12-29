import { isoBase64URL } from '@simplewebauthn/server/helpers';

const ID = /^[a-f0-9]{16}$/;
const DAY_MS = 86_400_000;
const OWNER_TTL_MS = 182 * DAY_MS;
const OTP_TTL_MS = 10 * 60_000;
const SEND_COOLDOWN_MS = 55_000;
const SEND_WINDOW_MS = 60 * 60_000;
const MAX_SENDS_PER_HOUR = 5;
const VERIFY_LOCK_MS = 15 * 60_000;

export type EmailOtpMode = 'setup' | 'bind' | 'recover';

export interface EmailIndexRecord {
  ownerId?: string;
  ownerUntil?: number;
  otp?: {
    salt: string;
    digest: string;
    expiresAt: number;
    failures: number;
    mode: EmailOtpMode;
    requesterId?: string;
  };
  sends?: number[];
  lockedUntil?: number;
}

const randomHex = (bytes: number) =>
  Array.from(crypto.getRandomValues(new Uint8Array(bytes)), (b) =>
    b.toString(16).padStart(2, '0')
  ).join('');

const sha256B64 = async (value: string) =>
  isoBase64URL.fromBuffer(
    new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value)))
  );

export async function emailHash(normalizedEmail: string): Promise<string> {
  return sha256B64(normalizedEmail);
}

export async function emailIndexName(normalizedEmail: string): Promise<string> {
  return '__key_email_' + (await emailHash(normalizedEmail));
}

function generateSixDigitCode(): string {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return String(buf[0] % 1_000_000).padStart(6, '0');
}

const reply = (data: object) =>
  Response.json({ ok: true, ...data }, { headers: { 'Cache-Control': 'no-store' } });
const fail = (error = 'INVALID') =>
  Response.json({ ok: false, error }, { status: 400, headers: { 'Cache-Control': 'no-store' } });

function computeEmailAlarm(rec: EmailIndexRecord, now: number): number | null {
  const candidates: number[] = [];
  if (rec.ownerUntil && rec.ownerUntil > now) candidates.push(rec.ownerUntil);
  if (rec.otp && rec.otp.expiresAt > now) candidates.push(rec.otp.expiresAt + 60_000);
  if (rec.lockedUntil && rec.lockedUntil > now) candidates.push(rec.lockedUntil + 60_000);
  if (!candidates.length) return null;
  return Math.max(...candidates);
}

/**
 * Durable Object handler for `__key_email_<hash>` (reuses NookRoom DO, zero migrations).
 * Stores ONLY salted OTP hashes & ownerId links — never stores plaintext email addresses.
 */
export async function emailOtpRequest(
  storage: DurableObjectStorage,
  request: Request
): Promise<Response> {
  const body = await request.json<{
    op: 'lookup' | 'claim' | 'issue' | 'abort-otp' | 'verify';
    mode?: EmailOtpMode;
    ownerId?: string;
    requesterId?: string;
    code?: string;
    skipCooldown?: boolean;
  }>();
  const now = Date.now();
  const rec = (await storage.get<EmailIndexRecord>('keyEmail')) ?? {};
  const hasActiveOwner = Boolean(rec.ownerId && rec.ownerUntil && rec.ownerUntil > now);

  if (body.op === 'lookup') {
    return hasActiveOwner ? reply({ ownerId: rec.ownerId }) : fail('EMAIL_NOT_FOUND');
  }

  if (body.op === 'claim') {
    if (!body.ownerId || !ID.test(body.ownerId)) return fail('INVALID');
    if (hasActiveOwner && rec.ownerId !== body.ownerId) return fail('EMAIL_TAKEN');
    rec.ownerId = body.ownerId;
    rec.ownerUntil = now + OWNER_TTL_MS;
    await storage.put('keyEmail', rec);
    const alarmAt = computeEmailAlarm(rec, now);
    if (alarmAt) await storage.setAlarm(alarmAt);
    return reply({ ownerId: rec.ownerId });
  }

  if (body.op === 'abort-otp') {
    delete rec.otp;
    if (Array.isArray(rec.sends) && rec.sends.length > 0) {
      rec.sends = rec.sends.slice(0, -1);
    }
    await storage.put('keyEmail', rec);
    return reply({});
  }

  if (body.op === 'issue') {
    const mode = body.mode;
    if (mode !== 'setup' && mode !== 'bind' && mode !== 'recover') return fail('INVALID');
    if (rec.lockedUntil && rec.lockedUntil > now) return fail('THROTTLED');

    const recentSends = (rec.sends ?? []).filter((ts) => now - ts < SEND_WINDOW_MS);
    if (recentSends.length >= MAX_SENDS_PER_HOUR) return fail('THROTTLED');
    if (
      !body.skipCooldown &&
      recentSends.length > 0 &&
      now - recentSends[recentSends.length - 1] < SEND_COOLDOWN_MS
    ) {
      return fail('COOLDOWN');
    }

    if (mode === 'setup' && hasActiveOwner) return fail('EMAIL_TAKEN');
    if (mode === 'bind' && hasActiveOwner && rec.ownerId !== body.requesterId) {
      return fail('EMAIL_TAKEN');
    }
    if (mode === 'recover' && !hasActiveOwner) return fail('EMAIL_NOT_FOUND');

    const code = generateSixDigitCode();
    const salt = randomHex(12);
    const digest = await sha256B64(`${salt}:${code}`);
    rec.otp = {
      salt,
      digest,
      expiresAt: now + OTP_TTL_MS,
      failures: 0,
      mode,
      requesterId: body.requesterId,
    };
    rec.sends = [...recentSends, now];
    await storage.put('keyEmail', rec);
    const alarmAt = computeEmailAlarm(rec, now);
    if (alarmAt) await storage.setAlarm(alarmAt);
    return reply({ code, ownerId: hasActiveOwner ? rec.ownerId : undefined, expiresInSec: 600 });
  }

  if (body.op === 'verify') {
    const mode = body.mode;
    const code = typeof body.code === 'string' ? body.code.trim() : '';
    if (rec.lockedUntil && rec.lockedUntil > now) return fail('THROTTLED');
    if (!/^\d{6}$/.test(code) || !rec.otp || rec.otp.expiresAt <= now) {
      return fail('OTP_INVALID');
    }
    if (rec.otp.mode !== mode) return fail('OTP_INVALID');
    if (mode === 'bind' && rec.otp.requesterId !== body.requesterId) return fail('OTP_INVALID');

    const candidate = await sha256B64(`${rec.otp.salt}:${code}`);
    const match = crypto.subtle.timingSafeEqual(
      isoBase64URL.toBuffer(candidate),
      isoBase64URL.toBuffer(rec.otp.digest)
    );
    if (!match) {
      rec.otp.failures += 1;
      if (rec.otp.failures >= 5) {
        delete rec.otp;
        rec.lockedUntil = now + VERIFY_LOCK_MS;
        await storage.put('keyEmail', rec);
        const alarmAt = computeEmailAlarm(rec, now);
        if (alarmAt) await storage.setAlarm(alarmAt);
        return fail('THROTTLED');
      }
      await storage.put('keyEmail', rec);
      return fail('OTP_INVALID');
    }

    // Consume OTP on success (strictly single-use)
    delete rec.otp;
    delete rec.lockedUntil;
    await storage.put('keyEmail', rec);
    return reply({ ownerId: hasActiveOwner ? rec.ownerId : undefined });
  }

  return fail('INVALID');
}

export async function sendResendOtpEmail(params: {
  apiKey: string;
  from: string;
  to: string;
  code: string;
  lang: 'zh' | 'en';
}): Promise<{ ok: boolean }> {
  const zh = params.lang !== 'en';
  const subject = zh
    ? `TwoNook 验证码：${params.code}（10 分钟内有效）`
    : `Your TwoNook code: ${params.code} (valid 10 min)`;
  const text = zh
    ? `你的 TwoNook 防丢账号验证码是：${params.code}\n\n10 分钟内有效，请勿转发给他人。如果不是本人操作，直接忽略这封邮件即可。\n\nTwoNook · 两个人的安静角落 (https://twonook.com)`
    : `Your TwoNook verification code is: ${params.code}\n\nValid for 10 minutes. Never share this code. If you didn't request it, you can safely ignore this email.\n\nTwoNook · A quiet nook for two (https://twonook.com)`;
  const html = `<!doctype html>
<html>
  <body style="margin:0;padding:24px;background:#F2ECE1;font-family:-apple-system,BlinkMacSystemFont,'PingFang SC','Segoe UI',sans-serif;color:#1F2220;">
    <div style="max-width:440px;margin:0 auto;background:#FCF9F3;border:1px solid #E3D9C8;border-radius:20px;padding:28px 24px;">
      <div style="font-size:13px;font-weight:600;color:#3D5B4D;letter-spacing:0.02em;">TwoNook · ${zh ? '两个人的安静角落' : 'A quiet nook for two'}</div>
      <h1 style="margin:14px 0 8px;font-size:20px;font-weight:600;color:#1F2220;">${zh ? '你的 6 位验证码' : 'Your 6-digit code'}</h1>
      <p style="margin:0 0 18px;font-size:14px;line-height:1.6;color:#57534B;">${zh ? '输入下方验证码即可绑定防丢账号或找回你的所有角落（10 分钟内有效）：' : 'Enter this code to save or recover your nooks (valid for 10 minutes):'}</p>
      <div style="background:#E6EEE9;border-radius:14px;padding:16px;text-align:center;font-size:32px;font-weight:700;letter-spacing:0.28em;color:#2F483C;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;">${params.code}</div>
      <p style="margin:18px 0 0;font-size:12px;line-height:1.6;color:#7A7469;">${zh ? '请勿将验证码转发给他人。如非本人操作，忽略本邮件即可。' : 'Never share this code with anyone. If you did not request it, ignore this email.'}</p>
    </div>
  </body>
</html>`;

  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${params.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: params.from,
        to: [params.to],
        subject,
        html,
        text,
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) {
      console.error('[emailOtp] Resend API error:', res.status, await res.text().catch(() => ''));
      return { ok: false };
    }
    return { ok: true };
  } catch (err) {
    console.error('[emailOtp] Resend fetch failed:', err);
    return { ok: false };
  }
}

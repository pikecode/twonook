export interface PushSubscriptionPayload {
  endpoint: string;
  keys: {
    p256dh: string;
    auth: string;
  };
}

export interface StoredPushSubscription extends PushSubscriptionPayload {
  id: string;
  createdAt: number;
  deviceHint?: string;
  owner?: string;
  lang?: 'zh' | 'en';
}

export interface VapidConfig {
  publicKey: string;
  privateKey: string;
  subject: string;
}

export interface WebPushMessage {
  title: string;
  body: string;
  url: string;
  tag?: string;
  badge?: number;
}

const ENCODER = new TextEncoder();

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}

export function base64UrlEncode(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

export function base64UrlDecode(input: string): Uint8Array {
  const clean = input.trim().replace(/-/g, '+').replace(/_/g, '/');
  const pad = clean.length % 4 === 0 ? '' : '='.repeat(4 - (clean.length % 4));
  const bin = atob(clean + pad);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    out[i] = bin.charCodeAt(i);
  }
  return out;
}

function concatBytes(...parts: Uint8Array[]): Uint8Array {
  const total = parts.reduce((sum, p) => sum + p.byteLength, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.byteLength;
  }
  return out;
}

async function hmacSha256(keyBytes: Uint8Array, data: Uint8Array): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey(
    'raw',
    toArrayBuffer(keyBytes),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, toArrayBuffer(data));
  return new Uint8Array(sig);
}

/**
 * Generates an uncompressed P-256 VAPID key pair in standard URL-safe base64 format
 * (65-byte public key + 32-byte private scalar d).
 */
export async function generateVapidKeyPair(): Promise<{ publicKey: string; privateKey: string }> {
  const pair = (await crypto.subtle.generateKey(
    { name: 'ECDSA', namedCurve: 'P-256' },
    true,
    ['sign', 'verify']
  )) as CryptoKeyPair;
  const pubRaw = new Uint8Array((await crypto.subtle.exportKey('raw', pair.publicKey)) as ArrayBuffer);
  const privJwk = (await crypto.subtle.exportKey('jwk', pair.privateKey)) as JsonWebKey;
  if (!privJwk.d) throw new Error('Failed to export VAPID private scalar');
  return {
    publicKey: base64UrlEncode(pubRaw),
    privateKey: privJwk.d,
  };
}

/**
 * Validates that a client-supplied Web Push subscription has an HTTPS endpoint and valid P-256 keys.
 */
export function isValidPushSubscription(input: unknown): input is PushSubscriptionPayload {
  if (!input || typeof input !== 'object') return false;
  const sub = input as Partial<PushSubscriptionPayload>;
  if (typeof sub.endpoint !== 'string' || sub.endpoint.length < 16 || sub.endpoint.length > 2048) {
    return false;
  }
  let parsed: URL;
  try {
    parsed = new URL(sub.endpoint);
  } catch {
    return false;
  }
  if (parsed.protocol !== 'https:') return false;
  if (parsed.username || parsed.password) return false;
  if (parsed.port && parsed.port !== '443') return false;
  const host = parsed.hostname.toLowerCase();
  if (
    !host ||
    !host.includes('.') ||
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host === 'twonook.com' ||
    host.endsWith('.twonook.com') ||
    /^\d{1,3}(?:\.\d{1,3}){3}$/.test(host) ||
    host.startsWith('[')
  ) {
    return false;
  }
  if (!sub.keys || typeof sub.keys !== 'object') return false;
  if (typeof sub.keys.p256dh !== 'string' || typeof sub.keys.auth !== 'string') return false;
  try {
    const pub = base64UrlDecode(sub.keys.p256dh);
    const auth = base64UrlDecode(sub.keys.auth);
    return pub.byteLength === 65 && pub[0] === 0x04 && auth.byteLength === 16;
  } catch {
    return false;
  }
}

/**
 * Builds an RFC 8292 VAPID Authorization header (`vapid t=<JWT>, k=<publicKey>`).
 */
export async function buildVapidAuthHeader(
  endpoint: string,
  vapid: VapidConfig,
  nowSec = Math.floor(Date.now() / 1000)
): Promise<string> {
  const pubBytes = base64UrlDecode(vapid.publicKey);
  if (pubBytes.byteLength !== 65 || pubBytes[0] !== 0x04) {
    throw new Error('Invalid VAPID public key');
  }
  const x = base64UrlEncode(pubBytes.slice(1, 33));
  const y = base64UrlEncode(pubBytes.slice(33, 65));
  const signingKey = await crypto.subtle.importKey(
    'jwk',
    {
      kty: 'EC',
      crv: 'P-256',
      x,
      y,
      d: vapid.privateKey.trim(),
      ext: true,
    },
    { name: 'ECDSA', namedCurve: 'P-256' },
    false,
    ['sign']
  );

  const aud = new URL(endpoint).origin;
  const headerB64 = base64UrlEncode(ENCODER.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const payloadB64 = base64UrlEncode(
    ENCODER.encode(
      JSON.stringify({
        aud,
        exp: nowSec + 12 * 3600,
        sub: vapid.subject || 'mailto:hello@twonook.com',
      })
    )
  );
  const signingInput = `${headerB64}.${payloadB64}`;
  const sigBuf = await crypto.subtle.sign(
    { name: 'ECDSA', hash: 'SHA-256' },
    signingKey,
    toArrayBuffer(ENCODER.encode(signingInput))
  );
  const sigB64 = base64UrlEncode(new Uint8Array(sigBuf));
  return `vapid t=${signingInput}.${sigB64}, k=${vapid.publicKey.trim()}`;
}

/**
 * Encrypts a UTF-8 Web Push payload strictly following RFC 8291 + RFC 8188 (`aes128gcm`).
 * Compatible with Apple APNs (iOS Safari 16.4+ PWA), Google FCM (Chrome/Android), Mozilla & Edge.
 */
export async function encryptWebPushPayload(
  subscription: PushSubscriptionPayload,
  plaintext: string
): Promise<Uint8Array> {
  const uaPublicBytes = base64UrlDecode(subscription.keys.p256dh);
  const authSecret = base64UrlDecode(subscription.keys.auth);

  const uaPublicKey = await crypto.subtle.importKey(
    'raw',
    toArrayBuffer(uaPublicBytes),
    { name: 'ECDH', namedCurve: 'P-256' },
    false,
    []
  );

  const asKeyPair = (await crypto.subtle.generateKey(
    { name: 'ECDH', namedCurve: 'P-256' },
    true,
    ['deriveBits']
  )) as CryptoKeyPair;
  const asPublicBytes = new Uint8Array(
    (await crypto.subtle.exportKey('raw', asKeyPair.publicKey)) as ArrayBuffer
  );

  const ecdhSecret = new Uint8Array(
    await crypto.subtle.deriveBits(
      { name: 'ECDH', public: uaPublicKey } as unknown as SubtleCryptoDeriveKeyAlgorithm,
      asKeyPair.privateKey,
      256
    )
  );

  const salt = crypto.getRandomValues(new Uint8Array(16));

  // RFC 8291 Section 3.3: IKM = HKDF-Expand(HKDF-Extract(auth_secret, ecdh_secret), "WebPush: info\0" || ua_pub || as_pub, 32)
  const prkKey = await hmacSha256(authSecret, ecdhSecret);
  const keyInfo = concatBytes(
    ENCODER.encode('WebPush: info\0'),
    uaPublicBytes,
    asPublicBytes,
    new Uint8Array([0x01])
  );
  const ikm = await hmacSha256(prkKey, keyInfo);

  // RFC 8188: PRK = HKDF-Extract(salt, IKM)
  const prk = await hmacSha256(salt, ikm);
  const cekInfo = concatBytes(ENCODER.encode('Content-Encoding: aes128gcm\0'), new Uint8Array([0x01]));
  const nonceInfo = concatBytes(ENCODER.encode('Content-Encoding: nonce\0'), new Uint8Array([0x01]));
  const cek = (await hmacSha256(prk, cekInfo)).slice(0, 16);
  const nonce = (await hmacSha256(prk, nonceInfo)).slice(0, 12);

  // Delimiter 0x02 marks final record per RFC 8188 Section 2
  const paddedPlaintext = concatBytes(ENCODER.encode(plaintext), new Uint8Array([0x02]));
  const aesKey = await crypto.subtle.importKey('raw', toArrayBuffer(cek), 'AES-GCM', false, ['encrypt']);
  const ciphertext = new Uint8Array(
    await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv: toArrayBuffer(nonce) },
      aesKey,
      toArrayBuffer(paddedPlaintext)
    )
  );

  // Header: salt (16B) || rs (4B big-endian, 4096) || idlen (1B, 65) || keyid (65B asPublic)
  const header = new Uint8Array(21 + asPublicBytes.byteLength);
  header.set(salt, 0);
  const rsView = new DataView(header.buffer);
  rsView.setUint32(16, 4096, false);
  header[20] = asPublicBytes.byteLength;
  header.set(asPublicBytes, 21);

  return concatBytes(header, ciphertext);
}

export interface SendWebPushResult {
  ok: boolean;
  status: number;
  gone?: boolean;
}

export async function sendWebPush(
  subscription: PushSubscriptionPayload,
  message: WebPushMessage,
  vapid: VapidConfig
): Promise<SendWebPushResult> {
  try {
    const bodyBytes = await encryptWebPushPayload(subscription, JSON.stringify(message));
    const authHeader = await buildVapidAuthHeader(subscription.endpoint, vapid);
    const res = await fetch(subscription.endpoint, {
      method: 'POST',
      headers: {
        Authorization: authHeader,
        'Content-Encoding': 'aes128gcm',
        'Content-Type': 'application/octet-stream',
        TTL: '86400',
        Urgency: 'normal',
      },
      body: toArrayBuffer(bodyBytes),
      signal: AbortSignal.timeout(8_000),
    });
    return {
      ok: res.status >= 200 && res.status < 300,
      status: res.status,
      gone: res.status === 404 || res.status === 410,
    };
  } catch {
    return { ok: false, status: 0 };
  }
}

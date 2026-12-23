// Sends one web push message: locked for the one browser it's meant for (RFC 8291, aes128gcm) and
// signed with Rooted's own key pair (VAPID, RFC 8292). Only standard web crypto, no packages, so
// e2e/webpush.unit.ts can check it in Node.

export interface Device {
  endpoint: string;
  p256dh: string;
  auth: string;
}
export interface Vapid {
  publicKey: string;
  privateKey: string;
  /** the site's address, so a push service knows who is sending */
  subject: string;
}
type Bytes = Uint8Array<ArrayBuffer>;

const text = (s: string): Bytes => new TextEncoder().encode(s) as Bytes;
export const toB64 = (b: Uint8Array) => btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export function fromB64(s: string): Bytes {
  const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}
function join(...parts: Uint8Array[]): Bytes {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
}

const EC = { name: 'ECDH', namedCurve: 'P-256' };

async function hkdf(salt: Bytes, secret: Bytes, info: Bytes, length: number): Promise<Bytes> {
  const key = await crypto.subtle.importKey('raw', secret, 'HKDF', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, key, length * 8));
}

/** The message, locked so only that browser can read it. (`fixed` is for the test.) */
export async function encrypt(message: string, to: Pick<Device, 'p256dh' | 'auth'>, fixed?: { salt: Bytes; keys: CryptoKeyPair }): Promise<Bytes> {
  const theirs = fromB64(to.p256dh);
  const keys = fixed?.keys ?? ((await crypto.subtle.generateKey(EC, true, ['deriveBits'])) as CryptoKeyPair);
  const salt = fixed?.salt ?? crypto.getRandomValues(new Uint8Array(16));
  const ours = new Uint8Array(await crypto.subtle.exportKey('raw', keys.publicKey));
  const publicKey = await crypto.subtle.importKey('raw', theirs, EC, false, []);
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: publicKey }, keys.privateKey, 256));
  const secret = await hkdf(fromB64(to.auth), shared, join(text('WebPush: info\0'), theirs, ours), 32);
  const key = await crypto.subtle.importKey('raw', await hkdf(salt, secret, text('Content-Encoding: aes128gcm\0'), 16), 'AES-GCM', false, ['encrypt']);
  const iv = await hkdf(salt, secret, text('Content-Encoding: nonce\0'), 12);
  const locked = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, join(text(message), new Uint8Array([2]))));
  return join(salt, new Uint8Array([0, 0, 16, 0, ours.length]), ours, locked); // record size 4096
}

/** The signature a push service asks for, good for 12 hours. */
export async function authorization(endpoint: string, vapid: Vapid): Promise<string> {
  const pub = fromB64(vapid.publicKey);
  const jwk = { kty: 'EC', crv: 'P-256', x: toB64(pub.slice(1, 33)), y: toB64(pub.slice(33, 65)), d: vapid.privateKey };
  const key = await crypto.subtle.importKey('jwk', jwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const part = (o: unknown) => toB64(text(JSON.stringify(o)));
  const claim = `${part({ typ: 'JWT', alg: 'ES256' })}.${part({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: vapid.subject })}`;
  const signed = new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, text(claim)));
  return `vapid t=${claim}.${toB64(signed)}, k=${vapid.publicKey}`;
}

/** 'gone': that browser's notifications were turned off, so its row can go. */
export async function send(to: Device, message: string, vapid: Vapid, o: { ttl: number; topic: string }): Promise<'sent' | 'gone' | 'failed'> {
  try {
    const res = await fetch(to.endpoint, {
      method: 'POST',
      redirect: 'error',
      signal: AbortSignal.timeout(10000),
      headers: {
        Authorization: await authorization(to.endpoint, vapid),
        'Content-Encoding': 'aes128gcm',
        'Content-Type': 'application/octet-stream',
        TTL: String(o.ttl),
        Topic: o.topic, // a newer one takes the place of one not delivered yet
        Urgency: 'normal',
      },
      body: await encrypt(message, to),
    });
    await res.body?.cancel();
    if (res.ok) return 'sent';
    if (res.status === 404 || res.status === 410) return 'gone';
    console.error('push refused', res.status, new URL(to.endpoint).hostname);
    return 'failed';
  } catch (err) {
    console.error('push failed', err instanceof Error ? err.name : 'error');
    return 'failed';
  }
}

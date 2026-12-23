// The notifications' locking and signing (supabase/functions/push/webpush.ts), against the worked
// example in RFC 8291 (appendix A), and a signature checked with its own public key.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { authorization, encrypt, fromB64, toB64 } from '../supabase/functions/push/webpush.ts';

const EC = { name: 'ECDH', namedCurve: 'P-256' };

test('a message locks exactly as in the RFC', async () => {
  const pub = 'BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8';
  const raw = fromB64(pub);
  const xy = { kty: 'EC', crv: 'P-256', x: toB64(raw.slice(1, 33)), y: toB64(raw.slice(33)) };
  const keys = {
    publicKey: await crypto.subtle.importKey('jwk', xy, EC, true, []),
    privateKey: await crypto.subtle.importKey('jwk', { ...xy, d: 'yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw' }, EC, true, ['deriveBits']),
  };
  const got = await encrypt(
    'When I grow up, I want to be a watermelon',
    { p256dh: 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4', auth: 'BTBZMqHH6r4Tts7J_aSIgg' },
    { salt: fromB64('DGv6ra1nlYgDCS1FRnbzlw'), keys },
  );
  assert.equal(
    toB64(got),
    'DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN',
  );
});

test('the signature checks out, for that push service only', async () => {
  const keys = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  const publicKey = toB64(new Uint8Array(await crypto.subtle.exportKey('raw', keys.publicKey)));
  const privateKey = (await crypto.subtle.exportKey('jwk', keys.privateKey)).d!;
  const header = await authorization('https://fcm.googleapis.com/fcm/send/abc', { publicKey, privateKey, subject: 'https://example.com' });
  const [, h, c, s, k] = /^vapid t=([^.]+)\.([^.]+)\.([^,]+), k=(.+)$/.exec(header)!;
  assert.equal(k, publicKey);
  assert.ok(await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, keys.publicKey, fromB64(s), new TextEncoder().encode(`${h}.${c}`)));
  const claim = JSON.parse(new TextDecoder().decode(fromB64(c)));
  assert.equal(claim.aud, 'https://fcm.googleapis.com');
  assert.ok(claim.exp * 1000 > Date.now() && claim.exp * 1000 < Date.now() + 24 * 3600_000);
});

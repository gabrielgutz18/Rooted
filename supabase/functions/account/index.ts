// Rooted's account server: the few things that change how someone signs in, which the
// browser can't be trusted to do on its own.
//
//   choose-username  an older email account picks its username (signed in)
//   change-username  a member swaps their username for another, like a handle (signed in)
//   reset            forgot password: a new one, for whoever holds the recovery key (signed out)
//   admin-reset      the admin gives a member a new random password (admin only)
//   backup-recovery  keeps a locked copy of the member's recovery key (signed in)
//   admin-backups    which members have a kept recovery key, never the keys (admin only)
//   admin-send-recovery  hands a member their kept key, readable only by them (admin only)
//
// The kept recovery keys are locked with RECOVERY_ESCROW_KEY, a secret only this function has.
// Make one (32 random bytes, base64) and set it once, before deploying:
//   npx supabase secrets set RECOVERY_ESCROW_KEY=$(openssl rand -base64 32) --project-ref <your-project-ref>
// Keep a copy of it somewhere safe: without it the kept keys can't be unlocked.
//
// Deploy with the gateway's JWT check off (it checks the caller itself, and the project's
// publishable key isn't a JWT):
//   npx supabase functions deploy account --no-verify-jwt --project-ref <your-project-ref>
//
// Username rules and the stand-in email domain match src/lib/username.ts.

import { createClient } from 'npm:@supabase/supabase-js@2';

const DOMAIN = 'rooted.invalid';
const USERNAME = /^[a-z0-9_]{3,20}$/;
const MAX_TRIES = 5; // failed resets per username per hour

const BAD_USERNAME = 'A username is 3–20 letters, numbers or _ (no spaces).';
const NO_MATCH = "That username and recovery key don't match.";

function secretKey(): string {
  try {
    const key = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}').default;
    if (typeof key === 'string' && key) return key;
  } catch {
    /* older project: fall back to the legacy key */
  }
  return Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
}

const admin = createClient(Deno.env.get('SUPABASE_URL')!, secretKey(), {
  auth: { persistSession: false, autoRefreshToken: false },
});

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const reply = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
const fail = (status: number, error: string) => reply(status, { error });

const usernameOf = (v: unknown) => String(v ?? '').trim().toLowerCase();

/** The signed-in person making the request, or null. */
async function caller(req: Request) {
  const token = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '');
  if (!token) return null;
  const { data, error } = await admin.auth.getUser(token);
  return error ? null : data.user;
}

async function sha256Hex(bytes: Uint8Array<ArrayBuffer>): Promise<string> {
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  return Array.from(digest, (b) => b.toString(16).padStart(2, '0')).join('');
}

function fromB64(text: string): Uint8Array<ArrayBuffer> | null {
  try {
    const s = atob(text);
    const out = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
    return out;
  } catch {
    return null;
  }
}

/** Compares without stopping at the first difference, so timing says nothing. */
function same(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/** 12 easy-to-read characters (no 0/o, 1/l/i), like "k7dm-qx3a-9fhe". */
function makePassword(): string {
  const letters = 'abcdefghjkmnpqrstuvwxyz23456789';
  let out = '';
  while (out.length < 12) {
    for (const b of crypto.getRandomValues(new Uint8Array(16))) {
      if (b < 248 && out.length < 12) out += letters[b % letters.length]; // 248 = 8 × 31: no bias
    }
  }
  return out.match(/.{4}/g)!.join('-');
}

async function chooseUsername(req: Request, body: Record<string, unknown>) {
  const user = await caller(req);
  if (!user) return fail(401, 'Not signed in');
  const name = usernameOf(body.username);
  if (!USERNAME.test(name)) return fail(400, BAD_USERNAME);

  const { data: profile, error } = await admin.from('profiles').select('is_admin, username').eq('id', user.id).maybeSingle();
  if (error) throw error;
  if (!profile) return fail(400, 'Profile not found');
  if (profile.is_admin) return fail(400, 'The admin keeps signing in with email.');
  if (profile.username) return fail(400, 'You already have a username.');

  // The database keeps the old email for the admin and sets the username (usernames migration).
  const { error: e2 } = await admin.auth.admin.updateUserById(user.id, { email: `${name}@${DOMAIN}`, email_confirm: true });
  if (e2) {
    if (e2.code === 'email_exists' || /already/i.test(e2.message)) return fail(409, 'That username is taken.');
    throw e2;
  }
  return reply(200, { username: name });
}

/**
 * Like changing a handle: the new username signs in from now on, the old one stops working
 * at once and is free for anyone. Password, tree and notes stay. A display name that was
 * just the old username follows the new one (as typed, so "Grace_G" keeps its capitals).
 */
async function changeUsername(req: Request, body: Record<string, unknown>) {
  const user = await caller(req);
  if (!user) return fail(401, 'Not signed in');
  const typed = String(body.username ?? '').trim();
  const name = usernameOf(typed);
  if (!USERNAME.test(name)) return fail(400, BAD_USERNAME);

  const { data: profile, error } = await admin.from('profiles').select('is_admin, username, display_name').eq('id', user.id).maybeSingle();
  if (error) throw error;
  if (!profile) return fail(400, 'Profile not found');
  if (profile.is_admin) return fail(400, 'The admin keeps signing in with email.');
  if (!profile.username) return fail(400, 'Pick a username first.');
  if (profile.username === name) return fail(400, "That's already your username.");

  // The database moves the username along with the stand-in email (usernames migration).
  const { error: e2 } = await admin.auth.admin.updateUserById(user.id, { email: `${name}@${DOMAIN}`, email_confirm: true });
  if (e2) {
    if (e2.code === 'email_exists' || /already/i.test(e2.message)) return fail(409, 'That username is taken.');
    throw e2;
  }
  let displayName = profile.display_name as string;
  if (displayName.trim().toLowerCase() === profile.username) {
    const { error: e3 } = await admin.from('profiles').update({ display_name: typed }).eq('id', user.id);
    if (!e3) displayName = typed; // best effort: the username itself has already changed
  }
  return reply(200, { username: name, display_name: displayName });
}

async function reset(body: Record<string, unknown>) {
  const name = usernameOf(body.username);
  const check = typeof body.check === 'string' ? fromB64(body.check) : null;
  const password = String(body.password ?? '');
  if (!USERNAME.test(name) || !check || check.length !== 32) return fail(400, NO_MATCH);
  if (password.length < 6) return fail(400, 'Password should be at least 6 characters.');

  const since = new Date(Date.now() - 60 * 60 * 1000).toISOString();
  const { count, error } = await admin
    .from('reset_attempts')
    .select('id', { count: 'exact', head: true })
    .eq('username', name)
    .gte('at', since);
  if (error) throw error;
  if ((count ?? 0) >= MAX_TRIES) return fail(429, 'Too many tries. Wait an hour, then try again.');

  const { data: profile, error: e1 } = await admin.from('profiles').select('id').eq('username', name).maybeSingle();
  if (e1) throw e1;
  const { data: row, error: e2 } = profile
    ? await admin.from('reset_checks').select('check_hash').eq('user_id', profile.id).maybeSingle()
    : { data: null, error: null };
  if (e2) throw e2;

  if (profile && !row) {
    // made before resets existed: only a newer recovery key (Menu → Recovery key) can do this
    return fail(400, "This account's recovery key can't reset the password. Ask the admin to reset it.");
  }
  if (!profile || !row || !same(await sha256Hex(check), row.check_hash)) {
    await admin.from('reset_attempts').insert({ username: name });
    return fail(400, NO_MATCH);
  }

  const { error: e3 } = await admin.auth.admin.updateUserById(profile.id, { password });
  if (e3) return fail(400, e3.message);
  await admin.from('reset_attempts').delete().eq('username', name);
  return reply(200, { ok: true });
}

// ---------------- kept recovery keys ----------------
// The same reading of a recovery key as src/lib/vault.ts (Crockford base32, 32 characters).
const B32 = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const enc = new TextEncoder();
const dec = new TextDecoder();

function readRecoveryKey(text: string): Uint8Array<ArrayBuffer> | null {
  const clean = text.toUpperCase().replace(/[^0-9A-Z]/g, '').replace(/[IL]/g, '1').replace(/O/g, '0');
  if (clean.length !== 32 || /U/.test(clean)) return null;
  const out = new Uint8Array(20);
  let bits = 0;
  let value = 0;
  let i = 0;
  for (const ch of clean) {
    value = (value << 5) | B32.indexOf(ch);
    bits += 5;
    if (bits >= 8) {
      out[i++] = (value >>> (bits - 8)) & 255;
      bits -= 8;
    }
  }
  return out;
}

/** The key written the one way the app shows it: XXXX-XXXX-… */
function tidyRecoveryKey(text: string): string {
  const clean = text.toUpperCase().replace(/[^0-9A-Z]/g, '').replace(/[IL]/g, '1').replace(/O/g, '0');
  return clean.match(/.{4}/g)!.join('-');
}

function toB64(bytes: Uint8Array<ArrayBuffer>): string {
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s);
}

/** The same value as vault.resetCheckHash: proves a key is this member's without storing it. */
async function resetCheckHash(code: Uint8Array<ArrayBuffer>): Promise<string> {
  const base = await crypto.subtle.importKey('raw', code, 'HKDF', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(0), info: enc.encode('rooted reset v1') }, base, 256);
  return sha256Hex(new Uint8Array(bits));
}

const NO_BACKUP_SECRET = "Keeping recovery keys isn't set up on the server yet (RECOVERY_ESCROW_KEY).";

async function escrowKey(): Promise<CryptoKey | null> {
  const raw = fromB64(Deno.env.get('RECOVERY_ESCROW_KEY') ?? '');
  if (!raw || raw.length !== 32) return null;
  return crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']);
}

// The member's id is mixed in, so a copy moved onto another account won't open.
const escrowLabel = (userId: string) => enc.encode(`rooted:escrow:${userId}`);

/** A member's app keeps its recovery key here: only one that really is theirs (it must match their reset check). */
async function backupRecovery(req: Request, body: Record<string, unknown>) {
  const user = await caller(req);
  if (!user) return fail(401, 'Not signed in');
  const code = readRecoveryKey(String(body.code ?? ''));
  if (!code) return fail(400, 'A recovery key has 32 letters and numbers, like ABCD-EFGH-… — check it and try again.');
  const key = await escrowKey();
  if (!key) return fail(503, NO_BACKUP_SECRET);

  const { data: row, error } = await admin.from('reset_checks').select('check_hash').eq('user_id', user.id).maybeSingle();
  if (error) throw error;
  if (!row || !same(await resetCheckHash(code), row.check_hash)) return fail(400, "That recovery key doesn't match this account.");

  const iv = crypto.getRandomValues(new Uint8Array(12));
  const text = enc.encode(tidyRecoveryKey(String(body.code)));
  const locked = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: escrowLabel(user.id) }, key, text));
  const both = new Uint8Array(iv.length + locked.length);
  both.set(iv);
  both.set(locked, iv.length);
  const { error: e2 } = await admin
    .from('recovery_escrow')
    .upsert({ user_id: user.id, sealed: `v1.${toB64(both)}`, updated_at: new Date().toISOString() });
  if (e2) throw e2;
  return reply(200, { ok: true });
}

async function isAdmin(req: Request) {
  const user = await caller(req);
  if (!user) return null;
  const { data: me, error } = await admin.from('profiles').select('is_admin').eq('id', user.id).maybeSingle();
  if (error) throw error;
  return me?.is_admin ? user : null;
}

/** Which members have a kept recovery key (their ids only). */
async function adminBackups(req: Request) {
  if (!(await isAdmin(req))) return fail(403, 'Admins only');
  const { data, error } = await admin.from('recovery_escrow').select('user_id');
  if (error) throw error;
  return reply(200, { users: (data ?? []).map((r: { user_id: string }) => r.user_id) });
}

/**
 * Unlocks a member's kept key and leaves it where only their app can read it. The key is never
 * in the reply, so the admin's screen can't show it.
 */
async function adminSendRecovery(req: Request, body: Record<string, unknown>) {
  if (!(await isAdmin(req))) return fail(403, 'Admins only');
  const target = String(body.user_id ?? '');
  const key = await escrowKey();
  if (!key) return fail(503, NO_BACKUP_SECRET);
  const { data: row, error } = await admin.from('recovery_escrow').select('sealed').eq('user_id', target).maybeSingle();
  if (error) throw error;
  if (!row) return fail(404, "There's no kept recovery key for this member. They need their own copy, or to start over.");

  let code: string;
  try {
    const bytes = fromB64(String(row.sealed).slice(3))!;
    const text = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes.slice(0, 12), additionalData: escrowLabel(target) }, key, bytes.slice(12));
    code = dec.decode(text);
  } catch {
    return fail(500, "The kept recovery key couldn't be unlocked (was RECOVERY_ESCROW_KEY changed?).");
  }
  const { error: e2 } = await admin.from('recovery_deliveries').upsert({ user_id: target, code, created_at: new Date().toISOString() });
  if (e2) throw e2;
  await admin
    .from('recovery_requests')
    .update({ status: 'sent', decided_at: new Date().toISOString() })
    .eq('user_id', target)
    .eq('status', 'pending');
  return reply(200, { ok: true });
}

async function adminReset(req: Request, body: Record<string, unknown>) {
  const user = await caller(req);
  if (!user) return fail(401, 'Not signed in');
  const { data: me, error } = await admin.from('profiles').select('is_admin').eq('id', user.id).maybeSingle();
  if (error) throw error;
  if (!me?.is_admin) return fail(403, 'Admins only');

  const target = String(body.user_id ?? '');
  if (target === user.id) return fail(400, 'Reset your own password from the Supabase dashboard.');
  const password = makePassword();
  const { error: e2 } = await admin.auth.admin.updateUserById(target, { password });
  if (e2) return fail(400, e2.message);
  return reply(200, { password });
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return fail(405, 'Method not allowed');
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return fail(400, 'Bad request');
  }
  try {
    switch (body.action) {
      case 'choose-username':
        return await chooseUsername(req, body);
      case 'change-username':
        return await changeUsername(req, body);
      case 'reset':
        return await reset(body);
      case 'admin-reset':
        return await adminReset(req, body);
      case 'backup-recovery':
        return await backupRecovery(req, body);
      case 'admin-backups':
        return await adminBackups(req);
      case 'admin-send-recovery':
        return await adminSendRecovery(req, body);
      default:
        return fail(400, 'Unknown action');
    }
  } catch (err) {
    console.error(err);
    return fail(500, 'Something went wrong.');
  }
});

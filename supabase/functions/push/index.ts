// Rooted's notifications: sends them to the devices that turned them on (src/lib/push.ts).
//
//   key      the public half of the key pair, which a browser needs to turn them on
//   watered  tells a friend that the caller watered their tree (signed in; once a day per friend)
//   test     sends one to the caller's own devices (admin only)
//   remind   the 8 PM reminder, called by the schedule (README, "Notifications"). The database only
//            answers between 8 and 9 PM Philippine time and once a day, so calling it does nothing else.
//
// Nothing from a note is ever sent: only names, and the fixed words below.
//
// It needs a key pair, made once, and set as secrets before deploying. Never commit the private one:
//   npx web-push generate-vapid-keys
//   npx supabase secrets set VAPID_PUBLIC_KEY=... VAPID_PRIVATE_KEY=... VAPID_SUBJECT=https://<your-site> --project-ref <your-project-ref>
//   npx supabase functions deploy push --no-verify-jwt --project-ref <your-project-ref>

import { createClient } from 'npm:@supabase/supabase-js@2';
import { send, type Device, type Vapid } from './webpush.ts';

function secretKey(): string {
  try {
    const key = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}').default;
    if (typeof key === 'string' && key) return key;
  } catch {
    /* older project: fall back to the legacy key */
  }
  return Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
}

const admin = createClient(Deno.env.get('SUPABASE_URL')!, secretKey(), { auth: { persistSession: false, autoRefreshToken: false } });
const vapid: Vapid = {
  publicKey: Deno.env.get('VAPID_PUBLIC_KEY') ?? '',
  privateKey: Deno.env.get('VAPID_PRIVATE_KEY') ?? '',
  subject: Deno.env.get('VAPID_SUBJECT') ?? '',
};

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const reply = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

type Lang = 'en' | 'tl';
type Row = Device & { lang: Lang };

const WORDS = {
  en: {
    remind: { title: 'Your lamp is waiting 🔥', body: 'A few words about today are enough to keep it burning.' },
    watered: (names: string[], bare: boolean) => ({
      title: `${names[0]}${names.length > 1 ? ` and ${names.length - 1} ${names.length === 2 ? 'other' : 'others'}` : ''} watered your tree 🌱`,
      body: bare ? 'New buds are showing. One note brings back the leaves.' : 'A friend stopped by to care for it. Come and see.',
    }),
    test: { title: 'Notifications work 🌱', body: 'This is a test from Rooted.' },
  },
  tl: {
    remind: { title: 'Naghihintay ang iyong ilawan 🔥', body: 'Sapat na ang ilang salita tungkol sa araw na ito para manatili itong nagniningas.' },
    watered: (names: string[], bare: boolean) => ({
      title: `Diniligan ni ${names[0]}${names.length > 1 ? ` at ${names.length - 1} pa` : ''} ang iyong puno 🌱`,
      body: bare ? 'May mga bagong usbong na. Isang tala lang, babalik ang mga dahon.' : 'May kaibigang dumaan para alagaan ito. Halika at tingnan mo.',
    }),
    test: { title: 'Gumagana ang mga notification 🌱', body: 'Pagsubok ito mula sa Rooted.' },
  },
};

/** Sends to every device, 20 at a time, and forgets those that turned it off. */
async function sendAll<T extends Row>(rows: T[], tag: string, ttl: number, say: (row: T) => { title: string; body: string }) {
  let sent = 0;
  const gone: string[] = [];
  for (let i = 0; i < rows.length; i += 20)
    await Promise.all(
      rows.slice(i, i + 20).map(async (row) => {
        const got = await send(row, JSON.stringify({ ...say(row), tag }), vapid, { ttl, topic: tag });
        if (got === 'sent') sent++;
        if (got === 'gone') gone.push(row.endpoint);
      }),
    );
  for (const endpoint of gone) await admin.from('push_subscriptions').delete().eq('endpoint', endpoint);
  return sent;
}

async function caller(req: Request) {
  const token = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '');
  if (!token) return null;
  const { data, error } = await admin.auth.getUser(token);
  return error ? null : data.user;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return reply(405, { error: 'POST only' });
  const body = (await req.json().catch(() => ({}))) as { action?: unknown; tree?: unknown };
  if (!vapid.publicKey || !vapid.privateKey || !vapid.subject) return reply(503, { error: 'Notifications are not set up yet.' });

  try {
    if (body.action === 'key') return reply(200, { key: vapid.publicKey });

    if (body.action === 'remind') {
      const { data, error } = await admin.rpc('push_reminder');
      if (error) throw error;
      // gone by midnight: a reminder about yesterday helps nobody
      return reply(200, { sent: await sendAll((data ?? []) as Row[], 'reminder', 4 * 3600, (r) => WORDS[r.lang].remind) });
    }

    const user = await caller(req);
    if (!user) return reply(401, { error: 'Not signed in' });

    if (body.action === 'watered') {
      const { data, error } = await admin.rpc('push_watered', { from_member: user.id, target: String(body.tree ?? '') });
      if (error) throw error;
      await sendAll((data ?? []) as (Row & { names: string[]; bare: boolean })[], 'watered', 24 * 3600, (r) => WORDS[r.lang].watered(r.names, r.bare));
      return reply(200, {}); // whether the friend has notifications on is their own business
    }

    if (body.action === 'test') {
      const { data: me } = await admin.from('profiles').select('is_admin').eq('id', user.id).single();
      if (!me?.is_admin) return reply(403, { error: 'Admins only' });
      const { data, error } = await admin.from('push_subscriptions').select('endpoint, p256dh, auth, lang').eq('user_id', user.id);
      if (error) throw error;
      return reply(200, { sent: await sendAll((data ?? []) as Row[], 'test', 600, (r) => WORDS[r.lang].test) });
    }
    return reply(400, { error: 'Unknown action' });
  } catch (err) {
    console.error(err);
    return reply(500, { error: 'Something went wrong. Try again later.' });
  }
});

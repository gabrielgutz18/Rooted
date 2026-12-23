-- Rooted: watering a friend's tree, and notifications (src/lib/watering.ts, src/lib/push.ts).
--
--  - A member has 5 pours a day (Philippine days). They can water a friend whose tree is losing its
--    leaves (no note for 3 days or more), never their own.
--  - A tree holds at most 5 pours. Each lasts 3 days, and a new note clears them: the leaves are back.
--    Watering adds no growth points and doesn't mend a streak.
--  - A device that turned Notifications on is kept in push_subscriptions. Only the server function
--    `push` (supabase/functions/push) can read it, to send the 8 PM reminder and "Grace watered your tree".
--  - Both are the admin's only until the admin releases them ('watering' in app_releases).
--
-- Run after the earlier migrations (SQL Editor -> paste -> Run). Safe to run twice.
-- Until it is run the app keeps working: nobody can water, and the Notifications switch says why.

create table if not exists public.waterings (
  id          bigint generated always as identity primary key,
  giver       uuid not null references public.profiles (id) on delete cascade,
  tree        uuid not null references public.profiles (id) on delete cascade,
  day         date not null default (now() at time zone 'Asia/Manila')::date,
  created_at  timestamptz not null default now(),
  notified_at timestamptz,
  check (giver <> tree)
);
create index if not exists waterings_tree_idx on public.waterings (tree, created_at desc);
create index if not exists waterings_giver_idx on public.waterings (giver, day);

-- The address must be a real push service: the server sends to it, so it can't be just any address.
create table if not exists public.push_subscriptions (
  endpoint   text primary key check (
    char_length(endpoint) <= 1000
    and endpoint ~ '^https://(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|web\.push\.apple\.com|[a-z0-9-]+\.notify\.windows\.com)/'
  ),
  user_id    uuid not null references public.profiles (id) on delete cascade,
  p256dh     text not null check (p256dh ~ '^[A-Za-z0-9_-]{80,100}$'),
  auth       text not null check (auth ~ '^[A-Za-z0-9_-]{16,40}$'),
  lang       text not null default 'en' check (lang in ('en', 'tl')),
  updated_at timestamptz not null default now()
);
create index if not exists push_subscriptions_user_idx on public.push_subscriptions (user_id);

-- the days whose 8 PM reminder has gone out, so it can't go out twice
create table if not exists public.push_reminders (
  day     date primary key,
  sent_at timestamptz not null default now()
);

-- nobody reads or writes these directly, only through the functions below
alter table public.waterings enable row level security;
alter table public.push_subscriptions enable row level security;
alter table public.push_reminders enable row level security;
revoke all on public.waterings, public.push_subscriptions, public.push_reminders from anon, authenticated;

/* ---------- watering ---------- */

create or replace function public.watering_out(member uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.app_releases r where r.key = 'watering' and r.released)
      or exists (select 1 from public.profiles p where p.id = member and p.is_admin);
$$;

/** A tree's pours that still show: from the last 3 days, and since its owner's last note. */
create or replace function public.live_waterings(target uuid)
returns setof public.waterings
language sql
stable
security definer
set search_path = ''
as $$
  select w.*
    from public.waterings w
    join public.profiles p on p.id = w.tree
   where w.tree = target
     and w.created_at > now() - interval '3 days'
     and (p.last_entry_at is null or w.created_at > p.last_entry_at);
$$;

/** Your pours left today, how watered a tree is, and (for your own tree) who watered it, latest first. */
create or replace function public.watering_state(target uuid)
returns json
language sql
stable
security definer
set search_path = ''
as $$
  select case when auth.uid() is null or not public.watering_out(auth.uid()) then null else json_build_object(
    'left', greatest(0, 5 - (select count(*) from public.waterings w
                              where w.giver = auth.uid() and w.day = (now() at time zone 'Asia/Manila')::date)),
    'level', least(5, (select count(*) from public.live_waterings(target))),
    'by', case when target <> auth.uid() then '[]'::json else coalesce((
      select json_agg(g.display_name order by g.latest desc)
        from (select p.display_name, max(w.created_at) as latest
                from public.live_waterings(target) w
                join public.profiles p on p.id = w.giver
               group by p.id, p.display_name) g), '[]'::json) end
  ) end;
$$;

/** One pour. The answer is watering_state, with why it was refused, if it was. */
create or replace function public.water_tree(target uuid)
returns json
language plpgsql
security definer
set search_path = ''
as $$
declare
  me     constant uuid := auth.uid();
  today  constant date := (now() at time zone 'Asia/Manila')::date;
  friend public.profiles;
  why    text;
begin
  if me is null then
    raise exception 'Not signed in';
  end if;
  if not public.watering_out(me) then
    raise exception 'Watering isn''t out yet.';
  end if;
  if public.is_banned() then
    raise exception 'This account is banned.';
  end if;
  -- one pour at a time, so quick taps on two devices can't slip past the limits
  perform pg_advisory_xact_lock(hashtextextended('waterings', 0));

  select * into friend from public.profiles p where p.id = target;
  if friend.id is null or target = me or exists (select 1 from public.bans b where b.user_id = target) then
    why := 'no';
  elsif friend.last_entry_at is null or today - (friend.last_entry_at at time zone 'Asia/Manila')::date < 3 then
    why := 'awake'; -- still has its leaves
  elsif (select count(*) from public.waterings w where w.giver = me and w.day = today) >= 5 then
    why := 'spent';
  elsif (select count(*) from public.live_waterings(target)) >= 5 then
    why := 'full';
  else
    insert into public.waterings (giver, tree) values (me, target);
  end if;
  return (public.watering_state(target)::jsonb || jsonb_build_object('refused', why))::json;
end;
$$;

/* ---------- notifications ---------- */

/** Turn notifications on for this device. A device belongs to whoever turned it on last. */
create or replace function public.save_push(endpoint text, p256dh text, auth_key text, lang text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me constant uuid := auth.uid();
begin
  if me is null then
    raise exception 'Not signed in';
  end if;
  if not public.watering_out(me) then
    raise exception 'Notifications aren''t out yet.';
  end if;
  insert into public.push_subscriptions as s (endpoint, user_id, p256dh, auth, lang)
  values (save_push.endpoint, me, save_push.p256dh, save_push.auth_key, case when save_push.lang = 'tl' then 'tl' else 'en' end)
  on conflict on constraint push_subscriptions_pkey do update
    set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth, lang = excluded.lang, updated_at = now();
  -- the 10 devices used last are enough for anyone
  delete from public.push_subscriptions s
   where s.user_id = me
     and s.endpoint not in (select k.endpoint from public.push_subscriptions k where k.user_id = me order by k.updated_at desc limit 10);
end;
$$;

create or replace function public.drop_push(endpoint text)
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.push_subscriptions s where s.endpoint = drop_push.endpoint and s.user_id = auth.uid();
$$;

/**
 * For the `push` function: the friend's devices to tell that `from_member` watered them, with every
 * name from today. Once per person, per tree, per day: asked again, there's nobody to tell.
 */
create or replace function public.push_watered(from_member uuid, target uuid)
returns table (endpoint text, p256dh text, auth text, lang text, names text[])
language plpgsql
security definer
set search_path = ''
as $$
declare
  today constant date := (now() at time zone 'Asia/Manila')::date;
begin
  perform pg_advisory_xact_lock(hashtextextended('waterings', 0));
  if not public.watering_out(target)
     or exists (select 1 from public.bans b where b.user_id in (from_member, target))
     or not exists (select 1 from public.waterings w where w.giver = from_member and w.tree = target and w.day = today)
     or exists (select 1 from public.waterings w where w.giver = from_member and w.tree = target and w.day = today and w.notified_at is not null)
  then
    return;
  end if;
  update public.waterings w set notified_at = now() where w.giver = from_member and w.tree = target and w.day = today;
  return query
    select s.endpoint, s.p256dh, s.auth, s.lang,
           (select array_agg(g.display_name order by g.latest desc)
              from (select p.display_name, max(w.created_at) as latest
                      from public.waterings w join public.profiles p on p.id = w.giver
                     where w.tree = target and w.day = today
                     group by p.id, p.display_name) g)
      from public.push_subscriptions s
     where s.user_id = target;
end;
$$;

/**
 * For the `push` function: the devices to remind tonight. It only answers between 8 and 9 PM in the
 * Philippines, and only once a day, so calling it at other times (or again) sends nothing.
 * Someone away more than a week is reminded once a week instead of every day.
 */
create or replace function public.push_reminder()
returns table (endpoint text, p256dh text, auth text, lang text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  here  constant timestamp := now() at time zone 'Asia/Manila';
  today constant date := here::date;
begin
  if extract(hour from here) <> 20 then
    return;
  end if;
  insert into public.push_reminders (day) values (today) on conflict do nothing;
  if not found then
    return;
  end if;
  return query
    select s.endpoint, s.p256dh, s.auth, s.lang
      from public.push_subscriptions s
      join public.profiles p on p.id = s.user_id
      cross join lateral (select today - (coalesce(p.last_entry_at, p.created_at) at time zone 'Asia/Manila')::date as days) away
     where public.watering_out(p.id)
       and not exists (select 1 from public.bans b where b.user_id = p.id)
       and (p.last_entry_at is null or away.days > 0)
       and (away.days <= 7 or away.days % 7 = 0);
end;
$$;

revoke execute on function public.watering_out(uuid), public.live_waterings(uuid), public.watering_state(uuid), public.water_tree(uuid),
  public.save_push(text, text, text, text), public.drop_push(text), public.push_watered(uuid, uuid), public.push_reminder()
  from public, anon, authenticated;
grant execute on function public.watering_state(uuid), public.water_tree(uuid), public.save_push(text, text, text, text), public.drop_push(text) to authenticated;
grant execute on function public.push_watered(uuid, uuid), public.push_reminder() to service_role;
grant select, delete on public.push_subscriptions to service_role;

insert into public.app_releases (key, released) values ('watering', false) on conflict (key) do nothing;

notify pgrst, 'reload schema';

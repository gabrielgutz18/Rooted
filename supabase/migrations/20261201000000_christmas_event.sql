-- Rooted: the Christmas event (src/lib/event.ts). Members win the Christmas items by doing tasks
-- during the event: log in on 1, 2, 5 or 15 days, or write 3, 5 or 7 faith notes a day on 1 to 5
-- days. Each item unlocks by itself the moment its task is done, and stays for good.
--
-- The database does all the counting, by its own clock, so nobody can unlock items from the
-- browser:
--   event_days   one row per member per day: whether they opened the app, and how many faith
--                notes arrived (a faith note is one the app gave more than 2 points). It never
--                reads a note.
--   owned_items  which member has which item, and how (won by a task, or given by the admin).
--   event_tasks  the tasks: their numbers and the items they win. Change the numbers here
--                (Table Editor) if you like; the app shows what's here.
--   event_settings  the event's first and last days.
--   check_in()   the app calls it when it opens: it writes today (by the server's clock, in
--                Philippine time) and unlocks anything just won.
--   a trigger on entries counts each note as it arrives (a deleted note still counts).
--
-- Members only see the items once the admin releases them (app_releases, the "Release
-- everything" button in the app's Christmas event). Until then the days still count, so nobody
-- loses the days before the release. Profile covers are checked here too: once covers are out,
-- a member can only wear one they own.
--
-- Run after the earlier migrations, including 20261124000000_releases.sql and
-- 20261130000000_profile_covers.sql (SQL Editor -> paste -> Run). Safe to run twice.

-- ---------- the event's dates ----------
create table if not exists public.event_settings (
  id     integer primary key default 1 check (id = 1),
  starts date not null,
  ends   date not null
);
insert into public.event_settings (id, starts, ends) values (1, '2026-12-01', '2026-12-26')
  on conflict (id) do nothing;

-- ---------- the tasks ----------
create table if not exists public.event_tasks (
  id     text primary key check (id ~ '^[a-z0-9_]{1,40}$'),
  ord    integer not null default 0,
  kind   text not null check (kind in ('login', 'notes')),
  days   integer not null check (days between 1 and 60),
  notes  integer not null default 0 check (notes between 0 and 10),
  rarity text not null check (rarity in ('common', 'rare', 'legendary')),
  items  text[] not null
);
-- the starting tasks (kept as they are if you've already changed them)
insert into public.event_tasks (id, ord, kind, days, notes, rarity, items) values
  ('login_1',    1, 'login', 1,  0, 'common',    array['christmas_balls']),
  ('login_2',    2, 'login', 2,  0, 'common',    array['christmas_canes', 'cover_gifts']),
  ('login_5',    3, 'login', 5,  0, 'common',    array['christmas_lanterns', 'christmas_gifts', 'cover_snowman']),
  ('notes_3x1',  4, 'notes', 1,  3, 'rare',      array['christmas_snowman']),
  ('notes_5x1',  5, 'notes', 1,  5, 'rare',      array['christmas_star', 'cover_tree']),
  ('notes_5x2',  6, 'notes', 2,  5, 'rare',      array['cover_cat']),
  ('notes_7x2',  7, 'notes', 2,  7, 'legendary', array['christmas_lights']),
  ('notes_7x3',  8, 'notes', 3,  7, 'legendary', array['cover_star']),
  ('login_15',   9, 'login', 15, 0, 'legendary', array['cover_waving']),
  ('notes_7x5', 10, 'notes', 5,  7, 'legendary', array['cover_david'])
  on conflict (id) do nothing;

-- ---------- each member's days, and their items ----------
create table if not exists public.event_days (
  user_id     uuid not null references public.profiles (id) on delete cascade,
  day         date not null,
  logged_in   boolean not null default false,
  faith_notes integer not null default 0,
  primary key (user_id, day)
);

create table if not exists public.owned_items (
  user_id uuid not null references public.profiles (id) on delete cascade,
  item    text not null check (item ~ '^[a-z_]{1,40}$'),
  how     text not null default 'task' check (how in ('task', 'gift')),
  reason  text check (char_length(reason) <= 200),
  at      timestamptz not null default now(),
  primary key (user_id, item)
);

alter table public.event_settings enable row level security;
alter table public.event_tasks enable row level security;
alter table public.event_days enable row level security;
alter table public.owned_items enable row level security;

do $$
begin
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'event_settings' and policyname = 'Members see the event dates') then
    create policy "Members see the event dates" on public.event_settings for select to authenticated using (true);
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'event_tasks' and policyname = 'Members see the tasks') then
    create policy "Members see the tasks" on public.event_tasks for select to authenticated using (true);
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'event_days' and policyname = 'Own days, or the admin') then
    create policy "Own days, or the admin" on public.event_days for select to authenticated
      using (user_id = (select auth.uid()) or exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.is_admin));
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'owned_items' and policyname = 'Own items, or the admin') then
    create policy "Own items, or the admin" on public.owned_items for select to authenticated
      using (user_id = (select auth.uid()) or exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.is_admin));
  end if;
end;
$$;

-- members only read; everything is written by the functions below
revoke all on public.event_settings, public.event_tasks, public.event_days, public.owned_items from anon, authenticated;
grant select on public.event_settings, public.event_tasks, public.event_days, public.owned_items to authenticated;

-- ---------- counting ----------
-- today, as the event counts it: Philippine time, for everyone
create or replace function public.event_today()
returns date
language sql
stable
set search_path = ''
as $$ select (now() at time zone 'Asia/Manila')::date $$;

create or replace function public.event_on(d date)
returns boolean
language sql
stable
set search_path = ''
as $$ select exists (select 1 from public.event_settings s where d between s.starts and s.ends) $$;

-- adds every item whose task is now done (items already owned stay as they are)
create or replace function public.unlock_items(uid uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.owned_items (user_id, item, how)
  select uid, i.item, 'task'
    from public.event_tasks t
    cross join lateral unnest(t.items) as i(item)
   where (select count(*) from public.event_days d
           where d.user_id = uid and public.event_on(d.day)
             and case when t.kind = 'login' then d.logged_in else d.faith_notes >= t.notes end) >= t.days
  on conflict (user_id, item) do nothing;
end;
$$;

-- what the app shows: the tasks, the member's days and items, and the dates
create or replace function public.event_progress()
returns json
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'Not signed in';
  end if;
  return json_build_object(
    'tasks', coalesce((select json_agg(json_build_object('id', t.id, 'kind', t.kind, 'days', t.days, 'notes', t.notes, 'rarity', t.rarity, 'items', t.items) order by t.ord, t.id)
                         from public.event_tasks t), '[]'::json),
    'days', coalesce((select json_agg(json_build_object('day', d.day, 'login', d.logged_in, 'notes', d.faith_notes) order by d.day)
                        from public.event_days d where d.user_id = uid), '[]'::json),
    'owned', coalesce((select json_agg(o.item order by o.at) from public.owned_items o where o.user_id = uid), '[]'::json),
    'from', (select s.starts from public.event_settings s where s.id = 1),
    'until', (select s.ends from public.event_settings s where s.id = 1),
    'today', public.event_today()
  );
end;
$$;

-- the app opening: today counts as a day logged in (once, however often it opens)
create or replace function public.check_in()
returns json
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  d date := public.event_today();
begin
  if uid is null then
    raise exception 'Not signed in';
  end if;
  if public.event_on(d) then
    insert into public.event_days (user_id, day, logged_in) values (uid, d, true)
      on conflict (user_id, day) do update set logged_in = true;
    perform public.unlock_items(uid);
  end if;
  return public.event_progress();
end;
$$;

-- each note as it arrives: its day counts as logged in, and a faith note (over 2 points) adds 1.
-- A note written offline counts on the day it was written if it arrives within 48 hours.
create or replace function public.count_event_note()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  d date := case when new.created_at >= now() - interval '48 hours'
                 then (new.created_at at time zone 'Asia/Manila')::date
                 else public.event_today() end;
begin
  if public.event_on(d) then
    insert into public.event_days (user_id, day, logged_in, faith_notes)
      values (new.user_id, d, true, case when new.points > 2 then 1 else 0 end)
      on conflict (user_id, day) do update
        set logged_in = true,
            faith_notes = public.event_days.faith_notes + case when new.points > 2 then 1 else 0 end;
    perform public.unlock_items(new.user_id);
  end if;
  return null;
end;
$$;

drop trigger if exists entries_count_event on public.entries;
create trigger entries_count_event
  after insert on public.entries
  for each row execute function public.count_event_note();

-- notes already written during the event (if this runs after it has started)
insert into public.event_days (user_id, day, logged_in, faith_notes)
select e.user_id, (e.created_at at time zone 'Asia/Manila')::date, true, count(*) filter (where e.points > 2)
  from public.entries e
 where public.event_on((e.created_at at time zone 'Asia/Manila')::date)
 group by 1, 2
on conflict (user_id, day) do update
  set logged_in = true, faith_notes = greatest(public.event_days.faith_notes, excluded.faith_notes);
select public.unlock_items(u.user_id) from (select distinct user_id from public.event_days) u;

-- ---------- the admin's tools (Table Editor or SQL: select public.give_item('<user id>', 'cover_david', 'Cell group prize');) ----------
create or replace function public.give_item(member uuid, what text, why text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin) and auth.uid() is not null then
    raise exception 'Only the admin can give items';
  end if;
  insert into public.owned_items (user_id, item, how, reason) values (member, what, 'gift', why)
    on conflict (user_id, item) do update set how = 'gift', reason = excluded.reason;
end;
$$;

create or replace function public.take_item(member uuid, what text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin) and auth.uid() is not null then
    raise exception 'Only the admin can take items back';
  end if;
  delete from public.owned_items where user_id = member and item = what;
end;
$$;

-- ---------- profile covers: once they're out, only one you own ----------
create or replace function public.check_profile_cover()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  out_now boolean := false;
begin
  if new.cover is null or new.cover is not distinct from old.cover then
    return new;
  end if;
  if exists (select 1 from public.profiles p where p.id = new.id and p.is_admin) then
    return new;
  end if;
  if to_regclass('public.app_releases') is not null then
    execute 'select exists (select 1 from public.app_releases where key = $1 and released)' into out_now using 'profile_covers';
  end if;
  if not out_now then
    raise exception 'Profile covers aren''t out yet.' using errcode = 'P0001', hint = 'covers_not_released';
  end if;
  if not exists (select 1 from public.owned_items o where o.user_id = new.id and o.item = 'cover_' || new.cover) then
    raise exception 'That cover isn''t yours yet.' using errcode = 'P0001', hint = 'cover_not_owned';
  end if;
  return new;
end;
$$;

revoke execute on function public.unlock_items(uuid), public.count_event_note(), public.check_profile_cover() from public, anon, authenticated;
revoke execute on function public.event_today(), public.event_on(date) from public, anon;
revoke execute on function public.event_progress(), public.check_in(), public.give_item(uuid, text, text), public.take_item(uuid, text) from public, anon;
grant execute on function public.event_progress(), public.check_in(), public.give_item(uuid, text, text), public.take_item(uuid, text) to authenticated;
grant execute on function public.event_today(), public.event_on(date) to authenticated;

-- Shows the tasks; it should list 10
select id, kind, days, notes, rarity, items from public.event_tasks order by ord;

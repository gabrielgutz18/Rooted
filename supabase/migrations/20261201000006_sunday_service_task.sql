-- Rooted: the two hardest legendary covers, David and Goliath and Jesus and the candy canes, are now
-- won together by one task (src/lib/event.ts, login_7_sunday): log in on 7 days of the Christmas
-- event AND write a Sunday Service note. It replaces "7 faith notes a day on 5 days" (notes_7x5)
-- and "7 faith notes a day on 7 days" (notes_7x7).
--
-- A Sunday Service note is a faith note written on a Sunday (Philippine time, like every day of
-- the event). Notes are sealed, so the database never reads one: it goes by the day and the faith
-- notes it already counts in event_days. If the faith-note rule changes, this follows it.
--
--   event_tasks.sundays   a task can also ask for a Sunday Service note on this many Sundays
--   event_progress()      sends it to the app
--   claim_task()          checks it before it gives anything
--
-- Run AFTER 20261201000001_event_claims.sql (SQL Editor -> paste -> Run). Safe to run twice.
-- Anyone who already claimed one of these covers keeps it.

alter table public.event_tasks
  add column if not exists sundays integer not null default 0 check (sundays between 0 and 10);

-- ---------- the task ----------
delete from public.event_tasks where id in ('notes_7x5', 'notes_7x7');
insert into public.event_tasks (id, ord, kind, days, notes, sundays, rarity, items) values
  ('login_7_sunday', 10, 'login', 7, 0, 1, 'legendary', array['cover_david', 'cover_jesus'])
  on conflict (id) do update
    set ord = excluded.ord, kind = excluded.kind, days = excluded.days, notes = excluded.notes,
        sundays = excluded.sundays, rarity = excluded.rarity, items = excluded.items;

-- ---------- what the app shows: now with each task's Sundays ----------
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
    'tasks', coalesce((select json_agg(json_build_object('id', t.id, 'kind', t.kind, 'days', t.days, 'notes', t.notes, 'sundays', t.sundays, 'rarity', t.rarity, 'items', t.items) order by t.ord, t.id)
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

-- ---------- Claim: the days, and the Sundays too ----------
create or replace function public.claim_task(task text)
returns json
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  t public.event_tasks%rowtype;
  have integer;
  on_sundays integer;
begin
  if uid is null then
    raise exception 'Not signed in';
  end if;
  select * into t from public.event_tasks where id = task;
  if not found then
    raise exception 'There''s no such task.' using errcode = 'P0001', hint = 'no_task';
  end if;
  select count(*) into have
    from public.event_days d
   where d.user_id = uid and public.event_on(d.day)
     and case when t.kind = 'login' then d.logged_in else d.faith_notes >= t.notes end;
  -- a Sunday Service note: a Sunday (ISO day 7) with at least one faith note
  select count(*) into on_sundays
    from public.event_days d
   where d.user_id = uid and public.event_on(d.day)
     and extract(isodow from d.day) = 7 and d.faith_notes >= 1;
  if have < t.days or on_sundays < t.sundays then
    raise exception 'That task isn''t done yet.' using errcode = 'P0001', hint = 'task_not_done';
  end if;
  insert into public.owned_items (user_id, item, how)
  select uid, i.item, 'task' from unnest(t.items) as i(item)
  on conflict (user_id, item) do nothing;
  return public.event_progress();
end;
$$;

revoke execute on function public.event_progress(), public.claim_task(text) from public, anon;
grant execute on function public.event_progress(), public.claim_task(text) to authenticated;

-- Shows the tasks; the last should be login_7_sunday (7 days, 1 Sunday, cover_david and cover_jesus),
-- and notes_7x5 / notes_7x7 should be gone
select id, kind, days, notes, sundays, rarity, items from public.event_tasks order by ord, id;

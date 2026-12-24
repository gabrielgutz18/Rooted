-- Rooted: the admin decides when the Christmas event ends (src/lib/event.ts).
--
-- Before this, the event ended by itself after December 26: days stopped counting. Now it stays on
-- until the admin presses "End the event" on its page (the release 'christmas_ended'):
--   - its last day becomes today, so later days don't count
--   - nothing more can be claimed (claim_task)
--   - owned_items isn't touched: every decoration and profile cover a member has claimed stays theirs
-- "Start it again" opens it again, with everyone's days as they were.
--
-- Run after the earlier migrations (SQL Editor -> paste -> Run), before December 27, 2026. Run later,
-- the days in between aren't counted. Safe to run twice. Until it is run the app keeps working.

-- ---------- no end date, unless it has been ended already ----------
update public.event_settings
   set ends = '2099-12-31'
 where id = 1
   and not exists (select 1 from public.app_releases where key = 'christmas_ended' and released);

-- ---------- "End the event" and "Start it again" ----------
create or replace function public.set_event_end()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- pressed again with nothing changed: the last day stays the day it ended
  if tg_op = 'UPDATE' and old.released = new.released then
    return null;
  end if;
  update public.event_settings
     set ends = case when new.released then public.event_today() else date '2099-12-31' end
   where id = 1;
  return null;
end;
$$;

revoke execute on function public.set_event_end() from public, anon, authenticated;

drop trigger if exists app_releases_event_end on public.app_releases;
create trigger app_releases_event_end
  after insert or update on public.app_releases
  for each row when (new.key = 'christmas_ended')
  execute function public.set_event_end();

-- ---------- Claim: as before, but not once the event has ended ----------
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
  if exists (select 1 from public.app_releases where key = 'christmas_ended' and released) then
    raise exception 'The Christmas event has ended.' using errcode = 'P0001', hint = 'event_ended';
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

revoke execute on function public.claim_task(text) from public, anon;
grant execute on function public.claim_task(text) to authenticated;

-- Shows the event's days: ends should be 2099-12-31 (no end until you press the button)
select starts, ends from public.event_settings where id = 1;

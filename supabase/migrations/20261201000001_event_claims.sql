-- Rooted: claiming the Christmas event's items (src/lib/event.ts), and the snowy plain.
--
-- Before this, an item was added by itself the moment its task was done. Now a finished task waits
-- for the member to press Claim (the red dot on the tasks button beside their tree): claim_task()
-- checks the task again, by the database's own count of their days, and only then adds its items
-- to owned_items. Nothing can be claimed from the browser for a task that isn't done.
--
-- Also: the snowy plain (christmas_snowfield, scenery) joins the "Log in on 1 day" task.
--
-- Run AFTER 20261201000000_christmas_event.sql (SQL Editor -> paste -> Run). Safe to run twice.
-- Items already added by themselves before this stay where they are.

-- ---------- finished tasks no longer add their items by themselves ----------
-- check_in() and the note trigger still call this; it now leaves the items to claim_task()
create or replace function public.unlock_items(uid uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  return; -- items are claimed now (claim_task)
end;
$$;

-- ---------- Claim ----------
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
  if have < t.days then
    raise exception 'That task isn''t done yet.' using errcode = 'P0001', hint = 'task_not_done';
  end if;
  insert into public.owned_items (user_id, item, how)
  select uid, i.item, 'task' from unnest(t.items) as i(item)
  on conflict (user_id, item) do nothing;
  return public.event_progress();
end;
$$;

revoke execute on function public.unlock_items(uuid) from public, anon, authenticated;
revoke execute on function public.claim_task(text) from public, anon;
grant execute on function public.claim_task(text) to authenticated;

-- ---------- the snowy plain: won by logging in on 1 day ----------
update public.event_tasks
   set items = array_prepend('christmas_snowfield', items)
 where id = 'login_1' and not ('christmas_snowfield' = any (items));

-- Shows the first task; its items should start with christmas_snowfield
select id, items from public.event_tasks where id = 'login_1';

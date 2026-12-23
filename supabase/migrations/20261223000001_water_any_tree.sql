-- Rooted: any friend's tree can be watered, not only one that's losing its leaves (src/lib/watering.ts).
--
--  - Still 5 pours a day each, and never your own tree. The tree no longer fills up: it shows at most
--    5 pours, but every friend can still leave theirs.
--  - A pour now lasts its 3 days even when the owner writes a note, so they can see who came by.
--  - The notification says whether the tree was losing its leaves (`bare`). Deploy the `push` function
--    again after this file (README, "Notifications"); until then it keeps sending the older words.
--
-- Run after 20261223000000_watering_and_notifications.sql (SQL Editor -> paste -> Run). Safe to run twice.

/** A tree's pours that still show: from the last 3 days. */
create or replace function public.live_waterings(target uuid)
returns setof public.waterings
language sql
stable
security definer
set search_path = ''
as $$
  select w.* from public.waterings w where w.tree = target and w.created_at > now() - interval '3 days';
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
  -- one pour at a time, so quick taps on two devices can't slip past the limit
  perform pg_advisory_xact_lock(hashtextextended('waterings', 0));

  if target is null or target = me
     or not exists (select 1 from public.profiles p where p.id = target)
     or exists (select 1 from public.bans b where b.user_id = target) then
    why := 'no';
  elsif (select count(*) from public.waterings w where w.giver = me and w.day = today) >= 5 then
    why := 'spent';
  else
    insert into public.waterings (giver, tree) values (me, target);
  end if;
  return (public.watering_state(target)::jsonb || jsonb_build_object('refused', why))::json;
end;
$$;

-- its answer has one more column, so it has to be made again
drop function if exists public.push_watered(uuid, uuid);

/**
 * For the `push` function: the friend's devices to tell that `from_member` watered them, with every
 * name from today, and whether the tree is losing its leaves (3 days or more without a note).
 * Once per person, per tree, per day: asked again, there's nobody to tell.
 */
create function public.push_watered(from_member uuid, target uuid)
returns table (endpoint text, p256dh text, auth text, lang text, names text[], bare boolean)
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
                     group by p.id, p.display_name) g),
           coalesce(today - (o.last_entry_at at time zone 'Asia/Manila')::date >= 3, false)
      from public.push_subscriptions s
      join public.profiles o on o.id = s.user_id
     where s.user_id = target;
end;
$$;

revoke execute on function public.push_watered(uuid, uuid) from public, anon, authenticated;
grant execute on function public.push_watered(uuid, uuid) to service_role;

notify pgrst, 'reload schema';

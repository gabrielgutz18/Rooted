-- Fix: members' decorations were never saved for friends to see, only the admin's.
--
-- check_profile_decor (20261201000004_shared_decorations.sql) built its list of items with
-- `wanted || 'christmas_lights'`. Postgres reads a bare quoted text next to an array as another
-- array, so it failed with: malformed array literal: "christmas_lights". Every member's save
-- (lights, balls, snowman, gifts, snowy plain) was turned away; the admin skips that check, so
-- only the admin's went through. array_append adds the name as one item, as meant.
--
-- Run after 20261201000004_shared_decorations.sql (SQL Editor -> paste -> Run). Safe to run twice.
-- Members' decorations then save the next time each of them opens Rooted (or comes back to it).

create or replace function public.check_profile_decor()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  wanted text[] := '{}';
  item text;
  ok boolean;
begin
  if new.decor is null or new.decor is not distinct from old.decor then
    return new;
  end if;
  if exists (select 1 from public.profiles p where p.id = new.id and p.is_admin) then
    return new;
  end if;
  if new.decor ? 'lights' then wanted := array_append(wanted, 'christmas_lights'); end if;
  if new.decor ? 'balls' then wanted := array_append(wanted, 'christmas_balls'); end if;
  if new.decor ? 'ornament' then
    if new.decor->>'ornament' not in ('star', 'canes', 'lanterns') then
      raise exception 'Unknown decoration.' using errcode = 'P0001', hint = 'decor_unknown';
    end if;
    wanted := array_append(wanted, 'christmas_' || (new.decor->>'ornament'));
  end if;
  if new.decor ? 'snowman' then wanted := array_append(wanted, 'christmas_snowman'); end if;
  if new.decor ? 'gifts' then wanted := array_append(wanted, 'christmas_gifts'); end if;
  if new.decor ? 'snowfield' then wanted := array_append(wanted, 'christmas_snowfield'); end if;

  foreach item in array wanted loop
    ok := false;
    if to_regclass('public.app_releases') is not null and to_regclass('public.owned_items') is not null then
      execute 'select exists (select 1 from public.app_releases where key = $1 and released)
                 and exists (select 1 from public.owned_items where user_id = $2 and item = $1)'
        into ok using item, new.id;
    end if;
    if not ok then
      raise exception 'That decoration isn''t yours yet.' using errcode = 'P0001', hint = 'decor_not_owned';
    end if;
  end loop;
  return new;
end;
$$;

revoke execute on function public.check_profile_decor() from public, anon, authenticated;

-- Shows the fixed check; it should say array_append
select position('array_append' in prosrc) > 0 as fixed
  from pg_proc where proname = 'check_profile_decor' and pronamespace = 'public'::regnamespace;

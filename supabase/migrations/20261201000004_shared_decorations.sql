-- Decorations friends can see: what's showing on a member's tree (the Christmas lights or balls,
-- the star, candy canes or lanterns, the snowman, the gifts, the snowy plain) is saved on their
-- profile, so friends who visit their tree see it too. Only the names and colours are stored, e.g.
-- {"lights": {"style": "string", "effect": "blink", "colors": ["#e8342e"]}, "snowman": true}; the
-- pictures live in the app (src/lib/shared-decor.ts reads it back).
--
-- The app shows a friend only what the admin has released. The database also turns away a
-- member's decoration they don't have yet: it has to be released (app_releases) and won in the
-- Christmas event (owned_items). The admin can save anything; visitors still only see what's out.
--
-- Run after the earlier migrations (SQL Editor -> paste -> Run). Safe to run twice.
-- Until it is run the app keeps working: decorations stay on each member's own tree, as before.

alter table public.profiles add column if not exists decor jsonb;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'profiles_decor_shape' and conrelid = 'public.profiles'::regclass) then
    alter table public.profiles
      add constraint profiles_decor_shape check (decor is null or (jsonb_typeof(decor) = 'object' and pg_column_size(decor) <= 1024));
  end if;
end;
$$;

-- A member may only show what's released and theirs. Taking everything down (null) is always allowed.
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
  if new.decor ? 'lights' then wanted := wanted || 'christmas_lights'; end if;
  if new.decor ? 'balls' then wanted := wanted || 'christmas_balls'; end if;
  if new.decor ? 'ornament' then
    if new.decor->>'ornament' not in ('star', 'canes', 'lanterns') then
      raise exception 'Unknown decoration.' using errcode = 'P0001', hint = 'decor_unknown';
    end if;
    wanted := wanted || ('christmas_' || (new.decor->>'ornament'));
  end if;
  if new.decor ? 'snowman' then wanted := wanted || 'christmas_snowman'; end if;
  if new.decor ? 'gifts' then wanted := wanted || 'christmas_gifts'; end if;
  if new.decor ? 'snowfield' then wanted := wanted || 'christmas_snowfield'; end if;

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

drop trigger if exists profiles_decor_check on public.profiles;
create trigger profiles_decor_check
  before update of decor on public.profiles
  for each row execute function public.check_profile_decor();

revoke execute on function public.check_profile_decor() from public, anon, authenticated;

-- Members may change their own decorations ("Update own profile" already limits it to their row).
grant update (decor) on public.profiles to authenticated;

-- Shows the new column; it should list "decor"
select column_name from information_schema.columns
 where table_schema = 'public' and table_name = 'profiles' and column_name = 'decor';

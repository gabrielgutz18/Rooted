-- Profile covers (Menu -> Profile customization): a picture across the top of a member's card,
-- which friends see behind their name in the Friends list, on their profile card and at the top
-- of their profile page. Only the cover's name is stored ('gifts', 'david'...); the pictures live in the app
-- (src/lib/covers.ts, src/components/cover-art.ts).
--
-- While covers are tried out only the admin can pick one: until the admin releases them
-- (Menu -> Profile customization -> Everyone, the app_releases key 'profile_covers'), the
-- database turns away anyone else's cover, not just the app.
--
-- Run after the earlier migrations (SQL Editor -> paste -> Run). Safe to run twice.
-- Until it is run the app keeps working; the admin's cover is kept on their device instead.

alter table public.profiles add column if not exists cover text;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'profiles_cover_name' and conrelid = 'public.profiles'::regclass) then
    alter table public.profiles
      add constraint profiles_cover_name check (cover is null or cover ~ '^[a-z_]{1,24}$');
  end if;
end;
$$;

-- Only the admin may pick a cover until covers are released to everyone. Taking a cover off
-- (null) is always allowed.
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
  return new;
end;
$$;

drop trigger if exists profiles_cover_check on public.profiles;
create trigger profiles_cover_check
  before update of cover on public.profiles
  for each row execute function public.check_profile_cover();

revoke execute on function public.check_profile_cover() from public, anon, authenticated;

-- Members may change their own cover ("Update own profile" already limits it to their row).
grant update (cover) on public.profiles to authenticated;

-- Shows the new column; it should list "cover"
select column_name from information_schema.columns
 where table_schema = 'public' and table_name = 'profiles' and column_name = 'cover';

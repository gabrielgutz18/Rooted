-- Rooted: members can put the church they go to on their profile, e.g. "Christ-Centered Church"
-- (Menu -> Profile customization, or Menu -> My profile -> Your church). Friends see it under their
-- name in the Friends list, on their profile card and at the top of their profile.
--
-- Run after the earlier migrations (SQL Editor -> paste -> Run). Safe to run twice.
-- Until it is run the app keeps working: members don't see Your church yet, and the admin is asked
-- for this update when saving one.

alter table public.profiles add column if not exists church text;

-- 1-60 characters, no spaces at either end and no line breaks or other control characters, as the
-- app saves it (src/lib/church.ts). null: none.
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'profiles_church_clean' and conrelid = 'public.profiles'::regclass) then
    alter table public.profiles
      add constraint profiles_church_clean
      check (church is null or (char_length(church) between 1 and 60 and church = btrim(church) and church !~ '[[:cntrl:]]'));
  end if;
end;
$$;

-- Members may change their own church ("Update own profile" already limits it to their row).
grant update (church) on public.profiles to authenticated;

notify pgrst, 'reload schema';

-- Shows the new column; it should list "church"
select column_name from information_schema.columns
 where table_schema = 'public' and table_name = 'profiles' and column_name = 'church';

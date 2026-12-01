-- Rooted: visitors can see what has been released, so the landing page can show the Christmas
-- event as it really is once the admin has released it (src/pages/landing-events.tsx), and its
-- update notice among the others. The table only holds release names and on/off switches
-- ('christmas_event', 'profile_covers'...), nothing about any member. Only the admin can still
-- change it.
--
-- Run after 20261124000000_releases.sql (SQL Editor -> paste -> Run). Safe to run twice.
-- Until it is run the landing page keeps working: it goes by what this browser saw the last
-- time someone signed in on it, and shows the Christmas teaser otherwise.

do $$
begin
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'app_releases' and policyname = 'Visitors see releases') then
    create policy "Visitors see releases" on public.app_releases
      for select to anon using (true);
  end if;
end;
$$;

grant select on public.app_releases to anon;

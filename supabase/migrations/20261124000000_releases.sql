-- Rooted: releasing what's being tried out. A new item (for now the Christmas lights) is the
-- admin's only while it's tried out; the admin's switch in its panel (Only me / Everyone)
-- releases it to every member, or takes it back. This table keeps what's released: every
-- member can read it, only the admin can change it (members can't make themselves admin:
-- they can only change their own tree, icon and name).
--
-- Run after the earlier migrations (SQL Editor -> paste -> Run). Safe to run twice.
-- Until it is run the app keeps working: everything new stays the admin's only, and the
-- switch asks for this update.

create table if not exists public.app_releases (
  key        text primary key check (key ~ '^[a-z_]{1,40}$'),
  released   boolean not null default false,
  updated_at timestamptz not null default now()
);

alter table public.app_releases enable row level security;

do $$
begin
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'app_releases' and policyname = 'Members see releases') then
    create policy "Members see releases" on public.app_releases
      for select to authenticated using (true);
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'app_releases' and policyname = 'Admin adds releases') then
    create policy "Admin adds releases" on public.app_releases
      for insert to authenticated
      with check (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.is_admin));
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'app_releases' and policyname = 'Admin changes releases') then
    create policy "Admin changes releases" on public.app_releases
      for update to authenticated
      using (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.is_admin))
      with check (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.is_admin));
  end if;
end;
$$;

-- updated_at always comes from the server's clock
create or replace function public.touch_app_release()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists app_releases_touch on public.app_releases;
create trigger app_releases_touch
  before insert or update on public.app_releases
  for each row execute function public.touch_app_release();

revoke all on public.app_releases from anon, authenticated;
grant select on public.app_releases to authenticated;
-- (an upsert also writes key on update; the policies keep it the admin's)
grant insert (key, released), update (key, released) on public.app_releases to authenticated;
revoke execute on function public.touch_app_release() from public, anon, authenticated;

-- the Christmas lights start as the admin's only
insert into public.app_releases (key, released) values ('christmas_lights', false) on conflict (key) do nothing;

notify pgrst, 'reload schema';

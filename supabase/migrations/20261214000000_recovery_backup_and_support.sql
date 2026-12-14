-- Rooted: the admin can send a member their recovery key back, and members can message the admin.
--
-- Recovery key backup
--   When a member's app makes (or uses) a recovery key, the `account` server function keeps a
--   copy, locked with a secret only that function has (RECOVERY_ESCROW_KEY). No app screen ever
--   shows it, the admin's included: the admin presses "Give recovery key", the function unlocks
--   the copy and leaves it where only that member's app can read it.
--   Note: whoever controls this Supabase project (its dashboard and the function's secrets) could
--   unlock the copies, so notes are no longer readable "by nobody but the member" in the strict
--   sense. Keys made before this update aren't kept until the member makes or uses one again.
--
-- Contact the developer
--   One conversation per member with the admin.
--
-- Run after the earlier migrations (SQL Editor -> paste -> Run). Safe to run twice.
-- Then set the secret and deploy the function (see supabase/functions/account/index.ts).

-- ---------- the locked copies: nobody but the account function reads or writes them ----------
create table if not exists public.recovery_escrow (
  user_id    uuid primary key references public.profiles (id) on delete cascade,
  sealed     text not null check (char_length(sealed) <= 500),
  updated_at timestamptz not null default now()
);
alter table public.recovery_escrow enable row level security;
-- no policies: members and the admin's app can't see this table at all
revoke all on public.recovery_escrow from anon, authenticated;

-- ---------- a member asks for their key ----------
create table if not exists public.recovery_requests (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  status     text not null default 'pending' check (status in ('pending', 'sent', 'declined')),
  created_at timestamptz not null default now(),
  decided_at timestamptz
);
-- one waiting request per member
create unique index if not exists recovery_requests_one_pending on public.recovery_requests (user_id) where status = 'pending';
alter table public.recovery_requests enable row level security;

do $$
begin
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'recovery_requests' and policyname = 'Read own or admin') then
    create policy "Read own or admin" on public.recovery_requests
      for select to authenticated using ((select auth.uid()) = user_id or (select public.is_admin()));
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'recovery_requests' and policyname = 'Ask for own key') then
    create policy "Ask for own key" on public.recovery_requests
      for insert to authenticated with check ((select auth.uid()) = user_id and status = 'pending');
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'recovery_requests' and policyname = 'Admin declines') then
    create policy "Admin declines" on public.recovery_requests
      for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
  end if;
end;
$$;

revoke all on public.recovery_requests from anon, authenticated;
grant select on public.recovery_requests to authenticated;
grant insert (user_id) on public.recovery_requests to authenticated;
grant update (status, decided_at) on public.recovery_requests to authenticated;

-- ---------- the key, handed to the member: only they can read it, the admin's app can't ----------
create table if not exists public.recovery_deliveries (
  user_id    uuid primary key references public.profiles (id) on delete cascade,
  code       text not null check (char_length(code) <= 64),
  created_at timestamptz not null default now()
);
alter table public.recovery_deliveries enable row level security;

do $$
begin
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'recovery_deliveries' and policyname = 'Read own delivery') then
    create policy "Read own delivery" on public.recovery_deliveries
      for select to authenticated using ((select auth.uid()) = user_id);
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'recovery_deliveries' and policyname = 'Remove own delivery') then
    create policy "Remove own delivery" on public.recovery_deliveries
      for delete to authenticated using ((select auth.uid()) = user_id);
  end if;
end;
$$;

revoke all on public.recovery_deliveries from anon, authenticated;
grant select, delete on public.recovery_deliveries to authenticated;

-- ---------- contact the developer: one conversation per member ----------
create table if not exists public.support_messages (
  id         uuid primary key default gen_random_uuid(),
  -- whose conversation it is (the member, also on the admin's replies)
  member_id  uuid not null references public.profiles (id) on delete cascade,
  from_admin boolean not null default false,
  body       text not null check (char_length(btrim(body)) between 1 and 2000),
  created_at timestamptz not null default now(),
  read_at    timestamptz
);
create index if not exists support_messages_member on public.support_messages (member_id, created_at);
alter table public.support_messages enable row level security;

do $$
begin
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'support_messages' and policyname = 'Read own conversation or admin') then
    create policy "Read own conversation or admin" on public.support_messages
      for select to authenticated using ((select auth.uid()) = member_id or (select public.is_admin()));
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'support_messages' and policyname = 'Member writes own') then
    create policy "Member writes own" on public.support_messages
      for insert to authenticated with check ((select auth.uid()) = member_id and not from_admin);
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'support_messages' and policyname = 'Admin replies') then
    create policy "Admin replies" on public.support_messages
      for insert to authenticated with check (from_admin and (select public.is_admin()));
  end if;
  -- marking read: a member marks the admin's replies, the admin marks members' messages
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'support_messages' and policyname = 'Mark read') then
    create policy "Mark read" on public.support_messages
      for update to authenticated
      using (((select auth.uid()) = member_id and from_admin) or ((select public.is_admin()) and not from_admin))
      with check (((select auth.uid()) = member_id and from_admin) or ((select public.is_admin()) and not from_admin));
  end if;
end;
$$;

revoke all on public.support_messages from anon, authenticated;
grant select on public.support_messages to authenticated;
grant insert (member_id, from_admin, body) on public.support_messages to authenticated;
grant update (read_at) on public.support_messages to authenticated;

notify pgrst, 'reload schema';

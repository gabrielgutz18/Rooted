-- Rooted: keeping it a safe place. Bad words (cursing, slurs, sexual words; English and
-- Tagalog) are caught in the app before a note is saved (src/lib/profanity.ts): notes are
-- locked on the device, so the database can't read them.
--
--  - word_reports: someone tried to save a note with blocked words. The app sends the admin
--    a readable copy of what they tried to save (it was never saved as a note). Only the
--    admin can read reports.
--  - bans: the admin bans an account from a report. A banned account can't write notes, pin
--    one, or change its folders: the rules below check that, not just the app.
--  - ban_appeals: a banned member asks the admin to look again. The admin lifts the ban or
--    keeps it, and the member sees the answer in the app (no email).
--  - blocked_words: the words themselves, kept here and not in the public code. Members' apps
--    read them to check notes on the device; only the admin adds or removes them. To fill it
--    the first time, run supabase/blocked-words.seed.sql (kept on the admin's computer only).
--
-- Run after the earlier migrations (SQL Editor -> paste -> Run). Safe to run twice.
-- Until it is run the app keeps working: bad words are still refused, reports just aren't sent.

create table if not exists public.blocked_words (
  word     text primary key check (word ~ '^[a-z]{2,40}$'),
  -- true: blocked even inside a longer word (only for words no normal word holds)
  anywhere boolean not null default false,
  added_at timestamptz not null default now()
);

create table if not exists public.word_reports (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  subject    text not null default '' check (char_length(subject) <= 200),
  note       text not null default '' check (char_length(note) <= 20000),
  words      text[] not null check (cardinality(words) between 1 and 20),
  status     text not null default 'open' check (status in ('open', 'banned', 'dismissed')),
  created_at timestamptz not null default now()
);
create index if not exists word_reports_user_idx on public.word_reports (user_id, created_at desc);

create table if not exists public.bans (
  user_id   uuid primary key references public.profiles (id) on delete cascade,
  words     text[] not null default '{}',
  banned_at timestamptz not null default now()
);

create table if not exists public.ban_appeals (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  message    text not null check (char_length(btrim(message)) between 1 and 1000),
  words      text[] not null default '{}', -- the words they were banned for, copied by the trigger
  status     text not null default 'pending' check (status in ('pending', 'accepted', 'rejected')),
  created_at timestamptz not null default now(),
  decided_at timestamptz
);
create index if not exists ban_appeals_user_idx on public.ban_appeals (user_id, created_at desc);

alter table public.blocked_words enable row level security;
alter table public.word_reports enable row level security;
alter table public.bans enable row level security;
alter table public.ban_appeals enable row level security;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin);
$$;

create or replace function public.is_banned()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.bans b where b.user_id = auth.uid());
$$;

do $$
begin
  -- blocked words: every member's app reads them; only the admin changes them
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'blocked_words' and policyname = 'Members read blocked words') then
    create policy "Members read blocked words" on public.blocked_words
      for select to authenticated using (true);
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'blocked_words' and policyname = 'Admin adds blocked words') then
    create policy "Admin adds blocked words" on public.blocked_words
      for insert to authenticated with check ((select public.is_admin()));
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'blocked_words' and policyname = 'Admin changes blocked words') then
    create policy "Admin changes blocked words" on public.blocked_words
      for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'blocked_words' and policyname = 'Admin removes blocked words') then
    create policy "Admin removes blocked words" on public.blocked_words
      for delete to authenticated using ((select public.is_admin()));
  end if;

  -- reports: anyone signed in sends their own; only the admin reads them
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'word_reports' and policyname = 'Send own report') then
    create policy "Send own report" on public.word_reports
      for insert to authenticated with check ((select auth.uid()) = user_id);
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'word_reports' and policyname = 'Admin reads reports') then
    create policy "Admin reads reports" on public.word_reports
      for select to authenticated using ((select public.is_admin()));
  end if;

  -- bans: your own, or all of them for the admin (bans are made by the functions below)
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'bans' and policyname = 'See own ban') then
    create policy "See own ban" on public.bans
      for select to authenticated using ((select auth.uid()) = user_id or (select public.is_admin()));
  end if;

  -- appeals: a banned member sends one; they see theirs, the admin sees all
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'ban_appeals' and policyname = 'Send own appeal') then
    create policy "Send own appeal" on public.ban_appeals
      for insert to authenticated with check ((select auth.uid()) = user_id);
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'ban_appeals' and policyname = 'See own appeals') then
    create policy "See own appeals" on public.ban_appeals
      for select to authenticated using ((select auth.uid()) = user_id or (select public.is_admin()));
  end if;

  -- A banned account writes nothing. "as restrictive": on top of the rules already there.
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'entries' and policyname = 'Banned write no notes') then
    create policy "Banned write no notes" on public.entries as restrictive
      for insert to authenticated with check (not (select public.is_banned()));
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'entries' and policyname = 'Banned change no notes') then
    create policy "Banned change no notes" on public.entries as restrictive
      for update to authenticated using (not (select public.is_banned()));
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'shared_notes' and policyname = 'Banned pin no notes') then
    create policy "Banned pin no notes" on public.shared_notes as restrictive
      for insert to authenticated with check (not (select public.is_banned()));
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'shared_notes' and policyname = 'Banned change no pinned note') then
    create policy "Banned change no pinned note" on public.shared_notes as restrictive
      for update to authenticated using (not (select public.is_banned()));
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'note_desks' and policyname = 'Banned make no folders') then
    create policy "Banned make no folders" on public.note_desks as restrictive
      for insert to authenticated with check (not (select public.is_banned()));
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'note_desks' and policyname = 'Banned change no folders') then
    create policy "Banned change no folders" on public.note_desks as restrictive
      for update to authenticated using (not (select public.is_banned()));
  end if;
end;
$$;

-- A report is always new and open, from the server's clock; at most 30 a day from one account.
create or replace function public.check_word_report()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.user_id := auth.uid();
  new.status := 'open';
  new.created_at := now();
  if (select count(*) from public.word_reports r where r.user_id = new.user_id and r.created_at > now() - interval '24 hours') >= 30 then
    return null; -- quietly dropped: the admin already has plenty from this account today
  end if;
  return new;
end;
$$;

drop trigger if exists word_reports_check on public.word_reports;
create trigger word_reports_check
  before insert on public.word_reports
  for each row execute function public.check_word_report();

-- An appeal comes only from a banned account, one waiting at a time, three per ban.
create or replace function public.check_ban_appeal()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  b public.bans;
begin
  select * into b from public.bans where user_id = auth.uid();
  if b.user_id is null then
    raise exception 'You are not banned.';
  end if;
  if exists (select 1 from public.ban_appeals a where a.user_id = b.user_id and a.status = 'pending') then
    raise exception 'Your appeal is already waiting for the admin.';
  end if;
  if (select count(*) from public.ban_appeals a where a.user_id = b.user_id and a.created_at >= b.banned_at) >= 3 then
    raise exception 'You have sent the most appeals for this ban.';
  end if;
  new.user_id := b.user_id;
  new.message := btrim(new.message);
  new.words := b.words;
  new.status := 'pending';
  new.created_at := now();
  new.decided_at := null;
  return new;
end;
$$;

drop trigger if exists ban_appeals_check on public.ban_appeals;
create trigger ban_appeals_check
  before insert on public.ban_appeals
  for each row execute function public.check_ban_appeal();

-- ---------- the admin's side ----------

-- Reports, newest first, with who sent them.
create or replace function public.admin_word_reports()
returns table (
  id uuid, user_id uuid, display_name text, username text, subject text, note text,
  words text[], status text, created_at timestamptz, banned boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Admins only';
  end if;
  return query
    select r.id, r.user_id, p.display_name, p.username, r.subject, r.note, r.words, r.status, r.created_at,
           exists (select 1 from public.bans b where b.user_id = r.user_id)
    from public.word_reports r
    join public.profiles p on p.id = r.user_id
    order by r.created_at desc
    limit 300;
end;
$$;

-- Appeals, waiting ones first.
create or replace function public.admin_ban_appeals()
returns table (
  id uuid, user_id uuid, display_name text, username text, message text, words text[],
  status text, created_at timestamptz, decided_at timestamptz, banned boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Admins only';
  end if;
  return query
    select a.id, a.user_id, p.display_name, p.username, a.message, a.words, a.status, a.created_at, a.decided_at,
           exists (select 1 from public.bans b where b.user_id = a.user_id)
    from public.ban_appeals a
    join public.profiles p on p.id = a.user_id
    order by (a.status = 'pending') desc, a.created_at desc
    limit 300;
end;
$$;

create or replace function public.admin_ban(target uuid, banned_words text[])
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Admins only';
  end if;
  if exists (select 1 from public.profiles p where p.id = target and p.is_admin) then
    raise exception 'The admin can''t be banned.';
  end if;
  insert into public.bans (user_id, words, banned_at)
    values (target, coalesce(banned_words[1:20], '{}'), now())
    on conflict (user_id) do update set words = excluded.words, banned_at = excluded.banned_at;
  update public.word_reports set status = 'banned' where user_id = target and status = 'open';
end;
$$;

create or replace function public.admin_unban(target uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Admins only';
  end if;
  delete from public.bans where user_id = target;
  update public.ban_appeals set status = 'accepted', decided_at = now() where user_id = target and status = 'pending';
end;
$$;

create or replace function public.admin_dismiss_report(report uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Admins only';
  end if;
  update public.word_reports set status = 'dismissed' where id = report and status = 'open';
end;
$$;

-- accept: the ban is lifted. Otherwise it stays, and they see that the admin kept it.
create or replace function public.admin_decide_appeal(appeal uuid, accept boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  who uuid;
begin
  if not public.is_admin() then
    raise exception 'Admins only';
  end if;
  update public.ban_appeals set status = case when accept then 'accepted' else 'rejected' end, decided_at = now()
    where id = appeal and status = 'pending'
    returning user_id into who;
  if accept and who is not null then
    delete from public.bans where user_id = who;
  end if;
end;
$$;

revoke all on public.blocked_words, public.word_reports, public.bans, public.ban_appeals from anon, authenticated;
grant select, delete on public.blocked_words to authenticated;
grant insert (word, anywhere), update (anywhere) on public.blocked_words to authenticated;
grant insert (subject, note, words) on public.word_reports to authenticated;
grant select on public.bans to authenticated;
grant select on public.ban_appeals to authenticated;
grant insert (message) on public.ban_appeals to authenticated;

revoke execute on function public.check_word_report(), public.check_ban_appeal() from public, anon, authenticated;
revoke execute on function
  public.is_admin(), public.is_banned(), public.admin_word_reports(), public.admin_ban_appeals(),
  public.admin_ban(uuid, text[]), public.admin_unban(uuid), public.admin_dismiss_report(uuid), public.admin_decide_appeal(uuid, boolean)
  from public, anon;
grant execute on function
  public.is_admin(), public.is_banned(), public.admin_word_reports(), public.admin_ban_appeals(),
  public.admin_ban(uuid, text[]), public.admin_unban(uuid), public.admin_dismiss_report(uuid), public.admin_decide_appeal(uuid, boolean)
  to authenticated;

notify pgrst, 'reload schema';

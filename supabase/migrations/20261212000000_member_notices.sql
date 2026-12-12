-- Rooted: a note from the admin that lands in one member's diary the next time they open the app.
-- Notes are locked on the device, so the database can't write a readable one into a diary. Instead
-- the admin leaves the words here; the member's app picks them up when it opens, locks them with
-- the member's own key, saves them as a normal note on the day given, and removes the row.
-- Only that member can read their row, and nobody else ever sees it.
--
-- It also restores rinurin's streak: she missed 10 Dec, so the note below waits for her and, the
-- moment she opens the app, lands on that day (5 points), which fills the gap.
--
-- Run after the earlier migrations (SQL Editor -> paste -> Run). Safe to run twice.

create table if not exists public.member_notices (
  id      uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  subject text not null check (char_length(subject) between 1 and 120),
  note    text not null check (char_length(note) between 1 and 1000),
  -- the day the note lands on in the diary (the app only keeps days from the last 14)
  day     timestamptz not null default now(),
  points  integer not null default 0 check (points between 0 and 60),
  created_at timestamptz not null default now()
);

alter table public.member_notices add column if not exists points integer not null default 0 check (points between 0 and 60);
alter table public.member_notices enable row level security;

do $$
begin
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'member_notices' and policyname = 'Read own notices') then
    create policy "Read own notices" on public.member_notices for select to authenticated using ((select auth.uid()) = user_id);
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'member_notices' and policyname = 'Remove own notices') then
    create policy "Remove own notices" on public.member_notices for delete to authenticated using ((select auth.uid()) = user_id);
  end if;
end;
$$;

-- members read and clear their own; only the admin (SQL Editor) writes them
revoke all on public.member_notices from anon, authenticated;
grant select, delete on public.member_notices to authenticated;

notify pgrst, 'reload schema';

-- ---------- rinurin: the streak back, and the note ----------
do $$
declare
  rin constant uuid := 'c7d36388-3542-468d-88e1-724a3ff227a3';
  missed constant timestamptz := '2026-12-10 12:00:00+08';
begin
  if not exists (select 1 from public.profiles where id = rin) then
    raise exception 'No member with that id';
  end if;
  -- the note that waits for her (once)
  -- (if it was queued for another day before, it moves to the right one; once she has opened the
  -- app it is gone from here, and this adds nothing)
  if not exists (select 1 from public.entries where id = 'c7d36388-0000-4000-8000-000000121001') then
    insert into public.member_notices (id, user_id, subject, note, day, points)
    values ('c7d36388-0000-4000-8000-000000121001', rin, '🔒 Locked note', 'Dont forget your streak next time :D', missed, 5)
    on conflict (id) do update set day = excluded.day;
  end if;
end;
$$;

-- Shows what waits for her (it disappears once she has opened the app)
select n.id, n.day, n.points, n.note from public.member_notices n where n.user_id = 'c7d36388-3542-468d-88e1-724a3ff227a3';

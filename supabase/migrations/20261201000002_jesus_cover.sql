-- The legendary profile cover "Jesus and the candy canes" (src/components/cover-art.ts) and the
-- task that wins it: write 7 faith notes a day on 7 days of the Christmas event.
--
-- Run it in the SQL Editor after 20261201000000_christmas_event.sql. It's safe to run more than
-- once, and it leaves the task alone if you've already added or changed it.
--
-- The cat cover keeps its name ('cover_cat'). Only its picture changed (a cat carrying a gift, no
-- Santa hat), so members who already have it or wear it keep it.

insert into public.event_tasks (id, ord, kind, days, notes, rarity, items) values
  ('notes_7x7', 11, 'notes', 7, 7, 'legendary', array['cover_jesus'])
  on conflict (id) do nothing;

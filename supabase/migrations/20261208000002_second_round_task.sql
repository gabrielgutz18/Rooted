-- Rooted: the northern lights ('cover_aurora') and the Holy Bible ('cover_bible') are won by a second
-- round of their own (src/lib/event.ts, login_14_sunday): 14 days logged in and 2 Sunday Service
-- notes, counted over the whole Christmas event. Someone who has finished the first round (7 days and
-- 1 Sunday Service note, David and Goliath and Jesus) does it once more: 7 more days, 1 more Sunday.
--
-- 20261208000000_aurora_bible_covers.sql had put the two covers in the first round, so anyone who had
-- already done it could claim them at once. This takes them out of it.
--
-- Run AFTER 20261208000000_aurora_bible_covers.sql (SQL Editor -> paste -> Run). Safe to run twice.
-- It works straight away, with the app that's live now. Anyone who already claimed the two covers
-- keeps them.

update public.event_tasks set items = array_remove(array_remove(items, 'cover_aurora'), 'cover_bible')
 where id = 'login_7_sunday';

-- kept as it is if you've already changed its numbers
insert into public.event_tasks (id, ord, kind, days, notes, sundays, rarity, items) values
  ('login_14_sunday', 11, 'login', 14, 0, 2, 'legendary', array['cover_aurora', 'cover_bible'])
  on conflict (id) do nothing;

-- Shows both rounds: login_7_sunday (7 days, 1 Sunday, cover_david and cover_jesus), then
-- login_14_sunday (14 days, 2 Sundays, cover_aurora and cover_bible)
select id, days, sundays, rarity, items from public.event_tasks where id in ('login_7_sunday', 'login_14_sunday') order by ord;

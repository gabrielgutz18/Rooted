-- Rooted: two new legendary profile covers, the northern lights ('cover_aurora') and the Holy Bible
-- ('cover_bible'). They're won by the same task as David and Goliath and Jesus (src/lib/event.ts,
-- login_7_sunday): log in on 7 days of the Christmas event AND write a Sunday Service note.
--
-- Run AFTER 20261201000006_sunday_service_task.sql (SQL Editor -> paste -> Run), once the new app
-- is live. Safe to run twice: it only adds a cover the task doesn't have yet, and leaves the rest
-- of the task as it is.
-- Anyone who already claimed the task gets its Claim button back, for the two new covers.

update public.event_tasks set items = items || 'cover_aurora'::text
 where id = 'login_7_sunday' and not ('cover_aurora' = any (items));
update public.event_tasks set items = items || 'cover_bible'::text
 where id = 'login_7_sunday' and not ('cover_bible' = any (items));

-- Shows the task; its items should be cover_david, cover_jesus, cover_aurora and cover_bible
select id, kind, days, notes, sundays, rarity, items from public.event_tasks where id = 'login_7_sunday';

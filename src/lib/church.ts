// Your church (Menu → Profile customization, or Menu → My profile → Your church): the church you
// go to, typed in, e.g. "Christ-Centered Church". Friends see it under your name in their Friends
// list, on your profile card (hover over you, or hold a finger on you) and at the top of your
// profile. Optional: left empty, nothing shows. It isn't part of the Christmas covers, so every
// member has it, released or not.
// The database keeps the same rule (profiles.church: 1–60 characters, or none,
// supabase/migrations/20261208000001_profile_church.sql).

import { tidy } from './names';

export const CHURCH_MAX = 60;
export const BAD_CHURCH = 'Write your church, up to 60 letters.';

/** The church as it's saved: spaces tidied, no line breaks; null for none. Throws BAD_CHURCH if it's too long. */
export function cleanChurch(raw: string): string | null {
  const church = tidy(raw);
  if ([...church].length > CHURCH_MAX) throw new Error(BAD_CHURCH); // letters, as the database counts them
  return church || null;
}

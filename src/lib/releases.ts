// Releasing what's being tried out. A new item (the Christmas lights, src/lib/lights.ts, the
// Christmas balls, src/lib/balls.ts, and the star, candy canes, lanterns, snowman, gifts and the
// snowy plain, src/lib/decor.ts) is the admin's only while it's tried out. The admin's switch in its panel
// (Only me / Everyone) releases it to every member, or takes it back.
//
// The database keeps what's released (app_releases, supabase/migrations/20261124000000_releases.sql):
// every member can read it, only the admin can change it. This device remembers it from last time,
// so a released item doesn't vanish while offline or flicker in while the app starts. A key that
// isn't in the table yet is simply not released (the switch adds its row the first time).

export type Release =
  | 'christmas_lights'
  | 'christmas_balls'
  | 'christmas_star'
  | 'christmas_canes'
  | 'christmas_lanterns'
  | 'christmas_snowman'
  | 'christmas_gifts'
  | 'christmas_snowfield' // the snowy plain: scenery, snow over the land around the tree (src/lib/decor.ts)
  | 'profile_covers' // every profile cover at once (src/lib/covers.ts), not a decoration
  | 'christmas_event' // the Christmas event itself: its tasks (src/lib/event.ts), its update notice, the revealed teaser
  | 'christmas_ended' // the admin has ended the Christmas event: no tasks or claiming any more, and what's been claimed stays
  | 'watering' // watering friends' trees and the notifications (src/lib/watering.ts, src/lib/push.ts): its switch is on the admin's page
  | 'starlight'; // Starlight (src/lib/starlight.ts): the star every 70 minutes and its 1.5× growth. It stays after Christmas
export const RELEASES: Release[] = [
  'christmas_lights',
  'christmas_balls',
  'christmas_star',
  'christmas_canes',
  'christmas_lanterns',
  'christmas_snowman',
  'christmas_gifts',
  'christmas_snowfield',
  'profile_covers',
  'christmas_event',
  'christmas_ended',
  'watering',
  'starlight',
];
/** The decorations' releases (Menu → Decorations), without the profile covers, the event, watering and Starlight. */
export const DECOR_RELEASES = RELEASES.filter((r) => r !== 'profile_covers' && r !== 'christmas_event' && r !== 'christmas_ended' && r !== 'watering' && r !== 'starlight');
/** Everything the admin's "Release everything" button in the Christmas event releases at once (Starlight too, which also has its own switch), but not watering, which isn't part of Christmas. */
export const EVENT_RELEASES: Release[] = RELEASES.filter((r) => r !== 'watering' && r !== 'christmas_ended');
/** What its "Take everything back" takes back: not Starlight, which stays after Christmas until its own switch turns it off. */
export const EVENT_TAKE_BACK: Release[] = EVENT_RELEASES.filter((r) => r !== 'starlight');
/**
 * The Christmas event is on for the members: released, and not ended. Only the admin ends it ("End the
 * event" on its page), never a date. Ending it leaves every other release alone, so members keep the
 * decorations and covers they've claimed.
 */
export const christmasEventOn = (released: readonly Release[]) => released.includes('christmas_event') && !released.includes('christmas_ended');
export const isRelease = (v: unknown): v is Release => RELEASES.includes(v as Release);

/**
 * Who has an item being tried out: the admin, and every member once the admin has released it
 * (`released`). In trial mode the first account in any browser is its "admin", so there the
 * admin's only on the dev server (npm run dev, and the browser tests), never on the site anyone
 * can open (and nobody there can release anything).
 */
export const canHave = (me: { is_admin: boolean } | null | undefined, cloud: boolean, released: boolean) =>
  !!me && (released || (me.is_admin && (cloud || import.meta.env.DEV)));

/**
 * Who has a Christmas event item (src/lib/event.ts): the admin always (as with canHave), and a
 * member once it's released AND they've won it by its task (`owned`).
 */
export const canUse = (me: { is_admin: boolean } | null | undefined, cloud: boolean, released: boolean, owned: boolean) =>
  !!me && (me.is_admin ? canHave(me, cloud, released) : released && owned);

const KEY = 'rooted.released.v1';

/** What was released when this device last asked. */
export function lastReleased(): Release[] {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(v) ? v.filter(isRelease) : [];
  } catch {
    return [];
  }
}

/** Best effort: remembered for next time (and offline). */
export function keepReleased(list: Release[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(list));
  } catch {
    /* storage full or blocked */
  }
}

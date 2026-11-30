// Releasing what's being tried out. A new item (the Christmas lights, src/lib/lights.ts, and the
// Christmas balls, src/lib/balls.ts) is the admin's only while it's tried out. The admin's switch
// in its panel (Only me / Everyone) releases it to every member, or takes it back.
//
// The database keeps what's released (app_releases, supabase/migrations/20261124000000_releases.sql):
// every member can read it, only the admin can change it. This device remembers it from last time,
// so a released item doesn't vanish while offline or flicker in while the app starts.

export type Release = 'christmas_lights' | 'christmas_balls';
export const RELEASES: Release[] = ['christmas_lights', 'christmas_balls'];
export const isRelease = (v: unknown): v is Release => RELEASES.includes(v as Release);

/**
 * Who has an item being tried out: the admin, and every member once the admin has released it
 * (`released`). In trial mode the first account in any browser is its "admin", so there the
 * admin's only on the dev server (npm run dev, and the browser tests), never on the site anyone
 * can open (and nobody there can release anything).
 */
export const canHave = (me: { is_admin: boolean } | null | undefined, cloud: boolean, released: boolean) =>
  !!me && (released || (me.is_admin && (cloud || import.meta.env.DEV)));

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

// What's on a tree, shared with the friends who visit it. Your decorations (the lights,
// src/lib/lights.ts; the balls, src/lib/balls.ts; the rest, src/lib/decor.ts) are kept on your
// device, and what's showing on your tree is also saved on your profile (profiles.decor,
// supabase/migrations/20261201000004_shared_decorations.sql), so a friend visiting your tree sees
// the same decorations you do.
//
// The profile is also what keeps your devices the same (src/App.tsx):
//   - {...}  what you last put up, on any device: every device shows it ({} is "nothing up").
//   - null   nothing saved from any device yet (or wiped by an older version of the app): a device
//            that has decorations of its own puts them up there.
//   - a change made on this device that isn't on the profile yet (offline, or just made) is
//     marked pending: it goes up to the profile, and the profile doesn't overwrite it.
//
// A visitor sees an item only once the admin has released it, so nothing being tried out shows on
// anyone else's screen, the admin's own tree included. The database also turns away a member's
// item they don't have (released and won in the Christmas event).

import { readBallsValue, type Balls } from './balls';
import { readLightsValue, type Lights } from './lights';
import { isOrnament, ORNAMENTS, RELEASE_OF, type Decos, type Ornament } from './decor';
import type { Release } from './releases';

/** What's showing on a tree: at most one hanging thing (the lights, the balls or an ornament). */
export interface TreeDecor {
  lights: Lights | null;
  balls: Balls | null;
  ornament: Ornament | null;
  snowman: boolean;
  gifts: boolean;
  snowfield: boolean;
}

export const NO_TREE_DECOR: TreeDecor = { lights: null, balls: null, ornament: null, snowman: false, gifts: false, snowfield: false };

/** How it's saved on the profile: only what's showing, and {} when nothing is. */
export function decorValue(d: TreeDecor): Record<string, unknown> {
  const v: Record<string, unknown> = {};
  if (d.lights) v.lights = { style: d.lights.style, effect: d.lights.effect, colors: d.lights.colors };
  else if (d.balls) v.balls = { colors: d.balls.colors };
  else if (d.ornament) v.ornament = d.ornament;
  if (d.snowman) v.snowman = true;
  if (d.gifts) v.gifts = true;
  if (d.snowfield) v.snowfield = true;
  return v;
}

/** Whether a saved value puts anything up. */
export const showsAnything = (v: Record<string, unknown>) => Object.keys(v).length > 0;

export interface DeviceDecor {
  lights: Lights;
  balls: Balls;
  decos: Decos;
}

/**
 * This device's settings, made to show what's on the profile. The profile only has what's
 * showing, so what's put away keeps this device's settings (the colours of the lights, say).
 */
export function fromProfile(d: TreeDecor, here: DeviceDecor): DeviceDecor {
  return {
    lights: d.lights ? { ...d.lights, on: true } : { ...here.lights, on: false },
    balls: d.balls ? { ...d.balls, on: true } : { ...here.balls, on: false },
    decos: {
      ...(Object.fromEntries(ORNAMENTS.map((o) => [o, d.ornament === o])) as Record<Ornament, boolean>),
      snowman: d.snowman,
      gifts: d.gifts,
      snowfield: d.snowfield,
    },
  };
}

/** Read back from a profile, with anything malformed left out. */
export function readTreeDecor(value: unknown): TreeDecor {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return NO_TREE_DECOR;
  const v = value as Record<string, unknown>;
  const obj = (x: unknown) => !!x && typeof x === 'object' && !Array.isArray(x);
  const lights = obj(v.lights) ? readLightsValue({ ...(v.lights as object), on: true }) : null;
  const balls = !lights && obj(v.balls) ? readBallsValue({ ...(v.balls as object), on: true }) : null;
  const ornament = !lights && !balls && typeof v.ornament === 'string' && isOrnament(v.ornament) ? v.ornament : null;
  return { lights, balls, ornament, snowman: v.snowman === true, gifts: v.gifts === true, snowfield: v.snowfield === true };
}

/** What a visitor sees of it: only what has been released. */
export function releasedDecor(d: TreeDecor, released: readonly Release[]): TreeDecor {
  const out = (r: Release) => released.includes(r);
  return {
    lights: d.lights && out('christmas_lights') ? d.lights : null,
    balls: d.balls && out('christmas_balls') ? d.balls : null,
    ornament: d.ornament && out(RELEASE_OF[d.ornament]) ? d.ornament : null,
    snowman: d.snowman && out(RELEASE_OF.snowman),
    gifts: d.gifts && out(RELEASE_OF.gifts),
    snowfield: d.snowfield && out(RELEASE_OF.snowfield),
  };
}

/**
 * The same decorations, to tell whether they changed. Read through readTreeDecor first, because
 * the database (jsonb) gives the keys back in its own order. null (nothing saved yet) and {}
 * (nothing up) stay different.
 */
export function sameDecor(a: unknown, b: unknown): boolean {
  const key = (v: unknown) => (v == null ? null : JSON.stringify(decorValue(readTreeDecor(v))));
  return key(a) === key(b);
}

// ---------- a change made on this device, not on the profile yet ----------

const PENDING = 'rooted.decor-pending.v1.';

export function decorPending(userId: string): boolean {
  try {
    return localStorage.getItem(PENDING + userId) !== null;
  } catch {
    return false;
  }
}

export function markDecorPending(userId: string, pending: boolean) {
  try {
    if (pending) localStorage.setItem(PENDING + userId, '1');
    else localStorage.removeItem(PENDING + userId);
  } catch {
    /* storage full or blocked: the change still goes up while the app stays open */
  }
}

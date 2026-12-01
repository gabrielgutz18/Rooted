// What's on a tree, shared with the friends who visit it. Your decorations (the lights,
// src/lib/lights.ts; the balls, src/lib/balls.ts; the rest, src/lib/decor.ts) are kept on your
// device, and what's showing on your tree is also saved on your profile (profiles.decor,
// supabase/migrations/20261201000004_shared_decorations.sql), so a friend visiting your tree sees
// the same decorations you do.
//
// A visitor sees an item only once the admin has released it, so nothing being tried out shows on
// anyone else's screen, the admin's own tree included. The database also turns away a member's
// item they don't have (released and won in the Christmas event).

import { readBallsValue, type Balls } from './balls';
import { readLightsValue, type Lights } from './lights';
import { isOrnament, RELEASE_OF, type Ornament } from './decor';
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

/** How it's saved on the profile: only what's showing, and null when nothing is. */
export function decorValue(d: TreeDecor): Record<string, unknown> | null {
  const v: Record<string, unknown> = {};
  if (d.lights) v.lights = { style: d.lights.style, effect: d.lights.effect, colors: d.lights.colors };
  else if (d.balls) v.balls = { colors: d.balls.colors };
  else if (d.ornament) v.ornament = d.ornament;
  if (d.snowman) v.snowman = true;
  if (d.gifts) v.gifts = true;
  if (d.snowfield) v.snowfield = true;
  return Object.keys(v).length ? v : null;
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

/** The same value, to tell whether it changed. */
export const sameDecor = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

// More Christmas decorations, beside the lights (src/lib/lights.ts) and the balls (src/lib/balls.ts).
// Each is just up or put away: no settings of its own.
//
//   Hanging on the tree (src/scene/ornaments.ts draws them):
//   - the hanging star (epic): little gold stars on threads, glowing yellow
//   - candy canes (common): red and white, hung by their hooks
//   - lanterns (common): mini lanterns, a warm light in each
//   Standing on the land beside the tree (src/scene/land-decor.ts):
//   - the snowman (common)
//   - gifts (common)
//   Scenery, the land itself (src/scene/backdrop.ts draws it):
//   - the snowy plain (common): snow over the hills, the meadow and the little trees far off
//
// The rule: ONE hanging decoration per tree (the lights, the balls, the star, the candy canes or the
// lanterns: hanging one takes the others down), and as many land ones as you like with it, e.g. the
// snowman, the gifts and the Christmas lights all at once (src/App.tsx keeps to it). The scenery
// goes with all of them.
//
// Like the lights and balls, each is the admin's only until the admin releases it (src/lib/releases.ts),
// kept on this device, and shown only on your own tree.

import type { Release } from './releases';

export type Ornament = 'star' | 'canes' | 'lanterns';
export type LandDeco = 'snowman' | 'gifts';
export type Scenery = 'snowfield';
export type Deco = Ornament | LandDeco | Scenery;

export const ORNAMENTS: Ornament[] = ['star', 'canes', 'lanterns'];
export const LAND_DECOS: LandDeco[] = ['snowman', 'gifts'];
export const SCENERY: Scenery[] = ['snowfield'];
export const DECOS: Deco[] = [...ORNAMENTS, ...LAND_DECOS, ...SCENERY];
export const isOrnament = (d: string): d is Ornament => ORNAMENTS.includes(d as Ornament);
export const isScenery = (d: string): d is Scenery => SCENERY.includes(d as Scenery);

/** How rare each item is: shown on its tab and its frame. The lights are legendary, the balls common. */
export type Rarity = 'common' | 'epic' | 'legendary';
export const RARITY: Record<Deco, Rarity> = { star: 'epic', canes: 'common', lanterns: 'common', snowman: 'common', gifts: 'common', snowfield: 'common' };

/** Each item's own switch for the admin (Only me / Everyone). */
export const RELEASE_OF: Record<Deco, Release> = {
  star: 'christmas_star',
  canes: 'christmas_canes',
  lanterns: 'christmas_lanterns',
  snowman: 'christmas_snowman',
  gifts: 'christmas_gifts',
  snowfield: 'christmas_snowfield',
};

/** Which of them are up (hung on the tree, or standing beside it). */
export type Decos = Record<Deco, boolean>;

export const NO_DECOS: Decos = { star: false, canes: false, lanterns: false, snowman: false, gifts: false, snowfield: false };

/** Settings read back from storage, with anything malformed left out (put away). */
export function readDecosValue(value: unknown): Decos {
  const v = value && typeof value === 'object' ? (value as Partial<Record<Deco, unknown>>) : {};
  const out = { ...NO_DECOS };
  for (const d of DECOS) out[d] = v[d] === true;
  // only one may hang: if storage somehow has more, the first stays
  let hung = false;
  for (const o of ORNAMENTS) {
    if (out[o] && hung) out[o] = false;
    hung ||= out[o];
  }
  return out;
}

// ---------- kept on this device ----------

const PREFIX = 'rooted.decor.v1.';

export function readDecos(userId: string): Decos {
  try {
    return readDecosValue(JSON.parse(localStorage.getItem(PREFIX + userId) ?? 'null'));
  } catch {
    return NO_DECOS;
  }
}

/** Whether they were ever set up on this device. */
export function hasKeptDecos(userId: string): boolean {
  try {
    return localStorage.getItem(PREFIX + userId) !== null;
  } catch {
    return false;
  }
}

/** Best effort: if this browser can't keep them, they last until the page closes. */
export function keepDecos(userId: string, decos: Decos) {
  try {
    localStorage.setItem(PREFIX + userId, JSON.stringify(decos));
  } catch {
    /* storage full or blocked */
  }
}

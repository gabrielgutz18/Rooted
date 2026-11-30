// The snowman and the gifts on the land beside the tree (src/lib/decor.ts). src/scene/engine.ts
// calls this after the grass, so they stand in front of it. Land decorations go with anything: both
// at once, and with whatever hangs on the tree.
//
//   - the snowman stands to the right of the trunk, in a little drift of snow, facing the tree
//   - the gifts lie in a pile to the left of it, under the tree
//
// Both stay inside the stretch of ground the cards and the lamp post leave clear. They're things,
// so the time of day tints them. The art is in src/scene/decor-art.ts, doubled like the animals.

import { GIFTS, GIFTS_PAL, SNOWMAN, SNOWMAN_PAL } from './decor-art';
import { blit, clamp, grade, hex, type Grade, type Pix, type PSprite } from './raster';
import { make, type Sprite } from './sprites';

/** The land this frame, and which of them stand on it. */
export interface LandNow {
  snowman: boolean;
  gifts: boolean;
  /** the foot of the trunk, in pixels, and how thick the trunk is there */
  cx: number;
  gy: number;
  trunk: number;
  /** the stretch of ground clear of the cards and the lamp post */
  left: number;
  right: number;
  /** the shadow on the ground */
  shadow: number;
  grade: Grade;
  /** a sprite tinted for the time of day (the engine keeps these) */
  graded(s: PSprite): PSprite;
}

const SNOW = hex('#eef4fc');

let sprites: { snowman: Sprite; gifts: Sprite } | null = null;
const getSprites = () => (sprites ??= { snowman: make([SNOWMAN], SNOWMAN_PAL), gifts: make([GIFTS], GIFTS_PAL) });

export function drawLand(p: Pix, ln: LandNow) {
  const sp = getSprites();
  const foot = Math.max(2, ln.trunk * 1.8); // where the trunk flares out into the ground
  const place = (x: number, w: number) => Math.round(clamp(x, ln.left + 1, ln.right - w - 1));

  if (ln.gifts) {
    const s = ln.graded(sp.gifts.frames[0]);
    const x = place(ln.cx - foot - 3 - s.w, s.w);
    shadow(p, x + s.w / 2, ln.gy, s.w / 2 + 1, ln.shadow);
    blit(p, s, x, ln.gy - s.h + 2);
  }
  if (ln.snowman) {
    const s = ln.graded(sp.snowman.frames[0]);
    const x = place(ln.cx + foot + 6, s.w);
    const mid = x + s.w / 2;
    shadow(p, mid, ln.gy, s.w / 2 + 3, ln.shadow);
    // the drift it stands in
    const snow = grade(SNOW, ln.grade), half = s.w / 2 + 2;
    for (let y = ln.gy - 1; y <= ln.gy + 1; y++) {
      const hw = half - (ln.gy + 1 - y) * 2.5;
      for (let px = Math.ceil(mid - hw); px <= Math.floor(mid + hw); px++) p.put(px, y, snow);
    }
    blit(p, s, x, ln.gy - s.h + 2, true); // turned to face the tree
  }
}

/** A soft shadow on the ground under something `half` pixels either side of `x`. */
function shadow(p: Pix, x: number, gy: number, half: number, col: number) {
  for (let y = gy; y <= gy + 1; y++)
    for (let px = Math.floor(x - half); px <= Math.ceil(x + half); px++) {
      const u = (px - x) / half;
      if (u * u < 1) p.blend(px, y, col, (1 - u * u) * 0.35);
    }
}

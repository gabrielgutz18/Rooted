// The hanging star, candy canes and lanterns on the tree (src/lib/decor.ts). src/scene/engine.ts
// calls this as it draws the tree, in place of the lights or balls: one hanging decoration per tree.
// They hang in the balls' spots (hangSpots, src/scene/balls.ts), so each kind of tree has them in its
// own places; the star and the lanterns take fewer of them, being bigger and giving light.
//
//   - the hanging star (epic): little gold stars on threads that glow yellow, gently breathing,
//     brighter as it gets dark, and now and then one twinkles with a glint of light
//   - candy canes: red and white, hung by their hooks over the leaves and branches
//   - lanterns: mini lanterns with a warm, flickering light in each
//
// The canes are things, so the time of day tints them; the star and the lanterns' glass give light,
// glowing brighter as it gets dark, and after dark lighting the leaves round them
// (src/scene/relight.ts). With reduced motion they don't swing, flicker or twinkle.

import type { Ornament } from '../lib/decor';
import { hangSpots, type Ball } from './balls';
import {
  CANE_BIG, CANE_PAL, CANE_XL, LANTERN_BIG, LANTERN_DIM, LANTERN_GLOW, LANTERN_PAL, LANTERN_XL, STAR_BIG, STAR_GLOW, STAR_PAL,
  STAR_XL, artSize, type Art,
} from './decor-art';
import { grade, hex, mixc, scalec, type Grade, type Pix } from './raster';
import type { TreeGlow } from './relight';
import { pinAt, type TreeNow } from './xmas';

/** What the ornaments are doing this frame. */
export interface OrnamentsNow {
  kind: Ornament;
  /** seconds, for the glow, flicker and twinkle */
  t: number;
  /** seconds, for swinging (0 with reduced motion) */
  ft: number;
  still: boolean;
  gust: (x: number) => number;
  /** the time of day's tint, for what doesn't give light */
  grade: Grade;
  /** how strongly what gives light glows: more as it gets dark */
  glow: number;
  /** seen close up (a young tree): the biggest art (BIG on a grown tree, XL close up) */
  big: boolean;
}

const WHITE = hex('#ffffff');
const THREAD = hex('#3a3020');
const GOLD = hex('#b89038'); // the star's thread
const STAR = Object.fromEntries(Object.entries(STAR_PAL).map(([k, v]) => [k, hex(v)]));
const CANE = Object.fromEntries(Object.entries(CANE_PAL).map(([k, v]) => [k, hex(v)]));
const LANTERN = Object.fromEntries(Object.entries(LANTERN_PAL).map(([k, v]) => [k, hex(v)]));
const STAR_HALO = hex(STAR_GLOW), LANTERN_HALO = hex(LANTERN_GLOW), DIM = hex(LANTERN_DIM);

/** Whether a kind gives light (so it's drawn over the lit tree, not lit itself). */
export const givesLight = (kind: Ornament) => kind !== 'canes';

/** Which of the spots each kind takes. */
const TAKES: Record<Ornament, (k: number) => boolean> = {
  star: (k) => k % 3 !== 1,
  canes: () => true,
  lanterns: (k) => k % 2 === 0,
};

export class TreeOrnaments {
  private key = '';
  private plan: Ball[] = [];
  private xy = { x: 0, y: 0 };
  /** After dark, the engine sets this: the star and the lanterns then light the tree round them, `k` (0…1) as strongly. */
  glow: { buf: TreeGlow; k: number } | null = null;

  draw(p: Pix, tr: TreeNow, on: OrnamentsNow) {
    const key = `${tr.shape}|${tr.clumps.length}|${tr.tree.nodes.length}|${on.big}`;
    if (key !== this.key) {
      this.key = key;
      this.plan = hangSpots(tr, on.big);
    }
    const take = TAKES[on.kind], xy = this.xy;
    const thread = grade(on.kind === 'star' ? GOLD : THREAD, on.grade);
    const red = grade(CANE.R, on.grade), white = grade(CANE.W, on.grade), frame = grade(LANTERN.k, on.grade);
    for (const b of this.plan) {
      if (!take(b.k) || !pinAt(b, tr, xy)) continue;
      const gs = on.gust(xy.x);
      const sw = on.still ? 0 : Math.round(Math.sin(on.ft * 1.3 + b.k * 1.9) * (0.3 + gs * 0.6) + gs * 0.5);

      if (on.kind === 'canes') {
        // the hook goes over the leaves or branch at the pin; half of them face the other way
        const art = on.big ? CANE_XL : CANE_BIG, { w, h } = artSize(art), flip = b.k % 2 === 1;
        const x0 = xy.x - (flip ? w - 1 - Math.floor((w - 1) / 2) : Math.floor((w - 1) / 2)), y0 = xy.y - 2;
        if (y0 + h > tr.gy - 2) continue; // never down in the grass
        paint(p, art, x0, y0, flip, h >> 1, sw, (ch, x) => {
          const c = ch === 'R' ? red : white;
          return x === (flip ? 0 : w - 1) ? scalec(c, 0.85) : c; // the stem's shaded side
        });
        continue;
      }

      // the star and the lanterns hang on a thread
      const art: Art = on.kind === 'star' ? (on.big ? STAR_XL : STAR_BIG) : on.big ? LANTERN_XL : LANTERN_BIG;
      const { w, h } = artSize(art);
      const len = Math.min(b.thread + 1, tr.gy - 3 - h - xy.y);
      if (len < 0) continue;
      for (let s = 0; s < len; s++) p.blend(xy.x + (s * 2 >= len ? sw : 0), xy.y + s, thread, 0.9);
      const x0 = xy.x + sw - Math.floor(w / 2), y0 = xy.y + len;
      const mx = x0 + w / 2 - 0.5, my = y0 + h / 2;

      if (on.kind === 'star') {
        const breath = on.still ? 0.9 : 0.72 + 0.28 * (0.5 + 0.5 * Math.sin(on.t * 1.7 + b.k * 1.37));
        // a wide soft glow, and a brighter one close round it
        halo(p, mx, my, STAR_HALO, (0.25 + 0.55 * on.glow) * breath, on.big ? 10 : 8);
        halo(p, mx, my, STAR_HALO, (0.1 + 0.5 * on.glow) * breath, on.big ? 5 : 4);
        this.glow?.buf.point(mx, my, STAR_HALO, breath * this.glow.k * 1.1, on.big ? 18 : 15);
        paint(p, art, x0, y0, false, h, 0, (ch) => STAR[ch]);
        if (!on.still) twinkle(p, Math.round(mx), Math.round(my - 0.5), on.t, b.k, on.big ? 6 : 5);
      } else {
        // a little flame, flickering, each lantern in its own time
        const f = on.still ? 0.9 : 0.78 + 0.22 * (0.5 + 0.5 * Math.sin(on.t * 9.1 + b.k * 2.3) * Math.sin(on.t * 3.7 + b.k));
        // a wide warm glow, and a brighter one close round it
        halo(p, mx, my + 1, LANTERN_HALO, (0.2 + 0.85 * on.glow) * f, on.big ? 11 : 9);
        halo(p, mx, my + 1, LANTERN_HALO, (0.1 + 0.6 * on.glow) * f, on.big ? 5 : 4);
        this.glow?.buf.point(mx, my + 1, LANTERN_HALO, f * this.glow.k * 1.35, on.big ? 19 : 16);
        // the glass brighter as it gets dark, toward the flame's colour
        const glass = mixc(mixc(DIM, LANTERN.L, f), LANTERN.F, 0.3 * on.glow * f);
        paint(p, art, x0, y0, false, h, 0, (ch) => (ch === 'k' ? frame : ch === 'F' ? LANTERN.F : glass));
      }
    }
  }
}

/** Draws a piece of art with its top-left at (x0, y0); rows from `from` down are moved `sw` sideways (it swings from the top). */
function paint(p: Pix, art: Art, x0: number, y0: number, flip: boolean, from: number, sw: number, color: (ch: string, x: number) => number) {
  art.forEach((row, y) => {
    const w = row.length, dx = y >= from ? sw : 0;
    for (let x = 0; x < w; x++) {
      const ch = row[flip ? w - 1 - x : x];
      if (ch !== '.') p.put(x0 + x + dx, y0 + y, color(ch, x));
    }
  });
}

/** A soft round glow of light. */
function halo(p: Pix, x: number, y: number, col: number, a: number, R: number) {
  if (a <= 0.01) return;
  const R2 = R * R + 1;
  for (let dy = -R; dy <= R; dy++)
    for (let dx = -R; dx <= R + 1; dx++) {
      const ex = dx - (x % 1), ey = dy - (y % 1), d2 = ex * ex + ey * ey;
      if (d2 >= R2) continue;
      const k = 1 - d2 / R2;
      p.add(Math.floor(x) + dx, Math.floor(y) + dy, col, a * k * k * 0.5);
    }
}

/** Now and then (each star in its own time) a glint: a cross of light flaring out and fading. */
function twinkle(p: Pix, x: number, y: number, t: number, k: number, arm: number) {
  const ph = (t * 0.21 + k * 0.618) % 1;
  if (ph > 0.09) return;
  const s = Math.sin((ph / 0.09) * Math.PI);
  const glint = mixc(STAR_HALO, WHITE, 0.6);
  for (let d = 1; d <= arm; d++) {
    const a = s * (1 - (d - 1) / arm);
    p.add(x + d, y, glint, a);
    p.add(x - d, y, glint, a);
    p.add(x, y + d, glint, a * 0.8);
    p.add(x, y - d, glint, a);
  }
  p.add(x, y, WHITE, s);
}

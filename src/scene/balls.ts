// Christmas balls on the tree. The settings are in src/lib/balls.ts, and src/scene/engine.ts
// calls this as it draws the tree. A common decoration: shiny balls in a few colours, each on a
// short thread with a little gold cap. Each kind of tree is hung its own way (the same kinds as
// the lights' sticks, hangOf in src/scene/xmas.ts):
//
//   - most trees: all over the crown in front, and a few hanging under its lowest leaves
//   - the conifers: one at the tip of every bough, tier under tier, and more along the long ones
//   - the willow: hanging low on long threads, among its strands
//   - the coconut palm: under the fronds, where they arch over
//   - the bombax: at the tips of its twigs
//
// They're things, not lights, so the time of day tints them; only their shine stays bright.

import type { Balls } from '../lib/balls';
import { clamp, grade, h2, hex, mixc, scalec, type Grade, type Pix } from './raster';
import { BRANCH, CLUMP, FROND, boundsOf, hangOf, pinAt, trunkOf, under, type Pin, type TreeNow } from './xmas';

/** What the balls are doing this frame. */
export interface BallsNow {
  balls: Balls;
  /** seconds, for swinging (0 with reduced motion) */
  ft: number;
  still: boolean;
  gust: (x: number) => number;
  /** the time of day's tint */
  grade: Grade;
  /** seen close up (a young tree): bigger balls */
  big: boolean;
}

export interface Ball extends Pin {
  d: number; // how wide it is, in pixels
  thread: number; // how far under its pin it hangs
  k: number; // its number, for its colour and its swing
}

const WHITE = hex('#ffffff');
const THREAD = hex('#3a3020');
const CAP = hex('#d8b450');

export class TreeBalls {
  private key = '';
  private plan: Ball[] = [];
  private xy = { x: 0, y: 0 };

  draw(p: Pix, tr: TreeNow, bn: BallsNow) {
    const key = `${tr.shape}|${tr.clumps.length}|${tr.tree.nodes.length}|${bn.big}`;
    if (key !== this.key) {
      this.key = key;
      this.plan = hangSpots(tr, bn.big);
    }
    const G = bn.grade;
    const cols = bn.balls.colors.map((c) => grade(hex(c), G));
    const thread = grade(THREAD, G), cap = grade(CAP, G);
    const xy = this.xy;
    for (const b of this.plan) {
      if (!pinAt(b, tr, xy)) continue;
      const len = Math.min(b.thread, tr.gy - 3 - b.d - xy.y); // never down in the grass
      if (len < 0) continue;
      const gs = bn.gust(xy.x);
      const sw = bn.still ? 0 : Math.round(Math.sin(bn.ft * 1.3 + b.k * 1.9) * (0.3 + gs * 0.6) + gs * 0.5);
      for (let s = 0; s < len; s++) p.blend(xy.x + (s * 2 >= len ? sw : 0), xy.y + s, thread, 0.9);
      const x = xy.x + sw, y = xy.y + len; // the cap
      const left = x - Math.floor((b.d - 1) / 2);
      p.put(x, y, cap);
      if (b.d % 2 === 0) p.put(x + 1, y, cap);
      body(p, left, y + 1, b.d, cols[b.k % cols.length]);
    }
  }
}

/** A shiny ball `d` pixels wide, its top-left corner at (x0, y0), lit from the top left. */
function body(p: Pix, x0: number, y0: number, d: number, col: number) {
  const shine = mixc(col, WHITE, 0.6), shade = scalec(col, 0.72), rim = scalec(col, 0.5);
  if (d <= 3) {
    p.put(x0, y0, col);
    p.put(x0 + 1, y0, shine);
    p.put(x0 + 2, y0, col);
    p.put(x0, y0 + 1, col);
    p.put(x0 + 1, y0 + 1, col);
    p.put(x0 + 2, y0 + 1, shade);
    p.put(x0 + 1, y0 + 2, rim);
    return;
  }
  const R = d / 2;
  for (let yy = 0; yy < d; yy++)
    for (let xx = 0; xx < d; xx++) {
      const u = (xx + 0.5 - R) / R, v = (yy + 0.5 - R) / R, r2 = u * u + v * v;
      if (r2 > 1.08) continue;
      const hi = (u + 0.38) ** 2 + (v + 0.42) ** 2;
      const light = -(u * 0.55 + v * 0.85);
      const c = hi < 0.09 ? shine : r2 > 0.62 && u + v > 0.35 ? rim : light > -0.15 ? col : shade;
      p.put(x0 + xx, y0 + yy, c);
    }
}

/** Where every ball goes, laid out once for each shape of the tree. The star, candy canes and lanterns hang in the same spots (src/scene/ornaments.ts). */
export function hangSpots(tr: TreeNow, big: boolean): Ball[] {
  const out: Ball[] = [];
  const { clumps } = tr;
  const front: number[] = [];
  for (let i = 0; i < clumps.length; i++) if (!clumps[i].back && clumps[i].r >= 2) front.push(i);
  const seed = tr.seed % 997;
  const size = (h: number) => (big ? (h < 0.3 ? 7 : 6) : h < 0.3 ? 5 : 4);
  const add = (pin: Pin, h: number, thread: number) => out.push({ ...pin, d: size(h), thread: Math.round(thread), k: out.length });
  const clumpPin = (x: number, y: number, c: number): Pin => ({ on: CLUMP, i: c, a: x - clumps[c].x, b: y - clumps[c].y });
  const kind = hangOf(tr.sp).tubes;

  if (kind === 'crown' && front.length) {
    const { left, right, top, bottom, height } = boundsOf(clumps, front);
    const cell = clamp(height / 5, 9, 18) * (big ? 1.2 : 1);
    // spread over the crown: one in each square of a grid, somewhere in it, if there are leaves there
    for (let row = 0, y0 = top + cell * 0.2; y0 < bottom - cell * 0.3; y0 += cell, row++)
      for (let col = 0, x0 = left + (row % 2) * cell * 0.5; x0 < right; x0 += cell, col++) {
        const h = h2(seed + row * 131, col + 400);
        const x = Math.round(x0 + h * cell * 0.8), y = Math.round(y0 + h2(seed + row * 131, col + 401) * cell * 0.7);
        const c = under(clumps, front, x, y, 0.78);
        if (c >= 0) add(clumpPin(x, y, c), h2(seed, out.length + 402), 1 + h * 2);
      }
    // and a few hanging under the lowest leaves
    for (let x = left + cell * 0.6, k = 0; x < right - 1; x += cell * 1.4, k++) {
      let best = -1, bestY = -1e9;
      for (const i of front) {
        const c = clumps[i];
        const u = (x - c.x) / c.r;
        if (Math.abs(u) >= 0.7) continue;
        const y = c.y + c.r * c.squash * Math.sqrt(1 - u * u) * 0.8;
        if (y > bestY) {
          bestY = y;
          best = i;
        }
      }
      if (best >= 0) add(clumpPin(Math.round(x), Math.round(bestY), best), h2(seed, k + 403), 2 + h2(seed, k + 404) * 4);
    }
  } else if (kind === 'strands') {
    // the willow: hanging low on long threads, among its strands
    for (const i of front) {
      const c = clumps[i];
      if (h2(c.ls, 410) > 0.7) continue;
      const h = h2(c.ls, 411);
      add(clumpPin(Math.round(c.x + (h - 0.5) * c.r * 1.2), Math.round(c.y + c.r * c.squash * 0.5), i), h2(c.ls, 412), 3 + h * c.r * 1.6);
    }
  } else if (kind === 'boughs') {
    // the conifers: at the tip of every bough, and along the long ones
    const trunk = trunkOf(tr.tree);
    tr.tree.nodes.forEach((nd, i) => {
      if (trunk[i] || nd.parent < 0 || !trunk[nd.parent] || nd.len < 0.01) return;
      const drop = Math.max(1, Math.round(nd.leaf * tr.z * 0.3));
      add({ on: BRANCH, i, a: 1, b: drop }, h2(nd.ls, 413), 1 + h2(nd.ls, 414) * 2);
      if (nd.len * tr.z > 14 && h2(nd.ls, 415) < 0.7) add({ on: BRANCH, i, a: 0.5, b: drop }, h2(nd.ls, 416), 1 + h2(nd.ls, 417) * 2);
    });
  } else if (kind === 'fronds' && tr.fronds) {
    // the palm: under each frond in front, where it arches over
    tr.fronds.forEach((f, i) => {
      if (f.back) return;
      for (const q of [0.35, 0.6]) add({ on: FROND, i, a: q, b: 1 }, h2(f.ls, Math.round(q * 10) + 418), 2 + h2(f.ls, Math.round(q * 10) + 419) * 4);
    });
  } else if (kind === 'branches') {
    // the bombax: at the tips of its twigs, never two in the same spot
    const ns = tr.tree.nodes, parent = new Set(ns.map((nd) => nd.parent));
    const taken: [number, number][] = [];
    ns.forEach((nd, i) => {
      if (parent.has(i) || nd.depth < 2 || i >= tr.x1.length || h2(nd.ls, 420) > 0.55) return;
      const x = tr.cx + tr.x1[i] * tr.z, y = tr.gy + tr.y1[i] * tr.z;
      if (taken.some(([tx, ty]) => Math.abs(tx - x) < 7 && Math.abs(ty - y) < 7)) return;
      taken.push([x, y]);
      add({ on: BRANCH, i, a: 1, b: 1 }, h2(nd.ls, 421), 1 + h2(nd.ls, 422) * 2);
    });
  }
  return out;
}

// Light falling on the tree in the dark: from the big star (Starlight, src/scene/starlight.ts), and
// from Christmas lights (src/scene/xmas.ts) or the hanging star and lanterns (src/scene/ornaments.ts).
//
// The tree is drawn graded for the time of day: at night its colours are dimmed to a dark blue.
// Here each of its pixels (the ones that changed since `snap`, the picture just before the tree)
// gets its own colour back as far as light reaches it, tinted by that light: by a red bulb the
// leaves warm toward red, by a gold one toward gold, and under the star toward a warm white. Fully
// lit, a leaf is about its daytime colour, so the light never washes the tree out to white.
//
// The lights' own pixels and glow are never lit a second time: the engine gathers the lights'
// light with a dry run (`dry`), lights the tree, then draws the lights over it; the fairy lights
// wound round the trunk under the leaves are drawn with a `pen` that remembers them.

import { bayer, cb, cg, clamp, cr, Pix, rgb, type Grade } from './raster';

export interface StarLight {
  x: number;
  y: number;
  /** how far it has come in, 0…1 */
  k: number;
}

/** How white a Christmas light's light is: real bulbs throw a mostly white light, tinted by their colour. */
const WHITE_PART = 0.5;
/** Fully lit is a little past the daytime colour, so a lit leaf looks lit. */
const FULL = 1.15;

/** Draws like Pix into another picture, and remembers each pixel it drew and what it left there. */
class Pen extends Pix {
  mark = new Uint8Array(0);
  wrote = new Uint32Array(0);

  on(p: Pix) {
    this.w = p.w;
    this.h = p.h;
    this.d = p.d;
    if (this.mark.length !== p.d.length) {
      this.mark = new Uint8Array(p.d.length);
      this.wrote = new Uint32Array(p.d.length);
    } else this.mark.fill(0);
  }

  private note(x: number, y: number) {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const i = y * this.w + x;
    this.mark[i] = 1;
    this.wrote[i] = this.d[i];
  }

  put(x: number, y: number, c: number) {
    super.put(x, y, c);
    this.note(x, y);
  }

  blend(x: number, y: number, c: number, a: number) {
    if (a <= 0) return;
    super.blend(x, y, c, a);
    this.note(x, y);
  }

  add(x: number, y: number, c: number, a: number) {
    if (a <= 0) return;
    super.add(x, y, c, a);
    this.note(x, y);
  }
}

export class TreeGlow {
  private r = new Float32Array(0);
  private g = new Float32Array(0);
  private b = new Float32Array(0);
  private w = 0;
  private h = 0;
  // the part of the picture that has some light in it this frame
  private x0 = 0;
  private y0 = 0;
  private x1 = -1;
  private y1 = -1;
  private pens = new Pen();
  private penned = false;
  /** A picture that draws nowhere: the lights drawn into it only give their light. */
  readonly dry: Pix = Object.assign(new Pix(), { w: 0, h: 0 });

  /** Ready for a new frame of a w × h picture. */
  begin(w: number, h: number) {
    if (w !== this.w || h !== this.h) {
      this.w = w;
      this.h = h;
      this.r = new Float32Array(w * h);
      this.g = new Float32Array(w * h);
      this.b = new Float32Array(w * h);
    }
    this.x0 = w;
    this.y0 = h;
    this.x1 = -1;
    this.y1 = -1;
    this.penned = false;
  }

  /** Draws into `p`, remembering what it drew, so it isn't lit again (still there when the tree is lit). */
  pen(p: Pix): Pix {
    this.pens.on(p);
    this.penned = true;
    return this.pens;
  }

  /** A Christmas light at (x, y): colour `col`, strength `a` (about 0…1), reaching `R` pixels. */
  point(x: number, y: number, col: number, a: number, R: number) {
    if (a <= 0.01) return;
    const W = this.w, H = this.h;
    const xa = Math.max(0, Math.floor(x - R)), xb = Math.min(W - 1, Math.ceil(x + R));
    const ya = Math.max(0, Math.floor(y - R)), yb = Math.min(H - 1, Math.ceil(y + R));
    if (xa > xb || ya > yb) return;
    const tint = (v: number) => ((v / 255) * (1 - WHITE_PART) + WHITE_PART) * a;
    const R2 = R * R, lr = tint(cr(col)), lg = tint(cg(col)), lb = tint(cb(col));
    for (let py = ya; py <= yb; py++)
      for (let px = xa; px <= xb; px++) {
        const d2 = (px - x) * (px - x) + (py - y) * (py - y);
        if (d2 >= R2) continue;
        const f = 1 - d2 / R2, k = f * f;
        const i = py * W + px;
        this.r[i] += lr * k;
        this.g[i] += lg * k;
        this.b[i] += lb * k;
      }
    if (xa < this.x0) this.x0 = xa;
    if (ya < this.y0) this.y0 = ya;
    if (xb > this.x1) this.x1 = xb;
    if (yb > this.y1) this.y1 = yb;
  }

  /**
   * Lights the tree's pixels above row `bottom`: with the Christmas lights' light gathered this
   * frame, a soft warm `fill` all over (their light, bouncing round the crown), and the star's
   * light if it shines (brighter nearer the star, brightest on the edges that face it). `G` is the
   * grade the tree was drawn with, to find each pixel's own colour.
   */
  apply(p: Pix, snap: Uint32Array, G: Grade, bottom: number, star: StarLight | null, fill = 0) {
    const W = p.w, d = p.d;
    if (snap.length !== d.length || W !== this.w) return;
    const yEnd = Math.min(bottom, p.h);
    const all = !!star || fill > 0;
    const xa = all ? 0 : this.x0, xb = all ? W - 1 : this.x1;
    const ya = all ? 0 : this.y0, yb = all ? yEnd - 1 : Math.min(this.y1, yEnd - 1);
    const reach = yEnd * 1.25;
    const mark = this.penned ? this.pens.mark : null, wrote = this.pens.wrote;
    for (let y = ya; y <= yb; y++)
      for (let x = xa; x <= xb; x++) {
        const i = y * W + x, c = d[i];
        if (c === snap[i]) continue; // not the tree
        if (mark && mark[i] && wrote[i] === c) continue; // a light, still showing
        let lr = this.r[i] + fill, lg = this.g[i] + fill * 0.92, lb = this.b[i] + fill * 0.76;
        let glint = 0;
        if (star) {
          const vx = star.x - x, vy = star.y - y, dist = Math.hypot(vx, vy) || 1;
          // a pixel and a half toward the star: if that isn't the tree, this pixel is on the lit edge
          const qx = Math.round(x + (vx / dist) * 1.6), qy = Math.round(y + (vy / dist) * 1.6);
          const q = qy * W + qx;
          const rim = !(qx >= 0 && qx < W && qy >= 0 && qy < yEnd && d[q] !== snap[q]);
          const s = star.k * clamp(1.3 - dist / reach, 0.4, 1) * (rim ? 1.1 : 0.62);
          lr += s;
          lg += s * 0.95;
          lb += s * 0.8;
          if (rim) glint = star.k * (0.08 + 0.07 * bayer(x, y));
        }
        if (lr + lg + lb < 0.02) continue;
        const R = cr(c), Gc = cg(c), B = cb(c);
        // its own colour, before the time of day dimmed it
        const or = (R - G.ar) / G.r, og = (Gc - G.ag) / G.g, ob = (B - G.ab) / G.b;
        if (or > 268 || og > 268 || ob > 268) continue; // a light, not the dimmed tree
        // how lit, 0…FULL: more light comes nearer the daytime colour, but never past FULL
        const kr = FULL * (1 - Math.exp(-1.4 * lr)), kg = FULL * (1 - Math.exp(-1.4 * lg)), kb = FULL * (1 - Math.exp(-1.4 * lb));
        d[i] = rgb(
          clamp(R + Math.max(0, or - R) * kr + 255 * glint, 0, 255) | 0,
          clamp(Gc + Math.max(0, og - Gc) * kg + 240 * glint, 0, 255) | 0,
          clamp(B + Math.max(0, ob - B) * kb + 190 * glint, 0, 255) | 0,
        );
      }
    // clear the light for the next frame
    if (this.x1 >= this.x0)
      for (let y = this.y0; y <= this.y1; y++) {
        const s = y * W + this.x0, e = y * W + this.x1 + 1;
        this.r.fill(0, s, e);
        this.g.fill(0, s, e);
        this.b.fill(0, s, e);
      }
  }
}

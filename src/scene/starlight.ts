// Starlight in the scene (the event's times are in src/lib/starlight.ts): the big star over the tree,
// the Milky Way across the dark sky, shooting stars, and the star's soft light on the tree and the
// ground. Fine pixel art on the scene's own grid: shapes are whole pixels, glows fall off in a few
// dithered steps (never a smooth blur), and everything fades in and out with `k` (0…1).

import { bayer, clamp, h2, hex, noise2, type Pix } from './raster';

/** The star's size unit in art pixels, from the scene's height (3 on a phone, up to 6 on a big screen). */
export const starUnit = (H: number) => clamp(Math.round(H / 46), 3, 6);
/** The room the camera leaves above the crown for the star and its rays. */
export const starRoom = (H: number) => starUnit(H) * 11;

const WHITE = hex('#ffffff');
const CORE = [hex('#ffffff'), hex('#fffbea'), hex('#fff1bf')]; // the middle, then out to the rim
const RAY = hex('#fff6dc');
const HALO = hex('#ffe7a4');
const BLOOM = hex('#a9b8ff'); // the wide, cool light it casts on the sky around it
const WARM = hex('#ffe6a2'); // its light on the ground
const TAIL = [hex('#ffffff'), hex('#fff0c6'), hex('#c8d4ff'), hex('#8ea4ff')];

/** In the sky only (above the hills and the land; `mask` is the first row that isn't sky, per column). */
const inSky = (p: Pix, mask: Int16Array, x: number, y: number) => x >= 0 && x < p.w && y >= 0 && y < mask[x];

// ---------- the big star ----------

/**
 * The big star at (x, y): a bright white core with a pale-gold rim, four long rays and four short
 * diagonal ones that slowly breathe, a warm halo in dithered rings, and a wide, faint, cool bloom
 * that lights the sky around it. Bright, but not glaring.
 */
export function drawBigStar(p: Pix, x: number, y: number, u: number, k: number, t: number, mask: Int16Array) {
  const breathe = 1 + 0.08 * Math.sin(t * 1.2);
  // the bloom and the halo, from the outside in
  const rb = u * 15, rh = u * 7;
  for (let dy = -rb; dy <= rb; dy++)
    for (let dx = -rb; dx <= rb; dx++) {
      const px = x + dx, py = y + dy;
      if (!inSky(p, mask, px, py)) continue;
      const d = Math.hypot(dx, dy);
      if (d > rb) continue;
      const vb = (1 - d / rb) ** 2;
      const lb = Math.floor(vb * 4 + bayer(px, py)) / 4; // four dithered steps
      if (lb > 0) p.add(px, py, BLOOM, lb * 0.16 * k);
      if (d < rh) {
        const vh = (1 - d / rh) ** 2 * breathe;
        const lh = Math.floor(vh * 5 + bayer(px, py)) / 5;
        if (lh > 0) p.add(px, py, HALO, lh * 0.5 * k);
      }
    }

  // the rays: long up, down and to the sides; short on the diagonals
  const rc = u * 1.2 + 0.5; // the core's radius
  const long = u * 9 * (1 + 0.1 * Math.sin(t * 1.6));
  const short = u * 4 * (1 + 0.14 * Math.sin(t * 1.6 + 1.9));
  for (const [ax, ay] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    for (let i = Math.floor(rc); i <= long; i++) {
      const f = (i - rc) / (long - rc);
      const a = (1 - clamp(f, 0, 1)) ** 1.8 * k;
      const px = x + ax * i, py = y + ay * i;
      if (inSky(p, mask, px, py)) p.add(px, py, RAY, a);
      // thicker near the core, tapering to one pixel
      for (const [w, s] of f < 0.08 ? [[1, 0.5], [2, 0.2]] : f < 0.28 ? [[1, 0.4]] : []) {
        for (const side of [-1, 1]) {
          const qx = px + ay * w * side, qy = py + ax * w * side;
          if (inSky(p, mask, qx, qy)) p.add(qx, qy, RAY, a * s);
        }
      }
    }
  }
  for (const [ax, ay] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
    for (let i = Math.floor(rc * 0.75); i <= short; i++) {
      const f = (i - rc * 0.75) / (short - rc * 0.75);
      const px = x + ax * i, py = y + ay * i;
      if (inSky(p, mask, px, py)) p.add(px, py, RAY, (1 - clamp(f, 0, 1)) ** 2 * 0.7 * k);
    }
  }

  // the core: solid pixels, white in the middle, a pale-gold rim
  const r = Math.ceil(rc);
  for (let dy = -r; dy <= r; dy++)
    for (let dx = -r; dx <= r; dx++) {
      const d = Math.hypot(dx, dy);
      if (d > rc) continue;
      const c = d <= rc * 0.5 ? CORE[0] : d <= rc * 0.8 ? CORE[1] : CORE[2];
      p.blend(x + dx, y + dy, c, k);
    }
}

// ---------- the Milky Way ----------

/** The Milky Way for one sky, worked out once: its glow and its stars, as lists of pixels. */
export interface MilkyWay {
  glow: Int32Array;
  glowCol: Uint32Array;
  glowA: Float32Array;
  stars: Int32Array;
  starCol: Uint32Array;
  starA: Float32Array;
  w: number;
}

// from the faint edge of the band to its bright heart: deep blue, violet, lilac, a warm white
const BAND = ['#1e2766', '#33388a', '#4e46a0', '#7660b6', '#a585c8', '#d2b2da', '#f4e2ea'].map(hex);
const STAR_TINT = [hex('#ffffff'), hex('#dde5ff'), hex('#fff0d2'), hex('#c9d6ff')];

/**
 * A river of light rising from low on the left to high on the right: cloudy, brighter in its heart,
 * with a dark rift of dust winding along it, and thick with tiny stars (thinner away from it).
 */
export function makeMilkyWay(W: number, gy: number, mask: Int16Array): MilkyWay {
  const glow: number[] = [], glowCol: number[] = [], glowA: number[] = [];
  const stars: number[] = [], starCol: number[] = [], starA: number[] = [];
  const x0 = -0.15 * W, y0 = gy * 0.82, x1 = 1.15 * W, y1 = -gy * 0.12;
  const dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy);
  const nx = -dy / len, ny = dx / len;
  const hw = Math.max(8, gy * 0.15); // half its width
  for (let y = 0; y < gy; y++)
    for (let x = 0; x < W; x++) {
      if (y >= mask[x]) continue;
      const along = ((x - x0) * dx + (y - y0) * dy) / len;
      const across = ((x - x0) * nx + (y - y0) * ny) / hw;
      const d = across - (noise2(along / 46, 0.5, 31) - 0.5) * 1.1; // it meanders
      const cloud = noise2(x / 15, y / 15, 32), grain = noise2(x / 5, y / 5, 33);
      let dens = Math.exp(-d * d * 1.5) * (0.42 + 0.62 * cloud + 0.28 * (grain - 0.5));
      // the dark rift, winding down its middle
      const rd = (d - 0.12 - (noise2(along / 24, 1.5, 34) - 0.5) * 0.6) / 0.2;
      dens *= 1 - 0.78 * Math.exp(-rd * rd) * (0.55 + 0.45 * noise2(x / 7, y / 7, 35));
      dens = clamp(dens, 0, 1);
      const i = y * W + x;
      const lvl = Math.min(BAND.length, Math.floor(dens * BAND.length + bayer(x, y) - 0.35));
      if (lvl > 0) {
        glow.push(i);
        glowCol.push(BAND[lvl - 1]);
        glowA.push(0.08 + lvl * 0.05);
      }
      if (h2(x * 7 + 3, y * 13 + 5) < 0.003 + 0.085 * dens ** 1.4) {
        const b = h2(x + 911, y + 37);
        stars.push(i);
        starCol.push(STAR_TINT[Math.floor(h2(x + 5, y + 811) * STAR_TINT.length)]);
        starA.push(0.35 + 0.65 * b * b);
      }
    }
  return {
    glow: Int32Array.from(glow), glowCol: Uint32Array.from(glowCol), glowA: Float32Array.from(glowA),
    stars: Int32Array.from(stars), starCol: Uint32Array.from(starCol), starA: Float32Array.from(starA), w: W,
  };
}

/** Draws the Milky Way; its stars twinkle (still with reduced motion, when `t` stays 0). */
export function drawMilkyWay(p: Pix, mw: MilkyWay, k: number, t: number) {
  if (mw.w !== p.w) return;
  const W = p.w;
  for (let j = 0; j < mw.glow.length; j++) {
    const i = mw.glow[j];
    p.add(i % W, (i / W) | 0, mw.glowCol[j], mw.glowA[j] * k);
  }
  for (let j = 0; j < mw.stars.length; j++) {
    const i = mw.stars[j], x = i % W, y = (i / W) | 0;
    const a = mw.starA[j] * k * (0.72 + 0.28 * Math.sin(t * (1.1 + (j % 7) * 0.23) + j));
    p.blend(x, y, mw.starCol[j], a);
    // the brightest few get a tiny cross of light
    if (mw.starA[j] > 0.93) for (const [ox, oy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) p.add(x + ox, y + oy, mw.starCol[j], a * 0.35);
  }
}

// ---------- shooting stars ----------

const SLOT = 2.1; // a shooting star in most of these few seconds

/**
 * Shooting stars: every couple of seconds one streaks down across the sky at a slant, its head
 * white, its tail cooling to blue as it fades. Each one's path comes from the time alone.
 */
export function drawMeteors(p: Pix, t: number, gy: number, mask: Int16Array, k: number) {
  const W = p.w, s0 = Math.floor(t / SLOT);
  for (let s = s0 - 1; s <= s0; s++) {
    if (h2(s, 801) > 0.68) continue;
    const start = s * SLOT + h2(s, 802) * SLOT * 0.7;
    const life = 0.65 + h2(s, 803) * 0.55;
    const u = (t - start) / life;
    if (u < 0 || u > 1) continue;
    const dir = h2(s, 804) < 0.5 ? -1 : 1;
    const ang = 0.3 + h2(s, 805) * 0.4; // below level, in radians
    const vx = Math.cos(ang) * dir, vy = Math.sin(ang);
    const sx = W * (0.08 + h2(s, 806) * 0.84), sy = gy * (0.02 + h2(s, 807) * 0.34);
    const travel = (0.18 + h2(s, 808) * 0.16) * W;
    const fade = (u < 0.15 ? u / 0.15 : u > 0.7 ? (1 - u) / 0.3 : 1) * k;
    const hx = sx + vx * travel * u, hy = sy + vy * travel * u;
    const tail = (8 + h2(s, 809) * 14) * Math.min(1, u * 4);
    for (let i = 0; i <= tail; i++) {
      const x = Math.round(hx - vx * i), y = Math.round(hy - vy * i);
      if (!inSky(p, mask, x, y)) continue;
      const f = i / Math.max(1, tail);
      p.add(x, y, TAIL[Math.min(3, Math.floor(f * 4))], fade * (1 - f) ** 1.4);
    }
    const x = Math.round(hx), y = Math.round(hy);
    if (inSky(p, mask, x, y)) {
      p.add(x, y, WHITE, fade);
      for (const [ox, oy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (inSky(p, mask, x + ox, y + oy)) p.add(x + ox, y + oy, WHITE, fade * 0.3);
    }
  }
}

// ---------- its light on the ground (on the tree: src/scene/relight.ts) ----------

/** A soft pool of the star's light on the ground under the tree, in dithered steps. */
export function lightGround(p: Pix, cx: number, gy: number, rx: number, k: number) {
  const ry = rx * 0.22 + 2;
  for (let y = gy - 2; y < p.h; y++)
    for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
      const ux = (x - cx) / rx, uy = (y - gy - 1) / ry;
      const v = 1 - ux * ux - uy * uy;
      if (v <= 0) continue;
      const lvl = Math.floor(v * 3 + bayer(x, y)) / 3;
      if (lvl > 0) p.add(x, y, WARM, lvl * 0.13 * k);
    }
}

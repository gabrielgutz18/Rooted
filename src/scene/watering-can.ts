// The watering can that waters a friend's tree (src/components/Watering.tsx), in finer pixels than
// the scene's. Every pixel is worked out from the can's shape at its current tilt, so it stays crisp
// at any angle (a turned picture would go ragged). Everything follows from the time `t` alone.

type RGB = [number, number, number];
const hx = (s: string): RGB => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16)) as RGB;
const RED = ['#5e1626', '#86202f', '#ad2f38', '#cf4543', '#e8625a', '#f58a78', '#ffc2ae'].map(hx);
const CREAM = ['#8a6a52', '#b8966f', '#dcc096', '#f1ddb4', '#fbeecd', '#fff8e4', '#ffffff'].map(hx);
const BRASS = ['#5a3713', '#83531c', '#ad7628', '#d39b3a', '#eebd55', '#fbdc85', '#fff3c4'].map(hx);
const LEAF = ['#1d4a2c', '#2b6a3a', '#3d8a47', '#58a957', '#7cc56a', '#a5dd86', '#d3f3b4'].map(hx);
const INSIDE = ['#2c0d18', '#3a121f', '#4a1826'].map(hx), WATER = hx('#7fd0f2'), LINE = hx('#2a1420');
const cl = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

function tone(ramp: RGB[], nx: number, ny: number, a: number, k = 0): RGB {
  const c = Math.cos(a), s = Math.sin(a), nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
  const x = nx * c - ny * s, y = nx * s + ny * c; // the light stays put as the can turns
  const d = -x * 0.48 - y * 0.55 + nz * 0.68;
  return ramp[cl(Math.floor(d * 5.6 + 0.9 + k), 0, d > 0.965 ? 6 : 5)];
}
/** Distance along (0..1) and signed distance across a line. */
function along(u: number, v: number, ax: number, ay: number, bx: number, by: number) {
  const dx = bx - ax, dy = by - ay, l = Math.hypot(dx, dy);
  return { t: ((u - ax) * dx + (v - ay) * dy) / (l * l), d: ((u - ax) * -dy + (v - ay) * dx) / l, nx: -dy / l, ny: dx / l };
}
function ring(u: number, v: number, cx: number, cy: number, rx: number, ry: number, w: number) {
  const x = (u - cx) / rx, y = (v - cy) / ry, r = Math.hypot(x, y) || 1, d = (r - 1) * ((rx + ry) / 2);
  return Math.abs(d) <= w ? { nx: (x / r) * (d / w) * 0.9, ny: (y / r) * (d / w) * 0.9 } : null;
}

/** The can's colour at a point of it (its own coordinates, upright), or null outside it. */
function at(u: number, v: number, a: number): RGB | null {
  // the rose: a brass cone with a face full of holes
  const f = along(u, v, 57, -24, 69, -37);
  const across = Math.abs(f.d);
  if (f.t > 0.93 && f.t < 1.2 && across < 12.2 * Math.sqrt(1 - ((f.t - 1.065) / 0.136) ** 2 || 0)) {
    const hole = Math.abs(f.t - 1.065) < 0.05 && Math.abs(((f.d + 30) % 4) - 2) < 0.8 && across < 10;
    return hole ? BRASS[0] : BRASS[f.d < -3 ? 6 : f.d < 4 ? 5 : 4];
  }
  if (f.t > 0 && f.t <= 0.95) {
    const r = 3.6 + f.t * 8;
    if (across <= r) return tone(BRASS, (f.nx * f.d) / r, (f.ny * f.d) / r, a);
  }
  // the spout, tapering, with a brass collar where the rose fits
  const p = along(u, v, 17, 17, 58, -25), r = 7.4 - 3.8 * cl(p.t, 0, 1);
  const hw = 23 + ((v + 20) / 42) * 4; // the body widens a little downwards
  const inBody = Math.abs(u) <= hw && v > -20;
  const bulge = Math.sqrt(Math.max(0, 1 - (u / hw) ** 2));
  if (!(inBody && u < 21) && p.t > 0 && p.t < 1.02 && Math.abs(p.d) <= r + (p.t > 0.9 ? 1 : 0))
    return tone(p.t > 0.9 ? BRASS : RED, (p.nx * p.d) / (r + 1), (p.ny * p.d) / (r + 1), a);
  // the mouth: a rolled brass rim, dark inside, with water in it
  const m = Math.hypot(u / 23, (v + 20) / 6);
  if (m <= 1.07) {
    if (m > 0.86) return BRASS[v < -20 ? 3 : u < -6 ? 6 : u < 9 ? 5 : 4];
    // the front carrying handle passes over it
    const h0 = ring(u, v, 0, -21, 17, 21, 2.3);
    if (h0 && v < -21) return tone(RED, h0.nx, h0.ny, a);
    return v > -19 ? WATER : INSIDE[v < -23 ? 0 : v < -21 ? 1 : 2];
  }
  if (inBody && v <= 22 + 6 * bulge) {
    const w = v - 6 * bulge; // follows the round of the body
    const nx = (u / hw) * 0.97;
    if (w > 18.5) return tone(BRASS, nx, 0, a);
    // a little leaf on the front
    const lx = u + 1, ly = w - 5, q = (lx + ly * -1) * 0.707, o = (lx + ly) * 0.707;
    if (Math.abs(o) < 5.6 * (1 - (q / 9.5) ** 2) && Math.abs(q) < 9.5) return Math.abs(o) < 0.6 ? LEAF[1] : LEAF[o < 0 ? 5 : 3];
    if (Math.hypot(lx, ly * 1.02) < 12.6) return tone(CREAM, nx, 0, a, 0.3);
    if ((w > -20.5 && w < -18) || (w > 15.6 && w < 16.8)) return tone(RED, nx, 0, a, -1);
    if (Math.abs(nx + 0.62) < 0.05 && w > -15 && w < 12) return RED[6]; // a long shine
    return tone(RED, nx, 0, a);
  }
  // the brace from the mouth to the spout
  const b = along(u, v, 22, -15, 47, -13);
  if (b.t > 0 && b.t < 1 && Math.abs(b.d) < 1.5) return BRASS[b.d > 0 ? 2 : 4];
  // the handles: over the top, and at the back
  const h1 = ring(u, v, 0, -21, 17, 21, 2.3);
  if (h1 && v < -21) return tone(RED, h1.nx, h1.ny, a);
  const h2 = ring(u, v, -25, 1, 18, 17, 2.7);
  if (h2 && u < -20) return tone(RED, h2.nx, h2.ny, a);
  return null;
}

const TILT = 1.02, G = 330, SPEED = 88;
const ease = (x: number) => {
  x = cl(x, 0, 1);
  return x * x * (3 - 2 * x);
};
/** Seconds from the can coming in to it being gone. */
export const POUR_SECONDS = 4.4;
/** When the tree starts to answer: the water has begun to soak in. */
export const SOAK_SECONDS = 2;

/** The room it needs, in its own pixels: the water lands LAND from the left, on the ground at FLOOR. */
export const CAN_W = 214;
export const CAN_H = 184;
export const LAND = 164;
export const FLOOR = 174;
const LIFT = 104; // the can's middle, above the ground

/** A hole of the rose (`off` across it) with the can tilted for pouring, from the can's middle. */
function hole(off: number) {
  const c = Math.cos(TILT), s = Math.sin(TILT), n = Math.hypot(12, 13), ux = 12 / n, uy = -13 / n;
  const u = 70 - uy * off, v = -38 + ux * off;
  return { x: u * c - v * s, y: u * s + v * c, dx: ux * c - uy * s, dy: ux * s + uy * c };
}
/** Seconds to fall from `y` (above the ground) starting at speed `vy`. */
const fall = (y: number, vy: number) => (-vy + Math.sqrt(vy * vy + 2 * G * y)) / G;
const MID_HOLE = hole(0);
const REACH = MID_HOLE.x + MID_HOLE.dx * SPEED * fall(LIFT - MID_HOLE.y, MID_HOLE.dy * SPEED);
const rnd = (a: number, b: number) => {
  const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return v - Math.floor(v);
};
const DEEP = hx('#2f7fc4'), MID = hx('#6cc4ee'), LITE = hx('#d9f5ff'), WHITE = hx('#ffffff');

/** One moment of the pour, `t` seconds in. */
export function drawPour(g: CanvasRenderingContext2D, t: number) {
  const W = CAN_W, H = CAN_H, gx = LAND, gy = FLOOR;
  const img = g.createImageData(W, H), d = img.data;
  const put = (x: number, y: number, c: RGB, k = 1) => {
    x = Math.round(x);
    y = Math.round(y);
    if (x < 0 || y < 0 || x >= W || y >= H) return;
    const i = (y * W + x) * 4;
    d[i] = c[0];
    d[i + 1] = c[1];
    d[i + 2] = c[2];
    d[i + 3] = Math.max(d[i + 3], Math.round(255 * k));
  };
  const inn = ease(t / 0.6), out = ease((t - 3.75) / 0.6), alpha = Math.min(inn, 1 - out);
  const tilt = TILT * (ease((t - 0.55) / 0.5) - ease((t - 3.2) / 0.45)) + Math.sin(t * 7) * 0.012 * (t > 1.05 && t < 3.2 ? 1 : 0);
  const homeX = gx - REACH, homeY = gy - LIFT;
  const cx = homeX - (1 - inn) * 24 - out * 24, cy = homeY - (1 - inn) * 8 - out * 8 + Math.sin(t * 2.4) * 1.2;

  // the water: drops from the holes, each a little different, falling in an arc
  const FROM = 1, TO = 3.2, GAP = 0.05;
  for (let j = 0; j < 7; j++) {
    const m = hole((j - 3) * 3.1);
    for (let k = 0; k * GAP < TO - FROM; k++) {
      const age = t - (FROM + (k + rnd(k, j)) * GAP);
      if (age < 0) continue;
      const sp = SPEED * (1 + (j - 3) * 0.02 + (rnd(j, k + 50) - 0.5) * 0.08);
      const vx = (m.dx - (j - 3) * 0.018) * sp, vy = m.dy * sp;
      const x0 = homeX + m.x, y0 = homeY + m.y, land = fall(gy - y0, vy);
      if (age < land) {
        const x = x0 + vx * age, y = y0 + vy * age + (G * age * age) / 2;
        const wy = vy + G * age, l = Math.hypot(vx, wy), ux = vx / l, uy = wy / l, len = 3 + (wy / 300) * 5;
        for (let q = 0; q <= len; q++) {
          put(x - ux * q, y - uy * q, q < 1.5 ? WHITE : q < len * 0.6 ? LITE : MID);
          if (q < len - 1) put(x - ux * q + 1, y - uy * q, q < 2 ? MID : DEEP);
        }
      } else if (age - land < 0.3) {
        // a small crown of splash, then a ripple
        const s = age - land, lx = x0 + vx * land;
        for (const [sx, sy] of [[-26, -52], [24, -58], [-9, -76], [12, -40]]) {
          const px = lx + sx * s * (0.7 + rnd(k, j + 9) * 0.6), py = gy + sy * s + 250 * s * s;
          if (py > gy) continue;
          put(px, py, s < 0.14 ? WHITE : LITE);
          put(px, py + 1, MID);
        }
        for (const e of [-1, 1]) for (let q = 0; q < 3; q++) put(lx + e * (2 + s * 26 - q), gy + 1, q ? MID : LITE, 0.85);
      }
    }
  }

  // the can, over its own water
  const c = Math.cos(tilt), s = Math.sin(tilt), R = 92, S = 2 * R + 1;
  const cells = new Array<RGB | null>(S * S).fill(null);
  if (alpha > 0.02) {
    const ox = cx - Math.round(cx), oy = cy - Math.round(cy);
    for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) {
      if (x * x + y * y > R * R) continue;
      const X = x - ox, Y = y - oy;
      cells[(y + R) * S + x + R] = at(X * c + Y * s, -X * s + Y * c, tilt);
    }
    for (let y = 1; y < S - 1; y++) for (let x = 1; x < S - 1; x++) {
      const i = y * S + x, col = cells[i] ?? (cells[i - 1] || cells[i + 1] || cells[i - S] || cells[i + S] ? LINE : null);
      if (col) put(Math.round(cx) + x - R, Math.round(cy) + y - R, col, alpha);
    }
  }
  g.putImageData(img, 0, 0);
}

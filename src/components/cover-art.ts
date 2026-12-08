// Profile covers, drawn as pixel art (src/lib/covers.ts lists them, src/components/Cover.tsx shows
// them). Each cover is a small scene, COVER_W × COVER_H art pixels, painted fresh for a moment in
// time: the four plain ones never change, the six legendary ones move.
//
// The people and the cat are drawn by hand like Jesus (src/components/jesus.ts): rows of letters,
// each letter a colour from a palette, '.' empty, a dark outline round everything. The Jesus cover
// uses that very figure. Skies, hills, snow and the
// like are worked out in code. Only fillRect and globalAlpha are used, so the same code can draw
// into a canvas or (for a quick look while drawing) into a plain pixel buffer.

import { FRAMES as JESUS_FRAMES, PAL as JESUS_PAL } from './jesus';

export type CoverArt = 'gifts' | 'snowman' | 'tree' | 'cat' | 'star' | 'waving' | 'david' | 'jesus' | 'aurora' | 'bible';

export const COVER_W = 128;
export const COVER_H = 32;

/** How long one turn of a moving cover lasts (ms); it starts over after that. */
export const LOOP_MS: Partial<Record<CoverArt, number>> = { star: 4200, waving: 2800, david: 6400, jesus: 5600, aurora: 14000, bible: 8200 };
/** The moment shown when moving pictures are turned off (reduced motion). */
export const STILL_MS: Record<CoverArt, number> = { gifts: 0, snowman: 0, tree: 0, cat: 0, star: 700, waving: 300, david: 900, jesus: 400, aurora: 2000, bible: 2250 };

/** What a cover is painted on: a canvas's 2D context, or anything with the same two members. */
export interface Pen {
  fillStyle: string | CanvasGradient | CanvasPattern;
  globalAlpha: number;
  fillRect(x: number, y: number, w: number, h: number): void;
}

const W = COVER_W;
const H = COVER_H;
const OUT = '#120a18'; // the outline, as on Jesus

// ---------- little tools ----------

const box = (c: Pen, x: number, y: number, w: number, h: number, col: string) => {
  c.fillStyle = col;
  c.fillRect(x, y, w, h);
};
const dot = (c: Pen, x: number, y: number, col: string) => box(c, x, y, 1, 1, col);

/** Paints with some transparency, then puts it back. */
function faint(c: Pen, a: number, paint: () => void) {
  const was = c.globalAlpha;
  c.globalAlpha = was * Math.max(0, Math.min(1, a));
  paint();
  c.globalAlpha = was;
}

/** 0…1 from two numbers, the same every time (so stars and snow stay put). */
function rand(i: number, salt = 0): number {
  let h = Math.imul(i + 1, 0x9e3779b1) ^ Math.imul(salt + 7, 0x85ebca6b);
  h ^= h >>> 15;
  h = Math.imul(h, 0x2c1b3c6d);
  h ^= h >>> 12;
  h = Math.imul(h, 0x297a2d39);
  h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}

const lerp = (a: number, b: number, u: number) => a + (b - a) * u;
const ease = (u: number) => u * u * (3 - 2 * u);

/**
 * A sky in flat bands of colour, top to bottom, from `y0` to `y1`, each band's last row
 * dithered into the next, like the 32-bit games did.
 */
function sky(c: Pen, cols: string[], y0 = 0, y1 = H) {
  const band = (y1 - y0) / cols.length;
  for (let y = y0; y < y1; y++) {
    const f = (y - y0) / band;
    const i = Math.min(cols.length - 1, Math.floor(f));
    box(c, 0, y, W, 1, cols[i]);
    const next = cols[i + 1];
    if (next && f - i >= 1 - 1 / band) for (let x = y & 1; x < W; x += 2) dot(c, x, y, next);
  }
}

/** A line of hills: everything under it is `col`, its top edge `edge`. */
function ridge(c: Pen, base: number, amp: number, f: number, phase: number, col: string, edge?: string) {
  for (let x = 0; x < W; x++) {
    const y = Math.round(base - amp * (0.62 * Math.sin(x * f + phase) + 0.38 * Math.sin(x * f * 2.3 + phase * 1.7)));
    box(c, x, y, 1, H - y, col);
    if (edge) dot(c, x, y, edge);
  }
}

/** A ball with light from the top left: outline, highlight, colour, shadow. */
function ball(c: Pen, cx: number, cy: number, r: number, light: string, mid: string, shade: string, line = OUT) {
  for (let y = Math.floor(cy - r - 1); y <= Math.ceil(cy + r); y++)
    for (let x = Math.floor(cx - r - 1); x <= Math.ceil(cx + r); x++) {
      const dx = x + 0.5 - cx;
      const dy = y + 0.5 - cy;
      const d = Math.hypot(dx, dy);
      if (d > r + 0.5) continue;
      if (d > r - 0.5) dot(c, x, y, line);
      else {
        const lit = (dx + dy) / r;
        dot(c, x, y, lit < -0.55 ? light : lit > 0.35 ? shade : mid);
      }
    }
}

/** A pixel line (Bresenham), each point stamped `w` × `w`. */
function line(c: Pen, x0: number, y0: number, x1: number, y1: number, col: string, w = 1) {
  x0 = Math.round(x0);
  y0 = Math.round(y0);
  x1 = Math.round(x1);
  y1 = Math.round(y1);
  const dx = Math.abs(x1 - x0);
  const dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  for (;;) {
    box(c, x0, y0, w, w, col);
    if (x0 === x1 && y0 === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) {
      err += dy;
      x0 += sx;
    }
    if (e2 <= dx) {
      err += dx;
      y0 += sy;
    }
  }
}

/** A soft round glow, strongest in the middle. */
function glow(c: Pen, cx: number, cy: number, r: number, col: string, a: number) {
  for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++)
    for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
      const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy) / r;
      if (d < 1) faint(c, a * (1 - d) * (1 - d), () => dot(c, x, y, col));
    }
}

/** Snow (or dust) drifting down: `n` flakes, `speed` art pixels a second. */
function snowfall(c: Pen, t: number, n: number, salt: number, speed: [number, number], col: string, size = 1, y1 = H) {
  for (let i = 0; i < n; i++) {
    const sp = lerp(speed[0], speed[1], rand(i, salt + 2));
    const y = ((rand(i, salt + 1) * (y1 + 2) + (t * sp) / 1000) % (y1 + 2)) - 1;
    const x = (((rand(i, salt) * W + Math.sin(t / 900 + i * 1.7) * 1.4) % W) + W) % W;
    box(c, Math.round(x), Math.round(y), size, size, col);
  }
}

/** Stars that twinkle; the brightest are little crosses. */
function stars(c: Pen, t: number, n: number, salt: number, maxY: number, dim: string, bright: string) {
  for (let i = 0; i < n; i++) {
    const x = Math.floor(rand(i, salt) * W);
    const y = Math.floor(rand(i, salt + 1) * maxY);
    const tw = 0.5 + 0.5 * Math.sin(t / (380 + rand(i, salt + 2) * 700) + i * 2.1);
    const big = rand(i, salt + 3) > 0.88;
    faint(c, 0.35 + 0.65 * tw, () => dot(c, x, y, tw > 0.6 ? bright : dim));
    if (big && tw > 0.55)
      faint(c, (tw - 0.55) * 1.6, () => {
        dot(c, x - 1, y, dim);
        dot(c, x + 1, y, dim);
        dot(c, x, y - 1, dim);
        dot(c, x, y + 1, dim);
      });
  }
}

/** A snowy pine: tiers of green, snow along each tier's top. */
function pine(c: Pen, x: number, base: number, h: number, dark: string, mid: string, snow: string) {
  box(c, x - 1, base - 2, 2, 2, '#4a2e1c');
  const tiers = Math.max(2, Math.round(h / 4));
  for (let k = 0; k < tiers; k++) {
    const top = base - 2 - h + Math.round((k * h) / tiers);
    const bottom = base - 2 - h + Math.round(((k + 1) * h) / tiers) + 1;
    for (let y = top; y < bottom; y++) {
      const half = Math.round(((y - top + 1) / (bottom - top)) * (1.2 + k * 1.1 + h / 8));
      box(c, x - half - 1, y, half * 2 + 2, 1, dark);
      box(c, x - half, y, half * 2 - 1 > 0 ? half : 1, 1, mid);
      if (y === top || y === top + 1) box(c, x - half, y, half * 2, 1, snow);
    }
  }
}

/** A wrapped present with a bow. */
function present(c: Pen, x: number, y: number, w: number, h: number, body: string, shade: string, rib: string, ribShade: string) {
  box(c, x, y, w, h, OUT);
  box(c, x + 1, y + 1, w - 2, h - 2, body);
  box(c, x + w - 3, y + 1, 2, h - 2, shade);
  const mid = x + Math.floor(w / 2) - 1;
  box(c, mid, y + 1, 2, h - 2, rib);
  box(c, mid + 1, y + 1, 1, h - 2, ribShade);
  const band = y + Math.min(3, Math.floor(h / 3));
  box(c, x + 1, band, w - 2, 1, rib);
  box(c, x + 1, band + 1, w - 2, 1, ribShade);
  // the bow: two loops over the middle
  box(c, mid - 3, y - 3, 3, 3, OUT);
  box(c, mid + 2, y - 3, 3, 3, OUT);
  dot(c, mid - 2, y - 2, rib);
  dot(c, mid + 3, y - 2, rib);
  box(c, mid - 1, y - 2, 4, 2, OUT);
  box(c, mid, y - 1, 2, 1, rib);
}

// ---------- sprites: rows of letters ----------

type Pal = Record<string, string>;
type Grid = (string | null)[][];

const grid = (w: number, h: number): Grid => Array.from({ length: h }, () => Array<string | null>(w).fill(null));

/** Writes letter rows into a grid at (ox, oy): each letter its colour, '.' left alone. */
function stamp(g: Grid, rows: string[], pal: Pal, ox: number, oy: number) {
  rows.forEach((row, y) =>
    [...row].forEach((ch, x) => {
      const col = pal[ch];
      const gy = oy + y;
      const gx = ox + x;
      if (col && g[gy] && gx >= 0 && gx < g[gy].length) g[gy][gx] = col;
    }),
  );
}

function gset(g: Grid, x: number, y: number, col: string) {
  x = Math.round(x);
  y = Math.round(y);
  if (g[y] && x >= 0 && x < g[y].length) g[y][x] = col;
}

/** A thick limb along a path: outlined, skin inside, a shadow on its lower side. */
function limb(g: Grid, pts: [number, number][], skin: string, shade: string) {
  const walk = (each: (x: number, y: number) => void) => {
    for (let i = 0; i < pts.length - 1; i++) {
      const [x0, y0] = pts[i];
      const [x1, y1] = pts[i + 1];
      const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
      for (let k = 0; k <= n; k++) each(Math.round(lerp(x0, x1, k / n)), Math.round(lerp(y0, y1, k / n)));
    }
  };
  walk((x, y) => {
    for (let j = -1; j <= 2; j++) for (let i = -1; i <= 2; i++) gset(g, x + i, y + j, OUT);
  });
  walk((x, y) => {
    gset(g, x, y, skin);
    gset(g, x + 1, y, skin);
    gset(g, x, y + 1, shade);
    gset(g, x + 1, y + 1, shade);
  });
}

/** Paints a grid. `shear` leans it (each row moved by its height above the feet × shear). */
function paint(c: Pen, g: Grid, x0: number, y0: number, shear = 0) {
  const h = g.length;
  g.forEach((row, y) => {
    const off = Math.round((h - 1 - y) * shear);
    row.forEach((col, x) => col && dot(c, x0 + x + off, y0 + y, col));
  });
}

/** Letter rows painted straight onto the cover (small bits drawn in one place). */
function stamp2(c: Pen, rows: string[], x0: number, y0: number, pal: Pal = { o: OUT, I: '#f4f6fb', i: '#a2aabb' }) {
  rows.forEach((row, y) => [...row].forEach((ch, x) => pal[ch] && dot(c, x0 + x, y0 + y, pal[ch])));
}

// ---------- David and Goliath ----------

// David: a shepherd boy with dark curls, a wool tunic, a rope belt, his bag at his hip. His arms
// are drawn on in each frame (limb), so the body is only head, tunic and legs.
const DAVID_BODY = [
  '...oooooooo...',
  '..oRrRRrRRro..',
  '.oRrhRrRhrRro.',
  '.oHrRhrRhRrHo.',
  '.oHhRssssRhHo.',
  '.oHhsssssshHo.',
  '.oHssessessHo.',
  '.oHssessessHo.',
  '.oHsSssssSsHo.',
  '..oSssppssSo..',
  '...ooSSSSoo...',
  '..otttTTttto..',
  '.otTTbTTTTTuo.',
  '.otTTTbTTTTuo.',
  '.otTTTTbTTTuo.',
  '.oBbbbbbbbbBo.',
  '.okKkTTTTTTuo.',
  '.oKkKtTTtTTuo.',
  '..ooootTtooo..',
  '...osSo.osSo..',
  '...offo.offo..',
];

const DAVID_PAL: Pal = {
  o: OUT,
  H: '#2e1a10', // curls, dark → light
  h: '#4e2c18',
  r: '#6e4226',
  R: '#8e5a34',
  s: '#f0b890', // skin
  S: '#cf9070',
  e: '#2a1424',
  p: '#b0645a',
  t: '#f4ead0', // tunic
  T: '#dccb9a',
  u: '#ab9562',
  b: '#7a4a2a', // the bag's strap
  B: '#a06a3a', // rope belt
  k: '#8a5a30', // bag
  K: '#5e3a1e',
  f: '#6a3c24', // sandals
};

const DX = 5; // where the body sits in each David grid (room for raised arms above it)
const DY = 5;
type DavidPose = 'ready' | 'raise' | 'throw' | 'cheer';

function davidGrid(pose: DavidPose, mouthOpen = false): Grid {
  const g = grid(26, 26);
  const S = DAVID_PAL.s;
  const SS = DAVID_PAL.S;
  const body = mouthOpen ? DAVID_BODY.map((r, y) => (y === 9 ? '..oSsspPssSo..' : r)) : DAVID_BODY;
  stamp(g, body, { ...DAVID_PAL, P: '#5a1e1e' }, DX, DY);
  const L: [number, number] = [DX + 1, DY + 12]; // shoulders
  const R: [number, number] = [DX + 11, DY + 12];
  if (pose === 'ready') {
    limb(g, [L, [DX, DY + 16]], S, SS);
    limb(g, [R, [DX + 12, DY + 16]], S, SS);
  } else if (pose === 'raise') {
    limb(g, [L, [DX - 1, DY + 15]], S, SS);
    limb(g, [R, [DX + 13, DY + 8], [DX + 13, DY + 3]], S, SS);
  } else if (pose === 'throw') {
    limb(g, [L, [DX - 2, DY + 14]], S, SS);
    limb(g, [R, [DX + 15, DY + 11], [DX + 18, DY + 11]], S, SS);
  } else {
    limb(g, [L, [DX - 1, DY + 8], [DX - 1, DY + 3]], S, SS);
    limb(g, [R, [DX + 12, DY + 8], [DX + 12, DY + 3]], S, SS);
  }
  return g;
}

const DAVID = {
  ready: davidGrid('ready'),
  raise: davidGrid('raise'),
  throw: davidGrid('throw', true),
  cheer: davidGrid('cheer', true),
};
/** Where David's sling hand is in each pose (in his grid). */
const SLING_HAND = { ready: [DX + 13, DY + 17], raise: [DX + 14, DY + 3], throw: [DX + 19, DY + 11], cheer: [DX + 13, DY + 3] } as const;

// Goliath: a giant in bronze, a red crest on his helmet, scale armour, a pleated war kilt, bronze
// greaves, his round shield and his huge spear.
const GOLIATH_BODY = [
  '........mM..........',
  '.......mmMM.........',
  '......omMMMo........',
  '.....oAAaado........',
  '....oAAaaaaddo......',
  '....oAaaaaadDo......',
  '....oDDDDDDDDo......',
  '....oaHHssHHao......',
  '....oaseSSesao......',
  '....odsssSssdo......',
  '....odHhhhhHdo......',
  '....odHhHHhHdo......',
  '.....oHhHHhHo.......',
  '..ooooHhHHhHoooo....',
  '.oAAaaoHHHHoaaddo...',
  '.oAaadoZZZZZodddDo..',
  '.oaddoZZZZZZZodDDo..',
  '.odDoZZZZZZZZZossSo.',
  '..ooZZZZZZZZZZossSo.',
  '...oZZZZZZZZZZossSSo',
  '...ollllAllllloSSo..',
  '...ocCcCcCcCcCo.....',
  '...ocCcCcCcCcCo.....',
  '...occCccCccCco.....',
  '...oooooooooooo.....',
  '....osSo..osSo......',
  '....oAdo..oAdo......',
  '....oado..oado......',
  '....oaDo..oaDo......',
  '...olllo..ollllo....',
];

const GOLIATH_PAL: Pal = {
  o: OUT,
  A: '#ffe08a', // bronze, light → dark
  a: '#e0a840',
  d: '#a8702a',
  D: '#6a4018',
  m: '#f0584c', // the crest
  M: '#a82c34',
  H: '#24140c', // beard
  h: '#4a2a1a',
  s: '#d89a74', // skin
  S: '#ad6d4a',
  e: '#1a0a0a',
  p: '#5a1414', // open mouth
  P: '#efe4d0', // teeth
  c: '#a8303a', // kilt
  C: '#6a1a24',
  l: '#5a3420', // leather
};

/** Bronze scales, row on row, each lit on its upper left, wherever `rows` has a 'Z'. */
function scales(g: Grid, rows: string[], ox: number, oy: number) {
  const A = GOLIATH_PAL.A;
  const a = GOLIATH_PAL.a;
  const d = GOLIATH_PAL.d;
  const D = GOLIATH_PAL.D;
  rows.forEach((row, y) =>
    [...row].forEach((ch, x) => {
      if (ch !== 'Z') return;
      const k = (x + (y % 2) * 2) % 4;
      const col = k === 3 ? D : y % 2 === 0 && k === 0 ? A : k === 2 ? d : a;
      g[oy + y][ox + x] = col;
    }),
  );
}

const GX = 3; // where the body sits in Goliath's grid (room for the shield on his left)

function goliathGrid(mouthOpen: boolean, plume: 0 | 1): Grid {
  const g = grid(27, 30);
  let rows = GOLIATH_BODY;
  if (mouthOpen) rows = rows.map((r, y) => (y === 11 ? '....odHpPPpHdo......' : r));
  if (plume) rows = rows.map((r, y) => (y === 0 ? '.........mM.........' : y === 1 ? '.......mmmM.........' : r));
  stamp(g, rows, GOLIATH_PAL, GX, 0);
  scales(g, rows, GX, 0);
  // the spear, as thick as a weaver's beam, in his right hand (on the right of the picture)
  const sx = GX + 20;
  for (let y = 4; y < 30; y++) {
    gset(g, sx - 1, y, OUT);
    gset(g, sx, y, '#9a6a42');
    gset(g, sx + 1, y, '#6a4428');
    gset(g, sx + 2, y, OUT);
  }
  const head = ['.o..', 'oIo.', 'oIio', 'oIio', 'oIio', '.oo.'];
  stamp(g, head, { o: OUT, I: '#f4f6fb', i: '#a2aabb' }, sx - 1, -1);
  // his hand round the shaft
  stamp(g, ['ossSo', 'oSSSo', '.ooo.'], { o: OUT, s: GOLIATH_PAL.s, S: GOLIATH_PAL.S }, sx - 2, 18);
  // the round bronze shield on his left arm
  const cx = 5.5;
  const cy = 21.5;
  const r = 5.6;
  for (let y = 14; y < 30; y++)
    for (let x = 0; x < 13; x++) {
      const dx = x + 0.5 - cx;
      const dy = y + 0.5 - cy;
      const d = Math.hypot(dx, dy);
      if (d > r + 0.5) continue;
      const lit = (dx + dy) / r;
      let col = d > r - 0.5 ? OUT : d > r - 1.5 ? GOLIATH_PAL.D : lit < -0.6 ? GOLIATH_PAL.A : lit > 0.45 ? GOLIATH_PAL.d : GOLIATH_PAL.a;
      if (d < 1.3) col = lit < 0 ? '#fff4c0' : GOLIATH_PAL.D; // the boss in the middle
      else if (Math.abs(d - 3.4) < 0.45 && (x + y) % 2 === 0) col = GOLIATH_PAL.D; // a ring of studs
      g[y][x] = col;
    }
  return g;
}

const GOLIATH = {
  idle: goliathGrid(false, 0),
  idle2: goliathGrid(false, 1),
  shout: goliathGrid(true, 0),
  shout2: goliathGrid(true, 1),
};
// fallen on his face, his head toward David: the crest, the back of his helmet, his scale
// armour, his kilt, his greaves, the soles of his sandals
const GOLIATH_FALLEN = [
  '...mmM............................',
  '..mMMMo...........................',
  '.oAAadDo..ooooooooooo.............',
  'oAaaadDDooZZZZZZZZZZZooooooo......',
  'oaaaadDDHoZZZZZZZZZZZlcCcCcoooooo.',
  'odddDDDoHoZZZZZZZZZZZlCcCcCoAaadol',
  '.oDDDDooSSoZZZZZZZZZZlcCcCcoaddDol',
  '..oooo.ooooooooooooooooooooooooooo',
];
const GOLIATH_DOWN = (() => {
  const g = grid(34, 8);
  stamp(g, GOLIATH_FALLEN, GOLIATH_PAL, 0, 0);
  scales(g, GOLIATH_FALLEN, 0, 0);
  return g;
})();

/** Where the stone strikes: Goliath's forehead, in his grid. */
const BROW = { x: GX + 9, y: 7 };

function elah(c: Pen, t: number) {
  // the Valley of Elah on a bright afternoon
  sky(c, ['#4f93d4', '#6eaadf', '#93c2e8', '#bcd8ec', '#e6e2c8', '#f4dcaa'], 0, 22);
  // thin clouds drifting by, high up
  for (let k = 0; k < 3; k++) {
    const x = Math.round(((rand(k, 41) * (W + 40) + t * 0.0025 * (1 + k * 0.4)) % (W + 40)) - 20);
    const y = Math.round(rand(k, 42) * 2);
    faint(c, 0.85, () => {
      box(c, x + 3, y, 6, 1, '#ffffff');
      box(c, x, y + 1, 13, 1, '#ffffff');
      box(c, x + 2, y + 2, 9, 1, '#dde9f3');
    });
  }
  ridge(c, 18, 2.5, 0.05, 1.2, '#a9a6c4', '#c2bfd6'); // far hills, hazy
  // the two armies' tents on the far hills: Israel's on the left, the Philistines' on the right
  for (const [x, col, dark] of [
    [5, '#f2ede0', '#b9b09a'],
    [14, '#f2ede0', '#b9b09a'],
    [108, '#b04a3a', '#7a2a24'],
    [117, '#b04a3a', '#7a2a24'],
  ] as const) {
    for (let k = 0; k < 4; k++) {
      box(c, x + 3 - k, 15 + k, k * 2 + 1, 1, col);
      box(c, x + 3, 15 + k, k + 1, 1, dark); // its shaded side
    }
    dot(c, x + 3, 18, OUT); // the door
    dot(c, x + 3, 14, dark); // the pole
  }
  ridge(c, 22, 2, 0.08, 4.1, '#7d9254', '#99ad66'); // the valley's slopes, olive
  // the dry valley floor
  box(c, 0, 25, W, H - 25, '#c9a95c');
  for (let x = 0; x < W; x++) {
    dot(c, x, 25, '#e2c67c');
    if (rand(x, 51) > 0.6) dot(c, x, 26 + Math.floor(rand(x, 52) * 5), '#a8873e');
    if (rand(x, 53) > 0.8) dot(c, x, 25 - 1, '#b9a050'); // tufts of grass
  }
  // the brook where David chose five smooth stones
  for (let x = 44; x < 84; x++) {
    const y = 29 + Math.round(Math.sin(x * 0.18) * 0.8);
    box(c, x, y, 1, 2, '#6aa6cc');
    if ((x + Math.floor(t / 250)) % 7 === 0) dot(c, x, y, '#d8f0ff');
  }
  for (const [x, y] of [
    [47, 28],
    [58, 31],
    [66, 28],
    [75, 31],
    [80, 28],
  ])
    dot(c, x, y, '#9a9aa6');
}

function davidAndGoliath(c: Pen, t: number) {
  elah(c, t);
  const T = LOOP_MS.david!;
  const u = ((t % T) + T) % T;
  const SWING_END = 1900;
  const RELEASE = 1980;
  const HIT = 2600;
  const FALL_END = 3250;
  const dx0 = 12; // David's grid on the cover
  const dy0 = 29 - (DY + 20);
  const gx0 = 92; // Goliath's
  const gy0 = 0;

  // Goliath: shouting at David while he swings, struck, then falling on his face
  if (u < HIT) {
    const shout = u > 300 && u < 1700 && Math.floor(u / 260) % 2 === 0;
    const plume = Math.floor(u / 400) % 2;
    const g = shout ? (plume ? GOLIATH.shout2 : GOLIATH.shout) : plume ? GOLIATH.idle2 : GOLIATH.idle;
    paint(c, g, gx0, gy0);
  } else if (u < FALL_END) {
    const k = (u - HIT) / (FALL_END - HIT);
    const lean = k < 0.2 ? lerp(0, 0.12, k / 0.2) : lerp(0.12, -0.75, ease((k - 0.2) / 0.8));
    paint(c, GOLIATH.idle, gx0, gy0, lean);
  } else {
    // his spear dropped behind him, his shield fallen flat beside him
    box(c, 84, 26, 36, 2, '#6a4428');
    box(c, 84, 26, 36, 1, '#9a6a42');
    stamp2(c, ['.oo.', 'oIIo', 'oIiio', '.oo.'], 119, 25);
    paint(c, GOLIATH_DOWN, gx0 - 14, 29 - GOLIATH_DOWN.length + 1);
    box(c, 112, 28, 12, 3, OUT);
    box(c, 113, 28, 10, 2, GOLIATH_PAL.a);
    box(c, 113, 28, 4, 1, GOLIATH_PAL.A);
    box(c, 117, 28, 2, 1, '#fff4c0');
    // the dust he raises
    const k = (u - FALL_END) / 700;
    if (k < 1)
      for (let i = 0; i < 9; i++) {
        const x = gx0 - 16 + rand(i, 61) * 36;
        const y = 28 - k * (2 + rand(i, 62) * 3);
        const s = 1 + Math.round(k * 2);
        faint(c, 1 - k, () => box(c, Math.round(x - k * 3 * (rand(i, 63) - 0.5) * 2), Math.round(y), s, s, '#e8d6a8'));
      }
  }

  // David
  const pose: DavidPose = u < SWING_END ? 'raise' : u < RELEASE + 260 ? 'throw' : u > FALL_END + 150 && u < T - 500 ? 'cheer' : 'ready';
  const hop = pose === 'cheer' && Math.floor(u / 220) % 2 === 0 ? -1 : 0;
  paint(c, DAVID[pose], dx0, dy0 + hop);

  // the sling: whirled round over his head, then let go
  const [hx, hy] = SLING_HAND[pose];
  const handX = dx0 + hx;
  const handY = dy0 + hy + hop;
  const cord = '#5a3a20';
  if (pose === 'raise') {
    const a = (u / 330) * Math.PI * 2;
    const at = (b: number) => [handX + Math.cos(b) * 6, handY - 2 + Math.sin(b) * 2] as const;
    // a blur where it whirls
    for (let k = 1; k <= 5; k++) {
      const [bx, by] = at(a - k * 0.38);
      faint(c, 0.55 - k * 0.09, () => dot(c, Math.round(bx), Math.round(by), '#ffffff'));
    }
    const [px, py] = at(a);
    line(c, handX, handY, px, py, cord);
    box(c, Math.round(px) - 1, Math.round(py) - 1, 3, 3, OUT);
    box(c, Math.round(px) - 1, Math.round(py) - 1, 2, 2, '#8a5a30');
    dot(c, Math.round(px), Math.round(py), '#d8d8e2');
  } else if (pose === 'throw') {
    line(c, handX, handY, handX + 3, handY + 3, cord);
    box(c, handX + 3, handY + 3, 2, 2, '#5e3a1e');
  } else {
    line(c, handX, handY, handX + 1, handY + 4, cord);
    box(c, handX, handY + 4, 2, 2, '#5e3a1e');
  }

  // the stone, flying straight to his forehead
  if (u >= RELEASE && u < HIT) {
    const k = (u - RELEASE) / (HIT - RELEASE);
    const [sx, sy] = [dx0 + SLING_HAND.throw[0], dy0 + SLING_HAND.throw[1]];
    const [tx, ty] = [gx0 + BROW.x, gy0 + BROW.y];
    const x = lerp(sx, tx, k);
    const y = lerp(sy, ty, k) - Math.sin(k * Math.PI) * 5;
    for (let j = 1; j <= 4; j++) {
      const kk = Math.max(0, k - j * 0.035);
      const xx = lerp(sx, tx, kk);
      const yy = lerp(sy, ty, kk) - Math.sin(kk * Math.PI) * 5;
      faint(c, 0.5 - j * 0.1, () => dot(c, Math.round(xx), Math.round(yy), '#ffffff'));
    }
    box(c, Math.round(x) - 1, Math.round(y) - 1, 2, 2, OUT);
    dot(c, Math.round(x) - 1, Math.round(y) - 1, '#d8d8e2');
  }
  // the flash where it strikes
  if (u >= HIT && u < HIT + 220) {
    const x = gx0 + BROW.x;
    const y = gy0 + BROW.y;
    const k = (u - HIT) / 220;
    faint(c, 1 - k, () => {
      dot(c, x, y, '#ffffff');
      for (const [ddx, ddy] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const n = 1 + Math.round(k * 3);
        for (let s = 1; s <= n; s++) dot(c, x + ddx * s, y + ddy * s, s === n ? '#ffe08a' : '#ffffff');
      }
    });
  }

  // round again: a soft fade between one telling and the next
  const fade = u > T - 500 ? (u - (T - 500)) / 500 : u < 300 ? 1 - u / 300 : 0;
  if (fade > 0) faint(c, fade, () => box(c, 0, 0, W, H, '#fff6e0'));
}

// ---------- the shooting star ----------

function shootingStar(c: Pen, t: number) {
  sky(c, ['#04061a', '#070c2a', '#0c1440', '#141e54', '#1f2a66', '#2e3878'], 0, 26);
  // the Milky Way, a faint band across the sky
  for (let x = 0; x < W; x++) {
    const y = Math.round(20 - x * 0.12);
    for (let j = -3; j <= 3; j++) {
      if (rand(x * 13 + j, 71) > 0.55 - Math.abs(j) * 0.08) continue;
      faint(c, 0.32 - Math.abs(j) * 0.07, () => dot(c, x, y + j, '#8ea4ff'));
    }
  }
  stars(c, t, 70, 72, 24, '#7d8fd8', '#ffffff');
  stars(c, t * 0.7, 18, 73, 18, '#c9d4ff', '#fff4c0');
  // snowy hills, a village asleep under them
  ridge(c, 25, 2, 0.045, 0.4, '#141c46', '#26306a');
  ridge(c, 28, 1.6, 0.07, 2.2, '#0b1132', '#c9d6f4');
  // little houses with warm windows, a parol over the door of one
  for (const [x, w] of [
    [16, 9],
    [28, 7],
    [96, 10],
    [110, 7],
  ]) {
    const top = 22;
    box(c, x, top + 2, w, 6, '#1a1e3a');
    for (let k = 0; k < Math.ceil(w / 2) + 1; k++) box(c, x - 1 + k, top + 2 - k, w + 2 - k * 2, 1, '#dfe8fa'); // snow on the roof
    const lit = 0.8 + 0.2 * Math.sin(t / 600 + x);
    faint(c, lit, () => {
      box(c, x + 2, top + 4, 2, 2, '#ffd27a');
      if (w > 8) box(c, x + w - 4, top + 4, 2, 2, '#ffb85a');
    });
  }
  // the parol: a star lantern glowing over the first house
  const px = 20;
  const py = 17;
  glow(c, px + 0.5, py + 0.5, 6, '#ff9a5a', 0.7 + 0.2 * Math.sin(t / 400));
  for (const [x, y, col] of [
    [0, -2, '#ffe08a'],
    [-2, 0, '#ffe08a'],
    [2, 0, '#ffe08a'],
    [-1, 1, '#ff5a4a'],
    [1, 1, '#ff5a4a'],
    [0, 0, '#ffffff'],
    [0, -1, '#ffd27a'],
    [-1, 0, '#ff9a5a'],
    [1, 0, '#ff9a5a'],
  ] as const)
    dot(c, px + x, py + y, col);
  dot(c, px, py + 2, '#ffd27a');
  dot(c, px, py + 3, '#ffd27a');

  // the shooting star: across the sky, a long tail of light behind it, sparks falling off
  const T = LOOP_MS.star!;
  const u = ((t % T) + T) % T;
  const FLY = 1500;
  const at = (kk: number) => ({ x: lerp(4, 112, ease(kk)), y: lerp(2, 15, ease(kk)) });
  const dirX = 108 / Math.hypot(108, 13);
  const dirY = 13 / Math.hypot(108, 13);
  if (u < FLY + 900) {
    const k = Math.min(1, u / FLY);
    const head = at(k);
    // its tail: brightest by the head, fading to blue; it fades away after the star has gone
    const life = u > FLY ? 1 - (u - FLY) / 900 : 1;
    const long = Math.min(26, (u / FLY) * 60);
    for (let s = 0; s < long; s++) {
      const x = Math.round(head.x - dirX * s);
      const y = Math.round(head.y - dirY * s);
      const col = s < 3 ? '#ffffff' : s < 9 ? '#fff0b0' : s < 17 ? '#b8d0ff' : '#6a86e0';
      faint(c, (1 - s / 26) * life, () => {
        dot(c, x, y, col);
        if (s < 7) dot(c, x, y + 1, s < 3 ? '#fff4c0' : '#9ab4ff');
      });
    }
    if (u < FLY) {
      glow(c, head.x + 0.5, head.y + 0.5, 5, '#fff4c0', 0.8);
      box(c, Math.round(head.x) - 1, Math.round(head.y), 3, 1, '#ffffff');
      box(c, Math.round(head.x), Math.round(head.y) - 1, 1, 3, '#ffffff');
    }
    // sparks drifting down from the tail
    for (let i = 0; i < 10; i++) {
      const born = (i / 10) * FLY;
      const age = u - born;
      if (age < 0 || age > 800) continue;
      const p = at(born / FLY);
      faint(c, 1 - age / 800, () =>
        dot(c, Math.round(p.x + (rand(i, 74) - 0.5) * 4), Math.round(p.y + age / 160 + rand(i, 75) * 2), rand(i, 76) > 0.5 ? '#ffe08a' : '#ffffff'),
      );
    }
  }
}

// ---------- the waving snowman ----------

function wavingSnowman(c: Pen, t: number) {
  sky(c, ['#121a3e', '#1a2650', '#243464', '#33477a', '#4a5e90'], 0, 24);
  stars(c, t, 36, 81, 16, '#6a7cc0', '#ffffff');
  // the moon, glowing
  glow(c, 105.5, 6.5, 11, '#c8d8ff', 0.55);
  ball(c, 105.5, 6.5, 4.6, '#fffbe8', '#f2ecd0', '#d6cfae', '#b8b090');
  dot(c, 104, 5, '#d6cfae');
  dot(c, 107, 8, '#d6cfae');
  dot(c, 106, 5, '#e2dcc0');
  // the forest behind, in two rows, snow on the branches
  for (let i = 0; i < 16; i++) pine(c, Math.round(rand(i, 82) * W), 25, 9 + Math.round(rand(i, 83) * 5), '#1a2a4a', '#22385a', '#9fb4d8');
  for (let i = 0; i < 9; i++) {
    const x = Math.round(rand(i, 84) * W);
    if (x > 44 && x < 72) continue; // a clearing where the snowman stands
    pine(c, x, 28, 12 + Math.round(rand(i, 85) * 6), '#10233a', '#1a3a4e', '#e6eef8');
  }
  // the snowy ground, blue in the shadows
  box(c, 0, 26, W, H - 26, '#e8eef8');
  for (let x = 0; x < W; x++) {
    dot(c, x, 26, '#ffffff');
    if (rand(x, 86) > 0.7) dot(c, x, 27 + Math.floor(rand(x, 87) * 4), '#c4d2ea');
  }
  snowfall(c, t * 0.6, 26, 88, [3, 6], '#9fb4d8'); // far snow, slower

  // the snowman
  const cx = 58;
  const T = LOOP_MS.waving!;
  const u = ((t % T) + T) % T;
  const snow = ['#ffffff', '#eef3fb', '#c2d0e8', '#4a5a7a'] as const;
  faint(c, 0.3, () => box(c, cx - 8, 30, 18, 1, '#8ea2c8')); // his shadow
  // his left arm, resting (behind him)
  line(c, cx - 4, 16, cx - 11, 20, '#5a3a22');
  line(c, cx - 9, 19, cx - 10, 17, '#5a3a22');
  line(c, cx - 11, 20, cx - 13, 19, '#5a3a22');
  ball(c, cx, 25, 5.6, ...snow);
  ball(c, cx, 16.3, 4.4, ...snow);
  ball(c, cx, 8.8, 3.6, ...snow);
  // his face: coal eyes and smile, a carrot nose
  dot(c, cx - 2, 7, OUT);
  dot(c, cx + 1, 7, OUT);
  box(c, cx, 9, 3, 1, '#f08a24');
  dot(c, cx + 3, 9, '#c4601a');
  dot(c, cx, 8, '#ffb060');
  dot(c, cx - 2, 10, '#3a3448');
  dot(c, cx - 1, 11, '#3a3448');
  dot(c, cx, 11, '#3a3448');
  dot(c, cx + 1, 10, '#3a3448');
  // coal buttons
  for (const y of [15, 18, 23, 26]) dot(c, cx, y, OUT);
  // his top hat, a red band round it and a sprig of holly
  box(c, cx - 4, 5, 9, 1, OUT);
  box(c, cx - 3, 0, 7, 5, '#1c1a2a');
  box(c, cx - 3, 3, 7, 1, '#c02c34');
  box(c, cx - 2, 0, 1, 3, '#3a3650');
  dot(c, cx + 2, 3, '#3fb54a');
  dot(c, cx + 3, 2, '#3fb54a');
  dot(c, cx + 2, 2, '#e8342e');
  // his scarf, one end blowing in the wind
  box(c, cx - 4, 12, 8, 2, '#d63a3a');
  box(c, cx - 4, 13, 8, 1, '#9e2430');
  dot(c, cx - 2, 12, '#f2f2f2');
  dot(c, cx + 1, 12, '#f2f2f2');
  const flap = Math.floor(t / 160) % 3;
  box(c, cx - 5, 13, 2, 4, '#d63a3a');
  dot(c, cx - 5, 16, '#9e2430');
  dot(c, cx - 6 - (flap === 1 ? 1 : 0), 15 + (flap === 2 ? 1 : 0), '#d63a3a');
  dot(c, cx - 7 - (flap === 1 ? 1 : 0), 16 - (flap === 0 ? 1 : 0), '#9e2430');
  // his right arm, waving beside his head: quick waves, then a rest
  const ang = u < 1800 ? -0.62 - 0.38 * Math.sin((u / 1800) * Math.PI * 6) : -0.3;
  const ax = cx + 4;
  const ay = 15;
  const ex = Math.round(ax + Math.cos(ang) * 9);
  const ey = Math.round(ay + Math.sin(ang) * 9);
  line(c, ax, ay, ex, ey, '#5a3a22');
  line(c, ax, ay + 1, ex, ey + 1, '#3e2614');
  line(c, Math.round(ax + Math.cos(ang) * 5), Math.round(ay + Math.sin(ang) * 5), Math.round(ax + Math.cos(ang) * 5 + 2), Math.round(ay + Math.sin(ang) * 5 - 2), '#5a3a22'); // a twig
  // his red mitten
  box(c, ex - 1, ey - 2, 4, 4, OUT);
  box(c, ex, ey - 1, 2, 2, '#e8342e');
  dot(c, ex - 1, ey - 2, OUT);
  dot(c, ex + 2, ey - 2, '#e8342e');
  dot(c, ex, ey - 1, '#ff7a6a');

  snowfall(c, t, 34, 89, [6, 11], '#ffffff'); // near snow, in front of everything
  snowfall(c, t, 8, 90, [9, 13], '#ffffff', 2);
}

// ---------- Jesus and the candy canes ----------

// Jesus, the same figure as when He visits a tree (src/components/jesus.ts). The arms that hang
// at His sides are taken off and drawn on again for each pose (limb), so He can hold the candy
// canes up, throw them high into the air and catch them as they come down.
const JX = 6; // where His body sits in each grid (room for His arms either side)
const J_PAL: Pal = { ...JESUS_PAL, P: '#5a1e1e' };
const J_BODY = JESUS_FRAMES.idle.map((row, y) => {
  const r = row.slice(0, 20);
  if (y === 16) return '..' + r.slice(2, 18) + '..';
  if (y >= 17 && y <= 24) return '...' + r.slice(3, 17) + '...';
  return r;
});
type JesusPose = 'hold' | 'up' | 'catch';
type JesusFace = 'open' | 'shut' | 'joy';
/**
 * His right arm (on the left of the picture) in each pose, in His body's columns: shoulder, elbow
 * and wrist, then the hand. His left arm is its mirror image.
 */
const J_ARMS: Record<JesusPose, { arm: [number, number][]; hand: [number, number] }> = {
  hold: { arm: [[1, 17], [0, 20], [-2, 18]], hand: [-3, 16] },
  up: { arm: [[1, 17], [-1, 13], [-3, 9]], hand: [-3, 7] },
  catch: { arm: [[1, 17], [-1, 16], [-3, 14]], hand: [-4, 12] },
};
const jMirror = (x: number) => 18 - x; // a limb point on the other side (a limb is 2 pixels wide)

function jesusGrid(pose: JesusPose, face: JesusFace): Grid {
  const g = grid(JX * 2 + 20, 30);
  const put = (r: string, x: number, s: string) => r.slice(0, x) + s + r.slice(x + s.length);
  const body = J_BODY.map((r, y) => {
    // eyes closed (a blink, or laughing), and His mouth open in a laugh
    if (face !== 'open' && y === 9) return put(put(r, 8, 's'), 11, 's');
    if (face !== 'open' && y === 10) return put(put(r, 8, 'p'), 11, 'p');
    if (face === 'joy' && y === 13) return put(r, 8, 'pPPp');
    return r;
  });
  stamp(g, body, J_PAL, JX, 0);
  const { arm, hand } = J_ARMS[pose];
  for (const side of [1, -1]) {
    const at = ([x, y]: [number, number]): [number, number] => [JX + (side === 1 ? x : jMirror(x)), y];
    limb(g, arm.map(at), J_PAL.w, J_PAL.g); // His sleeve
    const h = at(hand);
    limb(g, [h, h], J_PAL.s, J_PAL.S);
  }
  return g;
}
const JESUS = {
  hold: jesusGrid('hold', 'open'),
  blink: jesusGrid('hold', 'shut'),
  up: jesusGrid('up', 'joy'),
  catch: jesusGrid('catch', 'open'),
  caught: jesusGrid('catch', 'joy'),
};

/**
 * A candy cane, its stick 2 pixels wide, held at (x, y) a little below the middle, turned `ang`
 * from upright, its hook curling towards `dir` (1 right, -1 left). Red and white stripes along it.
 */
function cane(c: Pen, x: number, y: number, ang: number, dir: number) {
  const pts: [number, number, number][] = []; // x, y, how far along
  for (let k = 0; k <= 10; k += 0.5) pts.push([0, 3 - k, k]);
  const R = 2.3;
  for (let a = 0.15; a <= Math.PI * 1.15; a += 0.15) pts.push([dir * R * (1 - Math.cos(a)), -7 - R * Math.sin(a), 10 + a * R]);
  const cos = Math.cos(ang);
  const sin = Math.sin(ang);
  const at = pts.map(([px, py, d]) => [Math.round(x + px * cos - py * sin), Math.round(y + px * sin + py * cos), d] as const);
  const red = (d: number) => Math.floor(d / 1.5) % 2 === 0;
  for (const [X, Y] of at) box(c, X - 1, Y - 1, 4, 4, OUT);
  for (const [X, Y, d] of at) box(c, X, Y, 2, 2, red(d) ? '#b01e2a' : '#cfd2e6');
  for (const [X, Y, d] of at) dot(c, X, Y, red(d) ? '#f03c34' : '#ffffff');
}

/** A little four-pointed sparkle, `r` pixels from its middle to each point. */
function sparkle(c: Pen, x: number, y: number, r: number, col: string) {
  dot(c, x, y, '#ffffff');
  for (let k = 1; k <= r; k++) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) dot(c, x + dx * k, y + dy * k, k === r ? col : '#fff8d8');
}

function jesusCanes(c: Pen, t: number) {
  // a winter evening: the sky deep blue going to rose, the first stars out over a village in the snow
  sky(c, ['#121844', '#1a2054', '#262a66', '#3a3476', '#564284', '#7e568e', '#a86a8e'], 0, 25);
  stars(c, t, 46, 111, 15, '#7a84cc', '#ffffff');
  ridge(c, 22, 2.2, 0.055, 2.4, '#433f80', '#5e5a9c'); // far hills
  for (let i = 0; i < 10; i++) {
    const x = Math.round(rand(i, 112) * W);
    if (x > 36 && x < 92) continue; // the middle is His
    pine(c, x, 26, 8 + Math.round(rand(i, 113) * 5), '#1c2a4a', '#24385a', '#c8d4f0');
  }
  // little houses with warm windows, snow on their roofs
  for (const [x, w] of [
    [8, 9],
    [21, 7],
    [99, 8],
    [112, 10],
  ]) {
    const top = 20;
    box(c, x, top + 2, w, 6, '#2a2648');
    box(c, x + w - 2, top + 2, 2, 6, '#221e3c');
    for (let k = 0; k < Math.ceil(w / 2) + 1; k++) box(c, x - 1 + k, top + 2 - k, w + 2 - k * 2, 1, k === 0 ? '#c8d0ec' : '#eef2fc');
    const lit = 0.8 + 0.2 * Math.sin(t / 600 + x);
    faint(c, lit, () => {
      box(c, x + 2, top + 4, 2, 2, '#ffd27a');
      if (w > 8) box(c, x + w - 4, top + 4, 2, 2, '#ffb85a');
    });
  }
  // the snow
  box(c, 0, 26, W, H - 26, '#e4e8f6');
  for (let x = 0; x < W; x++) {
    dot(c, x, 26, '#f6f8ff');
    if (rand(x, 114) > 0.7) dot(c, x, 27 + Math.floor(rand(x, 115) * 5), '#c2c8e4');
  }
  snowfall(c, t * 0.6, 22, 116, [3, 6], '#9aa6d8'); // far snow, slower

  const T = LOOP_MS.jesus!;
  const u = ((t % T) + T) % T;
  const DIP = 1300; // He bobs down to get ready...
  const RELEASE = 1600; // ...and throws them
  const WAIT = 2500; // His hands come down to catch them
  const CATCH = 3500;
  const DOWN = 4400; // and He holds them as before
  const x0 = 48; // His grid on the cover
  const y0 = 1;

  // the light from His halo, on the snow too
  glow(c, x0 + JX + 9.5, y0 + 2, 12, '#fff0b0', 0.42 + 0.08 * Math.sin(t / 500));
  glow(c, x0 + JX + 9.5, 28, 18, '#ffe6a0', 0.22);
  faint(c, 0.3, () => box(c, x0 + JX + 1, y0 + 29, 18, 1, '#8e96c4')); // His shadow

  const pose: JesusPose = u < RELEASE ? 'hold' : u < WAIT ? 'up' : u < DOWN ? 'catch' : 'hold';
  const bob = u >= DIP && u < RELEASE ? 1 : 0;
  const blink = (u > 700 && u < 820) || (u > 5000 && u < 5120);
  const g =
    pose === 'up' ? JESUS.up : pose === 'catch' ? (u < 3000 || (u >= CATCH && u < 4100) ? JESUS.caught : JESUS.catch) : blink ? JESUS.blink : JESUS.hold;
  const grip = (p: JesusPose, side: number) => {
    const [hx, hy] = J_ARMS[p].hand;
    return [x0 + JX + (side === 1 ? hx : jMirror(hx)), y0 + bob + hy] as const;
  };
  const held = u < RELEASE || u >= CATCH;
  // canes in His hands are behind His fingers, so they go first
  if (held) for (const side of [1, -1]) cane(c, ...grip(pose, side), 0, -side);
  paint(c, g, x0, y0 + bob);

  // up they go, turning over and over, and down again into His hands
  if (!held) {
    const k = (u - RELEASE) / (CATCH - RELEASE);
    for (const side of [1, -1]) {
      const [sx, sy] = grip('up', side);
      const [ex, ey] = grip('catch', side);
      const at = (kk: number) => [lerp(sx, ex, kk) - side * Math.sin(kk * Math.PI) * 15, lerp(sy, ey, kk) - 4 * 11 * kk * (1 - kk)] as const;
      for (let j = 1; j <= 5; j++) {
        const [tx, ty] = at(Math.max(0, k - j * 0.035));
        faint(c, 0.6 - j * 0.1, () => dot(c, Math.round(tx + 1), Math.round(ty), j % 2 ? '#fff4c0' : '#ffffff'));
      }
      const [x, y] = at(k);
      cane(c, x, y, -side * k * Math.PI * 6, -side); // three turns: hook down at the top, so it stays in sight
    }
  }
  // sparkles as they leave His hands, and as He catches them
  for (const [when, p] of [
    [RELEASE, 'up'],
    [CATCH, 'catch'],
  ] as const) {
    const k = (u - when) / 420;
    if (k < 0 || k >= 1) continue;
    for (const side of [1, -1]) {
      const [hx, hy] = grip(p, side);
      for (let i = 0; i < 3; i++) {
        const a = -Math.PI / 2 + (i - 1) * 0.9 - side * 0.5;
        const d = 2 + k * 6;
        faint(c, 1 - k, () => sparkle(c, Math.round(hx + 1 + Math.cos(a) * d), Math.round(hy + Math.sin(a) * d), k < 0.5 ? 2 : 1, '#ffd84a'));
      }
    }
  }

  snowfall(c, t, 30, 117, [6, 11], '#ffffff'); // near snow, in front of everything
  snowfall(c, t, 6, 118, [9, 13], '#ffffff', 2);
}

// ---------- the four plain covers ----------

function gifts(c: Pen) {
  sky(c, ['#6fb0d6', '#8cc2e0', '#a8d2e8', '#c6e2f0', '#e2f0f8'], 0, 22);
  ridge(c, 21, 2, 0.06, 1, '#e6f0f8', '#ffffff');
  box(c, 0, 23, W, H - 23, '#f4f9fd');
  for (let x = 0; x < W; x++) if (rand(x, 11) > 0.65) dot(c, x, 24 + Math.floor(rand(x, 12) * 7), '#d4e4f0');
  pine(c, 12, 27, 16, '#1f5a3a', '#2f7a4a', '#ffffff');
  pine(c, 116, 27, 14, '#1f5a3a', '#2f7a4a', '#ffffff');
  pine(c, 24, 26, 10, '#1f5a3a', '#2f7a4a', '#ffffff');
  // a string of lights across the top
  for (let x = 0; x < W; x++) dot(c, x, 1 + Math.round(2.5 * Math.sin((Math.PI * (x % 32)) / 32)), '#2a4a30');
  const bulbs = ['#e8342e', '#f7c12e', '#3fb54a', '#3a7beb'];
  for (let k = 0; k < 16; k++) {
    const x = 4 + k * 8;
    const y = 2 + Math.round(2.5 * Math.sin((Math.PI * (x % 32)) / 32));
    box(c, x, y, 2, 2, bulbs[k % 4]);
    dot(c, x, y, '#ffffff');
  }
  // the pile of presents
  present(c, 52, 15, 16, 13, '#d63a3a', '#a42830', '#f7d14e', '#c49a2a');
  present(c, 67, 11, 12, 17, '#2f8a4a', '#1f6a36', '#f2f2f2', '#c8d0d8');
  present(c, 41, 20, 11, 8, '#3a7beb', '#2a58b0', '#f2f2f2', '#c8d0d8');
  present(c, 55, 8, 9, 7, '#9a5ad8', '#7038a8', '#f7d14e', '#c49a2a');
  present(c, 79, 20, 10, 8, '#f7c12e', '#c8921e', '#d63a3a', '#a42830');
  faint(c, 0.3, () => box(c, 38, 28, 54, 1, '#9fb8d0'));
  // snowflakes in the air
  for (let i = 0; i < 26; i++) {
    const x = Math.floor(rand(i, 13) * W);
    const y = 5 + Math.floor(rand(i, 14) * 18);
    dot(c, x, y, '#ffffff');
    if (rand(i, 15) > 0.8) {
      dot(c, x - 1, y, '#ffffff');
      dot(c, x + 1, y, '#ffffff');
      dot(c, x, y - 1, '#ffffff');
      dot(c, x, y + 1, '#ffffff');
    }
  }
}

function snowman(c: Pen) {
  sky(c, ['#3b2a5c', '#5a3576', '#8a4680', '#c25c7e', '#ec8c7a', '#f8bc8a'], 0, 24);
  ball(c, 22, 6, 3, '#fff6e0', '#fff0d0', '#f0d8b0', '#f0d8b0'); // the moon rising at dusk
  for (let i = 0; i < 12; i++) faint(c, 0.7, () => dot(c, Math.floor(rand(i, 21) * W), Math.floor(rand(i, 22) * 9), '#ffe8f0'));
  ridge(c, 21, 2.5, 0.05, 0.7, '#6a4c86', '#8a6aa6');
  for (let i = 0; i < 8; i++) {
    const x = 70 + Math.round(rand(i, 23) * 58);
    pine(c, x, 26, 9 + Math.round(rand(i, 24) * 6), '#2a2248', '#3a3060', '#e4d8f2');
  }
  box(c, 0, 25, W, H - 25, '#ece4f4');
  for (let x = 0; x < W; x++) {
    dot(c, x, 25, '#ffffff');
    if (rand(x, 25) > 0.7) dot(c, x, 26 + Math.floor(rand(x, 26) * 5), '#cbbadf');
  }
  // footprints leading to him
  for (let k = 0; k < 7; k++) dot(c, 54 + k * 6, 29 + (k % 2), '#b8a6d2');
  const cx = 42;
  ball(c, cx, 24, 5.4, '#ffffff', '#f2eef8', '#cdbfe0', '#5a4a72');
  ball(c, cx, 16, 4.2, '#ffffff', '#f2eef8', '#cdbfe0', '#5a4a72');
  ball(c, cx, 9.5, 3.4, '#ffffff', '#f2eef8', '#cdbfe0', '#5a4a72');
  dot(c, cx - 2, 9, OUT);
  dot(c, cx + 1, 9, OUT);
  box(c, cx, 10, 2, 1, '#f08a24');
  for (const y of [15, 18, 22]) dot(c, cx, y, OUT);
  box(c, cx - 3, 12, 7, 2, '#3a7beb');
  box(c, cx + 2, 13, 2, 3, '#3a7beb');
  box(c, cx - 3, 5, 7, 2, '#e8342e'); // a woolly hat
  box(c, cx - 2, 4, 5, 1, '#e8342e');
  dot(c, cx, 3, '#ffffff');
  box(c, cx - 3, 6, 7, 1, '#ffffff');
  line(c, cx - 4, 16, cx - 9, 13, '#5a3a22');
  line(c, cx + 4, 16, cx + 9, 13, '#5a3a22');
}

function tree(c: Pen) {
  sky(c, ['#0a1430', '#101c40', '#172654', '#203266', '#2a3e74'], 0, 24);
  for (let i = 0; i < 40; i++) faint(c, 0.4 + rand(i, 31) * 0.6, () => dot(c, Math.floor(rand(i, 32) * W), Math.floor(rand(i, 33) * 20), '#dfe6ff'));
  for (let i = 0; i < 12; i++) pine(c, Math.round(rand(i, 34) * W), 26, 7 + Math.round(rand(i, 35) * 5), '#0e1c36', '#14284a', '#8fa4c8');
  box(c, 0, 25, W, H - 25, '#dde7f4');
  for (let x = 0; x < W; x++) {
    dot(c, x, 25, '#f4f8ff');
    if (rand(x, 36) > 0.7) dot(c, x, 26 + Math.floor(rand(x, 37) * 5), '#a9bbd6');
  }
  const cx = 64;
  // warm light round it, on the snow too
  glow(c, cx, 18, 22, '#ffd27a', 0.4);
  // the tree, three tiers
  const tiers: [number, number, number][] = [
    [4, 11, 6],
    [9, 18, 9],
    [15, 26, 13],
  ];
  for (const [top, bottom, half] of tiers)
    for (let y = top; y <= bottom; y++) {
      const w = Math.round(((y - top + 1) / (bottom - top + 1)) * half);
      box(c, cx - w - 1, y, w * 2 + 2, 1, '#0e2a1a');
      box(c, cx - w, y, w * 2, 1, '#2f8a4a');
      box(c, cx - w, y, Math.max(1, Math.floor(w * 0.6)), 1, '#4aa85a');
      box(c, cx + Math.ceil(w * 0.4), y, Math.max(1, Math.floor(w * 0.6)), 1, '#1f6a3a');
    }
  box(c, cx - 2, 27, 4, 2, '#5a3a22');
  // tinsel, and the baubles
  for (let k = 0; k < 14; k++) {
    const y = 8 + k * 1.3;
    dot(c, Math.round(cx - 8 + k * 1.2), Math.round(y), '#f7d14e');
  }
  const baubles: [number, number, string][] = [
    [-3, 9, '#e8342e'],
    [3, 11, '#3a7beb'],
    [-6, 15, '#f7c12e'],
    [2, 16, '#e8342e'],
    [6, 18, '#9a5ad8'],
    [-9, 22, '#3a7beb'],
    [-2, 21, '#f7c12e'],
    [8, 23, '#e8342e'],
    [-5, 25, '#3fb5f0'],
    [4, 25, '#f7c12e'],
  ];
  for (const [x, y, col] of baubles) {
    box(c, cx + x, y, 2, 2, col);
    dot(c, cx + x, y, '#ffffff');
  }
  // the star on top, glowing
  glow(c, cx + 0.5, 2.5, 7, '#fff0a0', 0.8);
  for (const [x, y] of [
    [0, 0],
    [0, 1],
    [0, 2],
    [0, 3],
    [-1, 2],
    [1, 2],
    [-2, 2],
    [2, 2],
    [-1, 3],
    [1, 3],
    [-1, 4],
    [1, 4],
  ])
    dot(c, cx + x, y, '#ffd84a');
  dot(c, cx, 2, '#ffffff');
  // presents underneath
  present(c, cx - 14, 24, 7, 6, '#d63a3a', '#a42830', '#f7d14e', '#c49a2a');
  present(c, cx + 7, 25, 8, 5, '#3a7beb', '#2a58b0', '#f2f2f2', '#c8d0d8');
}

// a ginger tabby sitting up, a present held in both front paws, its tail curled up behind it
const CAT = [
  '.....o..............o.....',
  '....oYo............ozo....',
  '...oYkyo..........oykzo...',
  '...oYkkyooooooooooykkzo...',
  '..oYYkkyyyZyZZyZyyykkzzo..',
  '.oYYyyyyyyZyZZyZyyyyyzzzo.',
  '.oYyyyyyyyyyZZyyyyyyyyzzo.',
  '.oYyyyyoooyyyyyyoooyyzzzo.',
  '.oYyyyyxegyyyyyyxegyyzzzo.',
  '.oYyyyyeegyyyyyyeegyyzzzo.',
  '.oZZyyygGGyyyyyygGGyyzZZo.',
  '.oyyyyyyywwwnnwwwyyyyzzzo.',
  '.oyyyyyywwwwmmwwwwyyyzzzo.',
  '..oyyyyywwwmwwmwwwyyzzzo..',
  '...ooyyywwwwwwwwwwyzzoo...',
  '..oYyyywwwwwwwwwwwwyyyzo..',
  '.oYyyyywwwwwwwwwwwwyyyzzo.',
  '.oYyyyyyyyyyyyyyyyyyyyzzo.',
  '.oYZZyyyyyyyyyyyyyyyyZZzo.',
  '.oYyyyyyyyyyyyyyyyyyyyzzo.',
  '.oYyZZyyyyyyyyyyyyyyZZyzo.',
  '.oYyyyyyyyyyyyyyyyyyyyzzo.',
  '.oYZZyyyyyyyyyyyyyyyyZZzo.',
  '.oyyyyyyyyyyyyyyyyyyyyzzo.',
  '.owwwoyyyyyyyyyyyyyyowwwo.',
  '..ooo.oooooooooooooo.ooo..',
];
const CAT_GIFT = [
  '..ooo....ooo..',
  '.obcbo..obcbo.',
  '.obbBboobBbbo.',
  'oooooobBoooooo',
  'oqqqqqbBqqqqRo',
  'oqrrrrbBrrrrRo',
  'obbbbbbBbbbbBo',
  'oBBBBBBBBBBBBo',
  'orrrrrbBrrrrRo',
  'oRRRRRbBRRRRRo',
  'oooooooooooooo',
];
const CAT_PAW = [
  '.oooo.',
  'owwwwo',
  'owWwWo',
  '.oooo.',
];
const CAT_PAL: Pal = {
  o: OUT,
  Y: '#ffc870', // ginger fur, light → dark
  y: '#f0a040',
  z: '#cc7428',
  Z: '#a2521c', // its stripes
  k: '#f4a2aa', // inside the ears
  w: '#fff4e6', // white chest, muzzle and paws
  W: '#e2ccb6',
  x: '#ffffff', // eyes: a glint, the pupil, green
  e: '#1a1424',
  g: '#8ad85a',
  G: '#4a9a3a',
  n: '#ff8ea0', // nose
  m: '#7a3a3a', // mouth
  q: '#ff7466', // the present: red, light → dark
  r: '#e0403a',
  R: '#a82a30',
  b: '#ffd84e', // its gold ribbon
  B: '#c8962a',
  c: '#fff4b0',
};

function catGrid(): Grid {
  const g = grid(30, 26);
  // the tail first, so the body sits in front of where it starts
  limb(g, [
    [22, 22],
    [26, 20],
    [27, 16],
    [26, 12],
  ], CAT_PAL.y, CAT_PAL.z);
  for (const [x, y] of [
    [26, 12],
    [27, 12],
    [26, 13],
    [27, 13],
  ])
    gset(g, x, y, CAT_PAL.Z); // its tip, darker
  stamp(g, CAT, CAT_PAL, 0, 0);
  stamp(g, CAT_GIFT, CAT_PAL, 6, 14);
  stamp(g, CAT_PAW, CAT_PAL, 4, 16);
  stamp(g, CAT_PAW.map((r) => [...r].reverse().join('')), CAT_PAL, 16, 16);
  return g;
}
const CAT_SITTING = catGrid();

function cat(c: Pen) {
  // a warm room: red wallpaper with gold diamonds, a wooden floor
  box(c, 0, 0, W, 24, '#7a2632');
  for (let y = 0; y < 24; y++) for (let x = (y % 6 < 3 ? 0 : 3) + (y % 3); x < W; x += 6) if (y % 3 === 1) dot(c, x, y, '#8c3440');
  for (let y = 2; y < 24; y += 6) for (let x = 3; x < W; x += 6) dot(c, x + (y % 12 < 6 ? 0 : 3), y, '#c88a3a');
  box(c, 0, 24, W, H - 24, '#6a4024');
  for (let x = 0; x < W; x += 9) box(c, x, 24, 1, H - 24, '#4a2a16');
  box(c, 0, 24, W, 1, '#8a5a34');
  // a window onto the snowy night
  box(c, 8, 3, 28, 19, '#f2e6c8');
  box(c, 10, 5, 24, 15, '#16244e');
  for (let i = 0; i < 18; i++) dot(c, 10 + Math.floor(rand(i, 41) * 24), 5 + Math.floor(rand(i, 42) * 13), '#ffffff');
  box(c, 10, 17, 24, 3, '#e6eef8');
  box(c, 21, 5, 2, 15, '#f2e6c8');
  box(c, 10, 11, 24, 1, '#f2e6c8');
  box(c, 7, 21, 30, 2, '#d8c8a0');
  // a garland along the top of the wall, with berries
  for (let x = 0; x < W; x++) {
    const y = 1 + Math.round(1.5 * Math.sin((Math.PI * (x % 24)) / 24));
    dot(c, x, y, '#2f7a4a');
    dot(c, x, y + 1, '#1f5a3a');
    if (x % 6 === 0) dot(c, x, y + 2, '#e8342e');
  }
  // the fireplace, the fire burning, a stocking on the mantel
  box(c, 92, 6, 32, 2, '#5a3a2a');
  box(c, 94, 8, 28, 16, '#8a7a6e');
  for (let y = 8; y < 24; y += 3) for (let x = 94 + (y % 2 ? 0 : 3); x < 122; x += 6) box(c, x, y, 5, 2, '#9a8a7c');
  box(c, 100, 13, 16, 11, '#1a0e0e');
  faint(c, 0.35, () => box(c, 96, 11, 24, 14, '#ff9a3a'));
  for (const [x, h, col] of [
    [103, 6, '#ff5a2a'],
    [106, 8, '#ffb03a'],
    [109, 7, '#ff7a2a'],
    [112, 5, '#ffd84a'],
  ] as const)
    box(c, x, 23 - h, 2, h, col);
  box(c, 102, 22, 12, 2, '#5a3422');
  box(c, 96, 8, 4, 6, '#e8342e');
  box(c, 96, 8, 4, 1, '#ffffff');
  box(c, 94, 12, 3, 2, '#e8342e');
  // the firelight on the floor
  glow(c, 108, 27, 16, '#ff9a3a', 0.25);
  // the cushion, and the cat sitting on it with its present
  box(c, 47, 26, 34, 4, OUT);
  box(c, 48, 26, 32, 3, '#c02c34');
  box(c, 48, 26, 32, 1, '#e84a52');
  dot(c, 47, 30, '#f7c12e');
  dot(c, 80, 30, '#f7c12e');
  const x0 = 50;
  const y0 = 2;
  paint(c, CAT_SITTING, x0, y0);
  // its whiskers
  faint(c, 0.85, () => {
    line(c, x0 + 2, y0 + 11, x0 - 3, y0 + 10, '#fff4e6');
    line(c, x0 + 2, y0 + 12, x0 - 3, y0 + 13, '#fff4e6');
    line(c, x0 + 23, y0 + 11, x0 + 28, y0 + 10, '#fff4e6');
    line(c, x0 + 23, y0 + 12, x0 + 28, y0 + 13, '#fff4e6');
  });
}

// ---------- the northern lights ----------

// A ribbon of light hung across the sky, folded like a curtain: where it doubles back on itself it
// shows brighter. From its hem up: white-green, green, teal, blue, violet.
const AURORA: [string, number, number][] = [
  // colour, how strong, how far up the curtain it starts (0…1)
  ['#b8ffce', 0.9, 0],
  ['#7affa6', 0.95, 0.07],
  ['#35f58c', 0.8, 0.2],
  ['#1cd2a0', 0.6, 0.38],
  ['#2f92e6', 0.46, 0.55],
  ['#7c58f2', 0.4, 0.7],
  ['#d652d6', 0.24, 0.86],
];

interface Curtain {
  /** its hem, from the left edge to the right one */
  y: [number, number];
  tall: number;
  fold: number;
  alpha: number;
  phase: number;
}
const CURTAINS: Curtain[] = [
  { y: [8, 5], tall: 8, fold: 4, alpha: 0.36, phase: 2.6 }, // far off, faint
  { y: [12, 16], tall: 15, fold: 8, alpha: 0.66, phase: 0 },
  { y: [18, 9], tall: 15, fold: 11, alpha: 0.78, phase: 4.2 },
];
/** The mountains across the lake: where each peak is, how high, and how steep. */
const PEAKS: [number, number, number][] = [
  [10, 18, 0.5],
  [31, 14, 0.62],
  [45, 18, 0.5],
  [62, 16, 0.55],
  [80, 13, 0.6],
  [93, 17, 0.5],
  [113, 15, 0.55],
];

function northernLights(c: Pen, t: number) {
  sky(c, ['#030716', '#050c22', '#071430', '#0a1e3e', '#0e2a4a', '#143854'], 0, 24);
  stars(c, t, 64, 121, 20, '#6f86c8', '#ffffff');

  // everything in the lights turns a whole number of times each loop, so it starts over unseen
  const turn = ((t % LOOP_MS.aurora!) / LOOP_MS.aurora!) * Math.PI * 2;
  const lit = new Float32Array(W); // how much light falls on the land under each column
  for (const { y, tall, fold, alpha, phase } of CURTAINS) {
    const N = 150;
    const laid = new Float32Array(W); // how much of this curtain is already there, so a fold glows but doesn't glare
    const across = (u: number) => lerp(-12, W + 12, u) + fold * Math.sin(u * 13 + phase + turn) + fold * 0.35 * Math.sin(u * 27 - phase - turn * 2);
    for (let s = 0; s < N; s++) {
      const u = s / N;
      const x0 = across(u);
      const x1 = across((s + 1) / N);
      const x = Math.round(Math.min(x0, x1));
      const w = Math.max(1, Math.round(Math.max(x0, x1)) - x);
      if (x + w <= 0 || x >= W) continue;
      const hem = lerp(y[0], y[1], u) + 2.4 * Math.sin(u * 7.5 + phase * 1.3 - turn) + 1.1 * Math.sin(u * 15 + turn * 2);
      // a brightness that travels along it, and soft rays that shimmer
      const swell = 0.5 + 0.5 * Math.sin(u * 8 - turn * 2 + phase);
      const ray = 0.76 + 0.24 * Math.sin(s * 0.8 + 2 * Math.sin(turn * 3 + u * 9));
      const a = (alpha * ray * (0.3 + 0.7 * swell)) / Math.sqrt(w) / (1 + laid[Math.max(0, Math.min(W - 1, x))] * 1.1);
      const h = tall * (0.6 + 0.4 * swell) * (0.75 + 0.25 * ray);
      for (let i = Math.max(0, x); i < Math.min(W, x + w); i++) {
        lit[i] += a;
        laid[i] += a;
      }
      for (let k = 0; k < AURORA.length; k++) {
        const [col, strong, from] = AURORA[k];
        const bottom = Math.round(hem - from * h);
        const top = Math.round(hem - (AURORA[k + 1]?.[2] ?? 1) * h);
        if (bottom <= top || bottom <= 0) continue;
        c.globalAlpha = a * strong;
        box(c, x, top, w, bottom - top, col);
      }
    }
  }
  c.globalAlpha = 1;
  // the light on the land, softened sideways
  const light = (x: number) => {
    let sum = 0;
    for (let k = -2; k <= 2; k++) sum += lit[Math.max(0, Math.min(W - 1, x + k))];
    return Math.min(1, sum / 5);
  };

  // snowy mountains across the lake, their left sides lit, green where the lights fall on them
  for (let x = 0; x < W; x++) {
    let y = 22;
    let peak = PEAKS[0];
    for (const p of PEAKS) {
      const at = p[1] + Math.abs(x - p[0]) * p[2];
      if (at < y) {
        y = at;
        peak = p;
      }
    }
    const top = Math.round(y);
    const sunny = x <= peak[0];
    box(c, x, top, 1, 24 - top, sunny ? '#1c2f5a' : '#122046');
    const snow = Math.round(peak[1] + 3.2 + rand(x, 122) * 2) - top; // down to a ragged snow line
    if (snow > 0) box(c, x, top, 1, snow, sunny ? '#c4d6f4' : '#7088bc');
    faint(c, light(x) * (snow > 0 ? 0.5 : 0.22), () => box(c, x, top, 1, Math.max(1, snow), '#5cf5a4'));
  }
  // the frozen lake: the lights again, upside down and rippling
  box(c, 0, 24, W, H - 24, '#0a1c38');
  box(c, 0, 24, W, 1, '#2c4670');
  for (let y = 25; y < H; y++) {
    const far = (y - 25) / (H - 25);
    for (let x = 0; x < W; x++) {
      const from = Math.round(x + (1 + far * 2) * Math.sin(y * 2.1 + turn * 4));
      const l = light(Math.max(0, Math.min(W - 1, from)));
      c.globalAlpha = Math.min(0.8, l * l * 1.05) * (0.95 - far * 0.45);
      dot(c, x, y, far < 0.35 ? '#4af0a0' : far < 0.7 ? '#28b4a4' : '#5a5cd0');
    }
  }
  c.globalAlpha = 1;
  for (let i = 0; i < 16; i++) {
    // glints along the ice
    const tw = Math.sin(turn * 3 + i * 1.9);
    if (tw > 0.2) faint(c, tw * 0.6, () => box(c, Math.floor(rand(i, 123) * W), 26 + Math.floor(rand(i, 124) * 5), 2 + (i % 2), 1, '#c8ffe4'));
  }

  // the near shore: snow on both sides, pines, and a cabin with a warm window
  for (let x = 0; x < W; x++) {
    const bank = Math.max(0, 5.4 - x * 0.13) + Math.max(0, 6 - (W - 1 - x) * 0.125);
    if (bank < 0.5) continue;
    const y = Math.round(H - bank);
    box(c, x, y, 1, H - y, '#b4c6e4');
    dot(c, x, y, '#e8f2ff');
    faint(c, light(x) * 0.6, () => box(c, x, y, 1, 2, '#9af5c4'));
    if (rand(x, 125) > 0.7) dot(c, x, Math.min(H - 1, y + 2), '#8ea4cc');
  }
  for (const [x, base, h] of [
    [4, 30, 15],
    [13, 30, 11],
    [21, 31, 8],
    [124, 29, 16],
    [116, 29, 9],
  ])
    pine(c, x, base, h, '#081826', '#12303a', '#a8dcd0');
  const cx = 100;
  const top = 22;
  box(c, cx - 1, top + 2, 11, 7, OUT);
  box(c, cx, top + 3, 9, 5, '#5a3826');
  box(c, cx, top + 5, 9, 1, '#44281a');
  box(c, cx, top + 7, 9, 1, '#44281a');
  for (let k = 0; k < 5; k++) box(c, cx - 2 + k, top + 2 - k, 13 - k * 2, 1, k === 0 ? '#a8bce0' : '#eaf4ff');
  box(c, cx + 7, top - 3, 2, 3, '#5a4650'); // its chimney, smoking
  box(c, cx + 7, top - 3, 2, 1, '#eaf4ff');
  for (let k = 0; k < 4; k++) {
    const up = (k + ((t / 900) % 1)) / 4;
    faint(c, 0.42 * (1 - up), () => box(c, Math.round(cx + 7 + up * 5 + Math.sin(t / 700 + k * 2)), Math.round(top - 4 - up * 8), 2, 1, '#c4d0e8'));
  }
  glow(c, cx + 3, top + 5.5, 6, '#ffb85a', 0.5 + 0.08 * Math.sin(t / 420));
  box(c, cx + 2, top + 4, 2, 2, '#ffe08a');
  box(c, cx + 6, top + 4, 2, 4, '#2a1812');
}

// ---------- the Holy Bible ----------

// It lies in the snowy grass on a winter evening. The picture moves in until it looks straight down
// on it, it opens, and all its pages turn, faster and faster, light shining out of them.
const BW = 24; // the cover, front on
const BH = 29;
const PW = 22; // a page's width
const GOLD = '#f2c14e';
const GOLD_LIGHT = '#fff0b0';
const LEATHER = '#7c1a2a';
const LEATHER_LIGHT = '#a42e3c';
const LEATHER_DARK = '#4c0e1c';

/** The front cover at full size: plain burgundy leather with a gold cross. */
const BIBLE_COVER = (() => {
  const g = grid(BW, BH);
  for (let y = 0; y < BH; y++)
    for (let x = 0; x < BW; x++) {
      const edge = x === 0 || x === BW - 1 || y === 0 || y === BH - 1;
      g[y][x] = edge ? OUT : x === 1 ? LEATHER_DARK : y === 1 ? LEATHER_LIGHT : x === BW - 2 || y === BH - 2 ? LEATHER_DARK : LEATHER;
    }
  for (let y = 7; y < 22; y++) {
    g[y][11] = GOLD_LIGHT;
    g[y][12] = GOLD;
  }
  for (let x = 8; x < 16; x++) {
    g[11][x] = GOLD_LIGHT;
    g[12][x] = GOLD;
  }
  return g;
})();

/**
 * The same cover seen from further off, `s` times its size, lying on the ground: `tilt` is how much
 * of it is seen (1 from straight above; less from lower down, where its pages' edge shows too).
 */
function smallBible(c: Pen, cx: number, bottom: number, s: number, tilt: number) {
  const w = Math.round(BW * s);
  const h = Math.round(BH * s * tilt);
  const x = Math.round(cx - w / 2);
  const thick = Math.round((1 - tilt) * 6);
  const y = Math.round(bottom - h - thick);
  box(c, x, y, w, h + thick, OUT);
  if (thick) box(c, x + 1, y + h - 1, w - 2, thick, '#ecdcb0');
  box(c, x + 1, y + 1, w - 2, h - 2, LEATHER_DARK);
  box(c, x + 2, y + 1, w - 4, h - 3, LEATHER);
  box(c, x + 2, y + 1, w - 3, 1, LEATHER_LIGHT);
  const bar = s > 0.6 ? 2 : 1;
  const tall = Math.round(15 * s * tilt);
  const arm = Math.max(1, Math.round(3 * s));
  const mx = x + Math.round((w - bar) / 2);
  const my = y + Math.round((h - tall) / 2);
  const ay = my + Math.round(4 * s * tilt);
  box(c, mx, my, bar, tall, GOLD);
  box(c, mx, my, 1, tall, GOLD_LIGHT);
  box(c, mx - arm, ay, bar + arm * 2, bar, GOLD);
  box(c, mx - arm, ay, bar + arm * 2, 1, GOLD_LIGHT);
}

/** How far the page's surface drops at `d` from the fold (0…PW): into the fold, and at its outer edge. */
const dip = (d: number) => (d < 1 ? 2 : d < 3 ? 1 : d > PW - 3 ? 1 : 0);

/** The ink on a page: lines of words in two columns, a verse's first letter in red here and there. */
function ink(page: number, d: number, row: number, h: number): string | null {
  if (row < 2 || row > h - 3 || row % 2 === 0 || d < 3 || d > PW - 3 || d === 11) return null;
  const k = page * 977 + row * 31 + (d > 11 ? 500 : 0);
  if (rand(k, 131) > 0.8 && d % 11 > 6) return null; // a verse ends
  if (rand(k * 3 + d, 132) < 0.2) return null; // between words
  return (d === 3 || d === 12) && rand(k, 133) > 0.6 ? '#c43a34' : '#a48e6c';
}

/** A page lying open, `h` tall: `side` 1 on the right of the fold at `sx`, -1 on the left. `title` is the first one. */
function openPage(c: Pen, sx: number, top: number, h: number, side: 1 | -1, page: number, title = false) {
  for (let d = 0; d < PW; d++) {
    const x = side === 1 ? sx + d : sx - 1 - d;
    const y = top + dip(d);
    box(c, x, y, 1, h, d === 0 ? '#b89c6a' : d < 3 ? '#dcc898' : d === PW - 1 ? '#e6d4a8' : '#fbf2da');
    for (let row = 0; row < h; row++) {
      let col = title ? null : ink(page, d, row, h);
      if (title) {
        // the first page: a little cross between two rules
        if ((row === 3 || row === h - 4) && d > 5 && d < 17) col = '#c8a050';
        else if ((d === 11 && row > 5 && row < h - 6) || (row === 8 && d > 8 && d < 14)) col = '#b03038';
      }
      if (col) dot(c, x, y + row, col);
    }
  }
}

/**
 * A leaf standing up out of the fold at `sx`, turned `ang` (0 flat on the right, π flat on the
 * left), its free edge trailing behind as it goes. `at` paints a column of it: how far out it is
 * (0…1), where it is, and how flat it lies there (1 flat, 0 upright).
 */
function leaf(sx: number, top: number, w: number, ang: number, bend: number, at: (f: number, x: number, y: number, flat: number) => void) {
  let px = 0;
  let pz = 0;
  for (let k = 0; k < w; k++) {
    const f = (k + 0.5) / w;
    const a = ang - bend * Math.sin(ang) * (f - 0.2);
    const nx = px + Math.cos(a);
    const nz = pz + Math.sin(a);
    const lo = Math.round(sx + Math.min(px, nx));
    const hi = Math.max(lo + 1, Math.round(sx + Math.max(px, nx)));
    const up = Math.round((nz / w) * 8); // what stands up looks higher
    for (let x = lo; x < hi; x++) at(f, x, top - up, Math.abs(Math.cos(a)));
    px = nx;
    pz = nz;
  }
}

/** A tuft of grass standing out of the snow, `s` times its size, swaying, frost on its tips. */
function tuft(c: Pen, x: number, y: number, s: number, t: number, i: number) {
  if (x < -4 * s || x > W + 4 * s || y > H + 4 * s) return;
  const blades = 4 + Math.floor(rand(i, 141) * 3);
  // the snow heaped round its foot
  const foot = Math.round(2.2 * s);
  faint(c, 0.55, () => box(c, Math.round(x) - foot, Math.round(y), foot * 2 + 1, Math.max(1, Math.round(0.6 * s)), '#7d92c8'));
  for (let k = 0; k < blades; k++) {
    const out = (k / (blades - 1) - 0.5) * 2; // -1 the leftmost blade, 1 the rightmost
    const tall = s * (2.2 + rand(i * 9 + k, 142) * 1.8) * (1 - Math.abs(out) * 0.3);
    const tx = x + out * s * 2 + Math.sin(t / 800 + x * 0.06 + k * 0.5) * 0.45 * s;
    const col = ['#2f5a44', '#477950', '#6a9a5c'][Math.floor(rand(i * 9 + k, 143) * 3)];
    line(c, x + out * s * 0.8, y, tx, y - tall, col);
    dot(c, Math.round(tx), Math.round(y - tall), rand(i * 9 + k, 144) > 0.4 ? '#ffffff' : '#a8cc94');
  }
}

/** Where the grass grows round the Bible: across and down from it, and how big each tuft is. */
const GRASS = Array.from({ length: 120 }, (_, i) => ({
  i,
  x: (rand(i, 145) - 0.5) * (i % 2 ? 136 : 60), // thicker near it
  y: -13 + Math.pow(rand(i, 146), 0.8) * 24,
  s: 0.75 + rand(i, 147) * 0.5,
}))
  .filter(({ x, y }) => (Math.abs(x) > 12 || y > 1.5 || y < -13) && (y <= 1.5 || Math.abs(x) > 26 || rand(Math.round(x * 50), 138) > 0.45)) // none under the Bible, and not too many in front of it
  .sort((a, b) => a.y - b.y);

/** The snowy ground, from `top` down, `z` times as near, the Bible's foot at (cx, base). */
function snowyGround(c: Pen, t: number, cx: number, base: number, top: number, z: number) {
  box(c, 0, Math.max(0, top), W, H - Math.max(0, top), '#ccd7f0');
  if (top >= 0) box(c, 0, top, W, 1, '#f2f6ff');
  // soft mounds, white on top and blue underneath, and specks of light and shade between them
  for (let i = 0; i < 34; i++) {
    const w = Math.round((4 + rand(i, 150) * 5) * z);
    const h = Math.max(2, Math.round((0.9 + rand(i, 152) * 0.7) * z));
    const x = Math.round(cx + (rand(i, 148) - 0.5) * 150 * z - w / 2);
    const y = Math.round(base + (-14 + rand(i, 149) * 22) * z);
    if (y <= top + 1 || y >= H || x > W || x + w < 0) continue;
    for (let k = 0; k < h; k++) {
      const inset = Math.round((w / 2) * (1 - Math.sqrt(1 - Math.pow(1 - (k + 0.5) / h, 2))));
      box(c, x + inset, y + k, w - inset * 2, 1, k < h / 2 ? '#f4f8ff' : '#e2eafa');
    }
    box(c, x + 1, y + h, w - 1, 1, '#a9b9e0');
  }
  for (let i = 0; i < 150; i++) {
    const x = Math.round(cx + (rand(i, 153) - 0.5) * 150 * z);
    const y = Math.round(base + (-15 + rand(i, 154) * 23) * z);
    if (y > top && y < H && x >= 0 && x < W) dot(c, x, y, i % 3 ? '#b2c1e4' : '#ffffff');
  }
  for (const g of GRASS) {
    const y = base + g.y * z;
    if (g.y <= 1.5 && y > top) tuft(c, cx + g.x * z, y, g.s * lerp(0.75, 1, (g.y + 13) / 15) * z, t, g.i);
  }
}

function holyBible(c: Pen, t: number) {
  const T = LOOP_MS.bible!;
  const u = ((t % T) + T) % T;
  const ZOOM = 600; // the picture starts moving in on it...
  const NEAR = 1900; // ...and is there
  const OPEN = 2350; // the cover opens
  const TURN = 2950; // the pages start turning
  const PAGES = 34;
  const FLIP = 430; // how long one page takes
  const SPREAD = 2700; // from the first page's start to the last one's
  const DONE = TURN + SPREAD + FLIP;
  const near = ease(Math.max(0, Math.min(1, (u - ZOOM) / (NEAR - ZOOM))));
  const s = lerp(0.42, 1, near);
  const base = lerp(25, 31, near); // where its foot is
  const cx = 64;

  const z = lerp(1, 2.3, near);

  // the evening sky and a line of pines, far off; they go out of sight as the picture moves in
  const far = Math.round(lerp(9, -16, near));
  if (far > 0) {
    sky(c, ['#2a3670', '#4e5294', '#8a6ea6', '#d498a4'], 0, far);
    for (let i = 0; i < 30; i++) {
      const x = Math.round(cx + (rand(i, 139) - 0.5) * 140 * lerp(1, 1.5, near));
      const tall = 3 + Math.round(rand(i, 140) * 3);
      for (let k = 0; k < tall; k++) box(c, x - (k >> 1), far - tall + k, (k >> 1) * 2 + 1, 1, i % 2 ? '#2c3a68' : '#3a4a7c');
    }
  }
  snowyGround(c, t, cx, base, far, z);
  // its shadow on the snow
  if (u < OPEN) faint(c, 0.45, () => box(c, Math.round(cx - BW * s * 0.5) + 1, Math.round(base - BH * s * 0.5), Math.round(BW * s) + Math.round(s), Math.round(BH * s * 0.5) + 1, '#3a4c88'));

  const open = Math.max(0, Math.min(1, (u - OPEN) / (TURN - OPEN)));
  if (u < NEAR) smallBible(c, cx, base, s, lerp(0.66, 1, near));
  else if (open === 0) paint(c, BIBLE_COVER, cx - BW / 2, 2);
  // a glint of light passing over the cover
  const glint = (u - (NEAR - 100)) / 480;
  if (glint > 0 && glint < 1 && open === 0)
    for (let y = 3; y < 2 + BH - 1; y++) {
      const x = Math.round(lerp(-8, BW + 12, glint) - (y - 3) * 0.4);
      for (let k = 0; k < 4; k++) if (x + k > 0 && x + k < BW - 1) faint(c, k === 1 || k === 2 ? 0.75 : 0.35, () => dot(c, cx - BW / 2 + x + k, y, '#fff8dc'));
    }

  if (open > 0) {
    // the fold moves to the middle as it opens
    const sx = Math.round(cx - (BW / 2 - 1) * (1 - ease(open)));
    // when each page starts to turn: slowly at first, then very fast, then slowly again
    const turned = (i: number) => (u - TURN - SPREAD * (i / (PAGES - 1) + 0.1 * Math.sin((i / (PAGES - 1)) * Math.PI * 2))) / FLIP;
    let begun = 0;
    let landed = 0;
    for (let i = 0; i < PAGES; i++) {
      if (turned(i) > 0) begun++;
      if (turned(i) >= 1) landed++;
    }
    const through = landed / PAGES;
    const busy = Math.min(1, (begun - landed) / 6); // how many pages are in the air
    const end = Math.max(0, Math.min(1, (u - DONE) / 400));
    const shine = open * (0.35 + 0.3 * busy + 0.3 * end);

    // light shining out from behind the pages, in slow rays
    for (let y = 0; y < H; y += 2)
      for (let x = 0; x < W; x += 2) {
        const dx = x + 1 - sx;
        const dy = (y + 1 - 18) * 1.7;
        const d = Math.hypot(dx, dy) / 58;
        if (d >= 1) continue;
        const ray = 0.72 + 0.28 * Math.cos(Math.atan2(dy, dx) * 14 + t / 700);
        c.globalAlpha = Math.min(1, shine * ray * (1 - d) * 1.7);
        box(c, x, y, 2, 2, '#ffc23e');
      }
    c.globalAlpha = 1;

    // the cover's boards (it leans back as it opens, so it looks less tall)
    const flat = open >= 1;
    const by = Math.round(lerp(2, 6, ease(open)));
    const bh = 31 - by;
    const top = by + 2;
    const ph = bh - 4;
    faint(c, 0.4, () => box(c, sx, by + 6, BW + 1, bh - 5, '#3a4c88')); // its shadow on the snow
    box(c, sx, by, BW - 1, bh, OUT);
    box(c, sx, by + 1, BW - 2, bh - 2, LEATHER);
    if (flat) {
      box(c, sx - BW + 1, by, BW - 1, bh, OUT);
      box(c, sx - BW + 2, by + 1, BW - 2, bh - 2, LEATHER);
    }
    // the gilded edges of the pages: fewer on the right as they turn
    for (const [side, thick] of [[1, 1 - through], [-1, flat ? through : 0]] as const) {
      const n = Math.round(thick * 2);
      for (let k = 1; k <= n; k++) box(c, side === 1 ? sx + PW - 1 + k : sx - PW - k, top + 1, 1, ph, k % 2 ? GOLD : '#c8962a');
      if (n || side === 1) box(c, side === 1 ? sx + 2 : sx - PW, top + ph, PW - 2, 1, '#d8b870');
    }
    // the two pages lying open
    openPage(c, sx, top, ph, 1, begun + 1, begun === 0);
    if (flat) {
      if (landed > 0) openPage(c, sx, top, ph, -1, 100 + landed);
      else {
        box(c, sx - PW, top, PW, ph + 1, '#e2cfa4'); // inside the front cover
        box(c, sx - PW + 2, top + 2, PW - 4, ph - 3, '#d4bd8a');
      }
    } else {
      // the cover itself, swinging open
      const swing = ease(open) * Math.PI;
      leaf(sx, by, BW - 1, swing, 0, (f, x, y) => {
        box(c, x, y, 1, bh, OUT);
        if (swing < Math.PI / 2) for (let j = 1; j < bh - 1; j++) dot(c, x, y + j, BIBLE_COVER[Math.round((j * (BH - 1)) / (bh - 1))][Math.min(BW - 1, Math.floor(f * BW))] ?? OUT);
        else box(c, x, y + 1, 1, bh - 2, f > 0.93 ? LEATHER : '#d4bd8a');
      });
    }

    // the pages in the air: on the right the first to go is on top, on the left the last
    const air: [number, number][] = [];
    for (let i = landed; i < begun; i++) if (turned(i) < 1) air.push([i, ease(turned(i)) * Math.PI]);
    const right = air.filter(([, a]) => a < Math.PI / 2).reverse();
    const left = air.filter(([, a]) => a >= Math.PI / 2);
    for (const [i, a] of [...right, ...left])
      leaf(sx, top + 1, PW, a, 1.5, (f, x, y, lies) => {
        const edge = f > 1 - 1 / PW;
        box(c, x, y, 1, ph, edge ? GOLD : lies > 0.85 ? '#fff6de' : lies > 0.6 ? '#f0e2be' : lies > 0.3 ? '#dcc898' : '#c4aa74');
        dot(c, x, y, edge ? '#ffffff' : '#b0945c');
        dot(c, x, y + ph - 1, '#b0945c');
        if (!edge && lies > 0.3) for (let row = 3; row < ph - 2; row += 2) if (ink(i, Math.floor(f * PW), row, ph)) dot(c, x, y + row, '#b8a07a');
      });

    // light welling up out of the fold, and sparks carried off by the turning pages
    for (let d = 0; d < 3; d++) faint(c, shine * 0.4 * (1 - d / 3), () => box(c, sx - 1 - d, top, d * 2 + 2, ph + 2, '#fff2c0'));
    for (let i = 0; i < 14; i++) {
      const life = (t / 1300 + rand(i, 136)) % 1;
      const x = Math.round(sx + (rand(i, 137) - 0.5) * 34 * (0.5 + life));
      const y = Math.round(lerp(22, -2, life) + Math.sin(t / 260 + i) * 1.2);
      faint(c, open * Math.sin(life * Math.PI) * (0.35 + 0.65 * Math.max(busy, end)), () => (i % 4 === 0 ? sparkle(c, x, y, 1, GOLD) : dot(c, x, y, i % 2 ? GOLD_LIGHT : '#ffffff')));
    }
    // and at the end a glint over the last page
    const last = (u - DONE - 150) / 650;
    if (last > 0 && last < 1)
      for (let y = top; y < top + ph; y++) {
        const x = Math.round(lerp(-PW, PW + 10, last) - (y - top) * 0.4);
        for (let k = 0; k < 4; k++) if (Math.abs(x + k) < PW) faint(c, k === 1 || k === 2 ? 0.8 : 0.4, () => dot(c, sx + x + k, y + 1, '#ffffff'));
      }
  }

  // the grass in front of it, over its lower edge, and a little snow coming down
  for (const g of GRASS) if (g.y > 1.5) tuft(c, cx + g.x * z, base + g.y * z * lerp(1, 0.18, near), g.s * lerp(1, 0.8, near) * z, t, g.i);
  snowfall(c, t, 16, 151, [4, 8], '#ffffff');

  // round again: the light fills the picture, then clears to the closed Bible
  const fade = u > T - 550 ? (u - (T - 550)) / 550 : u < 400 ? 1 - u / 400 : 0;
  if (fade > 0) faint(c, fade, () => box(c, 0, 0, W, H, '#fff6e0'));
}

// ---------- painting ----------

const PAINTERS: Record<CoverArt, (c: Pen, t: number) => void> = {
  gifts,
  snowman,
  tree,
  cat,
  star: shootingStar,
  waving: wavingSnowman,
  david: davidAndGoliath,
  jesus: jesusCanes,
  aurora: northernLights,
  bible: holyBible,
};

/** Paints a cover as it looks at time `t` (ms; any number, it loops). */
export function paintCover(c: Pen, art: CoverArt, t: number) {
  c.globalAlpha = 1;
  PAINTERS[art](c, t);
  c.globalAlpha = 1;
}

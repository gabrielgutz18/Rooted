// Christmas lights on the tree. The settings are in src/lib/lights.ts, and src/scene/engine.ts
// calls these functions as it draws the tree. Each kind of tree is hung its own way (hangOf):
//
//   Bulbs on a string
//   - most trees: fairy lights wound round the trunk and the big limbs, and strings of bulbs
//     strung across the crown in swags, like a garland
//   - a pine or a spruce: one string spiralling round the cone, from the top down
//   - the monkey puzzle: wound up its bare trunk, with swags across its arms
//   - the coconut palm: wound up the trunk, and along each frond out to its tip
//   - the bombax: along every branch out to the twigs (its crown is open, so they show)
//
//   Hanging sticks: glowing tubes with a star of light, like the "meteor shower" lights people
//   hang in trees
//   - most trees: all through the crown, from the lowest leaves and from rows higher up
//   - a wide, flat crown (an umbrella, like the socotra's): a curtain all along its underside
//   - the conifers: from the tip of every bough, tier under tier
//   - the willow: long ones among its hanging strands
//   - the palm: from the fronds where they arch over
//   - the bombax: from its branches
//
// The lights give light, so the time of day doesn't tint them, and they glow more as it gets
// dark. After dark they also light the leaves and branches round them in their own colours
// (src/scene/relight.ts). With reduced motion they shine steadily and don't swing.

import { lightLevel, tubeLevel, tubeStar, type Lights } from '../lib/lights';
import type { FrondAt } from './palm';
import { clamp, h2, hex, mixc, scalec, TAU, type Pix } from './raster';
import type { TreeGlow } from './relight';
import type { Species, Tree } from './species';

/** A clump of leaves where it is this frame (the engine's ClumpAt). */
export interface Clump {
  x: number;
  y: number;
  r: number;
  ls: number;
  back: boolean;
  squash: number;
}

/** The tree as it stands this frame. Branch i runs from (x0, y0) to (x1, y1), in world units from the foot of the trunk. */
export interface TreeNow {
  sp: Species;
  tree: Tree;
  seed: number;
  x0: Float32Array;
  y0: Float32Array;
  x1: Float32Array;
  y1: Float32Array;
  /** the foot of the trunk, in pixels */
  cx: number;
  gy: number;
  /** pixels per world unit, for where the branches are, and for how thick they are */
  z: number;
  rf: number;
  clumps: Clump[];
  fronds: FrondAt[] | null;
  /** changes when the tree's shape does (it grows, loses leaves, the camera moves in or out): the lights are laid out again */
  shape: string;
}

/** What the lights are doing this frame. */
export interface LightsNow {
  lights: Lights;
  /** seconds, for the effect */
  t: number;
  /** seconds, for swinging (0 with reduced motion) */
  ft: number;
  /** reduced motion: every light just shines */
  still: boolean;
  gust: (x: number) => number;
  /** how strongly they glow: more as it gets dark */
  glow: number;
  /** the wire's colour, tinted for the time of day */
  wire: number;
  /** seen close up (a young tree): bigger bulbs and thicker tubes */
  big: boolean;
}

/** How a kind of tree is hung: what's wound round its branches, strung over it, and where the tubes hang. */
export interface Hang {
  wrap: 'none' | 'trunk' | 'limbs' | 'all';
  garland: 'none' | 'swags' | 'spiral' | 'fronds';
  /** 'crown' becomes a curtain under a wide, flat crown */
  tubes: 'crown' | 'boughs' | 'strands' | 'fronds' | 'branches';
}

export function hangOf(sp: Species): Hang {
  if (sp.foliage === 'palm') return { wrap: 'trunk', garland: 'fronds', tubes: 'fronds' };
  if (sp.foliage === 'pine')
    return sp.conifer?.dome ? { wrap: 'trunk', garland: 'swags', tubes: 'boughs' } : { wrap: 'none', garland: 'spiral', tubes: 'boughs' };
  if (sp.crooked) return { wrap: 'all', garland: 'none', tubes: 'branches' };
  if (sp.foliage === 'willow') return { wrap: 'limbs', garland: 'swags', tubes: 'strands' };
  return { wrap: 'limbs', garland: 'swags', tubes: 'crown' };
}

/**
 * A point the lights hang from, which moves with the tree: on a clump of leaves (`a`, `b`: the
 * offset from its middle), on a branch (`a` of the way along it, `b` pixels under it) or on a
 * palm frond (`a` of the way out along it, `b` pixels under it).
 */
export interface Pin {
  on: typeof CLUMP | typeof BRANCH | typeof FROND;
  i: number;
  a: number;
  b: number;
}
export const CLUMP = 0, BRANCH = 1, FROND = 2;

interface Tube extends Pin {
  len: number;
  k: number; // its number, for its colour and the effect
}

/** Where everything goes, laid out once for each shape of the tree, so nothing pops in or out as it sways. */
interface Plan {
  /** the branches wound round with fairy lights */
  wrap: number[];
  wire: Pin[];
  bulbs: Pin[];
  tubes: Tube[];
}

const WHITE = hex('#ffffff');
const FROST = hex('#8f9ab0'); // an unlit tube: frosted plastic

/** The extent of a set of clumps. */
export function boundsOf(clumps: Clump[], idx: number[]) {
  let left = 1e9, right = -1e9, top = 1e9, bottom = -1e9;
  for (const i of idx) {
    const c = clumps[i];
    left = Math.min(left, c.x - c.r);
    right = Math.max(right, c.x + c.r);
    top = Math.min(top, c.y - c.r * c.squash);
    bottom = Math.max(bottom, c.y + c.r * c.squash);
  }
  return { left, right, top, bottom, width: right - left, height: bottom - top };
}

/** The clump whose middle is nearest, of those this point lies well inside (`lim`: how far out, 1 = the edge); -1 for none. */
export function under(clumps: Clump[], idx: number[], x: number, y: number, lim: number) {
  let best = -1, bestD = lim * lim;
  for (const i of idx) {
    const c = clumps[i];
    const u = (x - c.x) / c.r, v = (y - c.y) / (c.r * c.squash);
    const d = u * u + v * v;
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  return best;
}

/** Which branches are the trunk: the first, and those carrying straight on from it. */
export function trunkOf(tree: Tree): boolean[] {
  const ns = tree.nodes, out: boolean[] = [];
  for (let i = 0; i < ns.length; i++) {
    const nd = ns[i];
    out.push(nd.parent < 0 || (!!out[nd.parent] && nd.at > 0.999 && Math.abs(nd.off) < 0.15 && nd.len > 0.01));
  }
  return out;
}

/** Where a pin is this frame (into `out`), or false when what it hangs on has gone. */
export function pinAt(pin: Pin, tr: TreeNow, out: { x: number; y: number }): boolean {
  if (pin.on === CLUMP) {
    const c = tr.clumps[pin.i];
    if (!c) return false;
    out.x = c.x + pin.a;
    out.y = c.y + pin.b;
    return true;
  }
  if (pin.on === BRANCH) {
    const i = pin.i;
    if (i >= tr.x1.length) return false;
    out.x = Math.round(tr.cx + (tr.x0[i] + (tr.x1[i] - tr.x0[i]) * pin.a) * tr.z);
    out.y = Math.round(tr.gy + (tr.y0[i] + (tr.y1[i] - tr.y0[i]) * pin.a) * tr.z + pin.b);
    return true;
  }
  const f = tr.fronds?.[pin.i];
  if (!f) return false;
  const j = Math.min(f.pts.length / 2 - 1, Math.round(pin.a * (f.pts.length / 2 - 1)));
  out.x = Math.round(f.pts[2 * j]);
  out.y = Math.round(f.pts[2 * j + 1] + pin.b);
  return true;
}

/** A colour lit up `lv` (0 to 1) from dark glass, going a little white-hot at the very top. */
function lit(col: number, dark: number, lv: number) {
  return lv < 0.8 ? mixc(dark, col, lv / 0.8) : mixc(col, WHITE, (lv - 0.8) * 2.5);
}

export class TreeLights {
  private key = '';
  private plan: Plan = { wrap: [], wire: [], bulbs: [], tubes: [] };
  /** the next bulb's number, for its colour and the effect */
  private n = 0;
  private cols: number[] = [];
  private darks: number[] = [];
  private px = 0;
  private py = 0;
  private xy = { x: 0, y: 0 };
  /** After dark, the engine sets this: each light then lights the tree round it, `k` (0…1) as strongly. */
  glow: { buf: TreeGlow; k: number } | null = null;

  /** The lights wound round the trunk and limbs: drawn before the leaves in front, so those hide what's behind them. */
  behind(p: Pix, tr: TreeNow, ln: LightsNow) {
    if (ln.lights.style !== 'string') return;
    const plan = this.begin(tr, ln);
    const { x0, y0, x1, y1, cx, gy, z, rf } = tr;
    for (const i of plan.wrap) {
      const nd = tr.tree.nodes[i];
      if (!nd || i >= x1.length) continue;
      this.wind(p, cx + x0[i] * z, gy + y0[i] * z, cx + x1[i] * z, gy + y1[i] * z, nd.r0 * rf, nd.r1 * rf, nd.ls, ln);
    }
  }

  /** Everything over the leaves in front: the strings of bulbs, and the hanging sticks. */
  front(p: Pix, tr: TreeNow, ln: LightsNow) {
    const plan = this.begin(tr, ln);
    for (const w of plan.wire) if (this.at(w, tr)) p.blend(this.px, this.py, ln.wire, 0.8);
    for (const b of plan.bulbs) if (this.at(b, tr)) this.bulb(p, this.px, this.py, ln);
    if (ln.lights.style === 'string' && hangOf(tr.sp).garland === 'fronds' && tr.fronds) this.alongFronds(p, tr.fronds, ln);
    for (const s of plan.tubes) if (this.at(s, tr)) this.tube(p, this.px, this.py, Math.min(s.len, tr.gy - 3 - this.py), s.k, ln);
  }

  private begin(tr: TreeNow, ln: LightsNow): Plan {
    this.n = 0;
    this.cols = ln.lights.colors.map(hex);
    this.darks = this.cols.map((c) => scalec(c, 0.3));
    const key = `${tr.shape}|${ln.lights.style}|${tr.clumps.length}|${tr.tree.nodes.length}|${ln.big}`;
    if (key !== this.key) {
      this.key = key;
      this.plan = this.layout(tr, ln.lights.style, ln.big);
    }
    return this.plan;
  }

  /** Where a pin is this frame (in this.px, this.py), or false when what it hangs on has gone. */
  private at(pin: Pin, tr: TreeNow): boolean {
    if (!pinAt(pin, tr, this.xy)) return false;
    this.px = this.xy.x;
    this.py = this.xy.y;
    return true;
  }

  // ---------- laying them out ----------

  private layout(tr: TreeNow, style: Lights['style'], big: boolean): Plan {
    const plan: Plan = { wrap: [], wire: [], bulbs: [], tubes: [] };
    const hang = hangOf(tr.sp);
    const { clumps } = tr;
    const front: number[] = [], all: number[] = [];
    for (let i = 0; i < clumps.length; i++) {
      if (clumps[i].r < 2) continue;
      all.push(i);
      if (!clumps[i].back) front.push(i);
    }
    const seed = tr.seed % 997;
    const clumpPin = (x: number, y: number, c: number): Pin => ({ on: CLUMP, i: c, a: x - clumps[c].x, b: y - clumps[c].y });

    if (style === 'string') {
      // the branches to wind round: long enough to show, and (for most trees) thick enough
      if (hang.wrap !== 'none') {
        const trunk = trunkOf(tr.tree);
        tr.tree.nodes.forEach((nd, i) => {
          if (nd.len * tr.z < (hang.wrap === 'all' ? 2 : 3)) return;
          const r = nd.r0 * tr.rf;
          const ok = hang.wrap === 'all' || trunk[i] || (hang.wrap === 'limbs' && nd.depth <= 2 && r >= 1.1);
          if (ok) plan.wrap.push(i);
        });
      }
      if (hang.garland === 'swags' && front.length) this.swags(plan, clumps, front, seed, big, clumpPin);
      if (hang.garland === 'spiral' && all.length) this.spiral(plan, clumps, front, all, seed, big, clumpPin);
      return plan;
    }

    // ----- hanging sticks -----
    const tubes = plan.tubes;
    const k0 = () => tubes.length;
    const S = big ? 1.2 : 1;
    if (hang.tubes === 'crown' && front.length) {
      const { left, right, top, height, width } = boundsOf(clumps, front);
      const flat = width > height * 1.7; // an umbrella: a curtain all along its underside
      const base = clamp(height * (flat ? 0.45 : 0.2), 7, flat ? 30 : 22) * S;
      const slot = (big ? 9 : 6) * (flat ? 0.85 : 1);
      // along the lowest leaves, every few pixels
      for (let x = left + slot * (0.3 + h2(seed, 350) * 0.5); x < right - 1; x += slot) {
        let best = -1, bestY = -1e9;
        for (const i of front) {
          const c = clumps[i];
          const u = (x - c.x) / c.r;
          if (Math.abs(u) >= 0.8) continue;
          const y = c.y + c.r * c.squash * Math.sqrt(1 - u * u) * 0.8;
          if (y > bestY) {
            bestY = y;
            best = i;
          }
        }
        if (best < 0) continue;
        const h = h2(seed, k0() + 360);
        tubes.push({ ...clumpPin(Math.round(x), Math.round(bestY), best), len: Math.round(base * (flat ? 0.85 + 0.3 * h : 0.55 + 0.9 * h)), k: k0() });
      }
      // and rows higher up, hanging in front of the leaves
      (flat ? [0.6] : [0.26, 0.5, 0.72]).forEach((fy, r) => {
        const y = Math.round(top + height * fy), step = slot * 2.1;
        for (let x = left + step * (0.25 + h2(seed, 390 + r) * 0.7); x < right - 1; x += step) {
          const c = under(clumps, front, Math.round(x), y, 0.75);
          if (c < 0) continue;
          tubes.push({ ...clumpPin(Math.round(x), y, c), len: Math.round(base * (0.45 + 0.7 * h2(seed, k0() + 360))), k: k0() });
        }
      });
    } else if (hang.tubes === 'strands') {
      // the willow: long ones among its strands, from under some of the clumps in front
      for (const i of front) {
        const c = clumps[i];
        if (h2(c.ls, 381) > 0.6) continue;
        const h = h2(c.ls, 382);
        tubes.push({ ...clumpPin(Math.round(c.x + (h - 0.5) * c.r * 1.2), Math.round(c.y + c.r * c.squash * 0.4), i), len: Math.round(clamp(c.r * (2.5 + h * 2.5), 8, 40) * S), k: k0() });
      }
    } else if (hang.tubes === 'boughs') {
      // the conifers: from the tip of every bough (and halfway along the long ones), tier under tier
      const trunk = trunkOf(tr.tree), ns = tr.tree.nodes;
      const tiers = Math.max(1, trunk.filter(Boolean).length);
      const tier = (tr.tree.S * tr.z) / tiers; // how far apart the tiers are, in pixels
      ns.forEach((nd, i) => {
        if (trunk[i] || nd.parent < 0 || !trunk[nd.parent] || nd.len < 0.01) return;
        const drop = Math.max(1, Math.round(nd.leaf * tr.z * 0.3));
        const h = h2(nd.ls, 384);
        tubes.push({ on: BRANCH, i, a: 1, b: drop, len: Math.round(clamp(tier * (1.1 + 0.6 * h), 6, 24) * S), k: k0() });
        if (nd.len * tr.z > 16) tubes.push({ on: BRANCH, i, a: 0.55, b: drop, len: Math.round(clamp(tier * (0.8 + 0.5 * h), 5, 20) * S), k: k0() });
      });
    } else if (hang.tubes === 'fronds' && tr.fronds) {
      // the palm: from each frond in front, where it arches over
      tr.fronds.forEach((f, i) => {
        if (f.back) return;
        for (const q of [0.4, 0.6, 0.8]) {
          const h = h2(f.ls, Math.round(q * 10) + 385);
          tubes.push({ on: FROND, i, a: q, b: 1, len: Math.round(clamp(f.wide * (1.4 + h), 6, 22) * S), k: k0() });
        }
      });
    } else if (hang.tubes === 'branches') {
      // the bombax: from some of its branches, never two in the same spot
      const taken: [number, number][] = [];
      tr.tree.nodes.forEach((nd, i) => {
        if (nd.depth < 1 || nd.depth > 3 || nd.len * tr.z < 6 || h2(nd.ls, 383) > 0.6 || i >= tr.x1.length) return;
        const a = 0.5 + 0.4 * h2(nd.ls, 386);
        const x = tr.cx + (tr.x0[i] + (tr.x1[i] - tr.x0[i]) * a) * tr.z, y = tr.gy + (tr.y0[i] + (tr.y1[i] - tr.y0[i]) * a) * tr.z;
        if (taken.some(([tx, ty]) => Math.abs(tx - x) < 5 && Math.abs(ty - y) < 8)) return;
        taken.push([x, y]);
        tubes.push({ on: BRANCH, i, a, b: 1, len: Math.round((8 + h2(nd.ls, 387) * 12) * S), k: k0() });
      });
    }
    return plan;
  }

  /** Strings of bulbs across the crown in swags, from one side to the other, a few of them one above another. */
  private swags(plan: Plan, clumps: Clump[], front: number[], seed: number, big: boolean, pin: (x: number, y: number, c: number) => Pin) {
    const { left, right, top, width, height } = boundsOf(clumps, front);
    const strings = clamp(Math.round(height / 20), 1, 5);
    const swag = clamp(width / 3.2, 12, 36); // from one pin to the next
    const sag = Math.max(2, swag * 0.2);
    const gap = big ? 7 : 5; // pixels from one bulb to the next
    for (let k = 0; k < strings; k++) {
      const base = top + height * (0.1 + (0.78 * (k + 0.5)) / strings);
      const tilt = (h2(seed, k + 330) - 0.5) * Math.min(10, height * 0.12);
      const shift = h2(seed, k + 340) * swag;
      for (let x = Math.ceil(left); x <= right; x++) {
        const u = (x - left) / Math.max(1, width);
        const ph = (((x - left + shift) % swag) + swag) % swag;
        const y = Math.round(base + tilt * (u * 2 - 1) + sag * Math.sin((Math.PI * ph) / swag));
        const c = under(clumps, front, x, y, 0.85);
        if (c < 0) continue;
        plan.wire.push(pin(x, y, c));
        if ((x - Math.ceil(left) + k * 2) % gap === 0) plan.bulbs.push(pin(x, y, c));
      }
    }
  }

  /** One string spiralling round a cone from the top down; only the turns in front show. */
  private spiral(plan: Plan, clumps: Clump[], front: number[], all: number[], seed: number, big: boolean, pin: (x: number, y: number, c: number) => Pin) {
    const { top, height } = boundsOf(clumps, all);
    // how wide the tree is at each height
    const rows = Math.ceil(height) + 1;
    const lo = new Float32Array(rows).fill(1e9), hi = new Float32Array(rows).fill(-1e9);
    for (const i of all) {
      const c = clumps[i], ry = c.r * c.squash;
      for (let y = Math.ceil(c.y - ry); y <= c.y + ry; y++) {
        const row = Math.round(y - top);
        if (row < 0 || row >= rows) continue;
        const v = (y - c.y) / ry, w = c.r * Math.sqrt(Math.max(0, 1 - v * v));
        lo[row] = Math.min(lo[row], c.x - w);
        hi[row] = Math.max(hi[row], c.x + w);
      }
    }
    const turns = clamp(Math.round(height / 16), 2, 7);
    const dir = h2(seed, 372) < 0.5 ? 1 : -1;
    const ph0 = h2(seed, 371) * TAU;
    const gap = big ? 7 : 5;
    const N = Math.ceil(turns * 160);
    let lastX = NaN, lastY = NaN, run = gap;
    for (let j = 0; j <= N; j++) {
      const h = j / N;
      const a = dir * h * turns * TAU + ph0;
      const ca = Math.cos(a);
      const y = top + height * (0.05 + 0.9 * h);
      const row = Math.round(y - top);
      if (ca < 0.05 || !(hi[row] > lo[row])) {
        lastX = NaN; // round the back: the next turn starts afresh
        continue;
      }
      const x = Math.round((lo[row] + hi[row]) / 2 + ((hi[row] - lo[row]) / 2) * 0.88 * Math.sin(a));
      const py = Math.round(y + 1.5 * Math.abs(Math.sin(a * 3))); // sagging a little between the boughs
      if (x === lastX && py === lastY) continue;
      let c = under(clumps, front, x, py, 1);
      if (c < 0) c = under(clumps, all, x, py, 1);
      if (c < 0) continue;
      plan.wire.push(pin(x, py, c));
      run += Number.isNaN(lastX) ? 0 : Math.hypot(x - lastX, py - lastY);
      if (run >= gap) {
        plan.bulbs.push(pin(x, py, c));
        run = 0;
      }
      lastX = x;
      lastY = py;
    }
  }

  // ---------- drawing them ----------

  /** Fairy lights wound round a branch from (ax, ay) to (bx, by), `ra` to `rb` pixels thick; the turns round the back don't show. */
  private wind(p: Pix, ax: number, ay: number, bx: number, by: number, ra: number, rb: number, salt: number, ln: LightsNow) {
    const dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy);
    if (L < 2) return;
    const ux = dx / L, uy = dy / L;
    const r = (ra + rb) / 2;
    if (r < 1.2) {
      // a twig: the string just runs along it
      for (let s = 1 + (salt % 3); s < L; s += 3) this.dot(p, Math.round(ax + ux * s), Math.round(ay + uy * s), ln, 1);
      return;
    }
    const pitch = clamp(r * 1.3 + 2, 3.5, 11); // how far along the branch one turn goes
    const dth = clamp(2.6 / (r + pitch / TAU), 0.3, 1.4); // so the lights in front are a few pixels apart
    const ph0 = h2(salt, 7) * TAU;
    const end = (L / pitch) * TAU;
    for (let th = 0; th <= end; th += dth) {
      const a = th + ph0, ca = Math.cos(a);
      if (ca < 0.1) continue; // round the back of the branch
      const s = (th / TAU) * pitch, rr = ra + (rb - ra) * (s / L);
      const off = Math.sin(a) * rr * 0.92;
      this.dot(p, Math.round(ax + ux * s - uy * off), Math.round(ay + uy * s + ux * off), ln, 0.55 + 0.45 * ca); // dimmer as they turn away
    }
  }

  /** Bulbs along each frond in front, out to its tip. */
  private alongFronds(p: Pix, fronds: FrondAt[], ln: LightsNow) {
    const gap = ln.big ? 6 : 4;
    for (const f of fronds) {
      if (f.back) continue;
      const pts = f.pts, N = pts.length / 2;
      let total = 0;
      for (let j = 1; j < N; j++) total += Math.hypot(pts[2 * j] - pts[2 * j - 2], pts[2 * j + 1] - pts[2 * j - 1]);
      let s = 0, next = total * 0.15;
      for (let j = 1; j < N && next < total * 0.97; j++) {
        const sx = pts[2 * j - 2], sy = pts[2 * j - 1], seg = Math.hypot(pts[2 * j] - sx, pts[2 * j + 1] - sy);
        while (next <= s + seg && next < total * 0.97) {
          const q = seg > 0 ? (next - s) / seg : 0;
          this.dot(p, Math.round(sx + (pts[2 * j] - sx) * q), Math.round(sy + (pts[2 * j + 1] - sy) * q) + 1, ln, 1);
          next += gap;
        }
        s += seg;
      }
    }
  }

  /** One tiny fairy light. `shade` dims it as it turns round the side of a branch. */
  private dot(p: Pix, x: number, y: number, ln: LightsNow, shade: number) {
    const n = this.n++, j = n % this.cols.length, col = this.cols[j];
    const lv = lightLevel(ln.lights.effect, ln.t, n, ln.still) * shade;
    p.put(x, y, lit(col, this.darks[j], lv));
    this.glow?.buf.point(x, y, col, lv * this.glow.k * 0.3, 7);
    const a = lv * ln.glow;
    p.add(x + 1, y, col, a * 0.4);
    p.add(x - 1, y, col, a * 0.4);
    p.add(x, y + 1, col, a * 0.4);
    p.add(x, y - 1, col, a * 0.4);
    for (const [ex, ey] of DIAG) p.add(x + ex, y + ey, col, a * 0.14);
  }

  /** A bulb hanging under the wire at (x, y), with a soft halo round it. */
  private bulb(p: Pix, x: number, y: number, ln: LightsNow) {
    const n = this.n++, j = n % this.cols.length, col = this.cols[j], dark = this.darks[j];
    const lv = lightLevel(ln.lights.effect, ln.t, n, ln.still);
    const core = lit(col, dark, lv), rim = mixc(dark, col, lv);
    p.blend(x, y, ln.wire, 1); // the socket
    if (ln.big) {
      p.put(x, y + 1, rim);
      p.put(x + 1, y + 1, rim);
      p.put(x - 1, y + 2, rim);
      p.put(x, y + 2, core);
      p.put(x + 1, y + 2, core);
      p.put(x + 2, y + 2, rim);
      p.put(x, y + 3, rim);
      p.put(x + 1, y + 3, rim);
    } else {
      p.put(x - 1, y + 1, rim);
      p.put(x, y + 1, core);
      p.put(x + 1, y + 1, rim);
      p.put(x, y + 2, rim);
    }
    this.halo(p, x + (ln.big ? 0.5 : 0), y + (ln.big ? 2 : 1), col, lv * ln.glow, ln.big ? 4 : 3);
    this.glow?.buf.point(x + (ln.big ? 0.5 : 0), y + (ln.big ? 2 : 1), col, lv * this.glow.k * 0.95, ln.big ? 16 : 12);
  }

  private halo(p: Pix, x: number, y: number, col: number, a: number, R: number) {
    if (a <= 0.01) return;
    const R2 = R * R + 1;
    for (let dy = -R; dy <= R; dy++)
      for (let dx = -R; dx <= R + 1; dx++) {
        const ex = dx - (x % 1), d2 = ex * ex + dy * dy;
        if (d2 >= R2) continue;
        const k = 1 - d2 / R2;
        p.add(Math.floor(x) + dx, y + dy, col, a * k * k * 0.45);
      }
  }

  /** A glowing tube hanging from (x, y), `len` pixels long, with its star of light. It swings a little from the top. */
  private tube(p: Pix, x: number, y: number, len: number, k: number, ln: LightsNow) {
    if (len < 3) return;
    const { effect } = ln.lights;
    const j = k % this.cols.length, col = this.cols[j], dark = mixc(this.darks[j], FROST, 0.4);
    const gs = ln.gust(x);
    const swing = ln.still ? 0 : gs * 1.2 + Math.sin(ln.ft * 1.1 + k * 1.7) * (0.25 + gs * 0.4);
    const w = ln.big ? 2 : 1;
    for (let q = 0; q < w; q++) p.blend(x + q, y - 1, ln.wire, 1); // where it's tied on
    for (let d = 0; d <= len; d++) {
      const f = d / len;
      const lv = tubeLevel(effect, ln.t, k, f, ln.still);
      const xd = Math.round(x + swing * f), yd = y + d;
      const c = lit(col, dark, lv);
      for (let q = 0; q < w; q++) p.put(xd + q, yd, c);
      const a = lv * ln.glow;
      // after dark it lights the leaves all along it (every other pixel is plenty: the light is soft)
      if (d % 2 === 1) this.glow?.buf.point(xd + (w - 1) / 2, yd, col, lv * this.glow.k * 0.5, ln.big ? 13 : 10);
      // its glow, a soft column either side
      p.add(xd - 1, yd, col, a * 0.6);
      p.add(xd + w, yd, col, a * 0.6);
      p.add(xd - 2, yd, col, a * 0.24);
      p.add(xd + w + 1, yd, col, a * 0.24);
      p.add(xd - 3, yd, col, a * 0.09);
      p.add(xd + w + 2, yd, col, a * 0.09);
    }
    // a little light where it ends, as real tubes are brightest at the foot
    this.glow?.buf.point(x + swing + (w - 1) / 2, y + len + 1, col, tubeLevel(effect, ln.t, k, 1, ln.still) * this.glow.k * 0.45, ln.big ? 11 : 8);
    const st = tubeStar(effect, ln.t, k, ln.still);
    if (st) this.star(p, Math.round(x + swing * st.f), y + Math.round(st.f * len), col, st.lv, k, ln);
  }

  /** A four-pointed star of light, twinkling. */
  private star(p: Pix, x: number, y: number, col: number, lv: number, k: number, ln: LightsNow) {
    const a = lv * (ln.still ? 0.9 : 0.75 + 0.25 * Math.sin(ln.t * 5 + k * 2.3)) * clamp(ln.glow + 0.25, 0.5, 1);
    const arm = ln.big ? 4 : 3;
    const glint = mixc(col, WHITE, 0.65);
    p.add(x, y, WHITE, a);
    // after dark its light falls on the leaves round it (in fade it runs down the tube, and the leaves light as it passes)
    this.glow?.buf.point(x, y, glint, a * this.glow.k * 1.1, ln.big ? 18 : 14);
    for (let d = 1; d <= arm; d++) {
      const s = a * (1 - (d - 1) / arm) * 0.9;
      p.add(x + d, y, glint, s);
      p.add(x - d, y, glint, s);
      p.add(x, y + d, glint, s);
      p.add(x, y - d, glint, s);
    }
    for (const [ex, ey] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) p.add(x + ex, y + ey, glint, a * 0.3);
  }
}

const DIAG = [[1, 1], [-1, 1], [1, -1], [-1, -1], [2, 0], [-2, 0], [0, 2], [0, -2]];

// Christmas lights: a legendary decoration that hangs on your tree (src/scene/engine.ts draws them,
// src/components/Decorations.tsx sets them up). Two styles, three effects, and your own colours.
//
// Only the admin has them while they're tried out, until the admin's switch releases them to
// everyone (canHave, src/lib/releases.ts). One decoration per tree: hanging them takes down the
// Christmas balls (src/lib/balls.ts), and the other way round. The settings are kept on this device only:
// nothing goes to the database, and friends visiting your tree don't see them yet. Tweak the
// timings here.

/**
 * 'string': fairy lights wound round the trunk and the limbs, and bulbs strung across the crown.
 * 'sticks': glowing tubes hanging all through the tree, each with a star of light, like the
 * "meteor shower" lights people hang in trees. Each kind of tree is hung its own way
 * (src/scene/xmas.ts).
 */
export type LightStyle = 'string' | 'sticks';
/**
 * 'blink': on and off, every other bulb in turn. 'breathe': all of them glowing up and down
 * together, slowly. 'fade': one after another, so a wave of light runs along the string.
 */
export type LightEffect = 'blink' | 'breathe' | 'fade';

export const LIGHT_STYLES: LightStyle[] = ['string', 'sticks'];
export const LIGHT_EFFECTS: LightEffect[] = ['blink', 'breathe', 'fade'];

export interface Lights {
  /** hung on the tree, or put away (the settings stay) */
  on: boolean;
  style: LightStyle;
  effect: LightEffect;
  /** the bulbs' colours, in order along the string ('#rrggbb'); 1 to MAX_COLORS of them */
  colors: string[];
}

export const MAX_COLORS = 6;

/** Ready-made colour combinations to start from. Ids name them in the panel. */
export const LIGHT_PRESETS = {
  classic: ['#e8342e', '#f7c12e', '#3fb54a', '#3a7beb'],
  warm: ['#ffd9a0'],
  candy: ['#f03a3a', '#ffffff'],
  ice: ['#bdebff', '#ffffff', '#6fc3ff'],
  rainbow: ['#ff4d4d', '#ff9f1c', '#ffe14d', '#4cd964', '#4da6ff', '#b36bff'],
} satisfies Record<string, string[]>;

export type LightPreset = keyof typeof LIGHT_PRESETS;
export const LIGHT_PRESET_IDS = Object.keys(LIGHT_PRESETS) as LightPreset[];

export const DEFAULT_LIGHTS: Lights = { on: false, style: 'string', effect: 'blink', colors: LIGHT_PRESETS.classic };

/**
 * A colour typed in as HEX: '#ff3b30', 'FF3B30' or the short '#f30'. Returns it as '#rrggbb'
 * (lowercase), or null when it isn't one.
 */
export function parseHex(text: string): string | null {
  const s = text.trim().replace(/^#/, '').toLowerCase();
  if (/^[0-9a-f]{6}$/.test(s)) return `#${s}`;
  if (/^[0-9a-f]{3}$/.test(s)) return `#${[...s].map((c) => c + c).join('')}`;
  return null;
}

/** Settings read back from storage, with anything malformed swapped for the default. */
export function readLightsValue(value: unknown): Lights {
  if (!value || typeof value !== 'object') return DEFAULT_LIGHTS;
  const v = value as Partial<Record<keyof Lights, unknown>>;
  const colors = (Array.isArray(v.colors) ? v.colors : [])
    .map((c) => (typeof c === 'string' ? parseHex(c) : null))
    .filter((c): c is string => !!c)
    .slice(0, MAX_COLORS);
  return {
    on: v.on === true,
    style: LIGHT_STYLES.includes(v.style as LightStyle) ? (v.style as LightStyle) : DEFAULT_LIGHTS.style,
    effect: LIGHT_EFFECTS.includes(v.effect as LightEffect) ? (v.effect as LightEffect) : DEFAULT_LIGHTS.effect,
    colors: colors.length ? colors : DEFAULT_LIGHTS.colors,
  };
}

// ---------- kept on this device ----------

const PREFIX = 'rooted.lights.v1.';

export function readLights(userId: string): Lights {
  try {
    return readLightsValue(JSON.parse(localStorage.getItem(PREFIX + userId) ?? 'null'));
  } catch {
    return DEFAULT_LIGHTS;
  }
}

/** Whether they were ever set up on this device (the first time the panel opens, they're hung at once). */
export function hasKeptLights(userId: string): boolean {
  try {
    return localStorage.getItem(PREFIX + userId) !== null;
  } catch {
    return false;
  }
}

/** Best effort: if this browser can't keep them, they last until the page closes. */
export function keepLights(userId: string, lights: Lights) {
  try {
    localStorage.setItem(PREFIX + userId, JSON.stringify(lights));
  } catch {
    /* storage full or blocked */
  }
}

// ---------- how bright each bulb is ----------

/** Blink: each half of the bulbs is on for this long, then the other half. */
const BLINK_S = 0.8; // (about one flash a second: well under the 3 a second that can be harmful)
/** Breathe: one slow breath in and out. */
const BREATH_S = 3.2;
/** Fade: how long the wave takes to come round again, and how many bulbs apart its peaks are. */
const WAVE_S = 2.4;
const WAVE_BULBS = 7;
/** How dim a bulb gets when it's "off" (it still shows as a coloured glass bulb). */
const LOW = 0.15;
/** Fade on the sticks: how long a falling light takes to run down a tube and come round again. */
const FALL_S = 2.6;
/** …and how long its tail is, as a share of the tube. */
const TAIL = 0.55;

/**
 * How brightly bulb number `i` along the string shines at `t` seconds: 0 (dark glass) to 1.
 * `still`: reduced motion, so every bulb just shines.
 */
export function lightLevel(effect: LightEffect, t: number, i: number, still = false): number {
  if (still) return 0.9;
  switch (effect) {
    case 'blink':
      return (Math.floor(t / BLINK_S) + i) % 2 === 0 ? 1 : LOW;
    case 'breathe':
      return LOW + (1 - LOW) * (0.5 - 0.5 * Math.cos((2 * Math.PI * t) / BREATH_S));
    case 'fade': {
      const phase = t / WAVE_S - i / WAVE_BULBS;
      return LOW + (1 - LOW) * (0.5 - 0.5 * Math.cos(2 * Math.PI * phase));
    }
  }
}

// ---------- the hanging sticks: glowing tubes ----------

/** Where the falling light is on tube `k` at `t` (fade): from just above the tube (-0.2) to just past its foot (1.4). */
export function fallHead(t: number, k: number): number {
  const ph = t / FALL_S - k * 0.382; // so neighbouring tubes never fall together
  return (ph - Math.floor(ph)) * 1.6 - 0.2;
}

/**
 * How brightly tube number `k` shines at `f` along it (0 at the top, 1 at its foot): 0 to 1.
 * Blink and breathe light the whole tube, a little brighter toward the foot as real ones are;
 * fade sends a light falling down it with a tail behind, each tube a little after another.
 */
export function tubeLevel(effect: LightEffect, t: number, k: number, f: number, still = false): number {
  const foot = 0.75 + 0.25 * f;
  if (still) return 0.9 * foot;
  if (effect !== 'fade') return lightLevel(effect, t, k) * foot;
  const dim = LOW * 0.7;
  const behind = fallHead(t, k) - f; // how far the light has fallen past this point
  if (behind < 0) return dim;
  const tail = Math.max(0, 1 - behind / TAIL);
  return dim + (1 - dim) * tail * tail;
}

/** Where on tube `k` its star of light shines just now (0 at the top, 1 at its foot), and how brightly; null for none. */
export function tubeStar(effect: LightEffect, t: number, k: number, still = false): { f: number; lv: number } | null {
  const fixed = 0.6 + ((k * 0.618) % 1) * 0.35; // each tube's own spot, when the whole tube is lit
  if (still) return { f: fixed, lv: 0.8 };
  if (effect === 'fade') {
    const u = fallHead(t, k);
    return u >= 0 && u <= 1 ? { f: u, lv: 1 } : null;
  }
  const lv = lightLevel(effect, t, k);
  return lv > 0.5 ? { f: fixed, lv } : null;
}

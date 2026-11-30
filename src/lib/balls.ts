// Christmas balls: a common decoration that hangs on your tree (src/scene/balls.ts draws them,
// src/components/Decorations.tsx sets them up). Red, blue, yellow and green to start with, and
// any of them can be changed by HEX.
//
// One decoration per tree: hanging them takes down the Christmas lights (src/lib/lights.ts), and
// the other way round (src/App.tsx). Like the lights they're the admin's only until released
// (src/lib/releases.ts), kept on this device, and shown only on your own tree.

import { MAX_COLORS, parseHex } from './lights';

export interface Balls {
  /** hung on the tree, or put away (the colours stay) */
  on: boolean;
  /** their colours, taken in turn ('#rrggbb'); 1 to MAX_COLORS of them */
  colors: string[];
}

/** Red, blue, yellow and green. */
export const BALL_COLORS = ['#e8342e', '#3a7beb', '#f7c12e', '#3fb54a'];

export const DEFAULT_BALLS: Balls = { on: false, colors: BALL_COLORS };

/** Settings read back from storage, with anything malformed swapped for the default. */
export function readBallsValue(value: unknown): Balls {
  if (!value || typeof value !== 'object') return DEFAULT_BALLS;
  const v = value as Partial<Record<keyof Balls, unknown>>;
  const colors = (Array.isArray(v.colors) ? v.colors : [])
    .map((c) => (typeof c === 'string' ? parseHex(c) : null))
    .filter((c): c is string => !!c)
    .slice(0, MAX_COLORS);
  return { on: v.on === true, colors: colors.length ? colors : DEFAULT_BALLS.colors };
}

// ---------- kept on this device ----------

const PREFIX = 'rooted.balls.v1.';

export function readBalls(userId: string): Balls {
  try {
    return readBallsValue(JSON.parse(localStorage.getItem(PREFIX + userId) ?? 'null'));
  } catch {
    return DEFAULT_BALLS;
  }
}

/** Whether they were ever set up on this device. */
export function hasKeptBalls(userId: string): boolean {
  try {
    return localStorage.getItem(PREFIX + userId) !== null;
  } catch {
    return false;
  }
}

/** Best effort: if this browser can't keep them, they last until the page closes. */
export function keepBalls(userId: string, balls: Balls) {
  try {
    localStorage.setItem(PREFIX + userId, JSON.stringify(balls));
  } catch {
    /* storage full or blocked */
  }
}

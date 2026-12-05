// Starlight: every 70 minutes the sky over the tree turns dark for 10 minutes. A big star shines
// on the tree, the Milky Way comes out and shooting stars cross the sky, and a note written then
// grows the tree 1.5×. Then the sky goes back to the time of day for 60 minutes, and it comes again.
//
// The times come from the clock alone, counted from one fixed moment (in UTC), so everyone sees the
// star at the same moment, on every device, with nothing to ask a server. It's part of the Christmas
// event: it shines only while the event is on (christmasOn, src/lib/christmas.ts), and it's the
// admin's only until it's released ('starlight', src/lib/releases.ts: its own switch, or the event's
// "Release everything"). Tweak the numbers here.

import { useEffect, useState } from 'react';

/** How much a note written under the star grows the tree. */
export const STAR_MULTIPLIER = 1.5;
/** How long the star shines… */
export const STAR_MINUTES = 10;
/** …and how long the sky is back to normal before the next one. */
export const GAP_MINUTES = 60;

const MIN = 60000;
const SHINE = STAR_MINUTES * MIN;
const CYCLE = (STAR_MINUTES + GAP_MINUTES) * MIN;
/** The first star: Dec 1, 2026, 00:00 UTC (8:00 AM in the Philippines). Every one after is whole cycles later. */
const FIRST = Date.UTC(2026, 11, 1, 0, 0);

export interface StarWindow {
  start: number; // ms since 1970
  end: number;
}

/** The star shining at `now`, or else the next one. */
export function starWindow(now: number): StarWindow {
  const start = FIRST + Math.floor((now - FIRST) / CYCLE) * CYCLE;
  if (now < start + SHINE) return { start, end: start + SHINE };
  return { start: start + CYCLE, end: start + CYCLE + SHINE };
}

export const isShining = (w: StarWindow, now: number) => now >= w.start && now < w.end;

/** A note's points under the star, in whole points (7 × 1.5 = 10.5 → 11). */
export const starPoints = (points: number) => Math.round(points * STAR_MULTIPLIER);

/**
 * When the star comes: on the clock (the real thing), never, or one window to try it out.
 * In trial mode it only comes when asked, so the browser tests are the same at any time of day:
 * ?star=now shines from when the page opens, ?star=clock follows the real clock.
 */
export type StarMode = 'clock' | 'off' | StarWindow;
export function starMode(trial: boolean): StarMode {
  if (!trial) return 'clock';
  const ask = new URLSearchParams(location.search).get('star');
  if (ask === 'clock') return 'clock';
  if (ask !== 'now') return 'off';
  const start = Date.now() - 1000;
  return { start, end: start + SHINE };
}

export interface Starlight {
  /** the star shining now, or null */
  shining: StarWindow | null;
  /** the one shining now, or the next one (null: none coming) */
  next: StarWindow | null;
}

/**
 * The star now, kept up to date: it changes exactly when a star starts or ends (and when the page
 * comes back after a phone or laptop slept). `on` false: no star (not released to this account).
 */
export function useStarlight(on: boolean, mode: StarMode): Starlight {
  const [now, setNow] = useState(() => Date.now());
  const win = mode === 'off' ? null : mode === 'clock' ? starWindow(now) : now < mode.end ? mode : null;
  const shining = on && win && isShining(win, now) ? win : null;

  useEffect(() => {
    if (!on || !win) return;
    const edge = isShining(win, Date.now()) ? win.end : win.start;
    const timer = setTimeout(() => setNow(Date.now()), Math.max(200, edge - Date.now() + 30));
    const onVisible = () => document.visibilityState === 'visible' && setNow(Date.now());
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [on, win?.start, win?.end, now]); // eslint-disable-line react-hooks/exhaustive-deps

  return { shining, next: on ? win : null };
}

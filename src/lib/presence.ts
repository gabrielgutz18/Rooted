// Who is in the app right now, for the dot beside each person's icon (src/components/StatusDot.tsx):
//  - active, green: the app is open on their screen and they've used it in the last 5 minutes
//  - away, yellow: the app is open, but in the background or not touched for 5 minutes
//  - inactive, red: the app isn't open anywhere (or their device lost its connection)
//
// Each open app joins one Supabase Realtime "presence" room and says who it is and which of the
// first two it is; closing the app (or losing the connection) takes it out. Someone with the app
// open in two places shows the better of the two (active on the phone beats away on the laptop).
// Only the account id and the status are sent, never notes, and nothing is kept in the database,
// so it needs no database update. Trial mode has nobody to share with: only your own status shows.

import { useEffect, useSyncExternalStore } from 'react';
import type { RealtimeChannel } from '@supabase/supabase-js';
import { supabase } from './supabase';

export type Status = 'active' | 'away' | 'inactive';

/** No touch, click, key or scroll for this long (with the app open): away. */
export const IDLE_MS = 5 * 60_000;
const ROOM = 'rooted-online';
const RANK: Record<Status, number> = { active: 2, away: 1, inactive: 0 };

/** What each open app says in the room. */
interface Said {
  id?: unknown; // the account
  s?: unknown; // 'active' | 'away'
  tab?: unknown; // which open app, to find our own entry
}

let room: RealtimeChannel | null = null; // made once, kept for the page's life
let joined = false;
let here = new Map<string, Status>(); // everyone in the room, by account (you on other devices too)
let me: { id: string; tab: string; self: Self } | null = null; // the account signed in on this page
const listeners = new Set<() => void>();
const changed = () => listeners.forEach((l) => l());

/** Someone's status right now. Yours counts this app even while the room can't be reached. */
export function statusOf(id: string): Status {
  const there = here.get(id) ?? 'inactive';
  if (me?.id !== id) return there;
  return RANK[me.self.status] >= RANK[there] ? me.self.status : there;
}

/** Someone's status, kept up to date. */
export function useStatus(id: string): Status {
  return useSyncExternalStore(subscribe, () => statusOf(id), () => 'inactive');
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}

/** Puts the account signed in on this page in the room (and keeps its status), while mounted. */
export function useOnlineRoom(userId: string) {
  useEffect(() => joinRoom(userId), [userId]);
}

/** Joins the room as `userId` until the returned function is called. */
export function joinRoom(userId: string): () => void {
  const self = watchSelf(() => {
    changed();
    say();
  });
  const entry = { id: userId, tab: crypto.randomUUID(), self };
  me = entry;
  changed();
  if (supabase) {
    openRoom(supabase);
    say();
  }
  // the room can drop this app's entry (e.g. after the connection came back): say it again
  const keep = setInterval(() => {
    const listed = Object.values(room?.presenceState<Said>() ?? {}).some((metas) => metas.some((m) => m.tab === entry.tab));
    if (joined && !listed) say();
  }, 30_000);
  return () => {
    clearInterval(keep);
    self.stop();
    if (me !== entry) return;
    me = null;
    changed();
    say(); // leaves the room (signing out, or another account signing in on this page)
  };
}

function openRoom(sb: NonNullable<typeof supabase>) {
  if (room) return;
  const r = (room = sb.channel(ROOM)); // the server gives each open app its own key in the room
  r.on('presence', { event: 'sync' }, () => {
    const next = new Map<string, Status>();
    for (const metas of Object.values(r.presenceState<Said>()))
      for (const m of metas) {
        if (typeof m.id !== 'string') continue;
        const s: Status = m.s === 'active' ? 'active' : 'away';
        if (RANK[s] > RANK[next.get(m.id) ?? 'inactive']) next.set(m.id, s);
      }
    here = next;
    changed();
  });
  // the client joins again by itself after a lost connection, and this runs again then
  r.subscribe((state) => {
    joined = state === 'SUBSCRIBED';
    if (joined) say();
    else if (here.size) {
      here = new Map(); // can't see the room: nobody is known to be here
      changed();
    }
  });
}

/** Tells the room this app's status, or that nobody is signed in here any more. */
function say() {
  if (!room || !joined) return; // said once joined
  const done = me ? room.track({ id: me.id, s: me.self.status, tab: me.tab }) : room.untrack();
  done.catch(() => {}); // offline: said again when it's back
}

interface Self {
  readonly status: 'active' | 'away';
  stop(): void;
}

/** This app's own status: away while hidden or untouched for IDLE_MS. `onChange` on each change. */
function watchSelf(onChange: () => void): Self {
  let lastUsed = Date.now();
  const now = () => (document.visibilityState === 'visible' && Date.now() - lastUsed < IDLE_MS ? 'active' : 'away');
  let status: 'active' | 'away' = now();
  const check = () => {
    const next = now();
    if (next === status) return;
    status = next;
    onChange();
  };
  const used = () => {
    lastUsed = Date.now();
    if (status === 'away') check();
  };
  const shown = () => {
    if (document.visibilityState === 'visible') lastUsed = Date.now(); // coming back to the app is using it
    check();
  };
  const EVENTS = ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart', 'scroll'] as const;
  const opts = { capture: true, passive: true };
  for (const e of EVENTS) window.addEventListener(e, used, opts);
  document.addEventListener('visibilitychange', shown);
  const timer = setInterval(check, 15_000);
  return {
    get status() {
      return status;
    },
    stop() {
      for (const e of EVENTS) window.removeEventListener(e, used, opts);
      document.removeEventListener('visibilitychange', shown);
      clearInterval(timer);
    },
  };
}

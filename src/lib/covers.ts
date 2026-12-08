// Profile covers (Menu → Profile customization): a picture across the top of your card. Friends
// see it behind your name in their Friends list, on your profile card (hover over you, or hold a
// finger on you) and across the top of your profile page (src/components/ProfilePanel.tsx). The
// Christmas edition: four plain ones and six legendary ones that move.
// The pictures are drawn in src/components/cover-art.ts.
//
// Like the decorations, they're the admin's only while they're tried out: the admin's switch
// (Only me / Everyone, the release 'profile_covers' in src/lib/releases.ts) gives them to every
// member. Until then nobody else sees a cover either, the admin's included. Members win them with
// the Christmas event's tasks (src/lib/event.ts).
//
// Which cover you chose is kept on your profile in the database (profiles.cover,
// supabase/migrations/20261130000000_profile_covers.sql), so friends can see it. Until that update
// has been run it's kept on this device instead, and only you see it.

import type { CoverArt } from '../components/cover-art';

export type CoverId = CoverArt;
export type Rarity = 'common' | 'rare' | 'legendary';

export interface CoverInfo {
  id: CoverId;
  rarity: Rarity;
  /** a legendary cover that moves */
  moving: boolean;
}

export const COVERS: CoverInfo[] = [
  { id: 'gifts', rarity: 'common', moving: false },
  { id: 'snowman', rarity: 'common', moving: false },
  { id: 'tree', rarity: 'rare', moving: false },
  { id: 'cat', rarity: 'rare', moving: false },
  { id: 'star', rarity: 'legendary', moving: true },
  { id: 'waving', rarity: 'legendary', moving: true },
  { id: 'david', rarity: 'legendary', moving: true },
  { id: 'jesus', rarity: 'legendary', moving: true },
  { id: 'aurora', rarity: 'legendary', moving: true },
  { id: 'bible', rarity: 'legendary', moving: true },
];

export const isCoverId = (v: unknown): v is CoverId => COVERS.some((c) => c.id === v);
export const coverInfo = (id: CoverId) => COVERS.find((c) => c.id === id)!;

/** A cover read back from the database or storage: a known one, or none. */
export const readCover = (v: unknown): CoverId | null => (isCoverId(v) ? v : null);

// ---------- kept on this device, until the database can keep it ----------

const PREFIX = 'rooted.cover.v1.';

export function localCover(userId: string): CoverId | null {
  try {
    return readCover(localStorage.getItem(PREFIX + userId));
  } catch {
    return null;
  }
}

export function keepLocalCover(userId: string, cover: CoverId | null) {
  try {
    if (cover) localStorage.setItem(PREFIX + userId, cover);
    else localStorage.removeItem(PREFIX + userId);
  } catch {
    /* storage full or blocked: it lasts until the page closes */
  }
}

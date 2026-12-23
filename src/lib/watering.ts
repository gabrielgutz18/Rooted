// Watering a friend's tree. A tree losing its leaves (src/lib/streak.ts) can be watered by friends:
// each pour wakes a few twigs, but only its owner's own note brings the leaves back. The database
// keeps the count and the limits (supabase/migrations/20261223000000_watering_and_notifications.sql);
// trial mode copies them in src/lib/backend.ts. Change a number here and there together.

/** Pours each member has a day, for one friend or shared among several. */
export const POURS_A_DAY = 5;
/** A tree holds at most this many, however many friends come. */
export const TREE_HOLDS = 5;
/** How long a pour lasts. A new note clears them all: the leaves are back. */
export const POUR_DAYS = 3;
/** Only a tree that's losing its leaves: this many days or more without a note. */
export const THIRSTY_DAYS = 3;

export interface WaterState {
  /** your pours left today */
  left: number;
  /** how watered this tree is, 0 to TREE_HOLDS */
  level: number;
  /** your own tree: who watered it, the latest first */
  by: string[];
}
/** no: can't be watered (your own, or gone); awake: still has its leaves; spent: none left today; full: well watered. */
export type Refused = 'no' | 'awake' | 'spent' | 'full';
export type PourResult = WaterState & { refused: Refused | null };

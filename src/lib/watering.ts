// Watering a friend's tree: any friend's, like a visit that leaves something behind. Each pour leaves
// damp soil, grass and flowers at its foot. On a tree losing its leaves (src/lib/streak.ts) it also
// wakes a few twigs, but only its owner's own note brings the leaves back. The database keeps the
// count and the limit (supabase/migrations/20261223000001_water_any_tree.sql);
// trial mode copies them in src/lib/backend.ts. Change a number here and there together.

/** Pours each member has a day, for one friend or shared among several. */
export const POURS_A_DAY = 5;
/** A tree shows at most this many, however many friends come. */
export const TREE_SHOWS = 5;
/** How long a pour lasts. */
export const POUR_DAYS = 3;

export interface WaterState {
  /** your pours left today */
  left: number;
  /** how watered this tree is, 0 to TREE_SHOWS */
  level: number;
  /** your own tree: who watered it, the latest first */
  by: string[];
}
/**
 * no: can't be watered (your own, or gone); spent: none left today. The database before
 * 20261223000001_water_any_tree.sql also says awake (still has its leaves) and full (5 pours already).
 */
export type Refused = 'no' | 'awake' | 'spent' | 'full';
export type PourResult = WaterState & { refused: Refused | null };

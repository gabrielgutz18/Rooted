// The Christmas special (December 2026). Before it comes, a teaser shows its items as dark pixel
// silhouettes (src/components/ChristmasTeaser.tsx): it opens by itself, once, as the garden opens
// (src/App.tsx), and from Menu → More until Christmas is over. Once the admin releases the event,
// the event itself takes its place (see CHRISTMAS_REVEAL below).
// No pictures are imported here, so the e2e tests can use it (e2e/storage.ts marks it seen).

/** Change this to show a new teaser again to everyone. */
export const CHRISTMAS_TEASER = '2026-christmas-teaser';
export const CHRISTMAS_SEEN_KEY = 'rooted.christmasSeen';
/**
 * The last day of the teaser and the Christmas look (it no longer opens by itself, or shows in the menu,
 * after this). Not of the event: that stays on until the admin ends it (christmasEventOn, src/lib/releases.ts).
 */
export const CHRISTMAS_UNTIL = '2026-12-26';

const today = (now: Date) =>
  `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

/** Still the Christmas season. */
export function christmasOn(now = new Date()): boolean {
  return today(now) <= CHRISTMAS_UNTIL;
}

/** The teaser should open by itself: it's not over, and this browser hasn't seen it. */
export function teaserDue(): boolean {
  if (!christmasOn()) return false;
  try {
    return localStorage.getItem(CHRISTMAS_SEEN_KEY) !== CHRISTMAS_TEASER;
  } catch {
    return false;
  }
}

export function markTeaserSeen() {
  try {
    localStorage.setItem(CHRISTMAS_SEEN_KEY, CHRISTMAS_TEASER);
  } catch {
    // private mode: it may open again next time, which is fine
  }
}

/**
 * Once the admin releases the Christmas event, the teaser is replaced by the event itself, every
 * item revealed with the task that wins it (src/components/ChristmasEvent.tsx). It opens by
 * itself once for each member, as the garden opens: signing in, a new account (once its tree is
 * chosen), or opening the app while signed in. Change this to show it to everyone again.
 */
export const CHRISTMAS_REVEAL = '2026-christmas-reveal';
const REVEAL_KEY = 'rooted.christmasReveal.';

/** The revealed event should open by itself for this member, while it's on: not seen by them here yet. */
export function revealDue(userId: string | null | undefined): boolean {
  if (!userId) return false;
  try {
    return localStorage.getItem(REVEAL_KEY + userId) !== CHRISTMAS_REVEAL;
  } catch {
    return false;
  }
}

export function markRevealSeen(userId: string) {
  try {
    localStorage.setItem(REVEAL_KEY + userId, CHRISTMAS_REVEAL);
  } catch {
    // private mode: it may open again next time
  }
}

/**
 * The Christmas look: snow falling over the page and the trees, snow on the landing page's cards,
 * and a garland with lights (src/components/Snowfall.tsx, Garland.tsx, src/scene/engine.ts). On
 * through the season; `?snow=0` in the address turns it off and `?snow=1` on, on any day (for pictures).
 */
export function christmasLook(now = new Date()): boolean {
  const asked = typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('snow');
  if (asked === '0' || asked === '1') return asked === '1';
  return christmasOn(now);
}

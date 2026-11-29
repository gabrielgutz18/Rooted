// The letter from the developer: an envelope with cards inside, a thank-you first and then (until
// Christmas is over) the Christmas special (src/components/Letter.tsx). It opens by itself once,
// the first time the garden opens in this browser or the installed app (src/App.tsx), and from
// Menu → More any time.
// No pictures are imported here, so the e2e tests can use it (e2e/storage.ts marks it read).

/** Change this to send a new letter: it opens by itself again for everyone. */
export const LETTER_ID = '2026-12-thank-you';
export const LETTER_SEEN_KEY = 'rooted.letterSeen';

/** The letter should open by itself: this browser hasn't opened it yet. */
export function letterDue(): boolean {
  try {
    return localStorage.getItem(LETTER_SEEN_KEY) !== LETTER_ID;
  } catch {
    return false;
  }
}

export function markLetterSeen() {
  try {
    localStorage.setItem(LETTER_SEEN_KEY, LETTER_ID);
  } catch {
    // private mode: it may open again next time, which is fine
  }
}

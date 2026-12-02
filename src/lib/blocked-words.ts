// Loads the blocked words (src/lib/profanity.ts) from the database, so they never sit in the
// public code. The last list is kept on this device, so checking works offline and the
// moment the app opens; it's refreshed each time the app starts.

import { backend } from './backend';
import { setBlockedWords, type BlockedWord } from './profanity';

const KEY = 'rooted:blocked-words';

function remembered(): BlockedWord[] {
  try {
    const list = JSON.parse(localStorage.getItem(KEY) ?? '[]') as BlockedWord[];
    return Array.isArray(list) ? list.filter((b) => b && typeof b.word === 'string') : [];
  } catch {
    return [];
  }
}

/** Use the list this device remembers now, then the database's. */
export async function loadBlockedWords(): Promise<void> {
  setBlockedWords(remembered());
  try {
    const list = await backend.blockedWords();
    setBlockedWords(list);
    localStorage.setItem(KEY, JSON.stringify(list));
  } catch {
    /* offline, or the update isn't run: keep what this device remembers */
  }
}

/** The admin changed the list: check against it from now on. */
export function replaceBlockedWords(list: BlockedWord[]) {
  setBlockedWords(list);
  try {
    localStorage.setItem(KEY, JSON.stringify(list));
  } catch {
    /* storage full: it's loaded again next time */
  }
}

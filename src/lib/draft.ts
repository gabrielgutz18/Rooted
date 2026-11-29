// The note you're writing but haven't saved yet, kept on this device as you type. A refresh,
// the phone closing the app in the background, or the app reopening offline brings it back,
// right where you left it. Saving the note (or emptying the boxes) removes it, and so does
// signing out. Like the last-seen copy (cache.ts) and the outbox, it stays on this device only.

export interface Draft {
  subject: string;
  note: string;
}

const PREFIX = 'rooted.draft.v1.';
const NONE: Draft = { subject: '', note: '' };

export function readDraft(userId: string): Draft {
  try {
    const d = JSON.parse(localStorage.getItem(PREFIX + userId) ?? 'null') as Partial<Draft> | null;
    if (!d) return NONE;
    return { subject: typeof d.subject === 'string' ? d.subject : '', note: typeof d.note === 'string' ? d.note : '' };
  } catch {
    return NONE;
  }
}

export function keepDraft(userId: string, d: Draft) {
  try {
    if (d.subject || d.note) localStorage.setItem(PREFIX + userId, JSON.stringify(d));
    else localStorage.removeItem(PREFIX + userId);
  } catch {
    /* storage full or blocked: the words are still in the boxes, just not kept */
  }
}

export const clearDraft = (userId: string) => keepDraft(userId, NONE);

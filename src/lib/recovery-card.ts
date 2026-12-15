// The recovery key reminder: a card that opens by itself once for each member, after they sign
// in or open the app (src/components/RecoveryCard.tsx, src/App.tsx), asking them to keep their
// recovery key safe, or to make a new one with their password. Only in the cloud, with the notes
// unlocked on this device (trial mode has no recovery key, and the menu's Recovery key needs the
// notes open).
// No pictures are imported here, so the e2e tests can use it.

/** Change this to show the card again to everyone. */
export const RECOVERY_CARD = '2026-12-recovery-key';
export const RECOVERY_CARD_KEY = 'rooted.recoveryCard.';

/** The card should open by itself for this member: they haven't seen it in this browser yet. */
export function recoveryCardDue(userId: string | null | undefined): boolean {
  if (!userId) return false;
  try {
    return localStorage.getItem(RECOVERY_CARD_KEY + userId) !== RECOVERY_CARD;
  } catch {
    return false; // storage blocked: don't nag
  }
}

export function markRecoveryCardSeen(userId: string) {
  try {
    localStorage.setItem(RECOVERY_CARD_KEY + userId, RECOVERY_CARD);
  } catch {
    // private mode: it may open again next time, which is fine
  }
}

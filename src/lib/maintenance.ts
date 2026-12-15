// A database maintenance window, announced on a card that opens by itself once for each member
// (src/components/NoticeCards.tsx, src/App.tsx) until the maintenance is over. To announce the next
// one, change MAINTENANCE (a new id shows it again to everyone).
// No pictures are imported here, so the e2e tests can use it.

export const MAINTENANCE = {
  id: '2026-12-15-database',
  // Philippine time (UTC+8); each member sees it in their own time zone
  start: '2026-12-15T22:15:00+08:00',
  end: '2026-12-15T23:15:00+08:00',
};
export const MAINTENANCE_KEY = 'rooted.maintenanceSeen.';

const endsAt = () => new Date(MAINTENANCE.end).getTime();
const startsAt = () => new Date(MAINTENANCE.start).getTime();

/** It's still to come, or happening now. */
export const maintenanceAhead = (now = Date.now()) => now < endsAt();
/** It's happening now. */
export const maintenanceNow = (now = Date.now()) => now >= startsAt() && now < endsAt();

/** The card should open by itself for this member: the maintenance isn't over, and they haven't seen it here. */
export function maintenanceDue(userId: string | null | undefined, now = Date.now()): boolean {
  if (!userId || !maintenanceAhead(now)) return false;
  try {
    return localStorage.getItem(MAINTENANCE_KEY + userId) !== MAINTENANCE.id;
  } catch {
    return false; // storage blocked: don't nag
  }
}

export function markMaintenanceSeen(userId: string) {
  try {
    localStorage.setItem(MAINTENANCE_KEY + userId, MAINTENANCE.id);
  } catch {
    // private mode: it may open again next time, which is fine
  }
}

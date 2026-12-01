// Helpers for the Christmas event (src/lib/event.ts): its tasks only count during the event, so a
// test that wins an item sets the browser's clock to a day in December, and gives a seeded
// account (e2e/seed.ts) the faith notes a task asks for.

import type { Page } from '@playwright/test';

/** A day during the Christmas event, at noon. */
export const EVENT_DAY = new Date(2026, 11, 5, 12, 0);

/** Before seed() and the page opening: the browser's date is a day during the event (timers keep running). */
export async function duringTheEvent(page: Page, at = EVENT_DAY) {
  await page.clock.setFixedTime(at);
}

/**
 * Before the page opens, after seed(): gives seeded account `k` (e2e-user-k) `perDay` more faith
 * notes (20 points each) on each of the last `days` days, today included. Once per test, so a
 * reload keeps what the test did. Along with the seed's own notes, a day with a seed note gets
 * one more.
 */
export async function faithNotes(page: Page, k: number, perDay: number, days = 1) {
  await page.addInitScript(
    ({ k, perDay, days }) => {
      const once = `e2e.faithNotes.${k}`;
      if (sessionStorage.getItem(once)) return;
      const db = JSON.parse(localStorage.getItem('rooted.v2') ?? 'null');
      if (!db) return;
      sessionStorage.setItem(once, '1');
      const id = `e2e-user-${k}`;
      const now = new Date();
      for (let d = 0; d < days; d++)
        for (let i = 0; i < perDay; i++) {
          const at = new Date(now.getFullYear(), now.getMonth(), now.getDate() - d, d ? 9 : 0, d ? i : i + 2);
          db.entries.push({ id: `${id}-faith-${d}-${i}`, user_id: id, subject: `Prayer ${d}-${i}`, note: 'Prayed and read the Bible.', points: 20, tags: [], created_at: at.toISOString() });
        }
      localStorage.setItem('rooted.v2', JSON.stringify(db));
    },
    { k, perDay, days },
  );
}

/**
 * Before the page opens, after seed(): seeded account `k` (e2e-user-k) has already claimed these
 * Christmas items (trial mode keeps claims in the browser). A finished task's items are only
 * theirs once claimed (src/lib/event.ts).
 */
export async function owns(page: Page, k: number, items: string[]) {
  await page.addInitScript(
    ({ k, items }) => {
      const once = `e2e.owns.${k}`;
      if (sessionStorage.getItem(once)) return;
      const db = JSON.parse(localStorage.getItem('rooted.v2') ?? 'null');
      if (!db) return;
      sessionStorage.setItem(once, '1');
      db.owned = { ...db.owned, [`e2e-user-${k}`]: items };
      localStorage.setItem('rooted.v2', JSON.stringify(db));
    },
    { k, items },
  );
}

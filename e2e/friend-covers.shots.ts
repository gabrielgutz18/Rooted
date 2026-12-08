// Pictures of profile covers in the Friends list (src/App.tsx, src/components/customize.css): one
// friend with each cover, and one without. Not part of the test suite (it only takes pictures);
// run it with a config that matches *.shots.ts. The pictures go to e2e/screenshots/friend-covers/
// (DIR=... to put them elsewhere, e.g. to compare before and after a change).

import { expect, test, type Page } from '@playwright/test';
import { seed } from './seed';

const SHOTS = `e2e/screenshots/${process.env.DIR ?? 'friend-covers'}`;
test.describe.configure({ timeout: 120_000 });

const COVERS = ['gifts', 'snowman', 'tree', 'cat', 'star', 'waving', 'david', 'jesus', 'aurora', 'bible'];

async function open(page: Page, hour: number) {
  await seed(page, [
    { name: 'Grace', streak: 6, lastNoteDaysAgo: 0, tree: 'sakura' }, // the admin, signed in
    { name: 'ameyyy', streak: 12, lastNoteDaysAgo: 0, session: false, tree: 'oak' },
    { name: 'Seysil', streak: 4, lastNoteDaysAgo: 1, session: false, tree: 'willow' },
    { name: 'Pecoccine', streak: 2, lastNoteDaysAgo: 0, session: false, tree: 'pine' },
    { name: 'Joy', streak: 9, lastNoteDaysAgo: 0, session: false, tree: 'oak' },
    { name: 'Ana', streak: 3, lastNoteDaysAgo: 2, session: false, tree: 'sakura' },
    { name: 'Ben', streak: 5, lastNoteDaysAgo: 0, session: false, tree: 'pine' },
    { name: 'Christopher Emmanuel', streak: 7, lastNoteDaysAgo: 0, session: false, tree: 'willow' },
    { name: 'Mara', streak: 4, lastNoteDaysAgo: 0, session: false, tree: 'sakura' },
    { name: 'Noel', streak: 8, lastNoteDaysAgo: 0, session: false, tree: 'oak' },
    { name: 'Ruth', streak: 3, lastNoteDaysAgo: 0, session: false, tree: 'pine' },
    { name: 'Lia', streak: 1, lastNoteDaysAgo: 0, session: false, tree: 'oak' }, // no cover (one more friend than covers)
  ]);
  // covers released to everyone, and each friend but the last has picked one
  await page.addInitScript((covers) => {
    const db = JSON.parse(localStorage.getItem('rooted.v2')!);
    db.users.forEach((u: { cover?: string }, k: number) => {
      if (k >= 1 && k <= covers.length) u.cover = covers[k - 1];
    });
    db.released = ['profile_covers'];
    localStorage.setItem('rooted.v2', JSON.stringify(db));
  }, COVERS);
  await page.goto(`/?hour=${hour}`);
  await expect(page.getByText('Trial mode · this browser only')).toBeVisible();
  await expect(page.locator('#side-menu .friend.has-cover')).toHaveCount(COVERS.length);
  await page.waitForTimeout(900); // the moving ones a little way in
}

const list = (page: Page) => page.locator('#side-menu .friend-list');

for (const [when, hour] of [['day', 12], ['night', 21]] as const) {
  test(`the Friends list with covers, ${when}`, async ({ page }) => {
    await open(page, hour);
    await list(page).screenshot({ path: `${SHOTS}/desktop-${when}.png` });
  });
}

test('the Friends list with covers, on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page, 12);
  await page.getByRole('button', { name: /Menu/ }).first().click();
  await list(page).scrollIntoViewIfNeeded();
  await list(page).screenshot({ path: `${SHOTS}/phone-day.png` });
});

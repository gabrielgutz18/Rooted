// Pictures of profile covers on the hover card (src/components/ProfileCard.tsx): friends with
// covers in the Friends list, one of them hovered. Not part of the test suite (it only takes
// pictures); run it with a config that matches *.shots.ts. The pictures go to
// e2e/screenshots/covers-hover/.

import { expect, test, type Page } from '@playwright/test';
import { seed } from './seed';

const SHOTS = 'e2e/screenshots/covers-hover';
test.describe.configure({ timeout: 120_000 });

async function open(page: Page, hour: number) {
  await seed(page, [
    { name: 'Grace', streak: 6, lastNoteDaysAgo: 0, tree: 'sakura' }, // the admin, signed in
    { name: 'Joy', streak: 12, lastNoteDaysAgo: 0, session: false, tree: 'oak' },
    { name: 'Ana', streak: 4, lastNoteDaysAgo: 1, session: false, tree: 'willow' },
    { name: 'Ben', streak: 2, lastNoteDaysAgo: 0, session: false, tree: 'pine' },
  ]);
  // covers released to everyone, and each friend has picked one
  await page.addInitScript(() => {
    const db = JSON.parse(localStorage.getItem('rooted.v2')!);
    const covers = ['star', 'david', 'jesus', 'cat'];
    db.users.forEach((u: { cover?: string }, k: number) => (u.cover = covers[k]));
    db.released = ['profile_covers'];
    localStorage.setItem('rooted.v2', JSON.stringify(db));
  });
  await page.goto(`/?hour=${hour}`);
  await expect(page.getByText('Trial mode · this browser only')).toBeVisible();
  await expect(page.locator('#side-menu .friend.has-cover')).toHaveCount(4); // the three friends, and you (Grace has one too)
}

/** The menu and the card beside it, together. */
async function menuAndCard(page: Page, path: string) {
  const card = page.locator('.pcard');
  const menu = (await page.locator('#side-menu').boundingBox())!;
  const box = (await card.boundingBox())!;
  const top = Math.max(0, Math.min(menu.y, box.y - 260));
  await page.screenshot({
    path,
    clip: { x: menu.x, y: top, width: box.x + box.width + 24 - menu.x, height: Math.min(menu.height, box.y + box.height + 40 - top) },
  });
}

for (const [when, hour] of [['day', 12], ['night', 21]] as const) {
  test(`hovering a friend with a legendary cover, ${when}`, async ({ page }) => {
    await open(page, hour);
    await page.waitForTimeout(1500); // the page's colours ease to the hour
    await page.locator('#side-menu .friend', { hasText: 'Joy' }).hover();
    const card = page.getByRole('dialog', { name: 'Joy’s profile' });
    await expect(card.locator('.pcard-cover canvas')).toHaveAttribute('data-cover', 'david');
    // a few moments of the fight, so one of them shows the stone in flight
    for (const [k, wait] of [700, 1300, 1400].entries()) {
      await page.waitForTimeout(wait);
      await card.screenshot({ path: `${SHOTS}/${when}-card-${k + 1}.png` });
    }
    await menuAndCard(page, `${SHOTS}/${when}-menu-and-card.png`);
  });
}

test('hovering your own name: your card with your cover', async ({ page }) => {
  await open(page, 12);
  await page.waitForTimeout(1500);
  await page.locator('.side-me').hover();
  const card = page.getByRole('dialog', { name: /Grace/ });
  await expect(card.locator('.pcard-cover canvas')).toHaveAttribute('data-cover', 'star');
  await page.waitForTimeout(1200);
  await card.screenshot({ path: `${SHOTS}/own-card.png` });
  await menuAndCard(page, `${SHOTS}/own-menu-and-card.png`);
});

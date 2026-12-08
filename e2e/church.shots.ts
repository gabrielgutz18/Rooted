// Pictures for the 8 December 2026 update notice (src/lib/updates.ts; copies live in
// src/assets/updates/): friends with their church, one's card open, and the two new legendary
// covers. Not part of the test suite (it only takes pictures); run it with a config that matches
// *.shots.ts. The pictures go to e2e/screenshots/church-notice/.

import { expect, test, type Page } from '@playwright/test';
import { seed } from './seed';

const SHOTS = 'e2e/screenshots/church-notice';
test.use({ deviceScaleFactor: 2 });

async function open(page: Page, users: Record<string, unknown>[], released: string[] = []) {
  await seed(page, [
    { name: 'Grace', streak: 6, lastNoteDaysAgo: 0, tree: 'sakura' }, // signed in
    { name: 'Joy', streak: 12, lastNoteDaysAgo: 0, session: false, tree: 'sakura' },
    { name: 'Mark', streak: 4, lastNoteDaysAgo: 0, session: false, tree: 'oak' },
    { name: 'Ana', streak: 2, lastNoteDaysAgo: 0, session: false, tree: 'pine' },
  ]);
  await page.addInitScript(
    ([list, out]) => {
      const db = JSON.parse(localStorage.getItem('rooted.v2')!);
      (list as object[]).forEach((u, k) => Object.assign(db.users[k + 1], u));
      db.released = out;
      localStorage.setItem('rooted.v2', JSON.stringify(db));
    },
    [users, released] as const,
  );
  await page.goto('/?hour=10&tree=sakura');
  await expect(page.getByText('Trial mode · this browser only')).toBeVisible();
  await page.waitForTimeout(1500); // the page's colours ease to the hour
}

test('friends with their church, and a card', async ({ page }) => {
  // profile covers out, so the card's band doesn't say "Soon"
  await open(
    page,
    [
      { church: 'Christ-Centered Church', avatar: 'sunflower.sky' },
      { church: 'Grace Community Church', avatar: 'guitar.lemon' },
      { church: 'Living Word Fellowship', avatar: 'dove.rose' },
    ],
    ['profile_covers'],
  );
  await page.locator('.friend', { hasText: 'Joy' }).hover();
  const card = page.getByRole('dialog', { name: /Joy/ });
  await expect(card).toBeVisible();
  await page.waitForTimeout(400);
  const list = (await page.locator('.friend-list').boundingBox())!;
  const c = (await card.boundingBox())!;
  const top = Math.min(list.y, c.y) - 12;
  await page.screenshot({ path: `${SHOTS}/church-friends.png`, clip: { x: 4, y: top, width: c.x + c.width + 10 - 4, height: c.y + c.height + 14 - top } });
});

test('the two new covers', async ({ page }) => {
  await open(page, [{ cover: 'aurora', avatar: 'sunflower.sky' }, { cover: 'bible', avatar: 'guitar.lemon' }], ['profile_covers']);
  // the Bible lies open, its pages turning (its loop is 8.2 seconds, on the page's clock)
  await page.waitForFunction(() => { const u = performance.now() % 8200; return u >= 6500 && u < 6650; }, undefined, { polling: 'raf' });
  const a = (await page.locator('.friend', { hasText: 'Joy' }).boundingBox())!;
  const b = (await page.locator('.friend', { hasText: 'Mark' }).boundingBox())!;
  await page.screenshot({ path: `${SHOTS}/new-covers.png`, clip: { x: a.x - 4, y: Math.min(a.y, b.y) - 4, width: a.width + 8, height: Math.abs(b.y - a.y) + b.height + 8 } });
});

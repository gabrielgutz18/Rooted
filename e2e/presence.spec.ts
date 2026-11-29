// The dot beside each person's icon (src/lib/presence.ts, src/components/StatusDot.tsx): green while
// you use the app, yellow when it's hidden or untouched for 5 minutes, red when someone isn't in
// it. Trial mode has nobody else online, so friends show red and your own dot follows you.

import { expect, test, type Page } from '@playwright/test';
import { seed } from './seed';

const SHOTS = 'e2e/screenshots/presence';

test.beforeEach(({ page }) => {
  page.on('pageerror', (err) => {
    throw err;
  });
});

/** Grace is signed in; Mark is a friend in the same browser. */
async function open(page: Page) {
  await seed(page, [
    { name: 'Grace', streak: 3, lastNoteDaysAgo: 0 },
    { name: 'Mark', streak: 5, lastNoteDaysAgo: 0, session: false, tree: 'sakura' },
  ]);
  await page.goto('/');
  await expect(page.getByText(/^Trial mode · (this browser only|sa browser na ito lang)$/)).toBeAttached();
}

const myDot = (page: Page) => page.locator('#side-menu .side-me .status-dot');
const markDot = (page: Page) => page.locator('#side-menu .friend', { hasText: 'Mark' }).locator('.status-dot');

/** The page as the browser shows it when you switch to another tab or app (or back). */
async function setHidden(page: Page, hidden: boolean) {
  await page.evaluate((h) => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (h ? 'hidden' : 'visible') });
    document.dispatchEvent(new Event('visibilitychange'));
  }, hidden);
}

test('your dot is green while you use the app, yellow when you switch away, green again when you come back', async ({ page }) => {
  await open(page);
  await expect(myDot(page)).toHaveAttribute('data-status', 'active');
  await expect(myDot(page)).toHaveAttribute('aria-label', 'Active now');
  // nobody else is in the app (trial mode): friends are red
  await expect(markDot(page)).toHaveAttribute('data-status', 'inactive');
  await expect(page.getByRole('button', { name: /Mark.*Offline/ })).toBeVisible();
  await page.locator('#side-menu .side-brand').screenshot({ path: `${SHOTS}/me-active.png` });
  await page.locator('#side-menu .friend-list').screenshot({ path: `${SHOTS}/friends.png` });

  await setHidden(page, true);
  await expect(myDot(page)).toHaveAttribute('data-status', 'away');
  await expect(myDot(page)).toHaveAttribute('aria-label', 'Away');
  await page.locator('#side-menu .side-brand').screenshot({ path: `${SHOTS}/me-away.png` });

  await setHidden(page, false);
  await expect(myDot(page)).toHaveAttribute('data-status', 'active');
});

test('5 minutes without touching the app: away; moving the mouse: active again', async ({ page }) => {
  await page.clock.install();
  await open(page);
  await expect(myDot(page)).toHaveAttribute('data-status', 'active');

  await page.clock.fastForward('04:00');
  await expect(myDot(page)).toHaveAttribute('data-status', 'active');
  await page.clock.fastForward('01:30');
  await expect(myDot(page)).toHaveAttribute('data-status', 'away');

  await page.mouse.move(400, 300);
  await page.mouse.move(420, 320);
  await expect(myDot(page)).toHaveAttribute('data-status', 'active');
});

test("the admin's member list has the dots too", async ({ page }) => {
  await open(page);
  await page.getByRole('button', { name: 'More' }).click();
  await page.getByRole('button', { name: 'Admin · users' }).click();
  const rows = page.locator('.table tbody tr');
  await expect(rows.filter({ hasText: 'Grace' }).locator('.status-dot')).toHaveAttribute('data-status', 'active');
  await expect(rows.filter({ hasText: 'Mark' }).locator('.status-dot')).toHaveAttribute('data-status', 'inactive');
  await page.locator('.table').screenshot({ path: `${SHOTS}/admin.png` });
});

test('a profile says it in words, in English and Tagalog', async ({ page }) => {
  await open(page);
  await page.getByRole('button', { name: 'My profile' }).click();
  const mine = page.locator('#side-menu').getByRole('region', { name: 'Your profile' });
  await expect(mine.locator('.status-line')).toHaveText('Active now');
  await expect(mine.locator('.status-line .status-dot')).toHaveAttribute('data-status', 'active');
  await page.locator('#side-menu').screenshot({ path: `${SHOTS}/profile.png` });
  await mine.getByRole('button', { name: /Back/ }).click();

  // a friend's profile, while visiting their tree
  await page.locator('#side-menu .friend', { hasText: 'Mark' }).click();
  await page.getByRole('button', { name: 'View profile' }).click();
  await expect(page.locator('#side-menu .status-line')).toHaveText('Offline');

  await page.getByRole('button', { name: 'Tagalog' }).click();
  await expect(page.locator('#side-menu .status-line')).toHaveText('Offline');
});

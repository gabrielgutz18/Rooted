// The side menu's size and line-up (src/styles.css, src/components/ComingSoon.tsx,
// src/components/ProfilePanel.tsx): nothing in it is wider than the menu (so nothing is cut off
// on its right), and your profile in it keeps a name and its check on one line, the stats'
// labels on one line, and each fact's value beside its Change button.
// Screenshots land in e2e/screenshots/side-menu/.

import { expect, test, type Page } from '@playwright/test';
import { seed } from './seed';

const SHOTS = 'e2e/screenshots/side-menu';

test.beforeEach(async ({ page }) => {
  page.on('pageerror', (err) => {
    throw err;
  });
  // the first account is the developer (verified check, "Rooted's developer")
  await seed(page, [
    { name: 'Gabrlrtx', streak: 18, lastNoteDaysAgo: 0, tree: 'bombax', headStart: 400 },
    { name: 'Grace', streak: 4, lastNoteDaysAgo: 1, session: false, tree: 'sakura' },
  ]);
  await page.addInitScript(() => {
    const db = JSON.parse(localStorage.getItem('rooted.v2') ?? '{}');
    if (db.users?.[0]) db.users[0].avatar = 'owl.night';
    localStorage.setItem('rooted.v2', JSON.stringify(db));
  });
});

/** Nothing in the menu is wider than it: no sideways scrolling, nothing cut off on the right. */
async function fits(page: Page) {
  const side = page.locator('#side-menu');
  const { scroll, client } = await side.evaluate((el) => ({ scroll: el.scrollWidth, client: el.clientWidth }));
  expect(scroll).toBeLessThanOrEqual(client);
  const right = await side.evaluate((el) => el.getBoundingClientRect().right);
  for (const el of await side.locator('.side-link, .friend, .soon-note .btn, .soon-note p').all()) {
    const box = (await el.boundingBox())!;
    expect(box.x + box.width).toBeLessThanOrEqual(right);
  }
}

/** The tops of two elements are on the same line (within a few px). */
async function sameLine(a: ReturnType<Page['locator']>, b: ReturnType<Page['locator']>) {
  const [ba, bb] = [(await a.boundingBox())!, (await b.boundingBox())!];
  expect(Math.abs(ba.y + ba.height / 2 - (bb.y + bb.height / 2))).toBeLessThan(ba.height);
}

test('the menu is wide enough for everything in it, at night, with Profile customization open', async ({ page }) => {
  await page.goto('/?hour=21');
  await expect(page.getByText('Trial mode · this browser only')).toBeAttached();
  const side = page.locator('#side-menu');
  expect((await side.boundingBox())!.width).toBeGreaterThanOrEqual(290);
  await side.getByRole('button', { name: /^Profile customization/ }).click();
  await expect(side.getByRole('button', { name: 'Peek at the Christmas ones' })).toBeVisible();
  await fits(page);
  await page.waitForTimeout(1500); // the page's colours ease to night
  await side.screenshot({ path: `${SHOTS}/1-menu-night.png` });
  await page.screenshot({ path: `${SHOTS}/1b-page-night.png` });
});

test('your profile in the menu lines up', async ({ page }) => {
  await page.goto('/?hour=21');
  await expect(page.getByText('Trial mode · this browser only')).toBeAttached();
  const side = page.locator('#side-menu');
  await side.getByRole('button', { name: /^My profile/ }).click();
  const profile = side.getByRole('region', { name: 'Your profile' });
  await expect(profile).toBeVisible();
  await fits(page);
  // the name and its check on one line
  const name = profile.locator('.profile-name');
  await sameLine(name.locator('.verified-badge'), name);
  // each stat's label on one line
  for (const label of await profile.locator('.stat-label').all()) {
    const box = (await label.boundingBox())!;
    expect(box.height).toBeLessThan(20);
  }
  // each value beside its Change button
  for (const fact of ['Your name', 'Tree', 'Your icon']) {
    const row = profile.locator('.profile-facts > div', { has: page.locator('dt', { hasText: fact }) }).locator('dd');
    const [text, button] = [(await row.boundingBox())!, (await row.getByRole('button').boundingBox())!];
    expect(button.y, fact).toBeLessThan(text.y + 12); // not wrapped onto a line of its own
  }
  await expect(profile.locator('.profile-facts > div', { has: page.locator('dt', { hasText: 'Your icon' }) }).locator('dd')).toContainText('Owl · Night');
  await page.waitForTimeout(1500);
  await side.screenshot({ path: `${SHOTS}/2-profile-night.png` });
});

test('on a phone the menu opens wider too, and fits the screen', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/?hour=11');
  await expect(page.getByText('Trial mode · this browser only')).toBeAttached();
  await page.locator('.menu-btn').click();
  const side = page.locator('#side-menu');
  await expect(side).toHaveClass(/is-open/);
  await page.waitForTimeout(400);
  const box = (await side.boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.width).toBeGreaterThanOrEqual(300);
  expect(box.x + box.width).toBeLessThanOrEqual(390);
  await side.getByRole('button', { name: /^Profile customization/ }).click();
  await fits(page);
  await page.screenshot({ path: `${SHOTS}/3-phone.png` });
});

// The developer's blue verified check: by their name wherever members see it, and nobody else's.

import { expect, test } from '@playwright/test';
import { seed } from './seed';

const SHOTS = 'e2e/screenshots';
const BADGE = 'Verified: Rooted’s developer';

test('the developer has a blue verified check by their name; other members do not', async ({ page }) => {
  page.on('pageerror', (err) => {
    throw err;
  });
  // the first account is the admin: Grace is the developer here
  await seed(page, [
    { name: 'Grace', streak: 3, lastNoteDaysAgo: 0, headStart: 2000 },
    { name: 'Ben', streak: 1, lastNoteDaysAgo: 0, session: false },
  ]);
  await page.goto('/?hour=10');
  const menu = page.locator('#side-menu');

  // Grace: by her own name in the menu, and on her profile with the words beside it
  await expect(menu.locator('.side-me').getByRole('img', { name: BADGE })).toBeVisible();
  await expect(menu.locator('.friend', { hasText: 'Ben' }).getByRole('img', { name: BADGE })).toHaveCount(0);
  await menu.getByRole('button', { name: /^My profile/ }).click();
  const mine = menu.getByRole('region', { name: 'Your profile' });
  await expect(mine.locator('.profile-name').getByRole('img', { name: BADGE })).toBeVisible();
  await expect(mine.locator('.verified-role')).toHaveText('Rooted’s developer');
  await menu.screenshot({ path: `${SHOTS}/verified-own-profile.png` });

  // Ben sees it by Grace's name in the friends list, on her tree and on her profile
  await page.evaluate(() => {
    const db = JSON.parse(localStorage.getItem('rooted.v2')!);
    db.session = 'e2e-user-1';
    localStorage.setItem('rooted.v2', JSON.stringify(db));
  });
  await page.reload();
  await expect(menu.locator('.side-me').getByRole('img', { name: BADGE })).toHaveCount(0); // not on Ben
  const grace = menu.locator('.friend', { hasText: 'Grace' });
  await expect(grace.getByRole('img', { name: BADGE })).toBeVisible();
  await grace.screenshot({ path: `${SHOTS}/verified-friend.png` });
  await grace.click();
  await expect(page.getByRole('heading', { name: 'Grace’s progress' }).getByRole('img', { name: BADGE })).toBeVisible();
  await page.getByRole('button', { name: 'View profile' }).click();
  const theirs = menu.getByRole('region', { name: 'Grace’s profile' });
  await expect(theirs.locator('.profile-name').getByRole('img', { name: BADGE })).toBeVisible();
  await expect(theirs.locator('.verified-role')).toHaveText('Rooted’s developer');
  await theirs.locator('.profile-head').screenshot({ path: `${SHOTS}/verified-their-profile.png` });

  // in Tagalog too
  await page.keyboard.press('Escape');
  await page.evaluate(() => localStorage.setItem('rooted.lang', 'tl'));
  await page.reload();
  await expect(menu.locator('.friend', { hasText: 'Grace' }).getByRole('img', { name: 'Beripikado: ang developer ng Rooted' })).toBeVisible();
});

test('About the developer has the check by the name', async ({ page }) => {
  await page.goto('/developer');
  await expect(page.getByRole('heading', { level: 1, name: 'Hi, I’m Gabriel' }).getByRole('img', { name: BADGE })).toBeVisible();
  await page.locator('.dev-head').screenshot({ path: `${SHOTS}/verified-developer-page.png` });
});

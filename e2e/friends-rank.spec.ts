// You in the Friends list (src/App.tsx): ranked among your friends by points, with your place
// (#1, #2…) and a "You" tag, kept up to date as your own notes add points.

import { expect, test, type Page } from '@playwright/test';
import { seed, type SeedUser } from './seed';

async function open(page: Page, users: SeedUser[]) {
  page.on('pageerror', (err) => {
    throw err;
  });
  await seed(page, users);
  await page.goto('/');
  await expect(page.getByText('Trial mode · this browser only')).toBeVisible(); // never the real database
}

const side = (page: Page) => page.locator('#side-menu');

test('you are ranked among your friends, and move up as your notes add points', async ({ page }) => {
  await open(page, [
    { name: 'Grace', streak: 1, lastNoteDaysAgo: 1, headStart: 1000 }, // signed in: 1020
    { name: 'Joy', streak: 1, lastNoteDaysAgo: 0, headStart: 1001, session: false }, // 1021, just above
    { name: 'Ben', streak: 1, lastNoteDaysAgo: 0, headStart: 400, session: false }, // 420
  ]);
  await expect(side(page).locator('.friend-name')).toHaveText([/^Joy/, /^Grace.*You$/, /^Ben/]);
  await expect(side(page).locator('.friend-rank')).toHaveText(['#1', '#2', '#3']);
  await expect(side(page).locator('.friend.is-me')).toHaveCount(1);
  await expect(side(page).locator('.friend.is-me .friend-meta')).toContainText('#2');
  await expect(side(page).locator('.friend.is-me .friend-meta')).toContainText('1020');
  await expect(side(page).locator('.friend-empty')).toHaveCount(0);

  // a note today: past Joy, straight away
  await page.getByLabel('Subject', { exact: true }).fill('Morning prayer');
  await page.getByLabel('Note', { exact: true }).fill('Prayed for my family this morning and read Psalm 23. Thankful that the Lord is my shepherd.');
  await page.getByRole('button', { name: 'Save note' }).click();
  await expect(side(page).locator('.friend-name')).toHaveText([/^Grace.*You$/, /^Joy/, /^Ben/]);
  await expect(side(page).locator('.friend.is-me .friend-meta')).toContainText('#1');

  // a friend's tree, then yours again from your own row
  await side(page).locator('.friend', { hasText: 'Joy' }).click();
  await expect(side(page).locator('.friend.is-on')).toHaveText(/Joy/);
  await side(page).locator('.friend.is-me').click();
  await expect(side(page).locator('.friend.is-on')).toHaveCount(0);
});

test('on your own, you are in the list, with the note that no one else has a tree yet', async ({ page }) => {
  await open(page, [{ name: 'Grace', streak: 3, lastNoteDaysAgo: 0 }]);
  await expect(side(page).locator('.friend')).toHaveCount(1);
  await expect(side(page).locator('.friend.is-me .friend-rank')).toHaveText('#1');
  await expect(side(page).getByText('No one else has planted a tree yet.')).toBeVisible();
});

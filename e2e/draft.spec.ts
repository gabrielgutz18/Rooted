// A note being written is kept on this device as it's typed (src/lib/draft.ts): a refresh
// brings it back, and saving it leaves the boxes empty for the next one, after a refresh too.

import { expect, test, type Page } from '@playwright/test';
import { seed } from './seed';

// by role: getByLabel would read the typed words as part of the wrapping label
const subjectBox = (page: Page) => page.locator('.composer').getByRole('textbox', { name: 'Subject', exact: true });
const noteBox = (page: Page) => page.locator('.composer').getByRole('textbox', { name: 'Note', exact: true });

test('a note not saved yet survives a refresh, and is gone once it is saved', async ({ page }) => {
  page.on('pageerror', (err) => {
    throw err;
  });
  await seed(page, [{ name: 'Grace', streak: 2, lastNoteDaysAgo: 1 }]);
  await page.goto('/');
  await expect(page.getByText('Trial mode · this browser only')).toBeVisible();

  await subjectBox(page).fill('Morning prayer');
  await noteBox(page).fill('Prayed for my family and read Psalm 23 before work.');
  await page.reload();
  await expect(subjectBox(page)).toHaveValue('Morning prayer');
  await expect(noteBox(page)).toHaveValue('Prayed for my family and read Psalm 23 before work.');

  await page.getByRole('button', { name: 'Save note' }).click();
  await expect(page.locator('.note', { has: page.getByRole('heading', { name: 'Morning prayer', exact: true }) })).toBeVisible();
  await expect(noteBox(page)).toHaveValue('');
  await page.reload();
  await expect(page.locator('.note', { has: page.getByRole('heading', { name: 'Morning prayer', exact: true }) })).toBeVisible();
  await expect(subjectBox(page)).toHaveValue('');
  await expect(noteBox(page)).toHaveValue('');
});

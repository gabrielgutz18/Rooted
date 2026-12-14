// The installed app's shortcuts (public/manifest.webmanifest → src/lib/launch.ts): /?open=note
// opens it ready to write today's note, /?open=bible with the Bible open. Either way the
// ?open= is taken out of the address, so a refresh doesn't do it again, and the other ?…
// previews are kept.

import { expect, test, type Page } from '@playwright/test';
import { seed } from './seed';

const subjectBox = (page: Page) => page.locator('.composer').getByRole('textbox', { name: 'Subject', exact: true });
const reader = (page: Page) => page.getByRole('dialog', { name: 'Bible' });

test.beforeEach(async ({ page }) => {
  page.on('pageerror', (err) => {
    throw err;
  });
  await seed(page, [{ name: 'Grace', streak: 2, lastNoteDaysAgo: 1 }]);
});

test('"Write today\'s note" opens with the subject box ready to type in', async ({ page }) => {
  await page.goto('/?open=note&hour=9');
  await expect(subjectBox(page)).toBeFocused();
  await expect(subjectBox(page)).toBeInViewport();
  expect(new URL(page.url()).search).toBe('?hour=9');

  await page.reload();
  await expect(page.getByText('Trial mode · this browser only')).toBeVisible();
  await expect(subjectBox(page)).not.toBeFocused();
});

test('"Read the Bible" opens with the Bible open', async ({ page }) => {
  await page.goto('/?open=bible');
  await expect(reader(page)).toBeVisible();
  expect(new URL(page.url()).search).toBe('');
});

test('without a shortcut, or with one it does not know, the app opens as usual', async ({ page }) => {
  await page.goto('/?open=somewhere');
  await expect(page.getByText('Trial mode · this browser only')).toBeVisible();
  await expect(reader(page)).toHaveCount(0);
  await expect(subjectBox(page)).not.toBeFocused();
  expect(new URL(page.url()).search).toBe('');
});

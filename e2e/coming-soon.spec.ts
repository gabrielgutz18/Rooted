// Menu → Decorations and Profile customization (src/components/ComingSoon.tsx): not built yet, so
// each has a "Soon" tag and opens a short "Coming soon" note under it. Until Christmas the note
// can open the Christmas special's teaser, which shows the Christmas decorations and covers.

import { expect, test, type Page } from '@playwright/test';
import { seed } from './seed';
import { christmasOn } from '../src/lib/christmas';

const SHOTS = 'e2e/screenshots/coming-soon';

async function open(page: Page) {
  page.on('pageerror', (err) => {
    throw err;
  });
  await seed(page, [{ name: 'Grace', streak: 3, lastNoteDaysAgo: 0 }]);
  await page.goto('/');
  await expect(page.getByText(/^Trial mode · (this browser only|sa browser na ito lang)$/)).toBeAttached();
}

const nav = (page: Page) => page.locator('#side-menu').getByRole('navigation');

test('Decorations and Profile customization say Soon, and open a Coming soon note', async ({ page }) => {
  await open(page);
  const decorations = nav(page).getByRole('button', { name: /^Decorations/ });
  const customize = nav(page).getByRole('button', { name: /^Profile customization/ });
  await expect(decorations.locator('.soon-tag')).toHaveText('Soon');
  await expect(customize.locator('.soon-tag')).toHaveText('Soon');
  await expect(decorations).toHaveAttribute('aria-expanded', 'false');
  await page.waitForTimeout(300);
  await page.locator('#side-menu').screenshot({ path: `${SHOTS}/1-shut.png` });

  await decorations.click();
  await expect(decorations).toHaveAttribute('aria-expanded', 'true');
  const note = nav(page).locator('.soon', { has: page.getByRole('button', { name: /^Decorations/ }) }).locator('.soon-note');
  await expect(note.locator('.soon-title')).toHaveText('Coming soon');
  await expect(note).toContainText('Decorate the land around your tree.');

  await customize.click();
  await expect(customize).toHaveAttribute('aria-expanded', 'true');
  await expect(page.getByText('More ways to make your profile your own.')).toBeVisible();
  await page.waitForTimeout(300);
  await page.locator('#side-menu').screenshot({ path: `${SHOTS}/2-open.png` });

  // pressed again, the note shuts
  await decorations.click();
  await expect(decorations).toHaveAttribute('aria-expanded', 'false');
  await expect(page.getByText('Decorate the land around your tree.')).toHaveCount(0);
});

test('until Christmas, the note can open the Christmas preview', async ({ page }) => {
  test.skip(!christmasOn(), 'the Christmas special is over');
  await open(page);
  await nav(page).getByRole('button', { name: /^Decorations/ }).click();
  await page.getByRole('button', { name: 'Peek at the Christmas ones' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
});

test('in the phone menu, in Tagalog', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => localStorage.setItem('rooted.lang', 'tl'));
  await open(page);
  await page.locator('.menu-btn').click();
  const decorations = nav(page).getByRole('button', { name: /^Mga dekorasyon/ });
  await expect(decorations.locator('.soon-tag')).toHaveText('Malapit na');
  await decorations.click();
  await expect(page.getByText('Palamutian ang lupa sa paligid ng puno mo.')).toBeVisible();
  await nav(page).getByRole('button', { name: /^I-customize ang profile/ }).click();
  await expect(page.getByText('Mas maraming paraan para gawing sarili mo ang profile mo.')).toBeVisible();
  await page.waitForTimeout(300);
  await page.locator('#side-menu').screenshot({ path: `${SHOTS}/3-phone-tagalog.png` });
});

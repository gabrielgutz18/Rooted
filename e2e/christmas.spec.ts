// The Christmas special's teaser (src/components/ChristmasTeaser.tsx): everything coming in
// December as dark pixel silhouettes. It opens by itself once as the garden opens, before the
// newest update notice, and from Menu → More. Screenshots land in e2e/screenshots/christmas/.

import { expect, test, type Page } from '@playwright/test';
import { christmasOn } from '../src/lib/christmas';
import { seed } from './seed';
import { freshBrowser, letterRead } from './storage';

const SHOTS = 'e2e/screenshots/christmas';

test.skip(!christmasOn(), 'the Christmas special is over');

// a browser that has seen neither the teaser nor the newest update
test.use({ storageState: freshBrowser });
// the letter from the developer opens first and stands in for the teaser (e2e/letter.spec.ts); read here
test.beforeEach(({ page }) => letterRead(page));

async function open(page: Page, trial = 'Trial mode · this browser only') {
  page.on('pageerror', (err) => {
    throw err;
  });
  await seed(page, [{ name: 'Grace', streak: 12, lastNoteDaysAgo: 0, tree: 'bombax', headStart: 1300 }]);
  await page.goto('/?hour=21');
  await expect(page.getByText(trial)).toBeVisible();
}

const teaserOf = (page: Page, name = 'Christmas is coming to Rooted') => page.getByRole('dialog', { name });
const updates = (page: Page) => page.getByRole('dialog', { name: 'What’s new in Rooted' });

test('the teaser opens by itself first, once; the update notice follows it', async ({ page }) => {
  await open(page);
  const teaser = teaserOf(page);
  await expect(teaser).toBeVisible();
  await expect(updates(page)).toHaveCount(0); // it waits

  // every planned item, still a dark shape with ??? under it
  await expect(teaser.getByRole('heading', { name: 'A snowy plain' })).toBeVisible();
  await expect(teaser.getByRole('heading', { name: 'Decorations for your tree' })).toBeVisible();
  await expect(teaser.getByRole('heading', { name: 'Profile covers · Christmas edition' })).toBeVisible();
  await expect(teaser.getByRole('heading', { name: 'Legendary items' })).toBeVisible();
  const tiles = teaser.locator('.xmas-tile');
  await expect(tiles).toHaveCount(8 + 4 + 3);
  await expect(tiles.locator('.xmas-name')).toHaveText(Array(15).fill('???'));
  await expect(teaser.locator('.xmas-tile-legend')).toHaveCount(3);
  // the cover sits behind your own card, like in a friend's Friends list
  await expect(teaser.locator('.xmas-card')).toContainText('Grace');
  await expect(teaser.locator('.xmas-card')).toContainText('Bombax · Sapling');
  await page.waitForTimeout(900);
  await page.screenshot({ path: `${SHOTS}/1-opens-by-itself.png` });
  // the whole teaser in one picture, in a window tall enough to hold it
  await page.setViewportSize({ width: 1280, height: 2400 });
  await page.waitForTimeout(400);
  await teaser.screenshot({ path: `${SHOTS}/2-whole-teaser.png` });
  await page.setViewportSize({ width: 1280, height: 800 });

  // tapping a shape tells you what it is
  const deco = teaser.getByRole('button', { name: 'Guess this item' });
  await deco.nth(2).click();
  await expect(tiles.nth(2)).toHaveAccessibleName('Parol');
  await expect(tiles.nth(2).locator('.xmas-name')).toHaveText('Parol');
  await tiles.nth(14).click();
  await expect(tiles.nth(14).locator('.xmas-name')).toHaveText('David and Goliath');
  await teaser.locator('.xmas-grid-legend').scrollIntoViewIfNeeded();
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${SHOTS}/3-legendary-guessed.png` });

  // closed: the update notice opens next
  await teaser.getByRole('button', { name: 'Close' }).first().click();
  await expect(teaser).toHaveCount(0);
  await expect(updates(page)).toBeVisible();
  await page.keyboard.press('Escape');

  // opening the app again opens neither
  await page.reload();
  await expect(page.getByText('Trial mode · this browser only')).toBeVisible();
  await page.waitForTimeout(800);
  await expect(page.getByRole('dialog')).toHaveCount(0);

  // it still opens from Menu → More
  await page.getByRole('button', { name: /^More/ }).click();
  await page.getByRole('button', { name: 'Christmas special' }).click();
  await expect(teaser).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(teaser).toHaveCount(0);
});

test('on a phone it fits, and reads in Tagalog', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => localStorage.setItem('rooted.lang', 'tl'));
  await open(page, 'Trial mode · sa browser na ito lang');
  const teaser = teaserOf(page, 'Darating ang Pasko sa Rooted');
  await expect(teaser).toBeVisible();
  await expect(teaser.getByRole('heading', { name: 'Mga dekorasyon para sa iyong puno' })).toBeVisible();
  await expect(teaser.getByRole('heading', { name: 'Mga maalamat na item' })).toBeVisible();
  const box = (await teaser.boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(390);
  expect(box.y + box.height).toBeLessThanOrEqual(844);
  await page.waitForTimeout(900);
  await page.screenshot({ path: `${SHOTS}/4-phone-tagalog.png` });
  await teaser.locator('.xmas-card-demo').scrollIntoViewIfNeeded();
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${SHOTS}/5-phone-covers.png` });
});

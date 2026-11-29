// The letter from the developer (src/components/Letter.tsx, src/lib/letter.ts): an envelope with a
// star on its seal. Click or tap it and the cards come out: the thank-you first, then (until
// Christmas is over) the Christmas special. It opens by itself once, before the Christmas teaser
// and the update notice, and from Menu → More. Screenshots land in e2e/screenshots/letter/.

import { devices, expect, test, type Page } from '@playwright/test';
import { christmasOn } from '../src/lib/christmas';
import { seed } from './seed';
import { freshBrowser } from './storage';

const SHOTS = 'e2e/screenshots/letter';

async function open(page: Page, trial = /^Trial mode · (this browser only|sa browser na ito lang)$/) {
  page.on('pageerror', (err) => {
    throw err;
  });
  await seed(page, [{ name: 'Grace', streak: 3, lastNoteDaysAgo: 0 }]);
  await page.goto('/?hour=21');
  await expect(page.getByText(trial)).toBeAttached();
}

const letter = (page: Page, name = 'A letter for you') => page.getByRole('dialog', { name });
const topCard = (page: Page) => page.locator('.letter-card.is-top');
/** A click on the card's corner, away from its buttons. */
const nextCard = (page: Page) => topCard(page).click({ position: { x: 16, y: 16 } });

test.describe('in a browser that has never opened Rooted', () => {
  test.use({ storageState: freshBrowser });

  test('it opens by itself first, once; the cards come out one at a time', async ({ page }) => {
    await open(page);
    const box = letter(page);
    await expect(box).toBeVisible();
    // the others wait: the update notice comes after, and the teaser is in the letter
    await expect(page.getByRole('dialog', { name: 'What’s new in Rooted' })).toHaveCount(0);
    await expect(page.getByRole('dialog', { name: 'Christmas is coming to Rooted' })).toHaveCount(0);
    await expect(box.locator('.letter-hint')).toHaveText('Click the envelope to open it');
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${SHOTS}/1-envelope.png` });

    await box.getByRole('button', { name: 'Open the letter' }).click();
    await page.waitForTimeout(700); // the flap is open and the card is coming up
    await page.screenshot({ path: `${SHOTS}/2-opening.png` });

    // the thank-you first
    await expect(topCard(page)).toHaveClass(/card-thanks/);
    await expect(topCard(page)).toContainText('Dear Rooted Community,');
    await expect(topCard(page)).toContainText('With heartfelt gratitude,');
    await expect(topCard(page).locator('.card-sign')).toHaveText('Gabrlrtx');
    if (christmasOn()) {
      await expect(box.getByRole('button', { name: /Click the card to see the next one/ })).toBeVisible();
      await expect(box.getByRole('group')).toHaveAccessibleName('Card 1 of 2');
      await page.waitForTimeout(500);
      await page.screenshot({ path: `${SHOTS}/3-thank-you.png` });

      // then the Christmas special
      await nextCard(page);
      await expect(topCard(page)).toHaveClass(/card-christmas/);
      await expect(topCard(page)).toContainText('Christmas is coming to Rooted');
      await expect(box.getByRole('group')).toHaveAccessibleName('Card 2 of 2');
      await expect(box.getByRole('button', { name: /Click the card to see the first one again/ })).toBeVisible();
      await page.waitForTimeout(700);
      await page.screenshot({ path: `${SHOTS}/4-christmas.png` });

      // and round again
      await nextCard(page);
      await expect(topCard(page)).toHaveClass(/card-thanks/);
    }

    // closed: the update notice follows it; the teaser doesn't open as well
    await box.getByRole('button', { name: 'Close' }).click();
    await expect(box).toHaveCount(0);
    await expect(page.getByRole('dialog', { name: 'What’s new in Rooted' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);

    // once only
    await page.reload();
    await expect(page.getByText('Trial mode · this browser only')).toBeAttached();
    await page.waitForTimeout(800);
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });

  test('its Christmas card opens the teaser', async ({ page }) => {
    test.skip(!christmasOn(), 'the Christmas special is over');
    await open(page);
    await letter(page).getByRole('button', { name: 'Open the letter' }).click();
    await nextCard(page);
    await topCard(page).getByRole('button', { name: 'Take a first look' }).click();
    await expect(letter(page)).toHaveCount(0);
    await expect(page.getByRole('dialog', { name: 'Christmas is coming to Rooted' })).toBeVisible();
  });
});

test('Menu → More → A letter for you opens it again, and the keyboard works too', async ({ page }) => {
  await open(page); // the letter was read already (e2e/storage.ts)
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.getByRole('button', { name: /^More/ }).click();
  await page.getByRole('button', { name: 'A letter for you' }).click();
  const box = letter(page);
  await expect(box).toBeVisible();

  await box.getByRole('button', { name: 'Open the letter' }).focus();
  await page.keyboard.press('Enter');
  await expect(topCard(page)).toHaveClass(/card-thanks/);
  if (christmasOn()) {
    await page.keyboard.press('ArrowRight');
    await expect(topCard(page)).toHaveClass(/card-christmas/);
    await page.keyboard.press('ArrowLeft');
    await expect(topCard(page)).toHaveClass(/card-thanks/);
  }
  await page.keyboard.press('Escape');
  await expect(box).toHaveCount(0);
});

test.describe('on a phone, in Tagalog', () => {
  const { defaultBrowserType: _, ...pixel } = devices['Pixel 7']; // a phone's screen and touch, in the same browser
  test.use({ ...pixel, storageState: freshBrowser });

  test('tap the envelope, tap the card', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('rooted.lang', 'tl'));
    await open(page);
    const box = letter(page, 'Isang liham para sa iyo');
    await expect(box).toBeVisible();
    await expect(box.locator('.letter-hint')).toHaveText('I-tap ang sobre para buksan ito');
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${SHOTS}/5-phone-envelope.png` });

    await box.getByRole('button', { name: 'Buksan ang liham' }).tap();
    await expect(topCard(page)).toContainText('Mahal kong komunidad ng Rooted,');
    if (christmasOn()) {
      await expect(box.getByRole('button', { name: /I-tap ang card para makita ang susunod/ })).toBeVisible();
      await page.waitForTimeout(500);
      await page.screenshot({ path: `${SHOTS}/6-phone-thank-you.png` });
      await topCard(page).tap({ position: { x: 16, y: 16 } });
      await expect(topCard(page)).toContainText('Darating ang Pasko sa Rooted');
      await page.waitForTimeout(700);
      await page.screenshot({ path: `${SHOTS}/7-phone-christmas.png` });
    }
  });
});

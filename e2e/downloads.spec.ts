// Getting Rooted (src/components/Downloads.tsx, InstallDialog.tsx): the Android and Windows buttons
// and the iPhone link on the landing page, and Menu → Downloads. The browser's own install is only
// offered for the device in hand; anything else shows its steps.

import { statSync } from 'node:fs';
import { devices, expect, test, type Page } from '@playwright/test';
import { seed } from './seed';

const SHOTS = 'e2e/screenshots/downloads';
const WINDOWS = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36';
const MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36';
const dialog = (page: Page, name: string) => page.getByRole('dialog', { name });
const apk = (page: Page) => page.getByRole('link', { name: /APK/ });
const card = (page: Page) => page.locator('.landing-card');
const install = (page: Page) => page.getByRole('dialog').getByRole('button', { name: 'Install', exact: true });
const phone = (name: 'Pixel 7' | 'iPhone 14') => {
  const { userAgent, viewport, isMobile, hasTouch } = devices[name];
  return { userAgent, viewport, isMobile, hasTouch };
};

test.beforeEach(({ page }) => {
  page.on('pageerror', (err) => {
    throw err;
  });
});

/** The browser says it can show its own install prompt; counts how often it's asked to. */
const offerPrompt = (page: Page) =>
  page.evaluate(() => {
    const w = window as unknown as { asked: number };
    w.asked = 0;
    window.dispatchEvent(
      Object.assign(new Event('beforeinstallprompt', { cancelable: true }), {
        prompt: async () => void w.asked++,
        userChoice: Promise.resolve({ outcome: 'dismissed' }),
      }),
    );
  });
const asked = (page: Page) => page.evaluate(() => (window as unknown as { asked: number }).asked);

async function downloads(page: Page) {
  const [file] = await Promise.all([page.waitForEvent('download'), apk(page).click()]);
  expect(file.suggestedFilename()).toBe('Rooted.apk');
  expect(statSync(await file.path()).size).toBe(statSync('public/rooted.apk').size);
}

async function openFolder(page: Page) {
  await seed(page, [{ name: 'Grace', streak: 3, lastNoteDaysAgo: 0 }]);
  await page.goto('/');
  if (await page.locator('.menu-btn').isVisible()) await page.locator('.menu-btn').click();
  await page.locator('#side-menu').getByRole('button', { name: /^(Downloads|Mga download)/ }).click();
}
const links = (page: Page) => page.locator('#side-downloads .side-sub');

test.describe('on a Windows computer', () => {
  test.use({ userAgent: WINDOWS });

  test('the landing page: Windows installs from the browser, Android gives the APK, and the iPhone link its steps', async ({ page }) => {
    await page.goto('/');
    await expect(card(page).locator('.dl-btn')).toHaveText(['Download for Android', 'Download for Windows']);
    const ios = card(page).getByRole('button', { name: /iPhone or iPad/ });
    expect(await ios.evaluate((el) => [getComputedStyle(el).fontStyle, getComputedStyle(el).textDecorationLine])).toEqual(['italic', 'underline']);
    await page.screenshot({ path: `${SHOTS}/landing-desktop.png` });

    // no prompt to show yet: the steps
    const windows = card(page).getByRole('button', { name: 'Download for Windows' });
    await windows.click();
    await expect(dialog(page, 'Rooted for Windows').getByText('Install this site as an app')).toBeVisible();
    await expect(install(page)).toHaveCount(0);
    await page.screenshot({ path: `${SHOTS}/windows.png` });
    await page.keyboard.press('Escape');

    await offerPrompt(page);
    await windows.click();
    await expect.poll(() => asked(page)).toBe(1);
    await expect(page.getByRole('dialog')).toHaveCount(0);

    await offerPrompt(page);
    await card(page).getByRole('button', { name: 'Download for Android' }).click();
    await expect(dialog(page, 'Rooted for Android').getByText('Open this site on your Android phone')).toBeVisible();
    await expect(install(page)).toHaveCount(0); // it would install on this computer
    await downloads(page);
    await page.keyboard.press('Escape');

    await ios.click();
    const box = dialog(page, 'On an iPhone or iPad');
    await expect(box.getByRole('listitem')).toHaveCount(4);
    await expect(box.getByText('Add to Home Screen')).toBeVisible();
    await expect(install(page)).toHaveCount(0);
    await page.screenshot({ path: `${SHOTS}/ios-on-desktop.png` });
    expect(await asked(page)).toBe(0);
  });

  test('the end of the landing page has them too', async ({ page }) => {
    await page.goto('/');
    const end = page.locator('.landing-cta');
    await end.scrollIntoViewIfNeeded();
    await expect(end.locator('.dl-btn')).toHaveCount(2);
    await end.screenshot({ path: `${SHOTS}/landing-end.png` });
    await end.getByRole('button', { name: /iPhone or iPad/ }).click();
    await expect(dialog(page, 'On an iPhone or iPad')).toBeVisible();
  });

  test('Menu → Downloads: three ways in a folder of its own, remembered apart from More', async ({ page }) => {
    await openFolder(page);
    await expect(links(page)).toHaveText(['Android (APK)', 'Web-based', 'Windows']);
    await expect(page.locator('#side-more')).toHaveCount(0);
    await page.waitForTimeout(400);
    await page.locator('#side-menu').screenshot({ path: `${SHOTS}/menu.png` });
    await page.reload();
    await expect(links(page)).toHaveCount(3);
    await expect(page.locator('#side-more')).toHaveCount(0);

    await links(page).nth(0).click();
    await expect(dialog(page, 'Rooted for Android')).toBeVisible();
    await page.keyboard.press('Escape');

    await links(page).nth(2).click();
    await expect(dialog(page, 'Rooted for Windows')).toBeVisible();
    await page.keyboard.press('Escape');

    await offerPrompt(page);
    await links(page).nth(1).click();
    await expect(dialog(page, 'Install Rooted').getByRole('heading', { level: 3 })).toHaveText(['On this device', 'On an iPhone or iPad']);
    await page.screenshot({ path: `${SHOTS}/web.png` });
    await install(page).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    expect(await asked(page)).toBe(1);
  });

  test('once installed, only the ways for other devices are left', async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => window.dispatchEvent(new Event('appinstalled')));
    await expect(card(page).locator('.dl-btn')).toHaveText(['Download for Android']);
    await expect(card(page).getByRole('button', { name: /iPhone or iPad/ })).toBeVisible();
  });
});

test.describe('on a Mac', () => {
  test.use({ userAgent: MAC });

  test('Windows shows the steps for a Windows computer, and still a way to install here', async ({ page }) => {
    await page.goto('/');
    await offerPrompt(page);
    await card(page).getByRole('button', { name: 'Download for Windows' }).click();
    const box = dialog(page, 'Rooted for Windows');
    await expect(box.getByText('On your Windows computer')).toBeVisible();
    await expect(box.getByRole('heading', { level: 3 })).toHaveText(['On this device']);
    expect(await asked(page)).toBe(0);
    await install(page).click();
    expect(await asked(page)).toBe(1);
  });
});

test.describe('on an Android phone', () => {
  test.use(phone('Pixel 7'));

  test('Android offers the browser way and the APK; Windows never installs on the phone', async ({ page }) => {
    await page.goto('/');
    await offerPrompt(page);
    await page.waitForTimeout(400);
    await page.screenshot({ path: `${SHOTS}/landing-phone.png` });
    const android = card(page).getByRole('button', { name: 'Download for Android' });
    await android.click();
    const box = dialog(page, 'Rooted for Android');
    await expect(box.getByRole('heading', { level: 3 })).toHaveText(['From the browser (easiest)', 'As a file (APK)']);
    await downloads(page);
    expect(await asked(page)).toBe(0);
    await install(page).click();
    await expect(box).toHaveCount(0);
    expect(await asked(page)).toBe(1);

    // no prompt to show (any more): the steps instead
    await android.click();
    await expect(box.getByText('Open the browser menu')).toBeVisible();
    await expect(install(page)).toHaveCount(0);
    await page.keyboard.press('Escape');

    await offerPrompt(page);
    await card(page).getByRole('button', { name: 'Download for Windows' }).click();
    await expect(dialog(page, 'Rooted for Windows').getByText('On your Windows computer')).toBeVisible();
    await expect(install(page)).toHaveCount(0);
    expect(await asked(page)).toBe(0);
  });

  test('in Tagalog: the buttons, the menu, and nothing sticks out sideways', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await page.addInitScript(() => localStorage.setItem('rooted.lang', 'tl'));
    await page.goto('/');
    await expect(card(page).locator('.dl-btn')).toHaveText(['I-download sa Android', 'I-download sa Windows']);
    const tops = await card(page).locator('.dl-btn').evaluateAll((els) => els.map((el) => el.getBoundingClientRect().top));
    expect(tops[0], 'side by side').toBe(tops[1]);
    // under the card there's room for the tree, however tall the card is
    const room = await page.evaluate(() => document.querySelector('.landing-hero')!.getBoundingClientRect().bottom - document.querySelector('.landing-card')!.getBoundingClientRect().bottom);
    expect(room).toBeGreaterThan(250);
    await page.waitForTimeout(400);
    await page.screenshot({ path: `${SHOTS}/landing-phone-tl.png` });

    await openFolder(page);
    await expect(links(page)).toHaveText(['Android (APK)', 'Web-based', 'Windows']);
    for (const [i, title] of ['Rooted para sa Android', 'I-install ang Rooted', 'Rooted para sa Windows'].entries()) {
      await links(page).nth(i).click(); // (it shuts the menu)
      const box = dialog(page, title);
      await expect(box).toBeVisible();
      expect(await box.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0);
      await page.screenshot({ path: `${SHOTS}/phone-tl-${i}.png` });
      await page.keyboard.press('Escape');
      await page.locator('.menu-btn').click();
    }
  });
});

test.describe('on an iPhone', () => {
  test.use(phone('iPhone 14'));

  test('the small link, and Web-based in the menu, show how to save it to the Home Screen', async ({ page }) => {
    await page.goto('/');
    await card(page).getByRole('button', { name: /iPhone or iPad/ }).click();
    const box = dialog(page, 'On an iPhone or iPad');
    await expect(box.getByText('Add to Home Screen')).toBeVisible();
    await expect(apk(page)).toHaveCount(0);
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${SHOTS}/iphone.png` });

    await openFolder(page);
    await links(page).nth(1).click();
    await expect(dialog(page, 'Install Rooted').getByRole('listitem')).toHaveCount(4); // once, not twice
  });
});

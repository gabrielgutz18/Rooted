// The pictures in the downloads' update notice (src/lib/updates.ts): the install window on an
// Android phone and on an iPhone. Their copies live in src/assets/updates/ (android-app.png,
// iphone-save.png). Not part of the test suite (it only takes pictures); run it with a config that
// matches *.shots.ts. They go to e2e/screenshots/downloads/.

import { devices, test } from '@playwright/test';

const { isMobile, hasTouch } = devices['Pixel 7'];
test.use({ isMobile, hasTouch, viewport: { width: 412, height: 780 }, deviceScaleFactor: 2 });

for (const [name, device, button] of [
  ['android-app', 'Pixel 7', 'Download for Android'],
  ['iphone-save', 'iPhone 14', /iPhone or iPad/],
] as const) {
  test.describe(device, () => {
    test.use({ userAgent: devices[device].userAgent });

    test(name, async ({ page }) => {
      await page.goto('/?hour=10&tree=oak');
      if (device === 'Pixel 7')
        await page.evaluate(() =>
          window.dispatchEvent(
            Object.assign(new Event('beforeinstallprompt', { cancelable: true }), { prompt: async () => {}, userChoice: new Promise(() => {}) }),
          ),
        );
      await page.locator('.landing-card').getByRole('button', { name: button }).click();
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(800);
      await page.screenshot({ path: `e2e/screenshots/downloads/${name}.png` });
    });
  });
}

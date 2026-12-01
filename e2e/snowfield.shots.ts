// Pictures of the snowy plain (scenery, src/lib/decor.ts; drawn by src/scene/backdrop.ts) around
// several kinds of tree, by day and at night, and a close look at the horizon. Not part of the
// test suite (it only takes pictures); run it with a config that matches *.shots.ts. The
// pictures go to e2e/screenshots/snowfield/.

import { expect, test, type Page } from '@playwright/test';
import { seed } from './seed';

const SHOTS = 'e2e/screenshots/snowfield';
test.describe.configure({ timeout: 120_000 });

async function open(page: Page, tree: string, hour: number, snow: boolean) {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await seed(page, [{ name: 'Grace', streak: 4, lastNoteDaysAgo: 0, tree }]); // the admin has every item
  await page.addInitScript((snow) => {
    const none = { star: false, canes: false, lanterns: false, snowman: false, gifts: false };
    localStorage.setItem('rooted.decor.v1.e2e-user-0', JSON.stringify({ ...none, snowfield: snow }));
    localStorage.setItem('rooted.lights.v1.e2e-user-0', JSON.stringify({ on: false }));
    localStorage.setItem('rooted.balls.v1.e2e-user-0', JSON.stringify({ on: false }));
  }, snow);
  await page.goto(`/?hour=${hour}&snow=0`);
  await expect(page.locator('.hero-canvas')).toBeVisible();
  await page.waitForTimeout(1500);
}

for (const tree of ['oak', 'sakura', 'pine', 'maple', 'coconut', 'baobab'])
  for (const hour of [12, 21])
    test(`${tree} at ${hour}:00`, async ({ page }) => {
      await open(page, tree, hour, true);
      const hero = page.locator('.hero');
      await hero.screenshot({ path: `${SHOTS}/${tree}-${hour}.png` });
      const b = (await hero.boundingBox())!;
      // the horizon, close up: far hills, little trees, the meadow and the grass edge
      await page.screenshot({ path: `${SHOTS}/${tree}-${hour}-close.png`, clip: { x: b.x, y: b.y + b.height * 0.62, width: Math.min(560, b.width), height: b.height * 0.3 } });
    });

test('oak without the snowy plain, to compare', async ({ page }) => {
  await open(page, 'oak', 12, false);
  await page.locator('.hero').screenshot({ path: `${SHOTS}/oak-12-grass.png` });
});

// Pictures of trees after each pour (src/scene/engine.ts, drawWatered), on every kind of leaf, and
// at night. Not part of the test suite (it only takes pictures); run it with a config that matches
// *.shots.ts. They go to e2e/screenshots/watering/trees/.

import { expect, test } from '@playwright/test';
import { seed } from './seed';

const KINDS: [tree: string, hour: number, points: number, idle: number][] = [
  ['oak', 10, 4800, 16], ['sakura', 10, 4800, 16], ['pine', 10, 4800, 16], ['willow', 10, 4800, 16], ['coconut', 10, 4800, 16],
  ['bombax', 10, 4800, 16], ['coconut', 10, 20, 16], ['baobab', 10, 4800, 16], ['oak', 10, 20, 16], ['oak', 10, 4800, 7], ['maple', 21, 4800, 16],
];
for (const [tree, hour, headStart, idle] of KINDS)
  test(`${tree} at ${hour}, ${headStart} points, ${idle} days`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width: 900, height: 700 });
    await seed(page, [{ name: 'Grace', streak: 1, lastNoteDaysAgo: 0 }, { name: 'Ben', streak: 1, lastNoteDaysAgo: idle, headStart, tree, session: false }]);
    await page.goto(`/?hour=${hour}`);
    await page.locator('.friend', { hasText: 'Ben' }).click();
    for (let n = 0; n <= 5; n++) {
      if (n) {
        await page.locator('.waterb-btn').first().click();
        await expect(page.locator('.toast[role="status"]')).toContainText(n < 5 ? `${5 - n} pour` : 'last pour');
      }
      if (n === 3 || n === 4) continue;
      await page.waitForTimeout(700);
      await page.locator('.hero').screenshot({ path: `e2e/screenshots/watering/trees/${tree}-${hour}-${headStart}-${idle}-${n}.png` });
    }
  });

for (const [idle, name] of [[1, 'watering-healthy'], [16, 'watering-5']] as const)
  test(`the update notice: ${name}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width: 1280, height: 800 });
    await seed(page, [{ name: 'Grace', streak: 1, lastNoteDaysAgo: 0 }, { name: 'Ben', streak: 5, lastNoteDaysAgo: idle, session: false }]);
    await page.goto('/?hour=10');
    await page.locator('.friend', { hasText: 'Ben' }).click();
    for (let left = 4; left >= 0; left--) {
      await page.locator('.waterb-btn').first().click();
      await expect(page.locator('.toast[role="status"]')).toContainText(left ? `${left} pour` : 'last pour');
    }
    await page.waitForTimeout(2500);
    await page.locator('.hero').screenshot({ path: `e2e/screenshots/watering/${name}.png` });
  });

test('the phone, in Tagalog: the button, Tell them, none left, the card and the switch', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => localStorage.setItem('rooted.lang', 'tl'));
  await seed(page, [{ name: 'Grace', streak: 1, lastNoteDaysAgo: 0 }, { name: 'Ben', streak: 1, lastNoteDaysAgo: 16, session: false }, { name: 'Paul', streak: 1, lastNoteDaysAgo: 16, session: false }]);
  await page.goto('/?hour=10');
  const shot = (name: string) => page.screenshot({ path: `e2e/screenshots/watering/phone-${name}.png` });
  const visit = async (name: string) => {
    await page.locator('.menu-btn').click();
    await page.locator('.friend', { hasText: name }).click();
  };
  await visit('Ben');
  const water = page.locator('.waterb-btn').first(), toast = page.locator('.toast[role="status"]');
  await water.click();
  await expect(toast).toContainText('4 buhos');
  await toast.click();
  await page.waitForTimeout(2500);
  await shot('tell');
  for (const n of [3, 2, 1]) {
    await water.click();
    await expect(toast).toContainText(`${n} buhos`);
  }
  await visit('Paul');
  await water.click();
  await expect(toast).toContainText('huling');
  await toast.click();
  await page.waitForTimeout(2500);
  await shot('spent');
  await page.locator('.hero-chip .btn').click();
  await page.locator('.composer input').first().fill('Salamat');
  await page.locator('.composer [contenteditable]').first().fill('Nagpasalamat ako sa Panginoon ngayong araw dahil sa aking pamilya at mga kaibigan sa cell group.');
  await page.locator('.composer .btn-primary').first().click();
  await page.locator('.notif-card').scrollIntoViewIfNeeded();
  await page.waitForTimeout(500);
  await shot('card');
  await page.locator('.menu-btn').click();
  await page.locator('.notif').scrollIntoViewIfNeeded();
  await page.waitForTimeout(400);
  await shot('switch');
});

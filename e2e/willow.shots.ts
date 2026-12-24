// Pictures of the willow (src/scene/species.ts, buildWillow) at each size, on several members'
// trees, and with what hangs or lies on it. Not part of the test suite (it only takes pictures);
// run it with a config that matches *.shots.ts. They go to e2e/screenshots/willow/. The update
// notice's pictures are young.png and ancient.png.

import { expect, test, type Page } from '@playwright/test';
import { seed } from './seed';

const SHOTS = 'e2e/screenshots/willow';

/** A friend's willow (each place in the list grows a different tree), with the cards hidden. */
async function shoot(page: Page, name: string, headStart: number, { nth = 1, idle = 0, hour = 10 } = {}) {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 1500, height: 950 });
  await seed(page, [
    { name: 'Grace', streak: 1, lastNoteDaysAgo: 0 },
    ...Array.from({ length: nth }, (_, k) => ({ name: `Ben${k + 1}`, streak: 1, lastNoteDaysAgo: idle, headStart, tree: 'willow', session: false })),
  ]);
  await page.goto(`/?hour=${hour}&snow=0`);
  await page.locator('.friend', { hasText: `Ben${nth}` }).click();
  await snap(page, name);
}

async function snap(page: Page, name: string) {
  await expect(page.locator('.hero-canvas')).toBeVisible();
  await page.waitForTimeout(1200);
  await page.addStyleTag({ content: '.hero > *:not(canvas) { visibility: hidden !important; }' });
  const b = (await page.locator('.hero').boundingBox())!;
  await page.screenshot({ path: `${SHOTS}/${name}.png`, clip: { x: b.x + b.width / 2 - 430, y: b.y + 200, width: 900, height: Math.min(560, b.height - 200) } });
}

for (const [name, points] of [['sprout', 150], ['seedling', 400], ['sapling', 1000], ['young', 2200], ['grown', 4800], ['ancient', 9000]] as const)
  test(name, ({ page }) => shoot(page, name, points));

for (const nth of [2, 3, 4]) test(`another member's young tree ${nth}`, ({ page }) => shoot(page, `young-${nth}`, 2200, { nth }));

test('left alone for 10 days', ({ page }) => shoot(page, 'neglected', 4800, { idle: 10 }));
test('at night', ({ page }) => shoot(page, 'night', 4800, { hour: 21 }));

for (const [name, hour, key, value] of [
  ['snowfield', 12, 'decor', { star: false, canes: false, lanterns: false, snowman: false, gifts: false, snowfield: true }],
  ['lanterns', 21, 'decor', { star: false, canes: false, lanterns: true, snowman: false, gifts: false, snowfield: false }],
  ['lights', 21, 'lights', { on: true, style: 'string', effect: 'blink', colors: ['#ff4040', '#ffd040', '#40a0ff'] }],
  ['sticks', 21, 'lights', { on: true, style: 'sticks', effect: 'blink', colors: ['#a0d0ff'] }],
  ['balls', 12, 'balls', { on: true, colors: ['#e03030', '#f0c030'] }],
] as const)
  test(`with ${name}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width: 1500, height: 950 });
    await seed(page, [{ name: 'Grace', streak: 4, lastNoteDaysAgo: 0, tree: 'willow' }]);
    await page.addInitScript(([k, v]) => localStorage.setItem(`rooted.${k}.v1.e2e-user-0`, v), [key, JSON.stringify(value)] as const);
    await page.goto(`/?hour=${hour}&snow=0`);
    await snap(page, name);
  });

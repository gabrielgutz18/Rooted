// Pictures of the two legendary covers added on 8 December 2026, the northern lights and the Holy
// Bible (src/components/cover-art.ts): a few moments of each as they move, the panel they're picked
// in, a friend's card and the top of My profile. Not part of the test suite (it only takes pictures);
// run it with a config that matches *.shots.ts. The pictures go to e2e/screenshots/new-covers/.

import { expect, test, type Page } from '@playwright/test';
import { seed } from './seed';

const SHOTS = 'e2e/screenshots/new-covers';
test.describe.configure({ timeout: 120_000 });

const LOOP = { aurora: 14000, bible: 8200 };
const MOMENTS = {
  aurora: [['1', 1500], ['2', 6000], ['3', 10500]],
  bible: [['1-far', 450], ['2-zooming-in', 1250], ['3-shine', 2050], ['4-opening', 2780], ['5-pages-turning', 3700], ['6-pages-fast', 4300], ['7-last-page', 6600]],
} as const;

async function open(page: Page, cover: keyof typeof LOOP) {
  await seed(page, [
    { name: 'Grace', streak: 6, lastNoteDaysAgo: 0, tree: 'sakura' }, // the admin, signed in
    { name: 'Joy', streak: 12, lastNoteDaysAgo: 0, session: false, tree: 'oak' },
  ]);
  await page.addInitScript((id) => {
    const db = JSON.parse(localStorage.getItem('rooted.v2')!);
    db.users.forEach((u: { cover?: string }) => (u.cover = id));
    db.released = ['profile_covers'];
    localStorage.setItem('rooted.v2', JSON.stringify(db));
  }, cover);
  await page.goto('/?hour=12');
  await expect(page.getByText('Trial mode · this browser only')).toBeVisible();
  await page.waitForTimeout(1200); // the page's colours ease to the hour
}

/** Waits until the cover's loop gets to `at` (every cover runs on the page's clock). */
const until = (page: Page, loop: number, at: number) =>
  page.waitForFunction(([l, a]) => { const u = performance.now() % l; return u >= a && u < a + 90; }, [loop, at], { polling: 'raf', timeout: 40_000 });

for (const cover of ['aurora', 'bible'] as const) {
  test(`the ${cover} cover`, async ({ page }) => {
    await open(page, cover);

    // a friend's card, at a few moments. The canvas is copied in the page at that very moment
    await page.locator('#side-menu .friend', { hasText: 'Joy' }).hover();
    const card = page.getByRole('dialog', { name: 'Joy’s profile' });
    await expect(card.locator('.pcard-cover canvas')).toHaveAttribute('data-cover', cover);
    for (const [name, at] of MOMENTS[cover]) {
      await until(page, LOOP[cover], at);
      const still = await page.evaluateHandle(() => {
        const from = document.querySelector<HTMLCanvasElement>('.pcard-cover canvas')!;
        const big = document.createElement('canvas');
        big.width = from.width * 7;
        big.height = from.height * 7;
        const c = big.getContext('2d')!;
        c.imageSmoothingEnabled = false;
        c.drawImage(from, 0, 0, big.width, big.height);
        big.style.cssText = 'position:fixed;left:0;top:0;z-index:99999';
        document.body.append(big);
        return big;
      });
      await still.asElement()!.screenshot({ path: `${SHOTS}/${cover}-${name}.png` });
      await still.evaluate((el) => el.remove());
    }
    const good = cover === 'bible' ? 3700 : 6000;
    await until(page, LOOP[cover], good);
    await card.screenshot({ path: `${SHOTS}/${cover}-card.png` });

    // picking it
    await page.getByRole('button', { name: /^Profile customization/ }).click();
    const panel = page.getByRole('region', { name: 'Profile customization' });
    await panel.locator('.custom-tile', { hasText: 'Holy Bible' }).scrollIntoViewIfNeeded();
    await until(page, LOOP[cover], good);
    await panel.locator('.custom-group').screenshot({ path: `${SHOTS}/${cover}-picker.png` });
    await panel.getByRole('button', { name: /Back/ }).click();

    // at the top of My profile
    await page.locator('#side-menu').getByRole('button', { name: /My profile/ }).click();
    const head = page.locator('.profile-head.has-cover');
    await expect(head).toBeVisible();
    await until(page, LOOP[cover], good);
    await head.screenshot({ path: `${SHOTS}/${cover}-profile.png` });
  });
}

// The Christmas event's two buttons beside the greeting (src/components/EventButtons.tsx): a little
// Christmas tree that opens the event, and right of it the tasks, with a red dot when a finished
// task waits to be claimed. Claim makes its items yours. The first task (log in on 1 day) wins the
// snowy plain (scenery, src/lib/decor.ts): snow over the land around your tree.

import { expect, test, type Page } from '@playwright/test';
import { seed } from './seed';
import { duringTheEvent } from './event';
import { ALL_UPDATES_READ } from './storage';

const SHOTS = 'e2e/screenshots/event-claim';
test.describe.configure({ timeout: 120_000 });

const nav = (page: Page) => page.locator('#side-menu').getByRole('navigation');
const tasksBtn = (page: Page) => page.getByRole('button', { name: /^Your Christmas tasks/ });
const tasksPanel = (page: Page) => page.getByRole('dialog', { name: 'Your Christmas tasks' });
const decor = (page: Page) => page.getByRole('region', { name: 'Decorations' });
// the snowy plain's top line of snow, and the snow over the grass edge (drawn as they are by day)
const SNOW_TOP = '#f6f9fd';

function failOnErrors(page: Page) {
  page.on('pageerror', (err) => {
    throw err;
  });
}

/** How many of the tree scene's pixels are exactly this colour. */
const count = (page: Page, hex: string) =>
  page.evaluate((h) => {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
    const c = document.querySelector<HTMLCanvasElement>('.hero-canvas')!;
    const d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data;
    let n = 0;
    for (let i = 0; i < d.length; i += 4) if (d[i] === r && d[i + 1] === g && d[i + 2] === b) n++;
    return n;
  }, hex);

/** Grace (the admin) and Joy; everything released; Joy signed in, the event and its notice already seen. */
async function openAsJoy(page: Page, hour = 12) {
  await duringTheEvent(page);
  await seed(page, [
    { name: 'Grace', streak: 3, lastNoteDaysAgo: 0 },
    { name: 'Joy', streak: 1, lastNoteDaysAgo: 0, session: false, tree: 'oak' }, // a note today: logged in on 1 day
  ]);
  await page.addInitScript((read) => {
    if (sessionStorage.getItem('e2e.joy')) return;
    sessionStorage.setItem('e2e.joy', '1');
    const db = JSON.parse(localStorage.getItem('rooted.v2')!);
    db.released = [
      'christmas_lights', 'christmas_balls', 'christmas_star', 'christmas_canes', 'christmas_lanterns',
      'christmas_snowman', 'christmas_gifts', 'christmas_snowfield', 'profile_covers', 'christmas_event',
    ];
    db.session = 'e2e-user-1';
    localStorage.setItem('rooted.v2', JSON.stringify(db));
    localStorage.setItem('rooted.christmasReveal.e2e-user-1', '2026-christmas-reveal');
    localStorage.setItem('rooted.updatesSeen', read);
  }, ALL_UPDATES_READ);
  await page.goto(`/?hour=${hour}`);
  await expect(page.locator('.hero-canvas')).toBeVisible();
}

test('the red dot, Claim, and the snowy plain around the tree', async ({ page }) => {
  failOnErrors(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openAsJoy(page);

  // the little tree, and the tasks right of it, beside the greeting
  const tree = page.getByRole('button', { name: 'All Christmas items and tasks' });
  await expect(tree).toBeVisible();
  const [a, b, chip] = await Promise.all([tree.boundingBox(), tasksBtn(page).boundingBox(), page.locator('.hero-top .hero-chip').boundingBox()]);
  expect(b!.x).toBeGreaterThan(a!.x + a!.width - 1);
  expect(Math.abs(b!.y - a!.y)).toBeLessThan(2);
  expect(a!.x).toBeGreaterThan(chip!.x + chip!.width - 1); // on the greeting's line

  // logging in today finished the first task: a red dot with 1
  await expect(page.locator('.evb-dot')).toHaveText('1');
  await expect(tasksBtn(page)).toHaveAccessibleName('Your Christmas tasks: 1 ready to claim');
  expect(await count(page, SNOW_TOP)).toBeLessThan(5); // no snowy plain yet
  await page.waitForTimeout(600);
  await page.locator('.hero').screenshot({ path: `${SHOTS}/1-red-dot.png` });

  // the panel: the finished task first, with its Claim button; the rest with how far she's got
  await tasksBtn(page).click();
  const p = tasksPanel(page);
  await expect(p).toBeVisible();
  await expect(p.locator('.evb-ready')).toHaveText('1 task is done. Claim its items!');
  await expect(p.locator('.evb-task').first()).toHaveClass(/is-ready/);
  await expect(p.locator('.evb-task').first()).toContainText('Log in on 1 day');
  await expect(p.locator('.evb-task', { hasText: 'Log in on 2 days' }).locator('.evb-meter')).toHaveText('Days logged in1 of 2');
  await expect(p.getByRole('button', { name: /^Claim/ })).toHaveCount(1);
  await page.waitForTimeout(400);
  await page.locator('.hero').screenshot({ path: `${SHOTS}/2-tasks-panel.png` });

  await p.getByRole('button', { name: 'Claim: Log in on 1 day' }).click();
  await expect(p.getByRole('status')).toContainText('Snowy plain and Christmas balls: yours now.');
  await expect(page.locator('.evb-dot')).toHaveCount(0);
  await expect(p.locator('.evb-task.is-claimed')).toHaveCount(1);
  await expect(p.locator('.evb-task.is-claimed .evb-state')).toHaveText('✓ Claimed');
  await page.locator('.hero').screenshot({ path: `${SHOTS}/3-claimed.png` });

  // straight to Decorations, where the snowy plain has its own group
  await p.getByRole('button', { name: 'Put it up in Decorations' }).click();
  await expect(decor(page)).toBeVisible();
  await expect(p).toHaveCount(0); // the panel gets out of the way
  await expect(decor(page).getByRole('tablist', { name: 'Scenery · the land around your tree' }).getByRole('tab')).toHaveCount(1);
  await decor(page).getByRole('tab', { name: /^Snowy plain/ }).click();
  await expect(decor(page).getByRole('heading', { name: 'Snowy plain' })).toBeVisible();
  await expect(decor(page).locator('svg[data-deco="snowfield"]')).toBeVisible();
  await decor(page).getByRole('switch', { name: 'Cover my land in snow' }).check();
  await expect(decor(page).getByRole('tab', { name: /^Snowy plain/ })).toContainText('✓ Around your tree');
  await expect.poll(() => count(page, SNOW_TOP), { timeout: 8000, intervals: [250] }).toBeGreaterThan(400);
  await page.waitForTimeout(400);
  await page.locator('.hero').screenshot({ path: `${SHOTS}/4-snowy-plain.png` });
  await page.locator('#side-menu').screenshot({ path: `${SHOTS}/5-decorations-scenery.png` });

  // kept on this device: still snowy after a reload; taken away, the grass is back
  await page.reload();
  await expect(page.getByText('Trial mode · this browser only')).toBeVisible();
  await expect.poll(() => count(page, SNOW_TOP), { timeout: 8000, intervals: [250] }).toBeGreaterThan(400);
  await nav(page).getByRole('button', { name: /^Decorations/ }).click(); // released: straight to it
  await decor(page).getByRole('tab', { name: /^Snowy plain/ }).click();
  await decor(page).getByRole('switch', { name: 'Cover my land in snow' }).uncheck();
  await expect.poll(() => count(page, SNOW_TOP), { timeout: 8000, intervals: [250] }).toBeLessThan(5);

  // the little tree opens the whole event, where the task now says Claimed
  await tree.click();
  const ev = page.getByRole('dialog', { name: 'Christmas has come to Rooted' });
  await expect(ev).toBeVisible();
  await expect(ev.locator('.xev-task').first().locator('.xev-task-state')).toHaveText('✓ Claimed');
});

test('a friend’s tree has no buttons', async ({ page }) => {
  failOnErrors(page);
  await openAsJoy(page);
  await expect(tasksBtn(page)).toBeVisible();
  await page.locator('#side-menu .friend', { hasText: 'Grace' }).click();
  await expect(page.getByRole('button', { name: '← My tree' })).toBeVisible();
  await expect(page.locator('.evb')).toHaveCount(0);
});

test('on a phone, in Tagalog: beside the greeting, clear of the Menu button and the cards', async ({ page }) => {
  failOnErrors(page);
  await page.setViewportSize({ width: 360, height: 760 });
  await page.addInitScript(() => localStorage.setItem('rooted.lang', 'tl'));
  await openAsJoy(page);
  const btn = page.getByRole('button', { name: /^Ang iyong mga pamaskong gawain/ });
  await expect(btn).toHaveAccessibleName('Ang iyong mga pamaskong gawain: 1 ang puwede nang kunin');
  const [box, menu, hud] = await Promise.all([btn.boundingBox(), page.locator('.menu-btn').boundingBox(), page.locator('.hero-hud').boundingBox()]);
  expect(box!.x + box!.width).toBeLessThan(menu!.x); // left of the Menu button
  expect(box!.y + box!.height).toBeLessThan(hud!.y); // above the stage card
  await btn.click();
  const p = page.getByRole('dialog', { name: 'Ang iyong mga pamaskong gawain' });
  await expect(p).toBeVisible();
  await expect(p.getByRole('button', { name: 'Kunin: Mag-log in sa 1 araw' })).toBeVisible();
  const pb = await p.boundingBox();
  expect(pb!.x).toBeGreaterThanOrEqual(0);
  expect(pb!.x + pb!.width).toBeLessThanOrEqual(360);
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${SHOTS}/6-phone-tagalog.png` });
  await p.getByRole('button', { name: 'Kunin: Mag-log in sa 1 araw' }).click();
  await expect(p.getByRole('status')).toContainText('Maniyebeng kapatagan at Mga Christmas ball: sa iyo na.');
  await page.keyboard.press('Escape');
  await expect(p).toHaveCount(0);
});

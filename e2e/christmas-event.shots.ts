// Pictures of the Christmas event, for its update notice (src/lib/updates.ts WAITING; copies live
// in src/assets/updates/xmas-*.png). Not part of the test suite (it only takes pictures); run it
// with a config that matches *.shots.ts. The pictures go to e2e/screenshots/christmas-event-update/.

import { expect, test, type Page } from '@playwright/test';
import { seed } from './seed';
import { duringTheEvent, faithNotes, owns } from './event';
import { ALL_UPDATES_READ } from './storage';

const SHOTS = 'e2e/screenshots/christmas-event-update';
test.describe.configure({ timeout: 120_000 });

const board = (page: Page) => page.getByRole('dialog', { name: 'Christmas has come to Rooted' });

/** Grace (the admin) and three friends; everything released; each friend has won and worn a cover; Joy has claimed her first 3 tasks. */
async function open(page: Page, hour: number, who = 0) {
  await duringTheEvent(page);
  await seed(page, [
    { name: 'Grace', streak: 4, lastNoteDaysAgo: 0, tree: 'sakura' },
    { name: 'Joy', streak: 3, lastNoteDaysAgo: 0, session: false, tree: 'oak' },
    { name: 'Ana', streak: 4, lastNoteDaysAgo: 0, session: false, tree: 'willow' },
    { name: 'Ben', streak: 2, lastNoteDaysAgo: 0, session: false, tree: 'pine' },
  ]);
  await faithNotes(page, 1, 6, 3); // Joy: 7 a day on 3 days
  await owns(page, 1, ['christmas_snowfield', 'christmas_balls', 'christmas_canes', 'cover_gifts', 'christmas_snowman']); // claimed: the first 3 tasks
  await page.addInitScript(([who, read]) => {
    const db = JSON.parse(localStorage.getItem('rooted.v2')!);
    const covers = [null, 'jesus', 'cat', 'gifts'];
    db.users.forEach((u: { cover?: string | null }, k: number) => (u.cover = covers[k]));
    db.released = ['christmas_lights', 'christmas_balls', 'christmas_star', 'christmas_canes', 'christmas_lanterns', 'christmas_snowman', 'christmas_gifts', 'christmas_snowfield', 'profile_covers', 'christmas_event'];
    db.session = `e2e-user-${who}`;
    localStorage.setItem('rooted.v2', JSON.stringify(db));
    // the event and its update already seen, so nothing covers the page
    for (let k = 0; k < 4; k++) localStorage.setItem(`rooted.christmasReveal.e2e-user-${k}`, '2026-christmas-reveal');
    localStorage.setItem('rooted.updatesSeen', read);
    // Grace's tree: the star in it, the snowman and the gifts beside it, on the snowy plain
    localStorage.setItem('rooted.decor.v1.e2e-user-0', JSON.stringify({ star: true, canes: false, lanterns: false, snowman: true, gifts: true, snowfield: true }));
  }, [who, ALL_UPDATES_READ] as const);
  await page.goto(`/?hour=${hour}`);
  await expect(page.getByText('Trial mode · this browser only')).toBeVisible();
}

test('Joy’s tasks beside her tree: a red dot, and Claim on the ones she has finished', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 1000 });
  await open(page, 21, 1);
  await expect(page.locator('.evb-dot')).toHaveText('4');
  await page.getByRole('button', { name: /^Your Christmas tasks/ }).click();
  await expect(page.getByRole('dialog', { name: 'Your Christmas tasks' })).toBeVisible();
  await page.waitForTimeout(1500);
  await page.getByRole('region', { name: 'Your tree' }).screenshot({ path: `${SHOTS}/xmas-event.png` });
});

test('the event, revealed, with Joy’s progress', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 1000 });
  await open(page, 21, 1);
  const more = page.locator('#side-menu').getByRole('navigation').getByRole('button', { name: /^More/ });
  await more.click();
  await page.getByRole('button', { name: 'Christmas event' }).click();
  await expect(board(page)).toBeVisible();
  await page.waitForTimeout(2500); // the items light up
  await board(page).screenshot({ path: `${SHOTS}/xmas-event-page.png` });
});

test('a tree with the star, the snowman and the gifts, on the snowy plain at night', async ({ page }) => {
  await open(page, 21);
  await page.waitForTimeout(3000);
  await page.getByRole('region', { name: 'Your tree' }).screenshot({ path: `${SHOTS}/xmas-decorations.png` });
});

test('friends with covers, in the Friends list', async ({ page }) => {
  await open(page, 12);
  await expect(page.locator('#side-menu .friend.has-cover')).toHaveCount(3);
  await page.waitForTimeout(1500);
  await page.locator('#side-menu ul:has(.friend)').screenshot({ path: `${SHOTS}/xmas-covers.png` });
});

test('the update notice about it', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 1000 });
  await open(page, 12, 1);
  await page.locator('#side-menu').getByRole('navigation').getByRole('button', { name: /^More/ }).click();
  await page.getByRole('button', { name: /^Updates/ }).click();
  const notice = page.getByRole('dialog', { name: 'What’s new in Rooted' });
  await expect(notice.locator('.scroll-update-title').first()).toHaveText('Christmas in Rooted');
  await page.waitForTimeout(2000); // it unrolls, and the pictures load
  await notice.screenshot({ path: `${SHOTS}/update-notice.png` });
});

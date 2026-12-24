// The Christmas event has no end date: the admin ends it ("End the event" on its page, the release
// 'christmas_ended', src/lib/releases.ts). Until then it goes on, past Christmas too. Ending it takes
// the tasks and Claim away for everyone, and members keep every decoration and cover they've claimed.

import { expect, test, type Page } from '@playwright/test';
import { seed } from './seed';
import { duringTheEvent, owns } from './event';
import { ALL_UPDATES_READ } from './storage';

const SHOTS = 'e2e/screenshots/event-end';
test.describe.configure({ timeout: 120_000 });

const AFTER = new Date(2027, 0, 10, 12, 0); // well after Christmas
const ITEMS = [
  'christmas_lights', 'christmas_balls', 'christmas_star', 'christmas_canes', 'christmas_lanterns',
  'christmas_snowman', 'christmas_gifts', 'christmas_snowfield', 'profile_covers',
];
const nav = (page: Page) => page.locator('#side-menu').getByRole('navigation');
const board = (page: Page) => page.getByRole('dialog', { name: 'Christmas has come to Rooted' });
const endBox = (page: Page) => board(page).getByRole('region', { name: /End the Christmas event/ });
const tasksBtn = (page: Page) => page.getByRole('button', { name: /^Your Christmas tasks/ });

/** Grace (the admin) and Joy, who has claimed the snowman, the candy canes and the Gifts cover. */
async function open(page: Page, who: 0 | 1, released: string[], at = AFTER) {
  page.on('pageerror', (err) => {
    throw err;
  });
  await duringTheEvent(page, at);
  await seed(page, [
    { name: 'Grace', streak: 1, lastNoteDaysAgo: 0 },
    { name: 'Joy', streak: 1, lastNoteDaysAgo: 0, session: false, tree: 'oak' },
  ]);
  await owns(page, 1, ['christmas_snowman', 'christmas_canes', 'cover_gifts']);
  await page.addInitScript(
    ([who, released, read]) => {
      if (sessionStorage.getItem('e2e.end')) return;
      sessionStorage.setItem('e2e.end', '1');
      const db = JSON.parse(localStorage.getItem('rooted.v2')!);
      db.released = released;
      db.session = `e2e-user-${who}`;
      localStorage.setItem('rooted.v2', JSON.stringify(db));
      for (const k of [0, 1]) localStorage.setItem(`rooted.christmasReveal.e2e-user-${k}`, '2026-christmas-reveal');
      localStorage.setItem('rooted.updatesSeen', read);
    },
    [who, released, ALL_UPDATES_READ] as const,
  );
  await page.goto('/?hour=12');
  await expect(page.getByText('Trial mode · this browser only')).toBeVisible();
}

async function signInAs(page: Page, id: string) {
  await page.evaluate((who) => {
    const db = JSON.parse(localStorage.getItem('rooted.v2')!);
    db.session = who;
    localStorage.setItem('rooted.v2', JSON.stringify(db));
  }, id);
  await page.reload();
  await expect(page.getByText('Trial mode · this browser only')).toBeVisible();
}

async function openEvent(page: Page) {
  const more = nav(page).getByRole('button', { name: /^More/ });
  if ((await more.getAttribute('aria-expanded')) !== 'true') await more.click();
  await page.getByRole('button', { name: 'Christmas event' }).click();
  await expect(board(page)).toBeVisible();
}

/** Joy's claimed items are hers: both decorations, and her cover to put on. */
async function hasHerItems(page: Page) {
  await nav(page).getByRole('button', { name: /^Decorations/ }).click();
  const decor = page.getByRole('region', { name: 'Decorations' });
  await expect(decor.getByRole('tab')).toHaveCount(2);
  await expect(decor.getByRole('tab', { name: /^Snowman/ })).toBeVisible();
  await expect(decor.getByRole('tab', { name: /^Candy cane/ })).toBeVisible();
  await decor.getByRole('button', { name: /Back/ }).click();
  await nav(page).getByRole('button', { name: /^Profile customization/ }).click();
  const custom = page.getByRole('region', { name: 'Profile customization' });
  await expect(custom.getByRole('radio', { name: /^Gifts/ })).toBeEnabled();
  await expect(custom.locator('.custom-tile.is-locked')).toHaveCount(9);
  return custom;
}

test('after December 26 the event is still on, and what a member claimed is still theirs', async ({ page }) => {
  await open(page, 1, [...ITEMS, 'christmas_event']);
  // a new day in January still counts: the first task is done and can be claimed
  await tasksBtn(page).click();
  await page.getByRole('button', { name: 'Claim: Log in on 1 day' }).click();
  await expect(page.getByRole('dialog', { name: 'Your Christmas tasks' }).getByRole('status')).toContainText('yours now');
  await page.keyboard.press('Escape');
  await nav(page).getByRole('button', { name: /^Decorations/ }).click();
  await expect(page.getByRole('region', { name: 'Decorations' }).getByRole('tab')).toHaveCount(4); // two more
});

test('the admin ends it: the tasks go for everyone, and members keep what they claimed', async ({ page }) => {
  await open(page, 0, [...ITEMS, 'christmas_event']);
  await openEvent(page);
  await expect(endBox(page).getByRole('status')).toHaveText('The event is on, and stays on until you end it.');
  // it asks first, and Cancel changes nothing
  await endBox(page).getByRole('button', { name: 'End the event…' }).click();
  await expect(endBox(page)).toContainText('Everyone keeps the decorations and profile covers they’ve claimed.');
  await page.waitForTimeout(1200);
  await board(page).screenshot({ path: `${SHOTS}/1-admin-asks.png` });
  await endBox(page).getByRole('button', { name: 'Cancel' }).click();
  await expect(endBox(page).getByRole('status')).toHaveText(/^The event is on/);
  await endBox(page).getByRole('button', { name: 'End the event…' }).click();
  await endBox(page).getByRole('button', { name: 'End it for everyone' }).click();
  await expect(endBox(page).getByRole('status')).toHaveText(/^You ended the event/);
  await expect(board(page).getByRole('button', { name: /^Claim/ })).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(page.locator('.evb')).toHaveCount(0);

  // Joy: no tasks and no event, but her items are all hers
  await signInAs(page, 'e2e-user-1');
  await page.waitForTimeout(800);
  await expect(board(page)).toHaveCount(0);
  await expect(page.locator('.evb')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Christmas event' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Christmas special' })).toHaveCount(0);
  const custom = await hasHerItems(page);
  await expect(custom.locator('.custom-tile', { hasText: 'David and Goliath' }).locator('.custom-task')).toHaveText('Locked: The Christmas event has ended.');
  await custom.locator('.custom-tile', { hasText: 'Gifts' }).click();
  await expect(custom.locator('.cover-card canvas')).toHaveAttribute('data-cover', 'gifts');
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${SHOTS}/2-member-after.png` });

  // and the admin can start it again
  await signInAs(page, 'e2e-user-0');
  await openEvent(page);
  await endBox(page).getByRole('button', { name: 'Start it again' }).click();
  await expect(endBox(page).getByRole('status')).toHaveText(/^The event is on/);
  await signInAs(page, 'e2e-user-1');
  await expect(tasksBtn(page)).toBeVisible();
});

test('ended before December 26 too: no tasks, no teaser, and the items stay', async ({ page }) => {
  await open(page, 1, [...ITEMS, 'christmas_event', 'christmas_ended'], new Date(2026, 11, 20, 12, 0));
  await page.waitForTimeout(800);
  await expect(board(page)).toHaveCount(0);
  await expect(page.locator('.evb')).toHaveCount(0);
  await hasHerItems(page);
});

test('on the landing page: the event shows until it is ended, not until a date', async ({ page }) => {
  await page.clock.setFixedTime(AFTER);
  const visit = async (released: string[]) => {
    await page.goto('/?tree=oak&hour=12');
    await page.evaluate((r) => localStorage.setItem('rooted.v2', JSON.stringify({ users: [], entries: [], session: null, released: r })), released);
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Rooted', level: 1 })).toBeVisible();
  };
  const card = page.locator('section#events').getByRole('heading', { name: 'Christmas event' });
  await visit(['christmas_event', 'profile_covers']);
  await expect(card).toBeVisible();
  await visit(['christmas_event', 'profile_covers', 'christmas_ended']);
  await expect(card).toHaveCount(0);
  await expect(page.getByRole('button', { name: /Christmas event: win items/ })).toHaveCount(0);
});

test('on a phone, in Tagalog: the button fits', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 760 });
  await page.addInitScript(() => localStorage.setItem('rooted.lang', 'tl'));
  await duringTheEvent(page, AFTER);
  await seed(page, [{ name: 'Grace', streak: 1, lastNoteDaysAgo: 0 }]);
  await page.addInitScript(
    ([released, read]) => {
      const db = JSON.parse(localStorage.getItem('rooted.v2')!);
      db.released = released;
      localStorage.setItem('rooted.v2', JSON.stringify(db));
      localStorage.setItem('rooted.updatesSeen', read);
    },
    [[...ITEMS, 'christmas_event'], ALL_UPDATES_READ] as const,
  );
  await page.goto('/?hour=12');
  const ev = page.getByRole('dialog', { name: 'Dumating na ang Pasko sa Rooted' }); // opens by itself, after Christmas too
  await expect(ev).toBeVisible();
  await ev.getByRole('button', { name: 'Tapusin ang event…' }).click();
  await expect(ev.getByRole('button', { name: 'Tapusin para sa lahat' })).toBeVisible();
  expect(await ev.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0);
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `${SHOTS}/3-phone-tagalog.png` });
});

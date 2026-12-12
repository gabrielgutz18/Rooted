// The Christmas look (src/components/Snowfall.tsx, Garland.tsx, christmas-theme.css,
// src/scene/engine.ts) and the landing page's Upcoming events (src/pages/landing-events.tsx): snow
// falling behind the page and through the trees' scenes, a little snow on a few cards, a garland
// with lights, and the Christmas special on the landing page, which opens its teaser.
// Screenshots land in e2e/screenshots/christmas-look/.

import { expect, test, type Page } from '@playwright/test';
import { CHRISTMAS_TEASER, CHRISTMAS_SEEN_KEY, christmasOn } from '../src/lib/christmas';
import { seed } from './seed';
import { freshBrowser } from './storage';

const SHOTS = 'e2e/screenshots/christmas-look';

test.skip(!christmasOn(), 'the Christmas special is over');

test.beforeEach(({ page }) => {
  page.on('pageerror', (err) => {
    throw err;
  });
});

/** Wait for the landing page's tree to finish growing (a stage every few seconds). */
async function grown(page: Page, stage = 'Growing · Grown Tree') {
  await expect(page.locator('.landing-stage')).toHaveText(stage, { timeout: 15000 });
  await page.waitForTimeout(2500); // let it finish easing to full size
}

test.describe('the landing page', () => {
  // a visitor who has never been here: opening the teaser on this page counts as seeing it
  test.use({ storageState: freshBrowser });
  // each waits for the tree to grow up first (about 17 s)
  test.describe.configure({ timeout: 90_000 });

  test('snows, and shows the Christmas special under Upcoming events', async ({ page }) => {
    await page.goto('/?tree=sakura&hour=11');
    await expect(page.locator('html')).toHaveAttribute('data-season', 'christmas');
    await expect(page.locator('.snowfall i')).toHaveCount(44);
    const card = page.locator('.landing-card');
    // snow resting on the card
    expect(await card.evaluate((el) => getComputedStyle(el, '::after').content)).toBe('""');
    const pill = card.getByRole('button', { name: /Christmas special in December/ });
    await expect(pill).toBeVisible();
    await expect(card.locator('.upd-pill')).toHaveCount(1); // the newest update is still there too
    // a garland with lights hangs from the bar
    const garland = page.locator('.landing-bar .garland svg');
    await expect(garland).toBeVisible();
    expect(await garland.locator('.gl-bulb').count()).toBeGreaterThan(20);
    await grown(page);
    await page.screenshot({ path: `${SHOTS}/1-landing-day.png` });
    await page.locator('.landing-bar').screenshot({ path: `${SHOTS}/1b-garland.png` });

    const events = page.locator('section#events');
    await expect(events.getByRole('heading', { name: 'Upcoming events', level: 2 })).toBeVisible();
    const xmas = events.locator('.evt-card');
    await expect(xmas.getByRole('heading', { name: 'Christmas special' })).toBeVisible();
    await expect(xmas.locator('.evt-when')).toHaveText(/Coming soon\s*December 2026/);
    await expect(xmas.locator('.evt-items li')).toHaveText([
      'A snowy plain', 'Decorations for your tree', 'Profile covers · Christmas edition', 'Legendary items',
    ]);
    await events.scrollIntoViewIfNeeded();
    await page.waitForTimeout(700);
    await page.screenshot({ path: `${SHOTS}/2-upcoming-events.png` });
    await events.screenshot({ path: `${SHOTS}/2b-upcoming-events-close.png` });

    // Take a first look: the teaser, with a card for the visitor
    const look = xmas.getByRole('button', { name: /^Take a first look/ });
    await look.click();
    const teaser = page.getByRole('dialog', { name: 'Christmas is coming to Rooted' });
    await expect(teaser).toBeVisible();
    await expect(teaser.locator('.xmas-card-name')).toHaveText('You');
    await expect(teaser.locator('.xmas-card')).toContainText('Sakura');
    expect(await page.evaluate((key) => localStorage.getItem(key), CHRISTMAS_SEEN_KEY)).toBe(CHRISTMAS_TEASER);
    await page.waitForTimeout(800);
    await page.screenshot({ path: `${SHOTS}/3-teaser-from-landing.png` });
    await page.keyboard.press('Escape');
    await expect(teaser).toHaveCount(0);
    await expect(look).toBeFocused(); // back where they were

    // the line on the hero card opens it too, and the footer finds the events
    await page.evaluate(() => window.scrollTo(0, 0));
    await pill.click();
    await expect(teaser).toBeVisible();
    await teaser.getByRole('button', { name: 'Close' }).first().click();
    await expect(teaser).toHaveCount(0);
    await page.locator('.landing-foot').getByRole('button', { name: 'Upcoming events' }).click();
    await expect(events.getByRole('heading', { name: 'Upcoming events' })).toBeInViewport();
  });

  test('at night', async ({ page }) => {
    await page.goto('/?tree=pine&hour=21');
    await grown(page);
    await page.screenshot({ path: `${SHOTS}/5-landing-night.png` });
    await page.locator('section#events').scrollIntoViewIfNeeded();
    await page.waitForTimeout(700);
    await page.screenshot({ path: `${SHOTS}/6-events-night.png` });
  });

  test('on a phone, in Tagalog', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.addInitScript(() => localStorage.setItem('rooted.lang', 'tl'));
    await page.goto('/?tree=sakura&hour=11');
    await expect(page.locator('.landing-card').getByRole('button', { name: /Pamaskong espesyal sa Disyembre/ })).toBeVisible();
    await grown(page, 'Lumalago · Ganap na Puno');
    await page.screenshot({ path: `${SHOTS}/7-phone-tagalog.png` });

    const events = page.locator('section#events');
    await expect(events.getByRole('heading', { name: 'Mga paparating na kaganapan', level: 2 })).toBeVisible();
    await expect(events.getByRole('button', { name: /^Silipin ito/ })).toBeVisible();
    const box = (await events.locator('.evt-card').boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(390);
    await events.locator('.evt-card').scrollIntoViewIfNeeded();
    await page.waitForTimeout(700);
    await page.screenshot({ path: `${SHOTS}/8-phone-events.png` });
  });

  test('once the event is released: every item in colour, and its update notice', async ({ page }) => {
    // a visitor, on a browser where the database says the event and the covers are out
    await page.addInitScript(() => {
      if (sessionStorage.getItem('e2e.released')) return;
      sessionStorage.setItem('e2e.released', '1');
      localStorage.setItem('rooted.v2', JSON.stringify({ users: [], entries: [], session: null, released: ['christmas_event', 'profile_covers'] }));
    });
    await page.goto('/?tree=sakura&hour=11');
    const card = page.locator('.landing-card');
    const pill = card.getByRole('button', { name: /Christmas event until December 26/ });
    await expect(pill).toBeVisible();
    await grown(page);

    const events = page.locator('section#events');
    const xmas = events.locator('.evt-card');
    await expect(xmas.getByRole('heading', { name: 'Christmas event' })).toBeVisible();
    await expect(xmas.locator('.evt-when')).toHaveText(/Now on\s*December 1 to 26/);
    await expect(xmas.locator('.xmas-sil')).toHaveCount(0); // nothing in the dark any more
    await expect(xmas.locator('.evt-thing-name')).toHaveText([
      'Christmas lights', 'Christmas balls', 'Star', 'Candy canes', 'Lanterns', 'Snowman', 'Gifts', 'Snowy plain',
      'Gifts', 'Snowman', 'Christmas tree', 'Cat with a gift',
    ]);
    // the legendary covers, moving
    await expect(xmas.locator('.evt-legend canvas')).toHaveCount(6);
    for (const [k, id] of ['star', 'waving', 'david', 'jesus', 'aurora', 'bible'].entries()) await expect(xmas.locator('.evt-legend canvas').nth(k)).toHaveAttribute('data-cover', id);
    await expect(xmas.locator('.evt-legend-name').last()).toHaveText('Holy Bible');

    // the hero card's line takes you to it
    await pill.click();
    await expect(events.getByRole('heading', { name: 'Upcoming events' })).toBeInViewport();
    await page.waitForTimeout(1200);
    await page.screenshot({ path: `${SHOTS}/9-event-revealed.png` });
    await xmas.screenshot({ path: `${SHOTS}/9b-event-revealed-close.png` });

    // its update notice is with the others (in the scroll: the page itself has only the newest three)
    await page.locator('section#updates').getByRole('button', { name: /^Unroll all \d+ updates$/ }).click();
    await expect(page.locator('.scroll-update-title', { hasText: 'Christmas in Rooted' })).toBeVisible();
    await page.keyboard.press('Escape');

    // and the way in
    await xmas.getByRole('button', { name: /^Join and start winning/ }).click();
    await expect(page).toHaveURL(/#start$/);
  });

  test('once the event is released, on a phone, in Tagalog', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.addInitScript(() => {
      localStorage.setItem('rooted.lang', 'tl');
      if (sessionStorage.getItem('e2e.released')) return;
      sessionStorage.setItem('e2e.released', '1');
      localStorage.setItem('rooted.v2', JSON.stringify({ users: [], entries: [], session: null, released: ['christmas_event', 'profile_covers'] }));
    });
    await page.goto('/?tree=sakura&hour=11');
    await expect(page.locator('.landing-card').getByRole('button', { name: /Pamaskong event hanggang Disyembre 26/ })).toBeVisible();
    const xmas = page.locator('section#events .evt-card');
    await expect(xmas.locator('.evt-when')).toHaveText(/Ngayon na\s*Disyembre 1 hanggang 26/);
    await expect(xmas.locator('.evt-legend-name').last()).toHaveText('Banal na Bibliya');
    const box = (await xmas.boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(390);
    for (const thing of await xmas.locator('.evt-thing').all()) {
      const b = (await thing.boundingBox())!;
      expect(b.x + b.width).toBeLessThanOrEqual(box.x + box.width);
    }
    await xmas.scrollIntoViewIfNeeded();
    await page.waitForTimeout(900);
    await xmas.screenshot({ path: `${SHOTS}/10-phone-event-revealed.png` });
  });

  test('?snow=0 turns the Christmas look off', async ({ page }) => {
    await page.goto('/?snow=0');
    await expect(page.getByRole('heading', { name: 'Rooted', level: 1 })).toBeVisible();
    await expect(page.locator('html')).not.toHaveAttribute('data-season');
    await expect(page.locator('.snowfall')).toHaveCount(0);
    await expect(page.locator('.garland')).toHaveCount(0);
    expect(await page.locator('.landing-card').evaluate((el) => getComputedStyle(el, '::after').content)).toBe('none');
  });
});

test('the garden snows too', async ({ page }) => {
  test.setTimeout(60_000); // two visits, each given time for the scene to settle
  await seed(page, [{ name: 'Grace', streak: 12, lastNoteDaysAgo: 0, tree: 'bombax', headStart: 1300 }]);
  await page.goto('/?hour=21');
  await expect(page.getByText('Trial mode · this browser only')).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('data-season', 'christmas');
  await expect(page.getByRole('dialog')).toHaveCount(0); // the teaser and the update were read before
  await expect(page.locator('.hero .garland svg')).toBeVisible();
  await page.waitForTimeout(3000);
  await page.screenshot({ path: `${SHOTS}/9-garden-night.png` });

  await page.goto('/?hour=11');
  await expect(page.getByText('Trial mode · this browser only')).toBeVisible();
  await page.waitForTimeout(3000);
  await page.screenshot({ path: `${SHOTS}/10-garden-day.png` });
});

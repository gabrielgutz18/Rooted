// Starlight (src/lib/starlight.ts), part of the Christmas event: every 70 minutes the sky turns dark
// for 10 minutes, a big star shines on the tree, and notes grow it 1.5×. Only while the event is on
// (so these tests set the browser's clock to a day in it). In trial mode it only comes when asked:
// ?star=now shines from when the page opens, ?star=clock follows the real clock (faked here).

import { expect, test, type Page } from '@playwright/test';
import { seed } from './seed';
import { duringTheEvent, EVENT_DAY } from './event';

const starButton = (page: Page) => page.getByRole('button', { name: /^Starlight: / });
const period = (page: Page) => page.evaluate(() => document.documentElement.dataset.period);
const noteCard = (page: Page, subject: string) => page.locator('.note', { has: page.getByRole('heading', { name: subject, exact: true }) });
const updates = (page: Page) => page.getByRole('dialog', { name: 'What’s new in Rooted' });
const STARLIGHT_UPDATE = 'Starlight: a Christmas star over your tree';

test('while the star shines: a night sky, and a note grows the tree 1.5×', async ({ page }) => {
  page.on('pageerror', (err) => {
    throw err;
  });
  await duringTheEvent(page);
  await seed(page, [{ name: 'Grace', streak: 3, lastNoteDaysAgo: 0 }]);
  await page.goto('/?hour=14&star=now');
  await expect(page.getByText('Trial mode · this browser only')).toBeVisible();

  // two in the afternoon, but night under the star; its gold button takes the greeting's place
  await expect(starButton(page)).toHaveAccessibleName(/^Starlight: notes grow 1\.5×, \d+:\d\d left$/);
  await expect(starButton(page)).toContainText(/The star is shining · 1\.5× · \d+:\d\d/);
  await expect.poll(() => period(page)).toBe('night');
  await expect(page.locator('.hero-chip')).toHaveCount(0);

  // the note box says so, and shows the points it will give
  const composer = page.locator('form.composer');
  await composer.getByLabel('Subject').fill('Sunday service');
  await composer.getByLabel('Note').fill('We prayed and read the Bible together at church, and I thanked God for my family.');
  const tag = composer.locator('.star-tag');
  await expect(tag).toContainText('Starlight · 1.5× growth');
  const base = Number((await tag.locator('b').textContent())!.match(/^\+(\d+) × 1\.5$/)![1]);
  const grown = Math.round(base * 1.5);
  expect(base).toBeGreaterThan(0);
  await expect(composer.locator('.analysis-points')).toHaveText(`+${grown} growth`);

  // saved with 1.5× its points
  await composer.getByRole('button', { name: 'Save note' }).click();
  await expect(page.locator('.float-points.is-starred')).toContainText(`+${grown}×1.5`);
  await expect(noteCard(page, 'Sunday service').locator('.note-points')).toHaveText(`+${grown}`);

  // the panel: what it is, the time left, and the admin's switch (Grace is the admin here)
  await starButton(page).click();
  const panel = page.getByRole('dialog', { name: 'Starlight' });
  await expect(panel).toContainText('Part of the Christmas event, until December 26. Every 70 minutes the sky turns dark for 10 minutes');
  await expect(panel).toContainText(/The star is shining now · \d+:\d\d left/);
  const who = panel.getByRole('radiogroup', { name: /Who has Starlight\?/ });
  await expect(who.getByRole('radio', { name: /^Only me/ })).toBeChecked();
  await page.keyboard.press('Escape');
  await expect(panel).toHaveCount(0);
});

test("with Jesus visiting, His 3× counts instead of the star's 1.5×", async ({ page }) => {
  await duringTheEvent(page);
  await seed(page, [{ name: 'Grace', streak: 3, lastNoteDaysAgo: 0 }]);
  await page.goto('/?hour=14&star=now&visit=now');
  await expect(starButton(page)).toBeVisible();
  const composer = page.locator('form.composer');
  await composer.getByLabel('Note').fill('Prayed and read the Bible.');
  await expect(composer.locator('.blessed-tag')).toBeVisible();
  await expect(composer.locator('.star-tag')).toHaveCount(0);
});

test('on the clock: 10 minutes of star, then 60 without, the same moments for everyone', async ({ page }) => {
  page.on('pageerror', (err) => {
    throw err;
  });
  // 01:08:30 UTC on Dec 1: the first star (00:00) is long gone, the next is at 01:10
  await page.clock.install({ time: new Date(Date.UTC(2026, 11, 1, 1, 8, 30)) });
  await seed(page, [{ name: 'Grace', streak: 3, lastNoteDaysAgo: 0 }]);
  await page.goto('/?hour=14&star=clock');
  await expect(starButton(page)).toHaveAccessibleName('Starlight: the next star in 2 minutes');
  await expect.poll(() => period(page)).toBe('day');

  // 01:10:30: it shines
  await page.clock.fastForward('02:00');
  await expect(starButton(page)).toHaveAccessibleName(/^Starlight: notes grow 1\.5×, 9:\d\d left$/);
  await expect.poll(() => period(page)).toBe('night');

  // 01:20:30: gone again, the next one an hour after it ended
  await page.clock.fastForward('10:00');
  await expect(starButton(page)).toHaveAccessibleName('Starlight: the next star in 60 minutes');
  await expect.poll(() => period(page)).toBe('day');
  await starButton(page).click();
  await expect(page.getByRole('dialog', { name: 'Starlight' })).toContainText(/The next star: in 60 minutes, at \d+:20/);
});

test("a member doesn't have it until the admin releases it", async ({ page }) => {
  // Ben is signed in; Grace (the first account) is the admin
  await duringTheEvent(page);
  await seed(page, [
    { name: 'Grace', streak: 1, lastNoteDaysAgo: 0, session: false },
    { name: 'Ben', streak: 3, lastNoteDaysAgo: 0 },
  ]);
  await page.goto('/?hour=14&star=now');
  await expect(page.getByText('Trial mode · this browser only')).toBeVisible();
  await expect(page.locator('.hero-chip')).toContainText('Good');
  await expect(page.locator('.starb')).toHaveCount(0);
  expect(await period(page)).toBe('day');

  // released (the admin's Everyone): Ben has it too
  await page.evaluate(() => {
    const db = JSON.parse(localStorage.getItem('rooted.v2')!);
    db.released = [...(db.released ?? []), 'starlight'];
    localStorage.setItem('rooted.v2', JSON.stringify(db));
  });
  await page.reload();
  // its update notice opens by itself, once
  await expect(updates(page).locator('.scroll-update-title').first()).toHaveText(STARLIGHT_UPDATE);
  await expect(updates(page).getByRole('heading', { name: 'Your decorations light up the night' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(updates(page)).toHaveCount(0);
  await expect(starButton(page)).toHaveAccessibleName(/^Starlight: notes grow 1\.5×/);
  await expect.poll(() => period(page)).toBe('night');
  // a member gets no switch
  await starButton(page).click();
  await expect(page.getByRole('dialog', { name: 'Starlight' }).getByRole('radiogroup')).toHaveCount(0);
});

test('part of the Christmas event: its section there, and Release everything releases it too', async ({ page }) => {
  page.on('pageerror', (err) => {
    throw err;
  });
  await duringTheEvent(page);
  await seed(page, [{ name: 'Grace', streak: 3, lastNoteDaysAgo: 0 }]);
  await page.goto('/?hour=14&star=now');
  await expect(page.getByText('Trial mode · this browser only')).toBeVisible();

  await page.getByRole('button', { name: 'All Christmas items and tasks' }).click();
  const board = page.getByRole('dialog', { name: 'Christmas has come to Rooted' });
  const section = board.getByRole('region', { name: 'Starlight' });
  await expect(section).toContainText('like the star that led the wise men to Jesus');
  await expect(section).toContainText(/The star is shining now · \d+:\d\d left/);

  // the admin's one button gives Starlight to everyone along with the rest
  const admin = board.getByRole('region', { name: /Release the Christmas event/ });
  await admin.getByRole('button', { name: 'Release everything…' }).click();
  await expect(admin).toContainText('all seven decorations, Starlight, Profile customization');
  await admin.getByRole('button', { name: 'Release to everyone' }).click();
  await expect(admin.getByRole('status')).toHaveText(/^Released to everyone/);
  await page.keyboard.press('Escape');
  await expect(updates(page).locator('.scroll-update-title').first()).toHaveText(STARLIGHT_UPDATE);
  await page.keyboard.press('Escape');
  await starButton(page).click();
  await expect(page.getByRole('dialog', { name: 'Starlight' }).getByRole('radio', { name: /^Everyone/ })).toBeChecked();
});

test('it ends with the Christmas event', async ({ page }) => {
  await page.clock.setFixedTime(new Date(2026, 11, 27, 12, 0)); // the day after
  await seed(page, [{ name: 'Grace', streak: 3, lastNoteDaysAgo: 0 }]);
  await page.goto('/?hour=14&star=now');
  await expect(page.getByText('Trial mode · this browser only')).toBeVisible();
  await expect(page.locator('.hero-chip')).toContainText('Good');
  await expect(page.locator('.starb')).toHaveCount(0);
  expect(await period(page)).toBe('day');
});

// on a phone its panel is all on the screen, wherever the button sits
for (const [size, shining] of [
  [{ width: 360, height: 740 }, false], // waiting: the button sits after the Christmas buttons
  [{ width: 390, height: 844 }, false],
  [{ width: 320, height: 568 }, true], // shining: first on the line, on a small, short phone
  [{ width: 320, height: 568 }, false],
] as const)
  test(`on a ${size.width}×${size.height} phone, ${shining ? 'shining' : 'waiting'}: its panel is all on the screen`, async ({ browser }) => {
    const page = await browser.newPage({ viewport: size, isMobile: true, hasTouch: true });
    await page.clock.setFixedTime(shining ? EVENT_DAY : new Date(Date.UTC(2026, 11, 1, 0, 30)));
    await seed(page, [{ name: 'Grace', streak: 3, lastNoteDaysAgo: 0 }]);
    await page.goto(`/?hour=14&star=${shining ? 'now' : 'clock'}`);
    await starButton(page).click();
    const panel = page.getByRole('dialog', { name: 'Starlight' });
    await expect(panel).toBeInViewport({ ratio: 1 });
    const box = (await panel.boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(size.width);
    expect(box.y + box.height).toBeLessThanOrEqual(size.height);
    // all of it shows, with nothing to scroll to inside it: down to the admin's last choice
    expect(await panel.evaluate((el) => el.scrollHeight <= el.clientHeight + 1)).toBe(true);
    await expect(panel.getByRole('radio', { name: /^Everyone/ })).toBeInViewport({ ratio: 1 });
    await page.close();
  });

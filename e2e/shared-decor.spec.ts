// Decorations friends can see (src/lib/shared-decor.ts): what's showing on your tree is saved on
// your profile, and a friend visiting your tree sees it, but only what the admin has released.
// Nothing being tried out shows on anyone else's screen, the admin's own tree included.

import { expect, test, type Page } from '@playwright/test';
import { seed } from './seed';
import { duringTheEvent, faithNotes, owns } from './event';

test.describe.configure({ timeout: 90_000 });

const SNOW = '#eef4fc'; // the snowman, and the drift he stands in
const BLUE = '#3a6ad8'; // the blue gift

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

/** Bright magenta pixels: the colour the test gives the light bulbs. */
const magenta = (page: Page) =>
  page.evaluate(() => {
    const c = document.querySelector<HTMLCanvasElement>('.hero-canvas')!;
    const d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data;
    let n = 0;
    for (let i = 0; i < d.length; i += 4) if (d[i] > 220 && d[i + 1] < 80 && d[i + 2] > 220) n++;
    return n;
  });

const poll = (fn: () => Promise<number>) => expect.poll(fn, { timeout: 8000, intervals: [250] });

/** What a seeded account has saved on its profile for visitors. */
const savedDecor = (page: Page, k: number) =>
  page.evaluate((id) => JSON.parse(localStorage.getItem('rooted.v2')!).users.find((u: { id: string }) => u.id === id)?.decor ?? null, `e2e-user-${k}`);

function failOnErrors(page: Page) {
  page.on('pageerror', (err) => {
    throw err;
  });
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

/** The admin's switches, as if pressed (Only me / Everyone). */
async function releaseOnly(page: Page, keys: string[]) {
  await page.evaluate((list) => {
    const db = JSON.parse(localStorage.getItem('rooted.v2')!);
    db.released = list;
    localStorage.setItem('rooted.v2', JSON.stringify(db));
  }, keys);
}

async function visit(page: Page, name: string) {
  await page.locator('#side-menu .friend', { hasText: name }).click();
  await expect(page.getByRole('button', { name: '← My tree' })).toBeVisible();
}

test('friends who visit see your decorations once they’re released, and you see theirs', async ({ page }) => {
  failOnErrors(page);
  await duringTheEvent(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await seed(page, [
    { name: 'Grace', streak: 3, lastNoteDaysAgo: 0 }, // the admin, signed in
    { name: 'Joy', streak: 2, lastNoteDaysAgo: 0, session: false },
  ]);
  // Joy has won the snowman and claimed it; she has it up beside her tree
  await faithNotes(page, 1, 2);
  await owns(page, 1, ['christmas_snowman']);
  await page.addInitScript(() => {
    localStorage.setItem('rooted.lights.v1.e2e-user-0', JSON.stringify({ on: true, style: 'string', effect: 'breathe', colors: ['#ff00ff'] }));
    localStorage.setItem('rooted.decor.v1.e2e-user-0', JSON.stringify({ star: false, canes: false, lanterns: false, snowman: true, gifts: true, snowfield: false }));
    localStorage.setItem('rooted.decor.v1.e2e-user-1', JSON.stringify({ star: false, canes: false, lanterns: false, snowman: true, gifts: false, snowfield: false }));
  });
  await page.goto('/?hour=12');
  await expect(page.getByText('Trial mode · this browser only')).toBeVisible();

  // Grace's tree: her lights, snowman and gifts, saved on her profile for visitors
  await poll(() => magenta(page)).toBeGreaterThan(0);
  await expect.poll(() => savedDecor(page, 0), { timeout: 8000 }).toEqual({
    lights: { style: 'string', effect: 'breathe', colors: ['#ff00ff'] },
    snowman: true,
    gifts: true,
  });

  // nothing is released: Joy visiting Grace sees none of it
  await signInAs(page, 'e2e-user-1');
  await visit(page, 'Grace');
  await page.waitForTimeout(1500);
  expect(await magenta(page)).toBe(0);
  expect(await count(page, SNOW)).toBeLessThan(60);
  expect(await count(page, BLUE)).toBeLessThan(5);

  // the lights and the snowman are out: Joy sees Grace's lights and snowman, but not her gifts
  await releaseOnly(page, ['christmas_lights', 'christmas_snowman']);
  await page.reload();
  await expect(page.getByText('Trial mode · this browser only')).toBeVisible();
  await visit(page, 'Grace');
  await poll(() => magenta(page)).toBeGreaterThan(0);
  await poll(() => count(page, SNOW)).toBeGreaterThan(100);
  expect(await count(page, BLUE)).toBeLessThan(5);
  await page.locator('.hero').screenshot({ path: 'e2e/screenshots/shared-decor/1-joy-visits-grace.png' });

  // Joy's own tree: her snowman, which is saved for her visitors; none of Grace's lights
  await page.getByRole('button', { name: '← My tree' }).click();
  await poll(() => count(page, SNOW)).toBeGreaterThan(100);
  expect(await magenta(page)).toBe(0);
  await expect.poll(() => savedDecor(page, 1), { timeout: 8000 }).toEqual({ snowman: true });

  // Grace visiting Joy sees Joy's snowman, and not her own lights
  await signInAs(page, 'e2e-user-0');
  await poll(() => magenta(page)).toBeGreaterThan(0);
  await visit(page, 'Joy');
  await poll(() => count(page, SNOW)).toBeGreaterThan(100);
  expect(await magenta(page)).toBe(0);
  expect(await count(page, BLUE)).toBeLessThan(5);

  // Joy puts her snowman away (a change made on her device, so marked as on its way up): it's
  // gone from her tree for Grace too, saved as nothing up ({})
  await page.addInitScript(() => {
    localStorage.setItem('rooted.decor.v1.e2e-user-1', JSON.stringify({ star: false, canes: false, lanterns: false, snowman: false, gifts: false, snowfield: false }));
    localStorage.setItem('rooted.decor-pending.v1.e2e-user-1', '1');
  });
  await signInAs(page, 'e2e-user-1');
  await expect.poll(() => savedDecor(page, 1), { timeout: 8000 }).toEqual({});
  await signInAs(page, 'e2e-user-0');
  await visit(page, 'Joy');
  await page.waitForTimeout(1500);
  expect(await count(page, SNOW)).toBeLessThan(60);
});

test('taken back by the admin, an item no longer shows on anyone else’s tree', async ({ page }) => {
  failOnErrors(page);
  await duringTheEvent(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await seed(page, [
    { name: 'Grace', streak: 3, lastNoteDaysAgo: 0 }, // the admin
    { name: 'Joy', streak: 2, lastNoteDaysAgo: 0, session: false },
  ]);
  await page.addInitScript(() => {
    localStorage.setItem('rooted.decor.v1.e2e-user-0', JSON.stringify({ star: false, canes: false, lanterns: false, snowman: true, gifts: true, snowfield: false }));
  });
  await page.goto('/?hour=12');
  await expect(page.getByText('Trial mode · this browser only')).toBeVisible();
  await expect.poll(() => savedDecor(page, 0), { timeout: 8000 }).toEqual({ snowman: true, gifts: true });

  await releaseOnly(page, ['christmas_snowman', 'christmas_gifts']);
  await signInAs(page, 'e2e-user-1');
  await visit(page, 'Grace');
  await poll(() => count(page, SNOW)).toBeGreaterThan(100);
  await poll(() => count(page, BLUE)).toBeGreaterThan(5);

  // the gifts are taken back: still saved on Grace's profile, but Joy no longer sees them
  await releaseOnly(page, ['christmas_snowman']);
  await page.reload();
  await expect(page.getByText('Trial mode · this browser only')).toBeVisible();
  await visit(page, 'Grace');
  await poll(() => count(page, SNOW)).toBeGreaterThan(100);
  expect(await count(page, BLUE)).toBeLessThan(5);
});

// Your decorations live on your profile, not only on the device you set them up on: signing in
// on another phone or computer shows the same tree, and doesn't take them down for your friends.
/** Opening the app on another device: the same account, but nothing of this device's kept. */
async function onAnotherDevice(page: Page, id: string) {
  await page.evaluate((who) => {
    for (const k of ['rooted.lights.v1.', 'rooted.balls.v1.', 'rooted.decor.v1.']) localStorage.removeItem(k + who);
  }, id);
  await page.reload();
  await expect(page.getByText('Trial mode · this browser only')).toBeVisible();
}

test('on another device your tree has the same decorations, and your friends still see them', async ({ page }) => {
  failOnErrors(page);
  await duringTheEvent(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await seed(page, [{ name: 'Grace', streak: 3, lastNoteDaysAgo: 0 }]); // the admin
  await page.goto('/?hour=12');
  await expect(page.getByText('Trial mode · this browser only')).toBeVisible();
  // set up on the first device: the snowman and the gifts
  await page.evaluate(() =>
    localStorage.setItem('rooted.decor.v1.e2e-user-0', JSON.stringify({ star: false, canes: false, lanterns: false, snowman: true, gifts: true, snowfield: false })),
  );
  await page.reload();
  await expect.poll(() => savedDecor(page, 0), { timeout: 8000 }).toEqual({ snowman: true, gifts: true });
  await poll(() => count(page, SNOW)).toBeGreaterThan(100);

  await onAnotherDevice(page, 'e2e-user-0');
  await poll(() => count(page, SNOW)).toBeGreaterThan(100);
  await poll(() => count(page, BLUE)).toBeGreaterThan(5);
  await page.waitForTimeout(2000); // longer than the wait before what's showing is saved
  expect(await savedDecor(page, 0)).toEqual({ snowman: true, gifts: true });
});

/** What's on the profile, as if saved from another device. */
async function savedElsewhere(page: Page, k: number, decor: unknown) {
  await page.evaluate(
    ([id, value]) => {
      const db = JSON.parse(localStorage.getItem('rooted.v2')!);
      db.users.find((u: { id: string }) => u.id === id).decor = value;
      localStorage.setItem('rooted.v2', JSON.stringify(db));
    },
    [`e2e-user-${k}`, decor] as const,
  );
}

const keptHere = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('rooted.decor.v1.e2e-user-0') ?? 'null'));

test('a change made on another device shows on this one too, and this one doesn’t undo it', async ({ page }) => {
  failOnErrors(page);
  await duringTheEvent(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await seed(page, [{ name: 'Grace', streak: 3, lastNoteDaysAgo: 0 }]); // the admin
  await page.goto('/?hour=12');
  await expect(page.getByText('Trial mode · this browser only')).toBeVisible();
  await page.evaluate(() =>
    localStorage.setItem('rooted.decor.v1.e2e-user-0', JSON.stringify({ star: false, canes: false, lanterns: false, snowman: true, gifts: false, snowfield: false })),
  );
  await page.reload();
  await expect.poll(() => savedDecor(page, 0), { timeout: 8000 }).toEqual({ snowman: true });

  // on her phone she takes the snowman down and puts the gifts up; this device still has the snowman
  await savedElsewhere(page, 0, { gifts: true });
  await page.reload();
  await expect(page.getByText('Trial mode · this browser only')).toBeVisible();
  await poll(() => count(page, BLUE)).toBeGreaterThan(5);
  await poll(() => count(page, SNOW)).toBeLessThan(60);
  await expect.poll(() => keptHere(page), { timeout: 8000 }).toMatchObject({ snowman: false, gifts: true });
  await page.waitForTimeout(2000);
  expect(await savedDecor(page, 0)).toEqual({ gifts: true });

  // then she takes everything down there: it comes down here too
  await savedElsewhere(page, 0, {});
  await page.reload();
  await expect(page.getByText('Trial mode · this browser only')).toBeVisible();
  await expect.poll(() => keptHere(page), { timeout: 8000 }).toMatchObject({ snowman: false, gifts: false });
  await poll(() => count(page, BLUE)).toBeLessThan(5);
  await page.waitForTimeout(2000);
  expect(await savedDecor(page, 0)).toEqual({});
});

test('decorations wiped from the profile by an older version come back from the device that has them', async ({ page }) => {
  failOnErrors(page);
  await duringTheEvent(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await seed(page, [{ name: 'Grace', streak: 3, lastNoteDaysAgo: 0 }]); // the admin
  await page.goto('/?hour=12');
  await expect(page.getByText('Trial mode · this browser only')).toBeVisible();
  await page.evaluate(() =>
    localStorage.setItem('rooted.decor.v1.e2e-user-0', JSON.stringify({ star: false, canes: false, lanterns: false, snowman: true, gifts: true, snowfield: false })),
  );
  await savedElsewhere(page, 0, null);
  await page.reload();
  await poll(() => count(page, SNOW)).toBeGreaterThan(100);
  await expect.poll(() => savedDecor(page, 0), { timeout: 8000 }).toEqual({ snowman: true, gifts: true });
});

test('a change made here goes up even if the profile changed meanwhile, and nothing is saved for nothing', async ({ page }) => {
  failOnErrors(page);
  await duringTheEvent(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await seed(page, [{ name: 'Grace', streak: 3, lastNoteDaysAgo: 0 }]); // the admin
  await page.goto('/?hour=12');
  await expect(page.getByText('Trial mode · this browser only')).toBeVisible();
  // a new account with nothing up anywhere: the profile stays empty
  await page.waitForTimeout(2000);
  expect(await savedDecor(page, 0)).toBeNull();

  // put up here while offline (still waiting to go up), and the profile has something older
  await page.evaluate(() => {
    localStorage.setItem('rooted.decor.v1.e2e-user-0', JSON.stringify({ star: false, canes: false, lanterns: false, snowman: true, gifts: false, snowfield: false }));
    localStorage.setItem('rooted.decor-pending.v1.e2e-user-0', '1');
  });
  await savedElsewhere(page, 0, { gifts: true });
  await page.reload();
  await expect.poll(() => savedDecor(page, 0), { timeout: 8000 }).toEqual({ snowman: true });
  await poll(() => count(page, SNOW)).toBeGreaterThan(100);
  expect(await page.evaluate(() => localStorage.getItem('rooted.decor-pending.v1.e2e-user-0'))).toBeNull();
});

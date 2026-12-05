// More Christmas decorations (src/lib/decor.ts), beside the lights and balls (e2e/lights.spec.ts):
// the hanging star (epic, glows yellow), candy canes and lanterns hang on the tree; the snowman and
// the gifts stand on the land beside it. ONE hanging decoration per tree, and as many land ones as
// you like with it (e.g. the snowman, the gifts and the Christmas lights). Each is the admin's only
// until the admin's switch (Only me / Everyone) releases it. Kept on this device, own tree only.

import { expect, test, type Page } from '@playwright/test';
import { seed } from './seed';
import { duringTheEvent, faithNotes, owns } from './event';

const SHOTS = 'e2e/screenshots/decor';

const nav = (page: Page) => page.locator('#side-menu').getByRole('navigation');
const panel = (page: Page) => page.getByRole('region', { name: 'Decorations' });
const DECOR = 'rooted.decor.v1.e2e-user-0';
const NONE = { star: false, canes: false, lanterns: false, snowman: false, gifts: false };

// Colours drawn exactly as they are (by day the time of day doesn't tint anything), so the tests can
// count them in the tree's scene: src/scene/decor-art.ts.
const STAR = '#ffd23f'; // the star's gold (it gives light: never tinted)
const CANE = '#e0302e'; // a candy cane's red
const FRAME = '#3a2a1e'; // a lantern's iron frame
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

const shows = (page: Page, hex: string) => expect.poll(() => count(page, hex), { timeout: 8000, intervals: [250] });

async function openDecor(page: Page, tag = 'Testing · only you') {
  const link = nav(page).getByRole('button', { name: /^Decorations/ });
  if (tag === 'New') {
    // released to everyone: a plain link with a "New" tag, straight to the panel
    await expect(link.locator('.soon-new')).toHaveText('New');
    await link.click();
  } else {
    await link.click();
    await expect(page.locator('.soon-try-tag')).toHaveText(tag);
    await page.getByRole('button', { name: 'Christmas decorations' }).click();
  }
  await expect(panel(page)).toBeVisible();
}

function failOnErrors(page: Page) {
  page.on('pageerror', (err) => {
    throw err;
  });
}

test('one hanging decoration at a time, and the land ones go with anything', async ({ page }) => {
  failOnErrors(page);
  await page.emulateMedia({ reducedMotion: 'reduce' }); // shining steadily
  await seed(page, [{ name: 'Grace', streak: 4, lastNoteDaysAgo: 0 }]); // the first account: the admin
  await page.goto('/?hour=12');
  await expect(page.getByText('Trial mode · this browser only')).toBeVisible();
  await page.waitForTimeout(500);
  const sky = { star: await count(page, STAR), snow: await count(page, SNOW), blue: await count(page, BLUE) };

  await openDecor(page);
  const p = panel(page);
  const tab = (name: RegExp) => p.getByRole('tab', { name });
  const lights = tab(/^Christmas lights/), star = tab(/^Hanging star/), canes = tab(/^Candy cane/), lanterns = tab(/^Lantern/);
  const snowman = tab(/^Snowman/), gifts = tab(/^Gifts/);
  // two groups: on the tree, on the land
  await expect(p.getByRole('tablist', { name: 'On the tree · one at a time' }).getByRole('tab')).toHaveCount(5);
  await expect(p.getByRole('tablist', { name: 'On the land · as many as you like' }).getByRole('tab')).toHaveCount(2);
  await expect(lights).toContainText('On your tree'); // the first time, the lights went up

  // the hanging star: the epic one
  await star.click();
  await expect(star).toContainText('Epic');
  await expect(p.locator('.lt-legend-tag')).toHaveText('Epic');
  await expect(p.getByRole('heading', { name: 'Hanging star' })).toBeVisible();
  await expect(p.getByText('Only you can see this while you try it out.')).toBeVisible();
  await expect(p.getByRole('radiogroup', { name: /Who has the Hanging star/ }).getByRole('radio', { name: /^Only me/ })).toBeChecked();
  await expect(p.getByText('One hanging decoration per tree: hanging these takes down the Christmas lights.')).toBeVisible();
  await p.getByRole('switch', { name: 'Hang them on my tree' }).check();
  await expect(star).toContainText('On your tree');
  await expect(lights).not.toContainText('On your tree');
  await shows(page, STAR).toBeGreaterThan(sky.star + 30);
  await p.screenshot({ path: `${SHOTS}/1-star-panel.png` });

  // the snowman and the gifts, both, with the star still up
  await snowman.click();
  await expect(snowman).toContainText('Common');
  await expect(p.getByText('Land decorations go with anything')).toBeVisible();
  await p.getByRole('switch', { name: 'Put it beside my tree' }).check();
  await gifts.click();
  await p.getByRole('switch', { name: 'Put it beside my tree' }).check();
  await expect(snowman).toContainText('Beside your tree');
  await expect(gifts).toContainText('Beside your tree');
  await expect(star).toContainText('On your tree');
  await shows(page, SNOW).toBeGreaterThan(sky.snow + 100);
  await shows(page, BLUE).toBeGreaterThan(sky.blue + 20);
  await shows(page, STAR).toBeGreaterThan(sky.star + 30);
  await page.locator('.hero').screenshot({ path: `${SHOTS}/2-star-snowman-gifts-day.png` });

  // the snowman, the gifts and the Christmas lights: hanging the lights takes the star down, the land ones stay
  await lights.click();
  await expect(p.getByText('One hanging decoration per tree: hanging these takes down the Hanging star.')).toBeVisible();
  await p.getByRole('switch', { name: 'Hang them on my tree' }).check();
  await expect(lights).toContainText('On your tree');
  await expect(star).not.toContainText('On your tree');
  await expect(snowman).toContainText('Beside your tree');
  await expect(gifts).toContainText('Beside your tree');
  await shows(page, STAR).toBe(sky.star);

  // candy canes, then lanterns: each takes down the one before
  await canes.click();
  await p.getByRole('switch', { name: 'Hang them on my tree' }).check();
  await expect(lights).not.toContainText('On your tree');
  await shows(page, CANE).toBeGreaterThan(30);
  await page.locator('.hero').screenshot({ path: `${SHOTS}/3-canes-day.png` });
  await lanterns.click();
  await p.getByRole('switch', { name: 'Hang them on my tree' }).check();
  await expect(canes).not.toContainText('On your tree');
  await shows(page, CANE).toBe(0);
  await shows(page, FRAME).toBeGreaterThan(20);

  // kept on this device: after a reload it's all as it was
  await page.reload();
  await expect(page.getByText('Trial mode · this browser only')).toBeVisible();
  await shows(page, FRAME).toBeGreaterThan(20);
  await shows(page, SNOW).toBeGreaterThan(sky.snow + 100);
  await openDecor(page);
  await expect(lanterns).toHaveAttribute('aria-selected', 'true'); // it opens on the one hanging
  await expect(lanterns).toContainText('On your tree');
  await expect(snowman).toContainText('Beside your tree');
  await expect(gifts).toContainText('Beside your tree');

  // put away
  await snowman.click();
  await p.getByRole('switch', { name: 'Put it beside my tree' }).uncheck();
  await expect(snowman).not.toContainText('Beside your tree');
  await shows(page, SNOW).toBeLessThan(sky.snow + 30);
  await expect(gifts).toContainText('Beside your tree');

  // the arrow keys go from one group into the other
  await lanterns.focus();
  await page.keyboard.press('ArrowRight');
  await expect(snowman).toBeFocused();
  await expect(snowman).toHaveAttribute('aria-selected', 'true');
});

test('the star at night, with the snowman, the gifts and the Christmas lights', async ({ page }) => {
  failOnErrors(page);
  await seed(page, [{ name: 'Grace', streak: 3, lastNoteDaysAgo: 0 }]);
  await page.addInitScript((key) => localStorage.setItem(key, JSON.stringify({ star: true, canes: false, lanterns: false, snowman: true, gifts: true })), DECOR);
  await page.goto('/?hour=21');
  await expect(page.getByText('Trial mode · this browser only')).toBeVisible();
  await shows(page, STAR).toBeGreaterThan(30);
  await page.waitForTimeout(1200);
  await page.locator('.hero').screenshot({ path: `${SHOTS}/4-star-night.png` });
  await page.addInitScript(() =>
    localStorage.setItem('rooted.lights.v1.e2e-user-0', JSON.stringify({ on: true, style: 'string', effect: 'blink', colors: ['#e8342e', '#f7c12e', '#3fb54a', '#3a7beb'] })),
  );
  await page.addInitScript((key) => localStorage.setItem(key, JSON.stringify({ star: false, canes: false, lanterns: false, snowman: true, gifts: true })), DECOR);
  await page.reload();
  await expect(page.getByText('Trial mode · this browser only')).toBeVisible();
  await page.waitForTimeout(1500);
  await page.locator('.hero').screenshot({ path: `${SHOTS}/5-lights-snowman-gifts-night.png` });
  // lanterns at night
  await page.addInitScript(() => localStorage.removeItem('rooted.lights.v1.e2e-user-0'));
  await page.addInitScript((key) => localStorage.setItem(key, JSON.stringify({ star: false, canes: false, lanterns: true, snowman: false, gifts: false })), DECOR);
  await page.reload();
  await expect(page.getByText('Trial mode · this browser only')).toBeVisible();
  await page.waitForTimeout(1500);
  await page.locator('.hero').screenshot({ path: `${SHOTS}/6-lanterns-night.png` });
});

/** How many pixels of the tree's scene are a bright, clear leaf green: at night the dark dims the leaves to a dull green. */
const brightLeaves = (page: Page) =>
  page.evaluate(() => {
    const c = document.querySelector<HTMLCanvasElement>('.hero-canvas')!;
    const d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data;
    let n = 0;
    for (let i = 0; i < d.length; i += 4) if (d[i + 1] > 120 && d[i + 1] > d[i] + 40 && d[i + 1] > d[i + 2] + 40) n++;
    return n;
  });

test('after dark the hanging star and the lanterns light up the tree round them', async ({ page }) => {
  failOnErrors(page);
  await page.emulateMedia({ reducedMotion: 'reduce' }); // shining steadily
  await seed(page, [{ name: 'Grace', streak: 3, lastNoteDaysAgo: 0 }]);
  const night = async (on: Partial<typeof NONE>) => {
    await page.addInitScript(([key, v]) => localStorage.setItem(key, v), [DECOR, JSON.stringify({ ...NONE, ...on })] as const);
    await page.goto('/?hour=21');
    await expect(page.getByText('Trial mode · this browser only')).toBeVisible();
    await page.waitForTimeout(1500);
    return brightLeaves(page);
  };
  // (their glow alone gives none: only the leaves lit in their own colours count)
  expect(await night({})).toBe(0);
  expect(await night({ star: true })).toBeGreaterThan(150);
  expect(await night({ lanterns: true })).toBeGreaterThan(150);
});

// every way of hanging them (the balls' spots, src/scene/balls.ts) and a young tree, close up (the bigger art)
for (const [tree, headStart] of [['oak', 4800], ['pine', 4800], ['monkeypuzzle', 4800], ['willow', 4800], ['socotra', 4800], ['coconut', 4800], ['bombax', 4800], ['oak', 300]] as const)
  test(`on a ${tree}${headStart < 1000 ? ' (young)' : ''}, the star, candy canes and lanterns hang, and the snowman and gifts stand by`, async ({ page }) => {
    failOnErrors(page);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await seed(page, [{ name: 'Grace', streak: 3, lastNoteDaysAgo: 0, tree, headStart }]);
    const go = async (on: Partial<typeof NONE>) => {
      await page.addInitScript(([key, v]) => localStorage.setItem(key, v), [DECOR, JSON.stringify({ ...NONE, ...on })] as const);
      await page.goto('/?hour=12');
    };
    await go({ star: true });
    await shows(page, STAR).toBeGreaterThan(20);
    await go({ canes: true });
    await shows(page, CANE).toBeGreaterThan(20);
    await go({ lanterns: true, snowman: true, gifts: true });
    await shows(page, FRAME).toBeGreaterThan(12);
    await shows(page, SNOW).toBeGreaterThan(100);
    await shows(page, BLUE).toBeGreaterThan(20);
    if (tree === 'oak' || tree === 'coconut' || tree === 'pine') await page.locator('.hero').screenshot({ path: `${SHOTS}/tree-${tree}-${headStart}.png` });
  });

test('nobody else has them yet, and the admin’s switch gives one to everyone', async ({ page }) => {
  failOnErrors(page);
  await duringTheEvent(page); // a day of the Christmas event (before seed(), so its notes fall in it)
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await seed(page, [
    { name: 'Grace', streak: 3, lastNoteDaysAgo: 0 }, // the admin, signed in
    { name: 'Joy', streak: 2, lastNoteDaysAgo: 0, session: false },
  ]);
  // a member needs to win an item too (src/lib/event.ts): Joy has written 3 faith notes today,
  // during the Christmas event, which wins the snowman, and she has claimed it (it's hers once
  // it's released)
  await faithNotes(page, 1, 2);
  await owns(page, 1, ['christmas_snowman']);
  // even with them left in this browser, a member's tree has none
  await page.addInitScript(() =>
    localStorage.setItem('rooted.decor.v1.e2e-user-1', JSON.stringify({ star: true, canes: false, lanterns: false, snowman: true, gifts: true })),
  );
  const signInAs = async (id: string) => {
    await page.evaluate((who) => {
      const db = JSON.parse(localStorage.getItem('rooted.v2')!);
      db.session = who;
      localStorage.setItem('rooted.v2', JSON.stringify(db));
    }, id);
    await page.reload();
    await expect(page.getByText('Trial mode · this browser only')).toBeVisible();
  };
  await page.goto('/?hour=12');
  await expect(page.getByText('Trial mode · this browser only')).toBeVisible();
  await signInAs('e2e-user-1');
  await page.waitForTimeout(800);
  expect(await count(page, STAR)).toBeLessThan(5);
  expect(await count(page, BLUE)).toBeLessThan(5);
  await nav(page).getByRole('button', { name: /^Decorations/ }).click();
  await expect(page.getByRole('button', { name: 'Christmas decorations' })).toHaveCount(0);

  // the admin gives everyone the snowman
  await signInAs('e2e-user-0');
  await openDecor(page);
  const p = panel(page);
  await p.getByRole('tab', { name: /^Snowman/ }).click();
  const who = p.getByRole('radiogroup', { name: /Who has the Snowman/ });
  await who.getByRole('radio', { name: /^Everyone/ }).check();
  await expect(who.getByRole('radio', { name: /^Everyone/ })).toBeChecked();
  await expect(p.getByText('Your snowman stands beside your tree, and friends who visit see it too.')).toBeVisible();
  await p.getByRole('button', { name: /Back/ }).click();
  await nav(page).getByRole('button', { name: /^Decorations/ }).click();
  await expect(page.locator('.soon-try-tag')).toHaveText('Testing · some released');

  // Joy has the snowman now (only it: no tabs), and it stands by her tree; the star and gifts still aren't hers
  await signInAs('e2e-user-1');
  await shows(page, SNOW).toBeGreaterThan(100);
  expect(await count(page, STAR)).toBeLessThan(5);
  expect(await count(page, BLUE)).toBeLessThan(5);
  await openDecor(page, 'New');
  await expect(p.getByRole('tab')).toHaveCount(0);
  await expect(p.getByRole('heading', { name: 'Snowman' })).toBeVisible();
  await expect(p.getByRole('radiogroup', { name: /Who has/ })).toHaveCount(0);
  await expect(p.getByRole('switch', { name: 'Put it beside my tree' })).toBeChecked();

  // back to only the admin
  await signInAs('e2e-user-0');
  await openDecor(page, 'Testing · some released');
  await p.getByRole('tab', { name: /^Snowman/ }).click();
  await who.getByRole('radio', { name: /^Only me/ }).check();
  await expect(who.getByRole('radio', { name: /^Only me/ })).toBeChecked();
  await signInAs('e2e-user-1');
  await page.waitForTimeout(800);
  expect(await count(page, SNOW)).toBeLessThan(60);
});

test('in the phone menu, in Tagalog', async ({ page }) => {
  failOnErrors(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => localStorage.setItem('rooted.lang', 'tl'));
  await seed(page, [{ name: 'Grace', streak: 3, lastNoteDaysAgo: 0 }]);
  await page.goto('/?hour=19');
  await page.locator('.menu-btn').click();
  await nav(page).getByRole('button', { name: /^Mga dekorasyon/ }).click();
  await page.getByRole('button', { name: 'Pamaskong dekorasyon' }).click();
  const p = page.getByRole('region', { name: 'Mga dekorasyon' });
  await expect(p.getByRole('tablist', { name: 'Sa puno · isa lang' })).toBeVisible();
  await expect(p.getByRole('tablist', { name: 'Sa lupa · kahit ilan' })).toBeVisible();
  await p.getByRole('tab', { name: /^Nakabiting bituin/ }).click();
  await expect(p.locator('.lt-legend-tag')).toHaveText('Epiko');
  await p.getByRole('switch', { name: 'Isabit sa puno ko' }).check();
  await p.getByRole('tab', { name: /^Mga regalo/ }).click();
  await p.getByRole('switch', { name: 'Ilagay sa tabi ng puno ko' }).check();
  await page.waitForTimeout(400);
  await page.locator('#side-menu').screenshot({ path: `${SHOTS}/7-phone-tagalog.png` });
  // no part of the menu sticks out sideways on a narrow phone
  const overflow = await page.locator('#side-menu').evaluate((el) => el.scrollWidth - el.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});

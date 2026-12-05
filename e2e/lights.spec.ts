// Christmas decorations (src/components/Decorations.tsx): the Christmas lights (src/lib/lights.ts),
// a legendary item, and the Christmas balls (src/lib/balls.ts), a common one. One decoration per
// tree. Only the admin has them while they're tried out. Menu → Decorations → Christmas
// decorations opens them in the menu, a tab each, and the first time the lights go straight up: pick bulbs on a string or
// hanging sticks (glowing tubes), blink, breathe or fade in and out, and the colours (ready-made
// sets, or your own by HEX). Each kind of tree is hung its own way (src/scene/xmas.ts). It's all
// kept on this device and shows on your tree, and friends who visit see it (src/lib/shared-decor.ts)
// once it's released. Nobody else has it until the admin's switch (Only me / Everyone,
// src/lib/releases.ts) releases it.

import { expect, test, type Page } from '@playwright/test';
import { seed } from './seed';
import { duringTheEvent, faithNotes, owns } from './event';

const SHOTS = 'e2e/screenshots/lights';

const nav = (page: Page) => page.locator('#side-menu').getByRole('navigation');
const panel = (page: Page) => page.getByRole('region', { name: 'Decorations' });

/** How many pixels of the tree's scene are bright magenta (#ff00ff, the colour the tests give the bulbs). */
const magenta = (page: Page) =>
  page.evaluate(() => {
    const c = document.querySelector<HTMLCanvasElement>('.hero-canvas')!;
    const d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data;
    let n = 0;
    for (let i = 0; i < d.length; i += 4) if (d[i] > 220 && d[i + 1] < 80 && d[i + 2] > 220) n++;
    return n;
  });

/** Polled, since the bulbs blink and breathe: some moment within a few seconds shows them. */
const showsLights = (page: Page) => expect.poll(() => magenta(page), { timeout: 6000, intervals: [200] });

async function openLights(page: Page, tag = 'Testing · only you') {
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

test('the admin hangs Christmas lights, picks the style, effect and own colours, and they stay', async ({ page }) => {
  failOnErrors(page);
  await seed(page, [{ name: 'Grace', streak: 4, lastNoteDaysAgo: 0 }]); // the first account: the admin
  await page.goto('/?hour=21');
  await expect(page.getByText('Trial mode · this browser only')).toBeVisible();
  await page.waitForTimeout(500);
  expect(await magenta(page)).toBe(0); // no lights until they're hung

  await openLights(page);
  const p = panel(page);
  await expect(p.locator('.lt-legend-tag')).toHaveText('Legendary');
  await expect(p.getByRole('heading', { name: 'Christmas lights' })).toBeVisible();
  await expect(p.getByText('Only you can see this while you try it out.')).toBeVisible();
  // the first time, they go straight up on the tree
  const hang = p.getByRole('switch', { name: 'Hang them on my tree' });
  await expect(hang).toBeChecked();
  // the default: bulbs on a string, blinking, in the classic four colours
  await expect(p.getByRole('radio', { name: /^Bulbs on a string/ })).toBeChecked();
  await expect(p.getByRole('radio', { name: /^Blink/ })).toBeChecked();
  await expect(p.getByRole('button', { name: /^Colour \d/ })).toHaveCount(4);

  // one colour of your own, by HEX, for every bulb
  await p.getByRole('button', { name: /Warm white/ }).click();
  await expect(p.getByRole('button', { name: /^Colour \d/ })).toHaveCount(1);
  await p.getByRole('textbox', { name: 'HEX' }).fill('#ff00ff');
  await expect(p.getByRole('button', { name: 'Colour 1: #FF00FF', exact: true })).toBeVisible();
  await expect(p.locator('.lt-preview .lt-bulb').first()).toHaveAttribute('data-color', '#ff00ff');
  await p.getByRole('radio', { name: /^Breathe/ }).check();
  await showsLights(page).toBeGreaterThan(0);
  await page.waitForTimeout(1600); // at the top of a breath
  await page.locator('.hero').screenshot({ path: `${SHOTS}/1-string-night.png` });
  await p.screenshot({ path: `${SHOTS}/2-panel.png` });

  // hanging sticks, fading one after another
  await p.getByRole('radio', { name: /^Hanging sticks/ }).check();
  await p.getByRole('radio', { name: /^Fade in and out/ }).check();
  await showsLights(page).toBeGreaterThan(0);
  await page.locator('.hero').screenshot({ path: `${SHOTS}/3-sticks-night.png` });

  // kept on this device: after a reload it's all as it was, and still on the tree
  await page.reload();
  await expect(page.getByText('Trial mode · this browser only')).toBeVisible();
  await showsLights(page).toBeGreaterThan(0);
  await openLights(page);
  await expect(p.getByRole('switch', { name: 'Hang them on my tree' })).toBeChecked();
  await expect(p.getByRole('radio', { name: /^Hanging sticks/ })).toBeChecked();
  await expect(p.getByRole('radio', { name: /^Fade in and out/ })).toBeChecked();
  await expect(p.getByRole('button', { name: 'Colour 1: #FF00FF', exact: true })).toBeVisible();

  // put away: gone from the tree (the settings stay)
  await p.getByRole('switch', { name: 'Hang them on my tree' }).uncheck();
  await showsLights(page).toBe(0);

  // Back (or Escape) returns to the menu, and opening them again doesn't hang them back up
  await p.getByRole('button', { name: /Back/ }).click();
  await expect(nav(page)).toBeVisible();
  await openLights(page);
  await expect(p.getByRole('switch', { name: 'Hang them on my tree' })).not.toBeChecked();
});

// one of each way of hanging them (src/scene/xmas.ts, hangOf), in both styles, and the balls (src/scene/balls.ts)
for (const tree of ['oak', 'pine', 'monkeypuzzle', 'willow', 'socotra', 'coconut', 'bombax'])
  test(`on a ${tree}, both styles of lights show, and the balls`, async ({ page }) => {
    failOnErrors(page);
    await page.emulateMedia({ reducedMotion: 'reduce' }); // shining steadily, so any moment shows them
    await seed(page, [{ name: 'Grace', streak: 3, lastNoteDaysAgo: 0, tree }]);
    for (const style of ['string', 'sticks']) {
      await page.addInitScript(
        (s) => localStorage.setItem('rooted.lights.v1.e2e-user-0', JSON.stringify({ on: true, style: s, effect: 'blink', colors: ['#ff00ff'] })),
        style,
      );
      await page.goto('/?hour=21');
      await showsLights(page).toBeGreaterThan(40);
    }
    // and the balls (by day: they're things, not lights, so the dark dims them)
    await page.addInitScript(() => {
      localStorage.setItem('rooted.lights.v1.e2e-user-0', JSON.stringify({ on: false, style: 'string', effect: 'blink', colors: ['#ff00ff'] }));
      localStorage.setItem('rooted.balls.v1.e2e-user-0', JSON.stringify({ on: true, colors: ['#ff00ff'] }));
    });
    await page.goto('/?hour=12');
    await showsLights(page).toBeGreaterThan(15);
  });

test('colours: HEX is checked, short HEX works, and there are 1 to 6 colours', async ({ page }) => {
  failOnErrors(page);
  await seed(page, [{ name: 'Grace', streak: 2, lastNoteDaysAgo: 0 }]);
  await page.goto('/?hour=10');
  await openLights(page);
  const p = panel(page);
  const hex = p.getByRole('textbox', { name: 'HEX' });

  // not a colour: said once you're done typing, and nothing changes
  await hex.fill('#12');
  await hex.press('Enter');
  await expect(p.getByRole('alert')).toHaveText('Write a colour like #FF3B30.');
  await expect(p.getByRole('button', { name: 'Colour 1: #E8342E', exact: true })).toBeVisible();
  // the short form, once it's done
  await hex.fill('f30');
  await hex.press('Enter');
  await expect(p.getByRole('alert')).toHaveCount(0);
  await expect(p.getByRole('button', { name: 'Colour 1: #FF3300', exact: true })).toBeVisible();
  await expect(hex).toHaveValue('#FF3300');

  // the other swatches are changed by picking them first
  await p.getByRole('button', { name: 'Colour 3: #3FB54A', exact: true }).click();
  await expect(hex).toHaveValue('#3FB54A');
  await hex.fill('#00AA88');
  await expect(p.getByRole('button', { name: 'Colour 3: #00AA88', exact: true })).toBeVisible();
  await expect(p.getByRole('button', { name: 'Colour 1: #FF3300', exact: true })).toBeVisible(); // untouched

  // add and remove colours
  await p.getByRole('button', { name: /Add colour/ }).click();
  await expect(p.getByRole('button', { name: /^Colour \d/ })).toHaveCount(5);
  await p.getByRole('button', { name: /^Remove: Colour 5/ }).click();
  await expect(p.getByRole('button', { name: /^Colour \d/ })).toHaveCount(4);
  // six at most (the rainbow has six), one at least (a single colour can't be removed)
  await p.getByRole('button', { name: /Rainbow/ }).click();
  await expect(p.getByRole('button', { name: /^Colour \d/ })).toHaveCount(6);
  await expect(p.getByRole('button', { name: /Add colour/ })).toHaveCount(0);
  await p.getByRole('button', { name: /Warm white/ }).click();
  await expect(p.getByRole('button', { name: /^Remove/ })).toHaveCount(0);
});

/** How many pixels of the tree's scene are a bright leaf green: at night the dark dims the leaves to a dull green. */
const brightLeaves = (page: Page) =>
  page.evaluate(() => {
    const c = document.querySelector<HTMLCanvasElement>('.hero-canvas')!;
    const d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data;
    let n = 0;
    for (let i = 0; i < d.length; i += 4) if (d[i + 1] > 110 && d[i + 1] > d[i] + 20 && d[i + 1] > d[i + 2] + 10) n++;
    return n;
  });

test('after dark the lights light up the tree: the leaves round them, and softly all over', async ({ page }) => {
  failOnErrors(page);
  await page.emulateMedia({ reducedMotion: 'reduce' }); // shining steadily
  await seed(page, [{ name: 'Grace', streak: 3, lastNoteDaysAgo: 0 }]);
  await page.goto('/?hour=21');
  await expect(page.getByText('Trial mode · this browser only')).toBeVisible();
  await page.waitForTimeout(1500);
  const dark = await brightLeaves(page);
  // the same tree with lights (magenta, so the bulbs themselves aren't counted as leaves)
  await page.evaluate(() =>
    localStorage.setItem('rooted.lights.v1.e2e-user-0', JSON.stringify({ on: true, style: 'string', effect: 'blink', colors: ['#ff00ff'] })),
  );
  await page.reload();
  await showsLights(page).toBeGreaterThan(40);
  const lit = await brightLeaves(page);
  expect(dark).toBe(0);
  expect(lit).toBeGreaterThan(300);
});

test('a friend’s tree you visit shows their decorations, not yours', async ({ page }) => {
  failOnErrors(page);
  await seed(page, [
    { name: 'Grace', streak: 3, lastNoteDaysAgo: 0 },
    { name: 'Joy', streak: 2, lastNoteDaysAgo: 0, session: false },
  ]);
  await page.addInitScript(() =>
    localStorage.setItem('rooted.lights.v1.e2e-user-0', JSON.stringify({ on: true, style: 'string', effect: 'breathe', colors: ['#ff00ff'] })),
  );
  await page.goto('/?hour=21');
  await showsLights(page).toBeGreaterThan(0);
  await page.locator('.friend', { hasText: 'Joy' }).click();
  await expect(page.getByRole('button', { name: '← My tree' })).toBeVisible(); // visiting Joy
  await page.waitForTimeout(3500); // more than a whole breath
  expect(await magenta(page)).toBe(0);
});

test('nobody else has them yet: a member sees Decorations as Soon only', async ({ page }) => {
  failOnErrors(page);
  await seed(page, [
    { name: 'Admin', streak: 1, lastNoteDaysAgo: 0, session: false },
    { name: 'Grace', streak: 3, lastNoteDaysAgo: 0 }, // signed in, not the admin
  ]);
  // even with lights left in this browser, a member's tree has none
  await page.addInitScript(() =>
    localStorage.setItem('rooted.lights.v1.e2e-user-1', JSON.stringify({ on: true, style: 'string', effect: 'breathe', colors: ['#ff00ff'] })),
  );
  await page.goto('/?hour=21');
  await expect(page.getByText('Trial mode · this browser only')).toBeVisible();
  await nav(page).getByRole('button', { name: /^Decorations/ }).click();
  await expect(page.getByText('Decorate the land around your tree.')).toBeVisible();
  await expect(page.getByText('Testing · only you')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Christmas decorations' })).toHaveCount(0);
  await page.waitForTimeout(3500);
  expect(await magenta(page)).toBe(0);
});

test('Christmas balls: a common item in red, blue, yellow and green, any colour by HEX, one decoration per tree', async ({ page }) => {
  failOnErrors(page);
  await seed(page, [{ name: 'Grace', streak: 3, lastNoteDaysAgo: 0 }]);
  await page.goto('/?hour=12');
  await openLights(page);
  const p = panel(page);
  const lightsTab = p.getByRole('tab', { name: /^Christmas lights/ });
  const ballsTab = p.getByRole('tab', { name: /^Christmas balls/ });
  await expect(lightsTab).toHaveAttribute('aria-selected', 'true');
  await expect(lightsTab).toContainText('On your tree'); // the first time, the lights went up

  await ballsTab.click();
  await expect(ballsTab).toHaveAttribute('aria-selected', 'true');
  await expect(ballsTab).toContainText('Common');
  await expect(p.locator('.lt-legend-tag')).toHaveText('Common');
  await expect(p.getByRole('heading', { name: 'Christmas balls' })).toBeVisible();
  // red, blue, yellow and green to start with, and no ready-made sets
  for (const [n, hex] of [[1, '#E8342E'], [2, '#3A7BEB'], [3, '#F7C12E'], [4, '#3FB54A']] as const)
    await expect(p.getByRole('button', { name: `Colour ${n}: ${hex}`, exact: true })).toBeVisible();
  await expect(p.getByRole('button', { name: /Warm white/ })).toHaveCount(0);

  // one hanging decoration per tree: hanging the balls takes the lights down
  await expect(p.getByText('One hanging decoration per tree: hanging these takes down the Christmas lights.')).toBeVisible();
  await p.getByRole('switch', { name: 'Hang them on my tree' }).check();
  await expect(ballsTab).toContainText('On your tree');
  await expect(lightsTab).not.toContainText('On your tree');

  // any colour by HEX, and back to the four
  const hex = p.getByRole('textbox', { name: 'HEX' });
  await hex.fill('#ff00ff');
  await expect(p.getByRole('button', { name: 'Colour 1: #FF00FF', exact: true })).toBeVisible();
  await expect(p.locator('.lt-preview .bl-ball').first()).toHaveAttribute('data-color', '#ff00ff');
  await showsLights(page).toBeGreaterThan(0);
  await p.getByRole('button', { name: 'Back to red, blue, yellow and green' }).click();
  await expect(p.getByRole('button', { name: 'Colour 1: #E8342E', exact: true })).toBeVisible();
  await expect(p.getByRole('button', { name: 'Back to red, blue, yellow and green' })).toHaveCount(0);
  await hex.fill('#ff00ff');

  // kept on this device: after a reload they're still up, and it opens on them
  await page.reload();
  await expect(page.getByText('Trial mode · this browser only')).toBeVisible();
  await showsLights(page).toBeGreaterThan(0);
  await openLights(page);
  await expect(ballsTab).toHaveAttribute('aria-selected', 'true');
  await expect(p.getByRole('button', { name: 'Colour 1: #FF00FF', exact: true })).toBeVisible();

  // hanging the lights again takes the balls down (the lights are in their own colours: no magenta)
  await lightsTab.click();
  await expect(p.getByText('One hanging decoration per tree: hanging these takes down the Christmas balls.')).toBeVisible();
  await p.getByRole('switch', { name: 'Hang them on my tree' }).check();
  await expect(ballsTab).not.toContainText('On your tree');
  await showsLights(page).toBe(0);

  // the arrow keys move between the tabs
  await lightsTab.focus();
  await page.keyboard.press('ArrowRight');
  await expect(ballsTab).toBeFocused();
  await expect(ballsTab).toHaveAttribute('aria-selected', 'true');
});

/** Trial mode keeps every account in this browser: switch to another one, as if they signed in. */
async function signInAs(page: Page, id: string) {
  await page.evaluate((who) => {
    const db = JSON.parse(localStorage.getItem('rooted.v2')!);
    db.session = who;
    localStorage.setItem('rooted.v2', JSON.stringify(db));
  }, id);
  await page.reload();
  await expect(page.getByText('Trial mode · this browser only')).toBeVisible();
}

test('the admin’s switch: only the admin has them, or everyone does', async ({ page }) => {
  failOnErrors(page);
  await duringTheEvent(page); // a day of the Christmas event (before seed(), so its notes fall in it)
  await seed(page, [
    { name: 'Grace', streak: 3, lastNoteDaysAgo: 0 }, // the admin, signed in
    { name: 'Joy', streak: 2, lastNoteDaysAgo: 0, session: false },
  ]);
  // a member needs to win an item too (src/lib/event.ts): Joy has written 7 faith notes on each
  // of the last 2 days of the Christmas event, which wins the lights, and she has claimed them
  // (hers once they're released)
  await faithNotes(page, 1, 6, 2);
  await owns(page, 1, ['christmas_lights']);
  await page.goto('/?hour=21');
  await openLights(page);
  const p = panel(page);
  const who = p.getByRole('radiogroup', { name: /Who has the Christmas lights/ });
  await expect(who.getByText('Admin')).toBeVisible();
  await expect(who.getByRole('radio', { name: /^Only me/ })).toBeChecked(); // to start with
  await who.getByRole('radio', { name: /^Everyone/ }).check();
  await expect(who.getByRole('radio', { name: /^Everyone/ })).toBeChecked();
  await expect(p.getByText('Your lights show on your tree, and friends who visit see them too.')).toBeVisible();
  // the balls have a switch of their own, still on Only me
  await p.getByRole('tab', { name: /^Christmas balls/ }).click();
  await expect(p.getByRole('radiogroup', { name: /Who has the Christmas balls/ }).getByRole('radio', { name: /^Only me/ })).toBeChecked();
  await p.getByRole('button', { name: /Back/ }).click();
  await nav(page).getByRole('button', { name: /^Decorations/ }).click();
  await expect(page.locator('.soon-try-tag')).toHaveText('Testing · some released');

  // Joy, a member, has them now too: on her own tree, and without the admin's switch
  await signInAs(page, 'e2e-user-1');
  await openLights(page, 'New');
  await expect(p.getByRole('radiogroup', { name: /Who has/ })).toHaveCount(0);
  await expect(p.getByRole('tab')).toHaveCount(0); // just the lights: the balls aren't hers yet
  await expect(p.getByRole('switch', { name: 'Hang them on my tree' })).toBeChecked();
  await p.getByRole('button', { name: /Warm white/ }).click();
  await p.getByRole('textbox', { name: 'HEX' }).fill('#ff00ff');
  await showsLights(page).toBeGreaterThan(0);

  // back to only the admin: Joy's are gone, and Decorations is "Soon" for her again
  await signInAs(page, 'e2e-user-0');
  await openLights(page, 'Testing · some released');
  await who.getByRole('radio', { name: /^Only me/ }).check();
  await expect(who.getByRole('radio', { name: /^Only me/ })).toBeChecked();
  await expect(p.getByText('Only you can see this while you try it out.')).toBeVisible();
  await signInAs(page, 'e2e-user-1');
  await nav(page).getByRole('button', { name: /^Decorations/ }).click();
  await expect(page.getByText('Decorate the land around your tree.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Christmas decorations' })).toHaveCount(0);
  await page.waitForTimeout(3500);
  expect(await magenta(page)).toBe(0);
});

test('in the phone menu, in Tagalog', async ({ page }) => {
  failOnErrors(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => localStorage.setItem('rooted.lang', 'tl'));
  await seed(page, [{ name: 'Grace', streak: 3, lastNoteDaysAgo: 0 }]);
  await page.goto('/?hour=19');
  await page.locator('.menu-btn').click();
  await nav(page).getByRole('button', { name: /^Mga dekorasyon/ }).click();
  await expect(page.getByText('Sinusubukan · ikaw lang')).toBeVisible();
  await page.getByRole('button', { name: 'Pamaskong dekorasyon' }).click();
  const p = page.getByRole('region', { name: 'Mga dekorasyon' });
  await expect(p.locator('.lt-legend-tag')).toHaveText('Maalamat');
  await expect(p.getByRole('tab', { name: /^Christmas balls/ })).toContainText('Karaniwan');
  await p.getByRole('switch', { name: 'Isabit sa puno ko' }).check();
  await p.getByRole('radio', { name: /^Nakabiting patpat/ }).check();
  await p.getByRole('radio', { name: /^Humihinga/ }).check();
  await page.waitForTimeout(400);
  await page.locator('#side-menu').screenshot({ path: `${SHOTS}/4-phone-tagalog.png` });
  // no part of the menu sticks out sideways on a narrow phone
  const overflow = await page.locator('#side-menu').evaluate((el) => el.scrollWidth - el.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
  // closed, the tree shows the lights
  await page.locator('.scrim').click({ position: { x: 370, y: 400 } });
  await page.waitForTimeout(1700);
  await page.locator('.hero').screenshot({ path: `${SHOTS}/5-phone-sticks-dusk.png` });
});

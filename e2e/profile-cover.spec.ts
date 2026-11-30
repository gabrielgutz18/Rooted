// A profile cover (src/lib/covers.ts) on the profile page itself: behind the icon and name at the
// top of My profile, and of a friend's profile (View profile). Like everywhere else, only once
// covers are out for whoever is looking (the admin's while they're tried out).

import { expect, test, type Page } from '@playwright/test';
import { seed } from './seed';

const SHOTS = 'e2e/screenshots/profile-cover';
test.describe.configure({ timeout: 90_000 });

const side = (page: Page) => page.locator('#side-menu');
const nav = (page: Page) => side(page).getByRole('navigation');
const covers = (page: Page) => page.getByRole('region', { name: 'Profile customization' });

function failOnErrors(page: Page) {
  page.on('pageerror', (err) => {
    throw err;
  });
}

async function pickCover(page: Page, name: string) {
  await nav(page).getByRole('button', { name: /^Profile customization/ }).click();
  await page.getByRole('button', { name: 'Christmas covers' }).click();
  await covers(page).locator('.custom-tile').filter({ has: page.getByText(name, { exact: true }) }).click();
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

/** How much of the cover's canvas has been painted. */
const painted = (page: Page, selector: string) =>
  page.locator(selector).first().evaluate((c: HTMLCanvasElement) => {
    const d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data;
    let n = 0;
    for (let i = 3; i < d.length; i += 4) if (d[i] > 0) n++;
    return n / (c.width * c.height);
  });

test('your cover is behind your icon and name on My profile, and friends see it once covers are out', async ({ page }) => {
  failOnErrors(page);
  await seed(page, [
    { name: 'Grace', streak: 3, lastNoteDaysAgo: 0 }, // the admin, signed in
    { name: 'Joy', streak: 2, lastNoteDaysAgo: 0, session: false },
  ]);
  await page.goto('/?hour=12');
  await expect(page.getByText('Trial mode · this browser only')).toBeVisible();

  // no cover picked: the top of the profile is plain
  await nav(page).getByRole('button', { name: /My profile/ }).click();
  const mine = side(page).getByRole('region', { name: 'Your profile' });
  await expect(mine.locator('.profile-head')).not.toHaveClass(/has-cover/);
  await expect(mine.locator('.profile-head canvas')).toHaveCount(0);
  await mine.getByRole('button', { name: /Back/ }).click();

  // David and Goliath: on the profile, behind the icon and the name, across the whole top
  await pickCover(page, 'David and Goliath');
  await covers(page).getByRole('button', { name: /Back/ }).click();
  await nav(page).getByRole('button', { name: /My profile/ }).click();
  const head = mine.locator('.profile-head');
  await expect(head).toHaveClass(/has-cover/);
  await expect(head.locator('canvas.cover')).toHaveAttribute('data-cover', 'david');
  expect(await painted(page, '.profile-head canvas.cover')).toBeGreaterThan(0.95);
  const box = (await head.boundingBox())!;
  const art = (await head.locator('canvas.cover').boundingBox())!;
  expect(art).toEqual(box);
  // the name and the icon are on top of it, and the panel still doesn't scroll sideways
  await expect(head.locator('.profile-name')).toBeVisible();
  await expect(head.getByRole('img', { name: 'Grace’s icon' })).toBeVisible();
  expect(await side(page).evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0);
  await page.waitForTimeout(600);
  await head.screenshot({ path: `${SHOTS}/1-mine-day.png` });
  await side(page).screenshot({ path: `${SHOTS}/1-mine-menu.png` });

  // the other covers too, after dark
  await mine.getByRole('button', { name: /Back/ }).click();
  await pickCover(page, 'Cat in a Santa hat');
  await page.goto('/?hour=21');
  await nav(page).getByRole('button', { name: /My profile/ }).click();
  await expect(head.locator('canvas.cover')).toHaveAttribute('data-cover', 'cat');
  await page.waitForTimeout(400);
  await head.screenshot({ path: `${SHOTS}/2-mine-night.png` });
  await mine.getByRole('button', { name: /Back/ }).click();

  // Joy, a member, before covers are out: Grace's profile has no cover
  await signInAs(page, 'e2e-user-1');
  await side(page).locator('.friend', { hasText: 'Grace' }).click();
  await page.getByRole('button', { name: 'View profile' }).click();
  const theirs = side(page).getByRole('region', { name: 'Grace’s profile' });
  await expect(theirs.locator('.profile-head')).toBeVisible();
  await expect(theirs.locator('.profile-head')).not.toHaveClass(/has-cover/);

  // the admin gives them to everyone: now Joy sees it on Grace's profile
  await signInAs(page, 'e2e-user-0');
  await nav(page).getByRole('button', { name: /^Profile customization/ }).click();
  await page.getByRole('button', { name: 'Christmas covers' }).click();
  const who = covers(page).getByRole('radiogroup', { name: /Who has profile covers/ });
  await who.getByRole('radio', { name: /^Everyone/ }).check();
  await expect(who.getByRole('radio', { name: /^Everyone/ })).toBeChecked();
  await signInAs(page, 'e2e-user-1');
  await side(page).locator('.friend', { hasText: 'Grace' }).click();
  await page.getByRole('button', { name: 'View profile' }).click();
  await expect(theirs.locator('.profile-head')).toHaveClass(/has-cover/);
  await expect(theirs.locator('.profile-head canvas.cover')).toHaveAttribute('data-cover', 'cat');
  await page.waitForTimeout(400);
  await theirs.locator('.profile-head').screenshot({ path: `${SHOTS}/3-friend-sees-it.png` });
});

test('on a phone, every cover fits the top of the profile', async ({ page }) => {
  failOnErrors(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await seed(page, [{ name: 'Grace', streak: 3, lastNoteDaysAgo: 0 }]);
  await page.goto('/?hour=12');
  await expect(page.getByText('Trial mode · this browser only')).toBeVisible();
  await page.getByRole('button', { name: /Menu/ }).first().click();
  for (const name of ['Gifts', 'Snowman', 'Christmas tree', 'Shooting star', 'Waving snowman']) {
    await pickCover(page, name);
    await covers(page).getByRole('button', { name: /Back/ }).click();
    await nav(page).getByRole('button', { name: /My profile/ }).click();
    const head = side(page).getByRole('region', { name: 'Your profile' }).locator('.profile-head');
    await expect(head).toHaveClass(/has-cover/);
    expect(await side(page).evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0);
    await page.waitForTimeout(300);
    await head.screenshot({ path: `${SHOTS}/4-phone-${name.toLowerCase().replace(/ /g, '-')}.png` });
    await side(page).getByRole('button', { name: /Back/ }).first().click();
  }
});

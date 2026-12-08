// Your church (src/lib/church.ts, src/components/Church.tsx): members type the church they go to,
// in Menu → Profile customization or Menu → My profile → Your church. Friends see it under their
// name in the Friends list, on their profile card (hover) and at the top of their profile.

import { expect, test, type Page } from '@playwright/test';
import { seed } from './seed';

const SHOTS = 'e2e/screenshots/church';
const CHURCH = 'Christ-Centered Church';
const LONG = 'Jesus Christ the Living Word Fellowship of Northern Mindanao'; // 60, the most it can be

test.beforeEach(({ page }) => {
  page.on('pageerror', (err) => {
    throw err;
  });
});

const side = (page: Page) => page.locator('#side-menu');
const nav = (page: Page) => side(page).getByRole('navigation');
const mine = (page: Page) => side(page).getByRole('region', { name: 'Your profile' });
const custom = (page: Page) => side(page).getByRole('region', { name: 'Profile customization' });
const friend = (page: Page, name: string) => side(page).locator('.friend', { hasText: name });
const ready = (page: Page) => expect(page.getByText(/^Trial mode · (this browser only|sa browser na ito lang)$/)).toBeAttached();

async function signInAs(page: Page, id: string) {
  await page.evaluate((who) => {
    const db = JSON.parse(localStorage.getItem('rooted.v2')!);
    db.session = who;
    localStorage.setItem('rooted.v2', JSON.stringify(db));
  }, id);
  await page.reload();
  await ready(page);
}

/** Changes trial mode's saved accounts, then opens the app on them. */
async function change(page: Page, users: Record<string, unknown>[], more: Record<string, unknown> = {}) {
  await page.evaluate(
    ([list, rest]) => {
      const db = JSON.parse(localStorage.getItem('rooted.v2')!);
      (list as object[]).forEach((u, i) => Object.assign(db.users[i], u));
      localStorage.setItem('rooted.v2', JSON.stringify(Object.assign(db, rest)));
    },
    [users, more] as const,
  );
  await page.reload();
  await ready(page);
}

/** Admin (Grace) and a member (Joy), with `who` signed in. */
async function open(page: Page, who: 'Grace' | 'Joy') {
  await seed(page, [
    { name: 'Grace', streak: 3, lastNoteDaysAgo: 0, session: who === 'Grace' },
    { name: 'Joy', streak: 2, lastNoteDaysAgo: 0, session: who === 'Joy', tree: 'sakura' },
  ]);
  await page.goto('/?hour=12');
  await ready(page);
}

test('a member puts their church on My profile, before covers are out; friends see it in all three places', async ({ page }) => {
  await open(page, 'Joy');
  await expect(side(page).locator('.church')).toHaveCount(0);
  await nav(page).getByRole('button', { name: /My profile/ }).click();
  const row = mine(page).locator('.profile-facts > div', { hasText: 'Your church' });
  await expect(row.locator('dd')).toContainText('None yet');
  await expect(mine(page).locator('.profile-head .church')).toHaveCount(0);

  await mine(page).getByRole('button', { name: 'Change your church' }).click();
  const field = mine(page).getByRole('textbox', { name: 'Your church' });
  await expect(field).toBeFocused();
  await expect(field).toHaveAttribute('placeholder', 'e.g. Christ-Centered Church');
  await expect(mine(page).getByRole('button', { name: 'Save church' })).toBeDisabled(); // nothing to save yet
  await field.fill('  Christ-Centered   Church ');
  await field.press('Enter');

  // spaces tidied, and it shows straight away
  await expect(mine(page).locator('#church-form')).toHaveCount(0);
  await expect(row.locator('dd')).toContainText(CHURCH);
  await expect(mine(page).locator('.profile-head .church')).toHaveText(CHURCH);
  await side(page).screenshot({ path: `${SHOTS}/1-my-profile.png` });

  // Grace sees it in her Friends list, on Joy's card, and on Joy's profile
  await signInAs(page, 'e2e-user-0');
  await expect(friend(page, 'Joy').locator('.church')).toHaveText(CHURCH);
  await friend(page, 'Joy').hover();
  const card = page.getByRole('dialog', { name: /Joy/ });
  await expect(card.locator('.church')).toHaveText(CHURCH);
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${SHOTS}/2-friends-list-and-card.png`, clip: { x: 0, y: 0, width: 620, height: 800 } });
  await card.getByRole('button', { name: 'View profile' }).click();
  const theirs = side(page).getByRole('region', { name: 'Joy’s profile' });
  await expect(theirs.locator('.profile-head .church')).toHaveText(CHURCH);
  await expect(theirs.getByRole('button', { name: 'Change your church' })).toHaveCount(0);
  await side(page).screenshot({ path: `${SHOTS}/3-friend-profile.png` });
});

test('in Profile customization: the preview shows it; emptied, it’s gone', async ({ page }) => {
  await open(page, 'Grace');
  await nav(page).getByRole('button', { name: /^Profile customization/ }).click();
  await page.getByRole('button', { name: 'Christmas covers' }).click();
  const field = custom(page).getByRole('textbox', { name: 'Your church' });
  const save = custom(page).getByRole('button', { name: 'Save church' });
  await expect(custom(page).getByRole('button', { name: /Back/ })).toBeFocused(); // the field doesn't open a phone's keyboard
  await field.fill(CHURCH);
  await save.click();
  await expect(custom(page).locator('.church-saved')).toHaveText('Saved');
  await expect(custom(page).locator('.cover-card .church')).toHaveText(CHURCH);
  await expect(save).toBeDisabled();
  await custom(page).locator('.custom-tile', { hasText: 'David and Goliath' }).click();
  await expect(custom(page).locator('.cover-card')).toHaveClass(/has-cover/);
  await page.waitForTimeout(500);
  await side(page).screenshot({ path: `${SHOTS}/4-customization.png` });

  // kept after a reload; then taken off
  await page.reload();
  await ready(page);
  await nav(page).getByRole('button', { name: /^Profile customization/ }).click();
  await page.getByRole('button', { name: 'Christmas covers' }).click();
  await expect(field).toHaveValue(CHURCH);
  await field.fill('   ');
  await save.click();
  await expect(custom(page).locator('.cover-card .church')).toHaveCount(0);
  await signInAs(page, 'e2e-user-1');
  await expect(friend(page, 'Grace')).toBeVisible();
  await expect(friend(page, 'Grace').locator('.church')).toHaveCount(0);
});

test('blocked words are refused, and never saved', async ({ page }) => {
  await open(page, 'Joy');
  await change(page, [], { blockedWords: [{ word: 'zzbadword', anywhere: false }] });
  await nav(page).getByRole('button', { name: /My profile/ }).click();
  await mine(page).getByRole('button', { name: 'Change your church' }).click();
  const field = mine(page).getByRole('textbox', { name: 'Your church' });
  await field.fill('Zzbadword Church');
  await expect(mine(page).getByRole('alert')).toContainText('“Zzbadword” isn’t allowed');
  await expect(mine(page).getByRole('button', { name: 'Save church' })).toBeDisabled();
  await field.press('Enter');
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('rooted.v2')!).users[1].church ?? null)).toBeNull();
  await expect(mine(page).locator('.profile-head .church')).toHaveCount(0);
});

test('the longest church fits: one line in the Friends list, over a cover, all of it on the card, on a phone too', async ({ page }) => {
  expect(LONG).toHaveLength(60);
  await open(page, 'Grace');
  await change(page, [{ church: LONG, cover: 'gifts' }, { church: LONG, cover: 'david' }], { released: ['profile_covers'] });
  for (const [size, shot] of [[{ width: 1280, height: 800 }, '5-long'], [{ width: 360, height: 740 }, '6-long-phone']] as const) {
    await page.setViewportSize(size);
    if (size.width < 500) await page.locator('.menu-btn').click();
    const row = friend(page, 'Joy');
    await expect(row).toHaveClass(/has-cover/);
    await page.waitForTimeout(500);
    const box = (await row.boundingBox())!;
    const line = (await row.locator('.church').boundingBox())!;
    expect(line.height).toBeLessThan(22); // one line, cut short with …
    expect(line.x + line.width).toBeLessThanOrEqual(box.x + box.width);
    // the name, the church and the tree are all inside the row
    for (const part of ['.friend-name', '.church', '.friend-meta']) {
      const b = (await row.locator(part).boundingBox())!;
      expect(b.y).toBeGreaterThanOrEqual(box.y);
      expect(b.y + b.height).toBeLessThanOrEqual(box.y + box.height);
    }
    expect(await side(page).evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0);
    await page.screenshot({ path: `${SHOTS}/${shot}.png` });
  }
  await page.setViewportSize({ width: 1280, height: 800 });
  await friend(page, 'Joy').hover();
  const name = page.getByRole('dialog', { name: /Joy/ }).locator('.church-name');
  await expect(name).toHaveText(LONG);
  expect(await name.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0);
  await page.waitForTimeout(300);
  await page.getByRole('dialog', { name: /Joy/ }).screenshot({ path: `${SHOTS}/7-long-card.png` });
});

test('in Tagalog', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('rooted.lang', 'tl'));
  await open(page, 'Joy');
  await nav(page).getByRole('button', { name: /Aking profile/ }).click();
  const p = side(page).getByRole('region', { name: 'Iyong profile' });
  await p.getByRole('button', { name: 'Palitan ang iyong simbahan' }).click();
  await p.getByRole('textbox', { name: 'Iyong simbahan' }).fill(CHURCH);
  await p.getByRole('button', { name: 'I-save ang simbahan' }).click();
  await expect(p.locator('.profile-head .church')).toHaveText(CHURCH);
});

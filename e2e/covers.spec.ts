// Profile covers (src/lib/covers.ts, src/components/Customize.tsx): Menu → Profile customization →
// Christmas covers. Only the admin has them while they're tried out; the admin's switch (Only me /
// Everyone, src/lib/releases.ts 'profile_covers') gives them to every member. A cover shows behind
// you in friends' Friends lists and across the top of your profile card (the profile page's is
// e2e/profile-cover.spec.ts). How members will earn
// each cover isn't built yet: for now, once released, every cover can be picked.

import { expect, test, type Page } from '@playwright/test';
import { seed } from './seed';
import { duringTheEvent, faithNotes, owns } from './event';

const SHOTS = 'e2e/screenshots/covers';
test.describe.configure({ timeout: 90_000 }); // several reloads and moving pictures

const side = (page: Page) => page.locator('#side-menu');
const nav = (page: Page) => side(page).getByRole('navigation');
const panel = (page: Page) => page.getByRole('region', { name: 'Profile customization' });

async function openCovers(page: Page, tag = 'Testing · only you') {
  const link = nav(page).getByRole('button', { name: /^Profile customization/ });
  if (tag === 'New') {
    // released to everyone: a plain link with a "New" tag, straight to the panel
    await expect(link.locator('.soon-new')).toHaveText('New');
    await link.click();
  } else {
    await link.click();
    await expect(page.locator('.soon-try-tag')).toHaveText(tag);
    await page.getByRole('button', { name: 'Christmas covers' }).click();
  }
  await expect(panel(page)).toBeVisible();
}

function failOnErrors(page: Page) {
  page.on('pageerror', (err) => {
    throw err;
  });
}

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

/** Whether a cover's canvas has been painted (not blank). */
const painted = (page: Page, selector: string) =>
  page.locator(selector).first().evaluate((c: HTMLCanvasElement) => {
    const d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data;
    let n = 0;
    for (let i = 3; i < d.length; i += 4) if (d[i] > 0) n++;
    return n / (c.width * c.height);
  });

test('the admin picks a cover: it shows on their card in the panel and on their profile card', async ({ page }) => {
  failOnErrors(page);
  await seed(page, [
    { name: 'Grace', streak: 3, lastNoteDaysAgo: 0 }, // the admin, signed in
    { name: 'Joy', streak: 2, lastNoteDaysAgo: 0, session: false },
  ]);
  await page.goto('/?hour=12');
  await expect(page.getByText('Trial mode · this browser only')).toBeVisible();
  await openCovers(page);
  const p = panel(page);
  await expect(p.getByText('Testing · only you can see this')).toBeVisible();
  await expect(p.getByRole('button', { name: /Back/ })).toBeFocused();

  // nothing yet: None is picked, and the card has no cover
  const covers = p.getByRole('radiogroup', { name: /Profile covers/ });
  await expect(covers.getByRole('radio')).toHaveCount(11);
  await expect(covers.getByRole('radio', { name: 'None' })).toBeChecked();
  await expect(p.locator('.cover-card')).not.toHaveClass(/has-cover/);
  await expect(p.locator('.cover-card-meta')).toHaveText('No cover yet');

  // each tile says how rare it is; the legendary ones move
  const david = p.locator('.custom-tile', { hasText: 'David and Goliath' });
  await expect(david.locator('.custom-rarity')).toHaveText('Legendary');
  await expect(david.locator('.custom-moves')).toHaveText('Moves');
  await expect(p.locator('.custom-tile', { hasText: 'Gifts' }).locator('.custom-rarity')).toHaveText('Common');
  await expect(p.locator('.custom-tile', { hasText: 'Cat with a gift' }).locator('.custom-rarity')).toHaveText('Rare');
  await expect(p.locator('.custom-tile.is-legendary')).toHaveCount(6);
  const jesus = p.locator('.custom-tile', { hasText: 'Jesus and the candy canes' });
  await expect(jesus.locator('.custom-rarity')).toHaveText('Legendary');
  await expect(jesus.locator('.custom-moves')).toHaveText('Moves');
  expect(await painted(page, '.custom-tile canvas[data-cover="jesus"]')).toBeGreaterThan(0.95);
  expect(await painted(page, '.custom-tile canvas[data-cover="david"]')).toBeGreaterThan(0.95);
  for (const [id, name] of [['aurora', 'Northern lights'], ['bible', 'Holy Bible']]) {
    const tile = p.locator('.custom-tile', { hasText: name });
    await expect(tile.locator('.custom-rarity')).toHaveText('Legendary');
    await expect(tile.locator('.custom-moves')).toHaveText('Moves');
    expect(await painted(page, `.custom-tile canvas[data-cover="${id}"]`)).toBeGreaterThan(0.95);
  }

  await david.click();
  await expect(covers.getByRole('radio', { name: /David and Goliath/ })).toBeChecked();
  await expect(p.locator('.cover-card')).toHaveClass(/has-cover/);
  await expect(p.locator('.cover-card canvas')).toHaveAttribute('data-cover', 'david');
  await expect(p.locator('.cover-card-meta')).toHaveText('David and Goliath · Legendary');
  await page.waitForTimeout(600);
  await side(page).screenshot({ path: `${SHOTS}/1-panel.png` });

  // the admin's own profile card shows it across the top
  await p.getByRole('button', { name: /Back/ }).click();
  await page.locator('.side-me').hover();
  const card = page.getByRole('dialog', { name: /Grace/ });
  await expect(card).toBeVisible();
  await expect(card.locator('.pcard-cover canvas')).toHaveAttribute('data-cover', 'david');
  await expect(card.locator('.pcard-soon')).toHaveCount(0);
  await page.waitForTimeout(400);
  await card.screenshot({ path: `${SHOTS}/2-profile-card.png` });

  // kept after a reload; Joy hasn't got one, and covers aren't out, so hers says Soon
  await page.reload();
  await expect(page.getByText('Trial mode · this browser only')).toBeVisible();
  await side(page).locator('.friend', { hasText: 'Joy' }).hover();
  await expect(page.getByRole('dialog', { name: /Joy/ }).locator('.pcard-soon')).toHaveText('Profile cover · Soon');
  await openCovers(page);
  await expect(panel(page).getByRole('radio', { name: /David and Goliath/ })).toBeChecked();

  // taken off again
  await panel(page).locator('.custom-tile', { hasText: 'None' }).click();
  await expect(panel(page).locator('.cover-card')).not.toHaveClass(/has-cover/);
  // Escape goes back to the menu
  await page.keyboard.press('Escape');
  await expect(panel(page)).toHaveCount(0);
});

test('nobody else has them yet: a member sees Profile customization as Soon, and no covers', async ({ page }) => {
  failOnErrors(page);
  await seed(page, [
    { name: 'Admin', streak: 1, lastNoteDaysAgo: 0, session: false },
    { name: 'Grace', streak: 3, lastNoteDaysAgo: 0 }, // signed in, not the admin
  ]);
  // the admin has a cover, but Grace mustn't see it
  await page.addInitScript(() => {
    const db = JSON.parse(localStorage.getItem('rooted.v2')!);
    db.users[0].cover = 'david';
    localStorage.setItem('rooted.v2', JSON.stringify(db));
  });
  await page.goto('/?hour=12');
  await expect(page.getByText('Trial mode · this browser only')).toBeVisible();
  await nav(page).getByRole('button', { name: /^Profile customization/ }).click();
  await expect(page.getByText('More ways to make your profile your own.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Christmas covers' })).toHaveCount(0);
  await expect(side(page).locator('.friend.has-cover')).toHaveCount(0);
  await expect(page.locator('canvas.cover')).toHaveCount(0);
  await side(page).locator('.friend', { hasText: 'Admin' }).hover();
  await expect(page.getByRole('dialog', { name: /Admin/ }).locator('.pcard-soon')).toHaveText('Profile cover · Soon');
});

test('the admin’s switch: released to everyone, friends see each other’s covers; taken back, they’re gone', async ({ page }) => {
  failOnErrors(page);
  // a member wears only covers she has won (src/lib/event.ts): Joy has written 5 faith notes on
  // each of the last 2 days of the Christmas event, which wins the cat, and she has claimed it
  await duringTheEvent(page);
  await seed(page, [
    { name: 'Grace', streak: 3, lastNoteDaysAgo: 0 }, // the admin, signed in
    { name: 'Joy', streak: 2, lastNoteDaysAgo: 0, session: false },
  ]);
  await faithNotes(page, 1, 4, 2);
  await owns(page, 1, ['cover_cat']);
  await page.goto('/?hour=21');
  await expect(page.getByText('Trial mode · this browser only')).toBeVisible();
  await openCovers(page);
  const p = panel(page);
  const who = p.getByRole('radiogroup', { name: /Who has profile covers/ });
  await expect(who.getByText('Admin')).toBeVisible();
  await expect(who.getByRole('radio', { name: /^Only me/ })).toBeChecked();
  await p.locator('.custom-tile', { hasText: 'Shooting star' }).click();
  await expect(p.locator('.cover-card canvas')).toHaveAttribute('data-cover', 'star');
  await who.getByRole('radio', { name: /^Everyone/ }).check();
  await expect(who.getByRole('radio', { name: /^Everyone/ })).toBeChecked();
  await expect(p.getByText('Testing · only you can see this')).toHaveCount(0);
  await p.getByRole('button', { name: /Back/ }).click();
  // out for everyone: no longer "Soon", a plain link with a "New" tag
  await expect(nav(page).getByRole('button', { name: /^Profile customization/ }).locator('.soon-new')).toHaveText('New');
  await expect(nav(page).locator('.soon-tag')).toHaveCount(1); // only Decorations is still "Soon"

  // Joy, a member: Grace's cover is behind her in the Friends list, and Joy can pick one too
  await signInAs(page, 'e2e-user-1');
  const grace = side(page).locator('.friend', { hasText: 'Grace' });
  await expect(grace).toHaveClass(/has-cover/);
  await expect(grace.locator('canvas.cover')).toHaveAttribute('data-cover', 'star');
  await page.waitForTimeout(800);
  await side(page).screenshot({ path: `${SHOTS}/3-friends-list.png` });
  await openCovers(page, 'New');
  await expect(p.getByRole('radiogroup', { name: /Who has/ })).toHaveCount(0);
  await p.locator('.custom-tile', { hasText: 'Cat with a gift' }).click();
  await expect(p.locator('.cover-card canvas')).toHaveAttribute('data-cover', 'cat');

  // the admin sees Joy's
  await signInAs(page, 'e2e-user-0');
  await expect(side(page).locator('.friend', { hasText: 'Joy' }).locator('canvas.cover')).toHaveAttribute('data-cover', 'cat');

  // back to only the admin: Joy no longer sees covers, Grace's included
  await openCovers(page, 'New');
  await who.getByRole('radio', { name: /^Only me/ }).check();
  await expect(who.getByRole('radio', { name: /^Only me/ })).toBeChecked();
  await signInAs(page, 'e2e-user-1');
  await expect(side(page).locator('.friend.has-cover')).toHaveCount(0);
  await nav(page).getByRole('button', { name: /^Profile customization/ }).click();
  await expect(page.getByRole('button', { name: 'Christmas covers' })).toHaveCount(0);
});

test('in Tagalog, on a phone', async ({ page }) => {
  failOnErrors(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => localStorage.setItem('rooted.lang', 'tl'));
  await seed(page, [{ name: 'Grace', streak: 3, lastNoteDaysAgo: 0 }]);
  await page.goto('/?hour=12');
  await page.locator('.menu-btn').click();
  await expect(side(page)).toHaveClass(/is-open/);
  await nav(page).getByRole('button', { name: /^I-customize ang profile/ }).click();
  await page.getByRole('button', { name: 'Pamaskong cover' }).click();
  const p = page.getByRole('region', { name: 'I-customize ang profile' });
  await expect(p.locator('.custom-tile', { hasText: 'Kumakaway na snowman' }).locator('.custom-rarity')).toHaveText('Maalamat');
  await p.locator('.custom-tile', { hasText: 'Kumakaway na snowman' }).click();
  await expect(p.locator('.cover-card-meta')).toHaveText('Kumakaway na snowman · Maalamat');
  // everything fits across the phone's menu
  const box = (await side(page).boundingBox())!;
  for (const tile of await p.locator('.custom-tile').all()) {
    const b = (await tile.boundingBox())!;
    expect(b.x + b.width).toBeLessThanOrEqual(box.x + box.width);
  }
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${SHOTS}/4-phone-tagalog.png`, fullPage: false });
});

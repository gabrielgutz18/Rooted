// The card about someone in the menu (src/components/ProfileCard.tsx): hover over a friend (or
// your own name) with a mouse, or hold a finger on them on a phone. It shows their icon, name,
// whether they're in the app, growth points and notes, under a plain band where profile covers
// will go. Screenshots land in e2e/screenshots/profile-card/.

import { expect, test, type Page } from '@playwright/test';

const SHOTS = 'e2e/screenshots/profile-card';

test.beforeEach(async ({ page }) => {
  page.on('pageerror', (err) => {
    throw err;
  });
  // Grace is signed in; Ana, Ben and Cy are her friends, each with a few notes
  await page.addInitScript(() => {
    if (sessionStorage.getItem('e2e.seeded')) return;
    sessionStorage.setItem('e2e.seeded', '1');
    const at = '2026-02-14T09:00:00.000Z';
    const users = [
      { id: 'grace', name: 'Grace', username: 'grace', is_admin: true, created_at: at, tree: 'oak', avatar: 'sunflower' },
      { id: 'ana', name: 'Ana', username: 'ana', is_admin: false, created_at: at, tree: 'sakura', avatar: 'djcat' },
      { id: 'ben', name: 'Ben', username: 'ben', is_admin: false, created_at: at, tree: 'pine' },
      { id: 'cy', name: 'Cy', username: 'cy', is_admin: false, created_at: at, tree: 'maple', avatar: 'coolcat.lemon' },
    ];
    // [user, how many notes, points each]
    const notes: [string, number, number][] = [['grace', 9, 40], ['ana', 12, 110], ['ben', 1, 20], ['cy', 5, 60]];
    const day = 86_400_000;
    const entries = notes.flatMap(([user, n, points]) =>
      Array.from({ length: n }, (_, i) => ({
        id: `${user}-${i}`, user_id: user, subject: 'Prayer', note: 'Prayed.', points, tags: [],
        created_at: new Date(Date.now() - (i + 1) * day).toISOString(),
      })),
    );
    localStorage.setItem('rooted.v2', JSON.stringify({ users, entries, session: 'grace' }));
  });
});

async function open(page: Page, url = '/?hour=11') {
  await page.goto(url);
  await expect(page.getByText(/^Trial mode · (this browser only|sa browser na ito lang)$/)).toBeAttached();
}

test('hovering over a friend opens their card; it follows the mouse to the next one and closes after', async ({ page }) => {
  await open(page);
  const menu = page.locator('#side-menu');
  const ana = menu.locator('.friend', { hasText: 'Ana' });
  await ana.hover();
  const card = page.getByRole('dialog', { name: 'Ana’s profile' });
  await expect(card).toBeVisible();
  await expect(card.locator('.pcard-name')).toHaveText('Ana');
  await expect(card).toContainText('@ana');
  await expect(card.locator('.status-line')).toHaveText('Offline'); // trial mode: nobody else is online
  await expect(card.locator('.pcard-tree')).toHaveText(/^Sakura · /);
  await expect(card.locator('.pcard-stats')).toHaveText(/1320\s*growth points\s*12\s*notes/);
  await expect(card.locator('.pcard-soon')).toHaveText('Profile cover · Soon');
  await expect(card.getByRole('button')).toHaveText(['Visit tree', 'View profile']);
  // beside the menu, level with Ana
  const box = (await card.boundingBox())!;
  const side = (await menu.boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(side.x + side.width);
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${SHOTS}/1-hover-friend.png` });
  await card.screenshot({ path: `${SHOTS}/1b-card.png` });

  // the mouse can move onto the card without it closing
  await card.hover();
  await page.waitForTimeout(500);
  await expect(card).toBeVisible();

  // to the next friend: their card in its place; one note is "note"
  await menu.locator('.friend', { hasText: 'Ben' }).hover();
  const ben = page.getByRole('dialog', { name: 'Ben’s profile' });
  await expect(ben).toBeVisible();
  await expect(card).toHaveCount(0);
  await expect(ben.locator('.pcard-stats')).toHaveText(/20\s*growth points\s*1\s*note$/);
  await page.mouse.move(900, 700); // away: it closes
  await expect(ben).toHaveCount(0);

  // Escape closes it too
  await menu.locator('.friend', { hasText: 'Cy' }).hover();
  await expect(page.getByRole('dialog', { name: 'Cy’s profile' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);

  // a plain click on a friend still visits their tree, with no card on the way
  await ana.click();
  await expect(ana).toHaveClass(/is-on/);
  await page.waitForTimeout(600);
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('View profile and Visit tree on the card', async ({ page }) => {
  await open(page);
  const menu = page.locator('#side-menu');
  await menu.locator('.friend', { hasText: 'Ana' }).hover();
  await page.getByRole('dialog', { name: 'Ana’s profile' }).getByRole('button', { name: 'View profile' }).click();
  await expect(menu.getByRole('region', { name: 'Ana’s profile' })).toBeVisible(); // her profile, in the menu
  await expect(page.locator('#visit-title')).toContainText('Ana'); // while visiting her tree
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await menu.getByRole('button', { name: /Back/ }).click();

  await menu.locator('.friend', { hasText: 'Cy' }).hover();
  await page.getByRole('dialog', { name: 'Cy’s profile' }).getByRole('button', { name: 'Visit tree' }).click();
  await expect(menu.locator('.friend', { hasText: 'Cy' })).toHaveClass(/is-on/);
  await expect(page.locator('#visit-title')).toContainText('Cy');
});

test('your own card, from your name at the top of the menu', async ({ page }) => {
  await open(page);
  const menu = page.locator('#side-menu');
  await menu.locator('.side-me').hover();
  const card = page.getByRole('dialog', { name: 'Grace’s profile' });
  await expect(card).toBeVisible();
  await expect(card.locator('.status-line')).toHaveText('Active now');
  await expect(card.locator('.pcard-stats')).toHaveText(/360\s*growth points\s*9\s*notes/);
  await expect(card.getByRole('button')).toHaveText(['My tree', 'My profile']);
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${SHOTS}/2-your-card.png` });
  await card.getByRole('button', { name: 'My profile' }).click();
  await expect(menu.getByRole('region', { name: 'Your profile' })).toBeVisible();
});

test('at night', async ({ page }) => {
  await open(page, '/?hour=21');
  await page.locator('#side-menu .friend', { hasText: 'Cy' }).hover();
  const card = page.getByRole('dialog', { name: 'Cy’s profile' });
  await expect(card).toBeVisible();
  await page.waitForTimeout(1500); // the page's colours ease to night
  await page.screenshot({ path: `${SHOTS}/3-night.png` });
  await card.screenshot({ path: `${SHOTS}/3b-card-night.png` });
});

test('at dusk, someone with no icon yet', async ({ page }) => {
  await open(page, '/?hour=18');
  await page.locator('#side-menu .friend', { hasText: 'Ben' }).hover();
  const card = page.getByRole('dialog', { name: 'Ben’s profile' });
  await expect(card).toBeVisible();
  await page.waitForTimeout(1500);
  await card.screenshot({ path: `${SHOTS}/3c-card-dusk.png` });
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  /** A finger on the middle of `sel` for `ms`, then lifted (a real touch, through Chrome). */
  async function press(page: Page, sel: string, ms: number) {
    await page.locator(sel).scrollIntoViewIfNeeded(); // the menu can be longer than the screen
    const b = (await page.locator(sel).boundingBox())!;
    const cdp = await page.context().newCDPSession(page);
    const at = { x: Math.round(b.x + b.width / 2), y: Math.round(b.y + b.height / 2) };
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [at] });
    await page.waitForTimeout(ms);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await cdp.detach();
  }

  test('holding a finger on a friend opens their card (in Tagalog); a tap still visits', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('rooted.lang', 'tl'));
    await open(page);
    await page.locator('.menu-btn').click();
    const menu = page.locator('#side-menu');
    await expect(menu).toHaveClass(/is-open/);
    await page.waitForTimeout(400); // the menu slides in

    await press(page, '#side-menu .friend:has-text("Ana")', 800);
    const card = page.getByRole('dialog', { name: 'Profile ni Ana' });
    await expect(card).toBeVisible();
    await expect(card.locator('.pcard-soon')).toHaveText('Profile cover · Malapit na');
    await expect(card.locator('.status-line')).toHaveText('Offline');
    await expect(card.locator('.pcard-stats')).toHaveText(/1320\s*puntos ng paglago\s*12\s*tala/);
    await expect(card.getByRole('button')).toHaveText(['Bisitahin ang puno', 'Tingnan ang profile']);
    // lifting the finger isn't a tap: still on your own tree, the menu still open
    await page.waitForTimeout(400);
    await expect(card).toBeVisible();
    await expect(menu.locator('.friend.is-on')).toHaveCount(0);
    await expect(menu).toHaveClass(/is-open/);
    // it fits on the screen
    const box = (await card.boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(390);
    expect(box.y + box.height).toBeLessThanOrEqual(844);
    await page.screenshot({ path: `${SHOTS}/4-phone-hold.png` });

    // a tap somewhere else closes it
    await press(page, '#side-menu .brand-title', 50);
    await expect(card).toHaveCount(0);

    // a quick tap visits, as before
    await press(page, '#side-menu .friend:has-text("Ben")', 60);
    await expect(page.locator('#visit-title')).toContainText('Ben');
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });
});

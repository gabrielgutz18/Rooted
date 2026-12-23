// Watering a friend's tree, healthy or losing its leaves (src/lib/watering.ts), and the Notifications
// switch and card (src/lib/push.ts), in trial mode. The database's own rules and the real sending
// aren't part of this: the locking of a message is checked in e2e/webpush.unit.ts.

import { expect, test, type Page } from '@playwright/test';
import { seed, type SeedUser } from './seed';
import { ALL_UPDATES_READ } from './storage';

const SHOTS = 'e2e/screenshots/watering';
const PEOPLE: SeedUser[] = [
  { name: 'Grace', streak: 3, lastNoteDaysAgo: 0 },
  { name: 'Ben', streak: 5, lastNoteDaysAgo: 16, session: false },
  { name: 'Paul', streak: 5, lastNoteDaysAgo: 6, tree: 'maple', session: false },
  { name: 'Joy', streak: 5, lastNoteDaysAgo: 1, session: false },
];

// its own notice opens once it's released (e2e/updates.spec.ts tests the notices): read already
test.beforeEach(({ page }) => page.addInitScript((read) => localStorage.setItem('rooted.updatesSeen', read), ALL_UPDATES_READ));

async function open(page: Page, path = '/?hour=10', people = PEOPLE) {
  page.on('pageerror', (err) => {
    throw err;
  });
  await seed(page, people);
  await page.goto(path);
  await expect(page.locator('.hero-canvas')).toBeVisible();
}
/** Sign in as someone else, or change what trial mode holds, then open the app again. */
async function change(page: Page, what: { session?: string; released?: string[] }) {
  await page.evaluate((w) => {
    const db = JSON.parse(localStorage.getItem('rooted.v2')!);
    if (w.session) db.session = w.session;
    if (w.released) db.released = w.released;
    localStorage.setItem('rooted.v2', JSON.stringify(db));
  }, what);
  await page.goto('/?hour=10');
  await expect(page.locator('.hero-canvas')).toBeVisible();
}
const visit = (page: Page, name: string) => page.locator('.friend', { hasText: name }).click();
const water = (page: Page) => page.locator('.waterb-btn').first();
const status = (page: Page) => page.locator('.toast[role="status"]');

test('water a friend’s bare tree: the can pours, buds show, 5 a day, and they see who did it', async ({ page }) => {
  await open(page);
  await visit(page, 'Ben');
  await expect(water(page)).toHaveAccessibleName('Water Ben’s tree (5 of 5 pours left today)');
  await page.waitForTimeout(600);
  await page.locator('.hero').screenshot({ path: `${SHOTS}/0-bare.png` });
  // tell them, before watering: only that you came by (copied where the browser has no share sheet)
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'share', { value: undefined, configurable: true });
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (s: string) => ((window as never as { copied: string }).copied = s) }, configurable: true });
  });
  const copied = () => page.evaluate(() => (window as never as { copied: string }).copied);
  await page.getByRole('button', { name: 'Tell them' }).click();
  await expect.poll(copied).toContain('I just visited your tree in Rooted');
  await water(page).click();
  await expect(water(page)).toBeDisabled(); // one at a time
  await expect(page.locator('.pour')).toBeVisible();
  await page.waitForTimeout(2100);
  await page.locator('.hero').screenshot({ path: `${SHOTS}/1-pouring.png` });
  await expect(status(page)).toHaveText('You watered Ben’s tree. 4 pours left today.', { timeout: 8000 });
  await expect(page.locator('.pour')).toHaveCount(0);
  await expect(water(page)).toHaveAccessibleName('Water Ben’s tree (4 of 5 pours left today)');

  // tell them again: now it says you watered it
  await page.getByRole('button', { name: 'Tell them' }).click();
  await expect(status(page)).toHaveText('Message copied. Paste it to your friend.');
  expect(await copied()).toContain('I watered your tree in Rooted');

  // the rest of today's water goes to someone else; then there's none left, and a reload doesn't bring it back
  await page.emulateMedia({ reducedMotion: 'reduce' }); // no can to wait for
  await visit(page, 'Paul');
  for (let left = 3; left >= 0; left--) {
    await water(page).click();
    await expect(status(page)).toContainText(left ? `${left} ${left === 1 ? 'pour' : 'pours'} left today` : 'your last pour today');
  }
  await expect(water(page)).toHaveText('No water left today');
  await expect(water(page)).toBeDisabled();
  await page.reload();
  await visit(page, 'Ben');
  await expect(water(page)).toBeDisabled();

  // Ben, once it's out for everyone: his own tree says who came, and one note brings back the leaves
  await change(page, { session: 'e2e-user-1', released: ['watering'] });
  await expect(page.locator('.hud-watered')).toHaveText('💧 Grace watered your tree. One note brings back the leaves.');
  await page.getByLabel('Subject', { exact: true }).fill('Back again');
  await page.getByLabel('Note', { exact: true }).fill('I read Psalm 23 today and thanked God for my friends, who prayed for me.');
  await page.getByRole('button', { name: 'Save note' }).click();
  await expect(page.locator('.hud-wilt')).toHaveCount(0);
  await expect(page.locator('.hud-watered')).toHaveText('💧 Grace watered your tree.'); // still there to see
});

test('a tree with all its leaves can be watered too, by everyone', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page);
  await visit(page, 'Joy'); // wrote yesterday
  await expect(page.locator('.hud-wilt')).toHaveCount(0);
  await page.waitForTimeout(500);
  await page.locator('.hero').screenshot({ path: `${SHOTS}/healthy-0.png` });
  for (let i = 4; i >= 0; i--) {
    await water(page).click();
    await expect(status(page)).toContainText(i ? `${i} ${i === 1 ? 'pour' : 'pours'} left` : 'last pour');
  }
  await expect(water(page)).toHaveText('No water left today');
  await page.waitForTimeout(2500);
  await page.locator('.hero').screenshot({ path: `${SHOTS}/healthy-5.png` });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `${SHOTS}/healthy-phone.png` });
  await page.setViewportSize({ width: 1280, height: 800 });
  // 5 pours don't close it to the next friend
  await change(page, { session: 'e2e-user-2', released: ['watering'] });
  await visit(page, 'Joy');
  await water(page).click();
  await expect(status(page)).toContainText('4 pours left');
  await change(page, { session: 'e2e-user-3' });
  await expect(page.locator('.hud-watered')).toHaveText('💧 Paul and Grace watered your tree.');
});

test('it’s the admin’s only until released from the admin page', async ({ page }) => {
  await open(page);
  await change(page, { session: 'e2e-user-3' });
  await visit(page, 'Ben');
  await page.waitForTimeout(500);
  await expect(page.locator('.waterb')).toHaveCount(0);
  await expect(page.getByRole('switch', { name: /Notifications/ })).toHaveCount(0);

  await change(page, { session: 'e2e-user-0' });
  await page.getByRole('button', { name: /^More/ }).click();
  await page.getByRole('button', { name: 'Admin · users' }).click();
  await page.getByRole('radio', { name: /^Everyone/ }).check();
  await page.locator('.water-admin').screenshot({ path: `${SHOTS}/admin.png` });
  await change(page, { session: 'e2e-user-3' });
  await visit(page, 'Ben');
  await expect(water(page)).toBeEnabled();
});

test('Notifications: one switch, and a card that offers it once, after a note', async ({ page }) => {
  await open(page);
  const toggle = page.getByRole('switch', { name: /Notifications/ });
  await expect(toggle).not.toBeChecked();
  await page.locator('.notif').screenshot({ path: `${SHOTS}/switch-off.png` });
  const card = page.locator('.notif-card');
  await expect(card).toHaveCount(0);
  const write = async (n: number) => {
    await page.getByLabel('Subject', { exact: true }).fill(`Cell group ${n}`);
    await page.getByLabel('Note', { exact: true }).fill(`We read Psalm ${22 + n} together at cell group number ${n} and prayed for each other tonight.`);
    await page.getByRole('button', { name: 'Save note' }).click();
  };
  await write(1);
  await expect(card).toBeVisible();
  await card.screenshot({ path: `${SHOTS}/card.png` });
  await card.getByRole('button', { name: 'Not now' }).click();
  await expect(card).toHaveCount(0);
  await toggle.click();
  await expect(toggle).toBeChecked();
  await page.locator('.notif').screenshot({ path: `${SHOTS}/switch-on.png` });
  await page.reload();
  await expect(toggle).toBeChecked();
  await toggle.click();
  await expect(toggle).not.toBeChecked();
  expect(await page.evaluate(() => localStorage.getItem('rooted.pushCard.v1.e2e-user-0'))).toBe('1'); // not offered again
});

test('on a phone the can stays on the screen, in Tagalog', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => localStorage.setItem('rooted.lang', 'tl'));
  await open(page, '/?hour=21');
  await page.locator('.menu-btn').click();
  await visit(page, 'Ben');
  await expect(water(page)).toContainText('Diligan');
  await water(page).click();
  await page.waitForTimeout(2300);
  const box = (await page.locator('.pour').boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(-10); // its own empty edge
  expect(box.x + box.width).toBeLessThanOrEqual(400);
  await page.screenshot({ path: `${SHOTS}/phone.png` });
  await expect(status(page)).toHaveText('Diniligan mo ang puno ni Ben. 4 buhos pa ang natitira ngayong araw.', { timeout: 8000 });
});

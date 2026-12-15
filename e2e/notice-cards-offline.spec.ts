// Notices from the developer (src/components/NoticeCards.tsx): cards like the letter's, without
// the envelope, that open by themselves once for each member in the cloud. The database
// maintenance (src/lib/maintenance.ts) until it's over, and the recovery key reminder
// (src/lib/recovery-card.ts) once the notes are unlocked, showing the Recovery key window where a
// new key is made. Runs against the made-up Supabase project cut off from the network (like
// e2e/draft-offline.spec.ts), at fixed times in the Philippines.

import { expect, test, type Page } from '@playwright/test';
import { MAINTENANCE, MAINTENANCE_KEY } from '../src/lib/maintenance';
import { RECOVERY_CARD, RECOVERY_CARD_KEY } from '../src/lib/recovery-card';

const SHOTS = 'e2e/screenshots/notice-cards';
const SESSION_KEY = 'sb-e2e-offline-auth-token';
const USER = 'e2e-card-user';
const BEFORE = '2026-12-15T20:00:00+08:00'; // the evening before the maintenance
const DURING = '2026-12-15T22:40:00+08:00';
const AFTER = '2026-12-15T23:30:00+08:00';

test.use({ timezoneId: 'Asia/Manila' });

function restore({ sessionKey, userId, lang }: { sessionKey: string; userId: string; lang: string }) {
  const now = Math.floor(Date.now() / 1000);
  localStorage.setItem('rooted.lang', lang);
  localStorage.setItem(
    sessionKey,
    JSON.stringify({
      access_token: 'expired-access-token',
      refresh_token: 'kept-refresh-token',
      token_type: 'bearer',
      expires_in: 3600,
      expires_at: now - 7200,
      user: { id: userId, email: 'grace@rooted.invalid', aud: 'authenticated', role: 'authenticated' },
    }),
  );
  const me = {
    id: userId, display_name: 'Grace', username: 'grace', is_admin: false, tree: 'oak',
    points: 120, entry_count: 3, last_entry_at: new Date().toISOString(), created_at: '2026-01-05T10:00:00.000Z',
  };
  localStorage.setItem(`rooted.cache.v1.${userId}`, JSON.stringify({ me, entries: [], people: [me] }));
}

/** The note key this device keeps once the notes were unlocked (src/lib/vault.ts). */
function keepNoteKey(userId: string) {
  return new Promise<void>((resolve, reject) => {
    const req = indexedDB.open('rooted-keys', 1);
    req.onupgradeneeded = () => req.result.createObjectStore('keys');
    req.onerror = () => reject(req.error);
    req.onsuccess = async () => {
      const key = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
      const tx = req.result.transaction('keys', 'readwrite');
      tx.objectStore('keys').put(key, userId);
      tx.oncomplete = () => {
        req.result.close();
        resolve();
      };
      tx.onerror = () => reject(tx.error);
    };
  });
}

/** Signed in, offline, at `at`, with the notes unlocked on this device (unless `unlocked` is false). */
async function open(page: Page, { lang = 'en', unlocked = true, at = BEFORE } = {}) {
  page.on('pageerror', (err) => {
    throw err;
  });
  await page.clock.setFixedTime(new Date(at));
  await page.route('https://e2e-offline.supabase.co/**', (route) => route.abort('internetdisconnected'));
  await page.addInitScript(() => Object.defineProperty(Navigator.prototype, 'onLine', { get: () => false }));
  await page.addInitScript(restore, { sessionKey: SESSION_KEY, userId: USER, lang });
  if (unlocked) {
    // the note key, kept before the app opens (on a blank page of the same site)
    await page.goto('/manifest.webmanifest');
    await page.evaluate(keepNoteKey, USER);
  }
  await page.goto('/?hour=12');
  await expect(page.locator('.side-brand')).toContainText('Grace');
}

const deck = (page: Page, name = 'Notices from the developer') => page.getByRole('dialog', { name });
const top = (page: Page) => page.locator('.ncards .letter-card.is-top');
const seen = (page: Page, key: string) => page.evaluate((k) => localStorage.getItem(k), key + USER);

/** The top card fits the screen's width, and so does its picture (if any). */
async function expectFits(page: Page) {
  const card = top(page);
  expect(await card.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
  const box = (await card.boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(page.viewportSize()!.width);
  const img = card.locator('img');
  if (await img.count()) {
    await expect.poll(() => img.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth)).toBeGreaterThan(0);
    const pic = (await img.boundingBox())!;
    expect(pic.x).toBeGreaterThanOrEqual(box.x);
    expect(pic.x + pic.width).toBeLessThanOrEqual(box.x + box.width);
  }
}

/** On a computer all of the top card shows at once: nothing to scroll. */
async function expectWhole(page: Page) {
  expect(await top(page).evaluate((el) => el.scrollHeight <= el.clientHeight + 1)).toBe(true);
}

test('both cards open by themselves once: the maintenance, then the recovery key, whose button opens the Recovery key window', async ({ page }) => {
  await open(page);
  const d = deck(page);
  await expect(d).toBeVisible();
  expect(await seen(page, MAINTENANCE_KEY)).toBe(MAINTENANCE.id);
  expect(await seen(page, RECOVERY_CARD_KEY)).toBe(RECOVERY_CARD);
  await expect(d.locator('.letter-dots i')).toHaveCount(2);

  // first: the maintenance, with its day and hours
  await expect(top(page).getByRole('heading', { name: 'Database maintenance' })).toBeVisible();
  await expect(top(page)).toContainText('Hello Rooted community!');
  await expect(top(page).locator('.ncard-day')).toHaveText('Tuesday, December 15');
  await expect(top(page).locator('.ncard-hours')).toHaveText('10:15 PM – 11:15 PM');
  await expect(top(page).locator('.ncard-now')).toHaveCount(0);
  await expect(top(page)).toContainText('Thank you for your patience!');
  await expectFits(page);
  await expectWhole(page);
  await page.waitForTimeout(500); // the cards rise into place
  await page.screenshot({ path: `${SHOTS}/1-maintenance.png` });

  // a click on the card: the recovery key reminder
  await d.getByRole('button', { name: /^Click the card to see the next one/ }).click();
  await expect(top(page).getByRole('heading', { name: 'Keep your recovery key safe' })).toBeVisible();
  await expect(top(page).getByRole('img', { name: /^The Recovery key window/ })).toBeVisible();
  await expect(top(page).locator('figcaption')).toHaveText('Menu → More → Recovery key');
  await expect(top(page).locator('.ncard-steps li')).toHaveCount(3);
  await expectFits(page);
  await expectWhole(page);
  await page.waitForTimeout(700);
  await page.screenshot({ path: `${SHOTS}/2-recovery.png` });

  // Make a new key: the cards go, and the Recovery key window asks for the password
  await top(page).getByRole('button', { name: 'Make a new key' }).click();
  await expect(d).toHaveCount(0);
  const dialog = page.getByRole('dialog', { name: 'Your recovery key' });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByLabel('Password')).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Make new key' })).toBeVisible();
  await dialog.getByRole('button', { name: 'Close' }).click();
  await expect(dialog).toHaveCount(0);

  // opening the app again doesn't open them again
  await page.reload();
  await expect(page.locator('.side-brand')).toContainText('Grace');
  await page.waitForTimeout(1500);
  await expect(deck(page)).toHaveCount(0);
});

test('“I’ve already saved it” closes them for good', async ({ page }) => {
  await open(page);
  const d = deck(page);
  await expect(d).toBeVisible();
  await top(page).click(); // on to the recovery key
  await top(page).getByRole('button', { name: 'I’ve already saved it' }).click();
  await expect(d).toHaveCount(0);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.reload();
  await expect(page.locator('.side-brand')).toContainText('Grace');
  await page.waitForTimeout(1500);
  await expect(deck(page)).toHaveCount(0);
});

test('with the notes locked on this device: only the maintenance', async ({ page }) => {
  await open(page, { unlocked: false });
  const d = deck(page);
  await expect(d).toBeVisible();
  await expect(top(page).getByRole('heading', { name: 'Database maintenance' })).toBeVisible();
  await expect(d.locator('.letter-card')).toHaveCount(1);
  await expect(d.locator('.letter-dots')).toHaveCount(0);
  expect(await seen(page, RECOVERY_CARD_KEY)).toBeNull(); // still to come, once they're unlocked
  await d.getByRole('button', { name: 'Close' }).click();
  await expect(d).toHaveCount(0);
});

test('during the maintenance it says it’s happening now', async ({ page }) => {
  await open(page, { at: DURING });
  await expect(deck(page)).toBeVisible();
  await expect(top(page).locator('.ncard-now')).toHaveText('Happening now');
});

test('once the maintenance is over: only the recovery key', async ({ page }) => {
  await open(page, { at: AFTER });
  const d = deck(page);
  await expect(d).toBeVisible();
  await expect(d.locator('.letter-card')).toHaveCount(1);
  await expect(top(page).getByRole('heading', { name: 'Keep your recovery key safe' })).toBeVisible();
  expect(await seen(page, MAINTENANCE_KEY)).toBeNull();
});

test('in Tagalog', async ({ page }) => {
  await open(page, { lang: 'tl' });
  const d = deck(page, 'Mga paunawa mula sa developer');
  await expect(d).toBeVisible();
  await expect(top(page).getByRole('heading', { name: 'Maintenance ng database' })).toBeVisible();
  await expect(top(page).locator('.ncard-day')).toHaveText('Martes, Disyembre 15');
  await expectFits(page);
  await expectWhole(page);
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${SHOTS}/3-maintenance-tagalog.png` });
  await top(page).click();
  await expect(top(page).getByRole('heading', { name: 'Ingatan ang iyong recovery key' })).toBeVisible();
  await expect(top(page).locator('figcaption')).toHaveText('Menu → Iba pa → Recovery key');
  await expect(top(page).getByRole('button', { name: 'Gumawa ng bagong key' })).toBeVisible();
  await expectFits(page);
  await page.waitForTimeout(700);
  await page.screenshot({ path: `${SHOTS}/4-recovery-tagalog.png` });
});

for (const [w, h] of [
  [390, 844],
  [320, 568],
]) {
  test(`on a ${w}×${h} phone they fit, and the buttons can be reached`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await open(page);
    const d = deck(page);
    await expect(d).toBeVisible();
    await expectFits(page);
    const box = (await d.boundingBox())!;
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.y + box.height).toBeLessThanOrEqual(h);
    await page.waitForTimeout(500);
    await page.screenshot({ path: `${SHOTS}/5-phone-${w}x${h}-maintenance.png` });
    await d.getByRole('button', { name: /^Tap|^Click/ }).click();
    await expectFits(page);
    const make = top(page).getByRole('button', { name: 'Make a new key' });
    await make.scrollIntoViewIfNeeded();
    await expect(make).toBeInViewport();
    await page.waitForTimeout(700);
    await page.screenshot({ path: `${SHOTS}/6-phone-${w}x${h}-recovery.png` });
  });
}

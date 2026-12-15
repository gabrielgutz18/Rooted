// The recovery key reminder (src/components/RecoveryCard.tsx): a card that opens by itself once
// for each member, in the cloud with the notes unlocked, showing the Recovery key window where a
// new key is made. Runs against the made-up Supabase project cut off from the network (like
// e2e/draft-offline.spec.ts), with the note key already kept on this device.

import { expect, test, type Page } from '@playwright/test';
import { RECOVERY_CARD, RECOVERY_CARD_KEY } from '../src/lib/recovery-card';

const SHOTS = 'e2e/screenshots/recovery-card';
const SESSION_KEY = 'sb-e2e-offline-auth-token';
const USER = 'e2e-card-user';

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

/** Signed in, offline, with the notes unlocked on this device (unless `unlocked` is false). */
async function open(page: Page, { lang = 'en', unlocked = true } = {}) {
  page.on('pageerror', (err) => {
    throw err;
  });
  await page.route('https://e2e-offline.supabase.co/**', (route) => route.abort('internetdisconnected'));
  await page.addInitScript(() => Object.defineProperty(Navigator.prototype, 'onLine', { get: () => false }));
  await page.addInitScript(restore, { sessionKey: SESSION_KEY, userId: USER, lang });
  await page.goto('/?hour=12');
  await expect(page.locator('.side-brand')).toContainText('Grace');
  if (!unlocked) return;
  await page.evaluate(keepNoteKey, USER);
  await page.reload();
}

const card = (page: Page, name = 'Keep your recovery key safe') => page.getByRole('dialog', { name });
const seen = (page: Page) => page.evaluate((k) => localStorage.getItem(k), RECOVERY_CARD_KEY + USER);

/** The picture has loaded, and nothing in the card is wider than the card. */
async function expectFits(page: Page) {
  const paper = page.locator('.rcard-paper');
  const img = paper.locator('.rcard-shot img');
  await expect.poll(() => img.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth)).toBeGreaterThan(0);
  expect(await paper.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
  const box = (await paper.boundingBox())!;
  const pic = (await img.boundingBox())!;
  expect(pic.x).toBeGreaterThanOrEqual(box.x);
  expect(pic.x + pic.width).toBeLessThanOrEqual(box.x + box.width);
  const vw = page.viewportSize()!.width;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(vw);
}

/** On a computer all of it shows at once, its buttons too: nothing to scroll. */
async function expectWhole(page: Page) {
  const paper = page.locator('.rcard-paper');
  expect(await paper.evaluate((el) => el.scrollHeight <= el.clientHeight + 1)).toBe(true);
  await expect(paper.locator('.rcard-actions .btn-primary')).toBeInViewport({ ratio: 1 });
}

test('opens by itself once, with the Recovery key window pictured, and its button opens that window', async ({ page }) => {
  await open(page);
  const c = card(page);
  await expect(c).toBeVisible();
  expect(await seen(page)).toBe(RECOVERY_CARD);
  await expect(c.getByRole('heading', { name: 'Keep your recovery key safe' })).toBeVisible();
  await expect(c.getByRole('img', { name: /^The Recovery key window/ })).toBeVisible();
  await expect(c.locator('figcaption')).toHaveText('Menu → More → Recovery key');
  await expect(c.locator('.rcard-steps li')).toHaveCount(3);
  await expectFits(page);
  await expectWhole(page);
  await page.waitForTimeout(500); // the card rises into place
  await page.screenshot({ path: `${SHOTS}/1-card.png` });

  // Make a new key: the card goes, and the Recovery key window asks for the password
  await c.getByRole('button', { name: 'Make a new key' }).click();
  await expect(c).toHaveCount(0);
  const dialog = page.getByRole('dialog', { name: 'Your recovery key' });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByLabel('Password')).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Make new key' })).toBeVisible();
  await dialog.getByRole('button', { name: 'Close' }).click();
  await expect(dialog).toHaveCount(0);

  // opening the app again doesn't open it again
  await page.reload();
  await expect(page.locator('.side-brand')).toContainText('Grace');
  await page.waitForTimeout(1500);
  await expect(card(page)).toHaveCount(0);
});

test('“I’ve already saved it” closes it for good', async ({ page }) => {
  await open(page);
  const c = card(page);
  await expect(c).toBeVisible();
  await c.getByRole('button', { name: 'I’ve already saved it' }).click();
  await expect(c).toHaveCount(0);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.reload();
  await expect(page.locator('.side-brand')).toContainText('Grace');
  await page.waitForTimeout(1500);
  await expect(card(page)).toHaveCount(0);
});

test('not while the notes are locked on this device', async ({ page }) => {
  await open(page, { unlocked: false });
  await page.waitForTimeout(2000);
  await expect(card(page)).toHaveCount(0);
  expect(await seen(page)).toBeNull(); // still to come, once they're unlocked
});

test('in Tagalog', async ({ page }) => {
  await open(page, { lang: 'tl' });
  const c = card(page, 'Ingatan ang iyong recovery key');
  await expect(c).toBeVisible();
  await expect(c.locator('figcaption')).toHaveText('Menu → Iba pa → Recovery key');
  await expect(c.getByRole('img', { name: /^Ang window ng Recovery key/ })).toBeVisible();
  await expect(c.getByRole('button', { name: 'Gumawa ng bagong key' })).toBeVisible();
  await expect(c.getByRole('button', { name: 'Naitago ko na ito' })).toBeVisible();
  await expectFits(page);
  await expectWhole(page);
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${SHOTS}/2-card-tagalog.png` });
});

for (const [w, h] of [
  [390, 844],
  [320, 568],
]) {
  test(`on a ${w}×${h} phone it fits, and its buttons can be reached`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await open(page);
    const c = card(page);
    await expect(c).toBeVisible();
    await expectFits(page);
    const box = (await c.boundingBox())!;
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.y + box.height).toBeLessThanOrEqual(h);
    await page.waitForTimeout(500);
    await page.screenshot({ path: `${SHOTS}/3-phone-${w}x${h}.png` });
    const make = c.getByRole('button', { name: 'Make a new key' });
    await make.scrollIntoViewIfNeeded();
    await expect(make).toBeInViewport();
    await page.screenshot({ path: `${SHOTS}/4-phone-${w}x${h}-bottom.png` });
  });
}

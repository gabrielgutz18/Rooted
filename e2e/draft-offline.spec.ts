// Writing a note with no connection (cloud mode, against a made-up Supabase project cut off
// from the network, like e2e/offline.spec.ts): the words stay in the boxes when the app says
// it's offline, and come back when the app is reopened offline (a refresh, or the phone
// closing it in the background).

import { expect, test, type Page } from '@playwright/test';
import { RECOVERY_CARD, RECOVERY_CARD_KEY } from '../src/lib/recovery-card';
import { MAINTENANCE, MAINTENANCE_KEY } from '../src/lib/maintenance';

const SESSION_KEY = 'sb-e2e-offline-auth-token';
const USER = 'e2e-draft-user';

function restore({ sessionKey, userId }: { sessionKey: string; userId: string }) {
  const now = Math.floor(Date.now() / 1000);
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

const subjectBox = (page: Page) => page.locator('.composer').getByRole('textbox', { name: 'Subject', exact: true });
const noteBox = (page: Page) => page.locator('.composer').getByRole('textbox', { name: 'Note', exact: true });

test('offline: a note being written stays through the offline notice and a reload', async ({ page }) => {
  page.on('pageerror', (err) => {
    throw err;
  });
  await page.route('https://e2e-offline.supabase.co/**', (route) => route.abort('internetdisconnected'));
  await page.addInitScript(() => Object.defineProperty(Navigator.prototype, 'onLine', { get: () => false }));
  await page.addInitScript(restore, { sessionKey: SESSION_KEY, userId: USER });
  // the notices from the developer already seen, so they don't cover the note (e2e/notice-cards-offline.spec.ts)
  await page.addInitScript(
    (seen) => seen.forEach(([key, id]) => localStorage.setItem(key, id)),
    [
      [RECOVERY_CARD_KEY + USER, RECOVERY_CARD],
      [MAINTENANCE_KEY + USER, MAINTENANCE.id],
    ],
  );
  await page.goto('/');
  await expect(page.locator('.side-brand')).toContainText('Grace');
  await page.evaluate(keepNoteKey, USER);
  await page.reload();

  // straight away, before the app has found out the server can't be reached
  await subjectBox(page).fill('Evening');
  await noteBox(page).fill('Thanked God for today and prayed for my cell group.');
  await expect(page.getByRole('alert')).toContainText("Couldn't reach the server — showing your tree from last time.", { timeout: 15000 });
  await expect(subjectBox(page)).toHaveValue('Evening');
  await expect(noteBox(page)).toHaveValue('Thanked God for today and prayed for my cell group.');

  await page.reload();
  await expect(subjectBox(page)).toHaveValue('Evening');
  await expect(noteBox(page)).toHaveValue('Thanked God for today and prayed for my cell group.');
});

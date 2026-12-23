// The built app, as it's installed (npm run build, served by its own server: playwright.config.ts).
// The other tests run on dev servers, which never have the service worker (public/sw.js).

import { createHash } from 'node:crypto';
import { readFileSync, statSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { freshBrowser } from './storage';

test.use({ storageState: freshBrowser });

const workerReady = (page: Page) => page.evaluate(async () => (await navigator.serviceWorker.ready).active?.scriptURL);

test('opened once, then again with no connection: the app still shows', async ({ page, context }) => {
  await page.goto('/');
  const heading = page.getByRole('heading', { level: 1 });
  await expect(heading).toBeVisible();
  const title = await heading.innerText();
  expect(await workerReady(page)).toMatch(/\/sw\.js$/);

  await context.setOffline(true);
  await page.reload();
  await expect(heading).toHaveText(title, { useInnerText: true });
  // with its styles too, not bare text
  expect(await page.evaluate(() => [...document.styleSheets].some((s) => s.href?.includes('/assets/')))).toBe(true);
});

/** SHA-256 of everything in the APK's signing block that could be a certificate (DER: 30 82, then its length). */
function fingerprints(apk: Buffer): string[] {
  const end = apk.lastIndexOf('APK Sig Block 42');
  const found: string[] = [];
  for (let i = apk.indexOf('3082', end - 8192, 'hex'); i >= 0 && i < end; i = apk.indexOf('3082', i + 1, 'hex')) {
    const der = apk.subarray(i, i + 4 + apk.readUInt16BE(i + 2));
    found.push(createHash('sha256').update(der).digest('hex').toUpperCase().match(/../g)!.join(':'));
  }
  return found;
}

test('opening the Android app by its address downloads it, and does not become the page kept for offline', async ({ page, context }) => {
  await page.goto('/');
  await workerReady(page);
  await page.waitForFunction(() => navigator.serviceWorker.controller);
  const [file] = await Promise.all([page.waitForEvent('download'), page.evaluate(() => void (location.href = '/rooted.apk'))]);
  expect(statSync(await file.path()).size).toBe(statSync('public/rooted.apk').size);

  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
});

test('the site vouches for the Android app, so it opens without the address bar', async ({ request }) => {
  const [link] = await (await request.get('/.well-known/assetlinks.json')).json();
  expect(link.relation).toEqual(['delegate_permission/common.handle_all_urls']);
  expect(link.target.package_name).toBe('app.vercel.rooted_coral_six.twa');
  expect(fingerprints(readFileSync('public/rooted.apk'))).toContain(link.target.sha256_cert_fingerprints[0]);
});

test('the page itself says where the service worker is, once', async ({ request }) => {
  // store packagers read it from the page's HTML; PWABuilder looks for exactly this
  const html = await (await request.get('/')).text();
  expect([...html.matchAll(/navigator\.serviceWorker\.register\(\s*(['"])(.*?)\1/g)].map((m) => m[2])).toEqual(['/sw.js']);
  // and in development there's none: it would serve stale files
  expect(readFileSync('index.html', 'utf8')).not.toContain('serviceWorker');
});

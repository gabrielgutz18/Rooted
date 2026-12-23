// The built app, as it's installed (npm run build, served by its own server: playwright.config.ts).
// The other tests run on dev servers, which never have the service worker (public/sw.js).

import { readFileSync } from 'node:fs';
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

test('the page itself says where the service worker is, once', async ({ request }) => {
  // store packagers read it from the page's HTML; PWABuilder looks for exactly this
  const html = await (await request.get('/')).text();
  expect([...html.matchAll(/navigator\.serviceWorker\.register\(\s*(['"])(.*?)\1/g)].map((m) => m[2])).toEqual(['/sw.js']);
  // and in development there's none: it would serve stale files
  expect(readFileSync('index.html', 'utf8')).not.toContain('serviceWorker');
});

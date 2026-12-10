// Pictures of bad words, bans and appeals (src/components/Moderation.tsx), in trial mode: the
// warning while typing, the refused save, the admin's notice, report, appeals and word list,
// and the banned screen (English, Tagalog and on a phone). Not part of the test suite (it only
// takes pictures); run it with a config that matches *.shots.ts. The pictures go to
// e2e/screenshots/moderation/ (kept on this computer only, like the words they show).

import { existsSync, readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { seed } from './seed';

const SHOTS = 'e2e/screenshots/moderation';
const FILE = 'src/lib/blocked-words.local.json';
const words = existsSync(FILE) ? (JSON.parse(readFileSync(FILE, 'utf8')) as { words: string[] }).words : [];
// a Tagalog one for the pictures, if it's on the list
const word = words.find((w) => w === 'gago') ?? words[0] ?? '';

test.skip(!word, `${FILE} isn't on this computer`);
test.describe.configure({ timeout: 120_000 });

const ADMIN = 'e2e-user-0';
const MEMBER = 'e2e-user-1';

async function signInAs(page: Page, id: string) {
  await page.evaluate((who) => {
    const db = JSON.parse(localStorage.getItem('rooted.v2')!);
    db.session = who;
    localStorage.setItem('rooted.v2', JSON.stringify(db));
  }, id);
  await page.reload();
  await page.waitForTimeout(800); // let the tree and fonts settle
}

async function shot(page: Page, name: string, el?: ReturnType<Page['locator']>) {
  if (el) await el.screenshot({ path: `${SHOTS}/${name}.png` });
  else await page.screenshot({ path: `${SHOTS}/${name}.png` });
}

test('bad words, bans and appeals', async ({ page }) => {
  page.on('dialog', (d) => void d.accept());
  await seed(page, [
    { name: 'Grace', streak: 6, lastNoteDaysAgo: 1, session: false, tree: 'sakura' },
    { name: 'Juan', streak: 3, lastNoteDaysAgo: 1, tree: 'oak' },
  ]);
  await page.goto('/?hour=10');
  await expect(page.getByText('Trial mode · this browser only')).toBeVisible();
  await page.waitForTimeout(800);

  // 1. the warning, as soon as it's typed
  const composer = page.locator('form.composer');
  await composer.getByLabel('Subject').fill('After church');
  await composer.getByLabel('Note').fill(`Went to Sunday service with my family. On the way home a driver cut us off and I shouted ${word} at him.`);
  await expect(composer.locator('.bad-word-warning')).toBeVisible();
  await composer.scrollIntoViewIfNeeded();
  await shot(page, '01-warning-while-typing', composer);

  // 2. pressing Save anyway: refused, and the admin is told
  await composer.getByRole('button', { name: 'Save note' }).click();
  await expect(composer.locator('.form-error')).toBeVisible();
  await shot(page, '02-save-refused', composer);

  // 3. the admin's notice on the home page
  await signInAs(page, ADMIN);
  await expect(page.locator('.moderation-alert')).toBeVisible();
  await page.evaluate(() => window.scrollTo(0, 0));
  await shot(page, '03-admin-notice');
  await shot(page, '03b-admin-notice-close-up', page.locator('.moderation-alert'));

  // 4. the report: who, which words, the whole note
  await page.locator('.moderation-alert').getByRole('button', { name: 'Review' }).click();
  await expect(page.locator('.mod-item')).toHaveCount(1);
  await shot(page, '04-admin-report', page.locator('section.moderation'));

  // 5. banned
  await page.locator('.mod-item').getByRole('button', { name: 'Ban' }).click();
  await expect(page.locator('.mod-item .mod-status')).toHaveText('Banned');
  await shot(page, '05-admin-report-banned', page.locator('section.moderation'));

  // 6. what the member sees, and the appeal
  await signInAs(page, MEMBER);
  await expect(page.locator('.banned-card')).toBeVisible();
  await shot(page, '06-banned-screen');
  await page.getByLabel('Your appeal').fill('I’m sorry. I got angry in traffic and said it without thinking. I’ve prayed about it and it won’t happen again.');
  await shot(page, '07-writing-an-appeal');
  await page.getByRole('button', { name: 'Send an appeal' }).click();
  await expect(page.getByText('Your appeal was sent.')).toBeVisible();
  await shot(page, '08-appeal-sent');

  // 7. the same screen in Tagalog, and on a phone
  await page.locator('.banned-card .lang-btn[lang="tl"]').click();
  await page.waitForTimeout(400);
  await shot(page, '09-banned-screen-tagalog');
  await page.locator('.banned-card .lang-btn[lang="en"]').click();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(400);
  await shot(page, '10-banned-screen-phone');
  await page.setViewportSize({ width: 1280, height: 800 });

  // 8. the admin's appeals
  await signInAs(page, ADMIN);
  await page.locator('.moderation-alert').getByRole('button', { name: 'Review' }).click();
  await page.getByRole('tab', { name: /Appeals/ }).click();
  await expect(page.locator('.mod-item')).toHaveCount(1);
  await shot(page, '11-admin-appeals', page.locator('section.moderation'));

  // 9. the blocked words
  await page.getByRole('tab', { name: 'Blocked words' }).click();
  await expect(page.locator('.mod-word-list')).toBeVisible();
  await shot(page, '12-admin-blocked-words', page.locator('section.moderation'));
});

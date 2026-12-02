// Keeping Rooted a safe place (src/lib/profanity.ts, src/components/Moderation.tsx), in trial mode:
// a blocked word is flagged as it's typed and can't be saved; the admin gets a report, bans the
// account; the member sees why and appeals; the admin lifts the ban and the garden is back.
//
// The words come from src/lib/blocked-words.local.json (kept on the admin's computer only, not
// in the repository). Without it trial mode blocks nothing, and this test skips.

import { existsSync, readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { seed } from './seed';

const FILE = 'src/lib/blocked-words.local.json';
const word = existsSync(FILE) ? (JSON.parse(readFileSync(FILE, 'utf8')) as { words: string[] }).words[0] : '';

test.skip(!word, `${FILE} isn't on this computer`);

/** Trial mode keeps everyone in this browser: sign in as someone else by changing the session. */
async function signInAs(page: Page, id: string) {
  await page.evaluate((who) => {
    const db = JSON.parse(localStorage.getItem('rooted.v2')!);
    db.session = who;
    localStorage.setItem('rooted.v2', JSON.stringify(db));
  }, id);
  await page.reload();
}
/** Admin · reports, in the More folder (which stays open once opened, even after a reload). */
async function openReports(page: Page) {
  const item = page.getByRole('button', { name: 'Admin · reports' });
  if (!(await item.isVisible())) await page.getByRole('button', { name: 'More' }).click();
  await item.click();
}
const ADMIN = 'e2e-user-0';
const MEMBER = 'e2e-user-1';

test('a blocked word is refused and reported; the admin bans, the member appeals, the ban is lifted', async ({ page }) => {
  page.on('pageerror', (err) => {
    throw err;
  });
  page.on('dialog', (d) => void d.accept()); // the admin's "Ban …?" and "Lift … ban?"
  await seed(page, [
    { name: 'Grace', streak: 2, lastNoteDaysAgo: 1, session: false },
    { name: 'Juan', streak: 2, lastNoteDaysAgo: 1 },
  ]);
  await page.goto('/');
  await expect(page.getByText('Trial mode · this browser only')).toBeVisible();

  // flagged as soon as it's typed, under the field it's in
  const composer = page.locator('form.composer');
  await composer.getByLabel('Subject').fill('Church today');
  await composer.getByLabel('Note').fill(`Prayed with my family. Then I said ${word} to my brother.`);
  await expect(composer.locator('.bad-word-warning')).toHaveCount(1);
  await expect(composer.locator('.bad-word-warning')).toContainText(`“${word}” isn’t allowed`);

  // and never saved
  const before = await page.locator('.note').count();
  await composer.getByRole('button', { name: 'Save note' }).click();
  await expect(composer.locator('.form-error')).toContainText('This note can’t be saved');
  await expect(composer.locator('.form-error')).toContainText('the admin has been told');
  await expect(page.locator('.note')).toHaveCount(before);

  // removing it clears the warning
  await composer.getByLabel('Note').fill('Prayed with my family and read Psalm 23.');
  await expect(composer.locator('.bad-word-warning')).toHaveCount(0);

  // the admin is told, sees who, the words and the whole note, and bans
  await signInAs(page, ADMIN);
  await expect(page.locator('.moderation-alert')).toContainText('1 new report of bad words');
  await page.locator('.moderation-alert').getByRole('button', { name: 'Review' }).click();
  const report = page.locator('.mod-item').first();
  await expect(report).toContainText('Juan');
  await expect(report.locator('.mod-words')).toContainText(word);
  await expect(report.locator('.mod-note mark')).toHaveText(word);
  await expect(report).toContainText('Church today');
  await report.getByRole('button', { name: 'Ban' }).click();
  await expect(report.locator('.mod-status')).toHaveText('Banned');

  // the member sees why, and appeals
  await signInAs(page, MEMBER);
  await expect(page.getByRole('heading', { name: 'You have been banned for violating the rules' })).toBeVisible();
  await expect(page.locator('.banned-words')).toContainText(`“${word}”`);
  await expect(page.getByText('Rooted is a safe place for everyone to grow in faith')).toBeVisible();
  await expect(page.getByText('Think this is a mistake?')).toBeVisible();
  await page.getByLabel('Your appeal').fill('I was quoting what someone said to me. Sorry, it will not happen again.');
  await page.getByRole('button', { name: 'Send an appeal' }).click();
  await expect(page.getByText('Your appeal was sent.')).toBeVisible();
  await page.reload();
  await expect(page.getByText('Your appeal is waiting for the admin.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Send an appeal' })).toHaveCount(0); // one at a time

  // the admin reads the appeal and lifts the ban
  await signInAs(page, ADMIN);
  await expect(page.locator('.moderation-alert')).toContainText('1 appeal waiting');
  await page.locator('.moderation-alert').getByRole('button', { name: 'Review' }).click();
  await page.getByRole('tab', { name: /Appeals/ }).click();
  const appeal = page.locator('.mod-item').first();
  await expect(appeal).toContainText('I was quoting what someone said to me.');
  await appeal.getByRole('button', { name: 'Lift ban' }).click();
  await expect(appeal.locator('.mod-status')).toHaveText('Ban lifted');

  // and the garden is back
  await signInAs(page, MEMBER);
  await expect(page.getByRole('heading', { name: 'Today’s note' })).toBeVisible();
  await expect(page.getByText('You have been banned')).toHaveCount(0);
});

test('the admin adds and removes blocked words, and the filter follows straight away', async ({ page }) => {
  page.on('pageerror', (err) => {
    throw err;
  });
  page.on('dialog', (d) => void d.accept());
  await seed(page, [{ name: 'Grace', streak: 1, lastNoteDaysAgo: 1 }]);
  await page.goto('/');
  await openReports(page);
  await page.getByRole('tab', { name: 'Blocked words' }).click();
  await page.getByLabel('Blocked words').fill('zorblat');
  await page.getByRole('button', { name: 'Add' }).click();
  await expect(page.locator('.mod-word-list')).toContainText('zorblat');

  // the new word is blocked, and stays blocked after a reload
  await page.reload();
  await page.locator('form.composer').getByLabel('Note').fill('what a zorblat day');
  await expect(page.locator('.bad-word-warning')).toContainText('zorblat');

  // removed: allowed again
  await openReports(page);
  await page.getByRole('tab', { name: 'Blocked words' }).click();
  await page.getByRole('button', { name: 'Remove zorblat' }).click();
  await expect(page.locator('.mod-word-list')).not.toContainText('zorblat');
  await page.reload();
  await page.locator('form.composer').getByLabel('Note').fill('what a zorblat day');
  await expect(page.locator('.bad-word-warning')).toHaveCount(0);
});

// A note the admin leaves for one member (supabase/migrations/20261212000000_member_notices.sql):
// it lands in her diary on the day given when she opens the app, which fills the day she missed
// and brings her streak back, and only she gets it.

import { expect, test, type Page } from '@playwright/test';
import { seed } from './seed';

const SHOTS = 'e2e/screenshots';
const noteCard = (page: Page, subject: string) => page.locator('.note', { has: page.getByRole('heading', { name: subject, exact: true }) });

// Runs in the browser: a waiting notice for the signed-in member on the missed day (2 days ago). Must not use anything from outside itself.
function leave({ forBoth }: { forBoth: boolean }) {
  if (sessionStorage.getItem('e2e.left')) return;
  sessionStorage.setItem('e2e.left', '1');
  const db = JSON.parse(localStorage.getItem('rooted.v2')!);
  const now = new Date();
  const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 2, 12).toISOString();
  const [me, friend] = db.users.map((u: { id: string }) => u.id);
  db.notices = [{ id: 'e2e-notice', user_id: me, subject: '🔒 Locked note', note: 'Dont forget your streak next time :D', day, points: 5 }];
  if (forBoth) db.notices.push({ id: 'e2e-notice-friend', user_id: friend, subject: '🔒 Locked note', note: 'Not for you', day, points: 5 });
  localStorage.setItem('rooted.v2', JSON.stringify(db));
}

test('the note waits until she opens the app, lands on the missed day, and the streak is back', async ({ page }) => {
  page.on('pageerror', (err) => {
    throw err;
  });
  // notes today and yesterday; the day before was missed, and the note fills it
  await seed(page, [
    { name: 'Rinurin', streak: 2, lastNoteDaysAgo: 0, headStart: 0 },
    { name: 'Ben', streak: 1, lastNoteDaysAgo: 0, session: false },
  ]);
  await page.addInitScript(leave, { forBoth: true });
  await page.goto('/?hour=10');
  await expect(page.getByText('Trial mode · this browser only')).toBeVisible();

  const note = noteCard(page, '🔒 Locked note');
  await expect(note).toHaveCount(1);
  await expect(note).toContainText('Dont forget your streak next time :D');
  await expect(page.getByText('Not for you')).toHaveCount(0);

  // delivered once: a reload doesn't add it again
  await page.reload();
  await expect(noteCard(page, '🔒 Locked note')).toHaveCount(1);
  await expect(page.getByText('3 days').first()).toBeVisible();

  await note.scrollIntoViewIfNeeded();
  await page.screenshot({ path: `${SHOTS}/member-notice-diary.png` });
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: `${SHOTS}/member-notice-tree.png` });
});

// A picture of exporting notes as a PDF, for its update notice (src/lib/updates.ts; the copy lives
// in src/assets/updates/export-pdf.png). Not part of the test suite (it only takes pictures); run it
// with a config that matches *.shots.ts. The picture goes to e2e/screenshots/export-update/.

import { expect, test } from '@playwright/test';
import { seed } from './seed';

const SHOTS = 'e2e/screenshots/export-update';

/** Grace's notes: three ordinary days of them, in place of the seed's. */
function writeNotes() {
  if (sessionStorage.getItem('e2e.notes')) return;
  sessionStorage.setItem('e2e.notes', '1');
  const db = JSON.parse(localStorage.getItem('rooted.v2')!);
  const now = new Date();
  const at = (daysAgo: number, h: number, m: number) => new Date(now.getFullYear(), now.getMonth(), now.getDate() - daysAgo, h, m).toISOString();
  const mine = (e: { user_id: string }) => e.user_id === 'e2e-user-0';
  db.entries = [
    ...db.entries.filter((e: { user_id: string }) => !mine(e)),
    {
      id: 'e2e-salvation', user_id: 'e2e-user-0', subject: 'Salvation', points: 24, tags: ['Prayer', 'Gratitude'], created_at: at(4, 21, 5),
      note: 'Thinking about grace tonight. It isn’t something I earn; it is a gift, given before I ever asked for it.\n\nThank You, Lord, for loving me first. Help me to live like someone who has been forgiven.',
    },
    {
      id: 'e2e-family', user_id: 'e2e-user-0', subject: 'A prayer for my family', points: 18, tags: ['Prayer'], created_at: at(2, 7, 15),
      note: 'Lord, keep Mama safe on her trip home, and give Ben patience with his exams. Help me to be kind in small things today.',
    },
    {
      id: 'e2e-sunday', user_id: 'e2e-user-0', subject: 'Sunday service', points: 30, tags: ['Church', 'Study'], created_at: at(1, 11, 40),
      note: 'Pastor preached on Luke 2: the shepherds heard the good news first, out in the fields at night. God brings His news to ordinary people doing ordinary work.\n\nI want to be ready to hear it this week, even on a busy day.',
    },
  ];
  localStorage.setItem('rooted.v2', JSON.stringify(db));
}

test('exporting two notes as a PDF', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await seed(page, [{ name: 'Grace', streak: 3, lastNoteDaysAgo: 0, headStart: 2000 }]);
  await page.addInitScript(writeNotes);
  await page.goto('/?hour=10');
  await expect(page.getByText('Trial mode · this browser only')).toBeVisible();
  const notes = page.getByRole('region', { name: 'My notes' });
  await expect(notes).toContainText('3 notes');
  await notes.getByRole('button', { name: 'Export PDF' }).click();
  const dialog = page.getByRole('dialog', { name: 'Export notes' });
  const picker = dialog.getByRole('region', { name: 'Choose the notes' });
  await picker.getByRole('checkbox', { name: /^Salvation / }).check();
  await picker.getByRole('checkbox', { name: /^Sunday service / }).check();
  await expect(dialog.getByRole('region', { name: 'Preview of the PDF' }).getByRole('group', { name: /^Page 1 of / })).toBeVisible();
  await page.waitForTimeout(800);
  await dialog.screenshot({ path: `${SHOTS}/export-pdf.png` });
});

// A picture of dragging several notes onto a folder, for its update notice (src/lib/updates.ts; the
// copy lives in src/assets/updates/drag-notes.png). Not part of the test suite (it only takes
// pictures); run it with a config that matches *.shots.ts. They go to e2e/screenshots/drag-notes/.

import { expect, test } from '@playwright/test';
import { seed } from './seed';

const SHOTS = 'e2e/screenshots/drag-notes';

test('dragging three notes onto a folder', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await seed(page, [{ name: 'Grace', streak: 4, lastNoteDaysAgo: 0, headStart: 0 }]);
  await page.addInitScript(() => {
    const db = JSON.parse(localStorage.getItem('rooted.v2')!);
    const subjects = ['Morning prayer', 'Sunday service', 'A prayer for my family', 'Praying for our youth'];
    db.entries.forEach((e: { subject: string }, i: number) => (e.subject = subjects[i] ?? e.subject));
    localStorage.setItem('rooted.v2', JSON.stringify(db));
  });
  await page.goto('/?hour=10');
  const notes = page.getByRole('region', { name: 'My notes' });
  for (const [name, color, icon] of [['Evangelism', 'Blue', 'Fish'], ['Prayer', 'Lavender', 'Dove']]) {
    await notes.getByRole('button', { name: 'New folder' }).click();
    const form = page.getByRole('form', { name: 'New folder' });
    await form.getByLabel('Folder name').fill(name);
    await form.getByRole('radio', { name: icon, exact: true }).check();
    await form.getByRole('radio', { name: color, exact: true }).check();
    await form.getByRole('button', { name: 'Make folder' }).click();
  }
  await notes.evaluate((el) => el.scrollIntoView({ block: 'start' }));
  await page.evaluate(() => window.scrollBy(0, -90));
  const title = (name: string) => notes.getByRole('heading', { name, exact: true });
  await title('Morning prayer').click();
  await title('A prayer for my family').click({ modifiers: ['Control'] });
  await title('Praying for our youth').click({ modifiers: ['Control'] });
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${SHOTS}/picked.png` });
  const a = (await title('Morning prayer').boundingBox())!;
  await page.mouse.move(a.x + 20, a.y + 10);
  await page.mouse.down();
  await page.mouse.move(a.x + 40, a.y + 10);
  const f = (await notes.getByRole('button', { name: /^Prayer folder/ }).boundingBox())!;
  await page.mouse.move(f.x + f.width - 18, f.y + f.height - 24, { steps: 8 });
  await expect(page.locator('.note-ghost.is-over .note-ghost-art')).toBeVisible();
  await page.waitForTimeout(300);
  // the part on screen: a picture of the whole panel would scroll it away from the pointer
  const n = (await notes.boundingBox())!;
  await page.screenshot({ path: `${SHOTS}/drag-notes.png`, clip: { x: n.x, y: n.y, width: n.width, height: 640 } });
  await page.keyboard.press('Escape');
  await page.mouse.up();
  // one note, on its way
  await page.keyboard.press('Escape');
  await page.mouse.move(a.x + 20, a.y + 10);
  await page.mouse.down();
  await page.mouse.move(a.x + 300, a.y - 20, { steps: 5 });
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${SHOTS}/one.png` });
  await page.mouse.up();
});

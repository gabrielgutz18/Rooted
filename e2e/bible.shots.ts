// Pictures for the Bible's update notice (src/lib/updates.ts; copies live in src/assets/updates/):
// where it is, picking a verse, and the verse in a note. Not part of the test suite (it only takes
// pictures); run it with a config that matches *.shots.ts. They go to e2e/screenshots/bible-notice/.

import { expect, test, type Locator } from '@playwright/test';
import { seed } from './seed';

const SHOTS = 'e2e/screenshots/bible-notice';
test.use({ deviceScaleFactor: 2, viewport: { width: 600, height: 720 } });

/** A red ring around what to press. */
const ring = (l: Locator, on = true) => l.evaluate((el, on) => Object.assign((el as HTMLElement).style, { outline: on ? '4px solid #e0281e' : '', outlineOffset: on ? '5px' : '', borderRadius: on ? '4px' : '' }), on);

test('the Bible in Today’s note', async ({ page }) => {
  await seed(page, [{ name: 'Grace', streak: 6, lastNoteDaysAgo: 1 }]);
  await page.goto('/?hour=10');
  const composer = page.locator('.composer');
  const button = composer.getByRole('button', { name: 'Bible' });
  await expect(button).toBeVisible();
  await page.waitForTimeout(1500); // the page's colours ease to the hour

  await ring(button);
  await composer.screenshot({ path: `${SHOTS}/bible-find.png` });
  await ring(button, false);

  await button.click();
  const bible = page.getByRole('dialog', { name: 'Bible' });
  await bible.getByRole('searchbox').fill('John 3:16');
  await bible.getByRole('searchbox').press('Enter');
  const add = bible.getByRole('button', { name: '+ Note' });
  await ring(add);
  await page.mouse.move(0, 0); // no verse lit up under the mouse
  await bible.screenshot({ path: `${SHOTS}/bible-pick.png` });

  await add.click();
  await page.keyboard.type('God loved me first, before I did anything good. Today I will thank Him, and tell my sister about this verse.');
  await composer.getByRole('textbox', { name: 'Subject' }).fill('God’s love for me');
  await composer.locator('textarea').evaluate((el) => Object.assign(el.style, { height: `${el.scrollHeight + 8}px` }));
  await composer.getByRole('heading').click();
  await composer.screenshot({ path: `${SHOTS}/bible-note.png` });
});

// Export notes as a PDF: tick the notes you want (one note from its own Export, or several from
// the list, found by search), the preview shows just those pages (oldest first, the full text,
// plain quotes, no emoji), the download is that PDF, and printing prints only those pages.

import { readFileSync } from 'node:fs';
import { expect, test, type Download, type Page } from '@playwright/test';
import { seed } from './seed';

const SHOTS = 'e2e/screenshots';

const notes = (page: Page) => page.getByRole('region', { name: 'My notes' });
const dialog = (page: Page) => page.getByRole('dialog', { name: 'Export notes' });
const picker = (page: Page) => dialog(page).getByRole('region', { name: 'Choose the notes' });
const pick = (page: Page, subject: string) => picker(page).getByRole('checkbox', { name: new RegExp(`^${subject} `) });
const preview = (page: Page) => dialog(page).getByRole('region', { name: 'Preview of the PDF' });
const sheets = (page: Page) => preview(page).getByRole('group', { name: /^Page \d+ of \d+$/ });
const sheet = (page: Page, n: number, total: number) => preview(page).getByRole('group', { name: `Page ${n} of ${total}` });
const foot = (page: Page) => dialog(page).locator('.export-foot');
const noteCard = (page: Page, subject: string) => page.locator('.note', { has: page.getByRole('heading', { name: subject, exact: true }) });

/** Downloads the PDF; gives its name and its pages. */
async function downloadPdf(page: Page) {
  const [download]: [Download, void] = await Promise.all([page.waitForEvent('download'), dialog(page).getByRole('button', { name: 'Download PDF' }).click()]);
  const pdf = readFileSync((await download.path())!).toString('latin1');
  expect(pdf.startsWith('%PDF-')).toBe(true);
  return { download, name: download.suggestedFilename(), pdf, pages: pdf.match(/\/Type \/Page\b/g)?.length ?? 0 };
}

// one long note (written yesterday evening, between the streak's), so all of them run to a second page
const PARAGRAPH =
  'We read Psalm 23 together and talked about what it means that the Lord is our shepherd. Each of us shared a time we felt led, even when we could not see the way ahead.';
const LONG = [
  '“Señor, salamat po” — we prayed it together 🙏 and it’s still with me…',
  '',
  ...Array.from({ length: 14 }, (_, i) => `${i + 1}. ${PARAGRAPH}`),
].join('\n');

function addLongNote(note: string) {
  if (sessionStorage.getItem('e2e.long')) return;
  sessionStorage.setItem('e2e.long', '1');
  const db = JSON.parse(localStorage.getItem('rooted.v2')!);
  const now = new Date();
  const at = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1, 18, 30).toISOString();
  db.entries.push({ id: 'e2e-long', user_id: 'e2e-user-0', subject: 'Salvation', note, points: 30, tags: ['Prayer', 'Church'], created_at: at });
  localStorage.setItem('rooted.v2', JSON.stringify(db));
}

test('export just the notes you pick: one from its own Export, several from the list', async ({ page }) => {
  page.on('pageerror', (err) => {
    throw err;
  });
  await seed(page, [{ name: 'Grace', streak: 3, lastNoteDaysAgo: 0, headStart: 2000 }]);
  await page.addInitScript(addLongNote, LONG);
  await page.goto('/?hour=10');
  await expect(page.getByText('Trial mode · this browser only')).toBeVisible();
  await expect(notes(page)).toContainText('5 notes');

  // from the top of My notes: nothing is ticked yet, so nothing to download
  const open = notes(page).getByRole('button', { name: 'Export PDF' });
  await open.click();
  await expect(dialog(page)).toContainText("Made on this device. Your notes aren't sent anywhere.");
  await expect(picker(page)).toContainText('0 of 5 chosen');
  await expect(picker(page).getByRole('checkbox')).toHaveCount(5);
  await expect(preview(page)).toHaveText('Tick the notes you want in the PDF.');
  await expect(dialog(page).getByRole('button', { name: 'Download PDF' })).toBeDisabled();
  await expect(dialog(page).getByRole('button', { name: 'Print' })).toBeDisabled();
  // above the side menu, where they overlap
  const onTop = await dialog(page).evaluate((el) => {
    const r = el.getBoundingClientRect();
    return el.contains(document.elementFromPoint(r.left + 12, r.top + r.height / 2));
  });
  expect(onTop).toBe(true);

  // tick one: only that note is in the pages
  await pick(page, 'Salvation').check();
  await expect(picker(page)).toContainText('1 of 5 chosen');
  await expect(sheet(page, 1, 1)).toContainText('Salvation');
  await expect(preview(page)).not.toContainText('Day 0');
  await expect(foot(page)).toContainText('1 note · 1 page');
  await page.keyboard.press('Escape');
  await expect(dialog(page)).toHaveCount(0);
  await expect(open).toBeFocused();

  // a note's own Export: the window opens with just that note ticked
  const exportOne = noteCard(page, 'Salvation').getByRole('button', { name: 'Export “Salvation” as a PDF' });
  await exportOne.click();
  await expect(pick(page, 'Salvation')).toBeChecked();
  await expect(picker(page)).toContainText('1 of 5 chosen');
  await expect(sheet(page, 1, 1)).toContainText('Salvation');
  await expect(sheet(page, 1, 1)).toContainText('My notes');
  await expect(sheet(page, 1, 1)).toContainText(/Grace · \w{3} \d+, \d{4} · 1 note/);
  // the PDF font's own letters: plain quotes and dashes, ñ kept, emoji left out
  await expect(sheet(page, 1, 1)).toContainText(`"Señor, salamat po" - we prayed it together and it's still with me...`);
  expect(await preview(page).textContent()).not.toContain('🙏');
  await expect(sheet(page, 1, 1)).toContainText('Prayer · Church');
  for (const other of ['Planted', 'Day 0', 'Day 1', 'Day 2']) await expect(preview(page)).not.toContainText(other);
  await dialog(page).screenshot({ path: `${SHOTS}/export-one.png` });
  const one = await downloadPdf(page);
  expect(one.name).toMatch(/^rooted-salvation-\d{4}-\d{2}-\d{2}\.pdf$/);
  expect(one.pdf).toContain('/Title (Salvation)');
  expect(one.pages).toBe(1);
  await one.download.saveAs(`${SHOTS}/export-one.pdf`); // to look at

  // Select all: every note, oldest first, over two pages
  await picker(page).getByRole('button', { name: 'Select all (5)' }).click();
  await expect(picker(page)).toContainText('5 of 5 chosen');
  await expect(sheets(page)).toHaveCount(2);
  await expect(foot(page)).toContainText('5 notes · 2 pages');
  const text = (await preview(page).textContent())!;
  const order = ['Planted', 'Day 2', 'Day 1', 'Salvation', 'Day 0'].map((s) => text.indexOf(s));
  expect(order.every((at, i) => at >= 0 && (i === 0 || at > order[i - 1]))).toBe(true);
  await expect(sheet(page, 2, 2)).toContainText('14. We read Psalm 23');
  await expect(sheet(page, 1, 2)).toContainText('1 / 2');
  await expect(sheet(page, 2, 2)).toContainText('2 / 2');
  await dialog(page).screenshot({ path: `${SHOTS}/export-all.png` });
  const all = await downloadPdf(page);
  expect(all.name).toMatch(/^rooted-my-notes-\d{4}-\d{2}-\d{2}\.pdf$/);
  expect(all.pages).toBe(2);
  await all.download.saveAs(`${SHOTS}/export.pdf`);

  // printing prints the pages and nothing else
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('.print-sheets svg')).toHaveCount(2);
  await expect(page.locator('.print-sheets svg').first()).toBeVisible();
  await expect(dialog(page)).toBeHidden();
  await expect(notes(page)).toBeHidden();
  await page.emulateMedia({ media: 'screen' });

  // search the list, Clear, then tick what it found
  await picker(page).getByRole('searchbox').fill('day');
  await expect(picker(page).getByRole('checkbox')).toHaveCount(3);
  await picker(page).getByRole('button', { name: 'Clear' }).click();
  await expect(picker(page)).toContainText('0 of 5 chosen');
  await picker(page).getByRole('button', { name: 'Select all (3)' }).click();
  await expect(picker(page)).toContainText('3 of 5 chosen');
  await expect(preview(page)).toContainText('Day 0');
  await expect(preview(page)).not.toContainText('Salvation');
  await page.keyboard.press('Escape');
  await expect(exportOne).toBeFocused();
  await expect(page.locator('.print-sheets')).toHaveCount(0);

  // a folder's name finds its notes, and each one says which folder it's in
  await notes(page).getByRole('button', { name: 'New folder' }).click();
  const form = page.getByRole('form', { name: 'New folder' });
  await form.getByLabel('Folder name').fill('Youth');
  await form.getByRole('radio', { name: 'Blue', exact: true }).check();
  await form.getByRole('button', { name: 'Make folder' }).click();
  await noteCard(page, 'Day 1').getByRole('button', { name: 'Move “Day 1” to a folder' }).click();
  await page.getByRole('group', { name: 'Move “Day 1” to a folder' }).getByRole('button', { name: 'Youth' }).click();
  await open.click();
  await picker(page).getByRole('searchbox').fill('youth');
  await expect(picker(page).getByRole('checkbox')).toHaveCount(1);
  await expect(pick(page, 'Day 1')).toHaveAccessibleName(/· Youth$/);

  // on a phone: the list above the pages, both in view, and the buttons too
  await picker(page).getByRole('searchbox').fill('');
  await pick(page, 'Salvation').check();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(pick(page, 'Salvation')).toBeInViewport();
  await expect(sheet(page, 1, 1)).toBeInViewport({ ratio: 0.2 });
  await expect(dialog(page).getByRole('button', { name: 'Download PDF' })).toBeInViewport();
  const fits = await sheet(page, 1, 1).evaluate((el) => el.getBoundingClientRect().right <= window.innerWidth);
  expect(fits).toBe(true);
  await dialog(page).screenshot({ path: `${SHOTS}/export-phone.png` });
});

// formatting written in a note (src/lib/rich.ts) shows in the pages: headings bigger, words in their styles
function addFormattedNote(note: string) {
  if (sessionStorage.getItem('e2e.formatted')) return;
  sessionStorage.setItem('e2e.formatted', '1');
  const db = JSON.parse(localStorage.getItem('rooted.v2')!);
  const now = new Date();
  const at = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1, 18, 30).toISOString();
  db.entries.push({ id: 'e2e-formatted', user_id: 'e2e-user-0', subject: 'Formatted', note, points: 30, tags: [], created_at: at });
  localStorage.setItem('rooted.v2', JSON.stringify(db));
}

test('formatted note in the PDF', async ({ page }) => {
  page.on('pageerror', (err) => {
    throw err;
  });
  await seed(page, [{ name: 'Grace', streak: 1, lastNoteDaysAgo: 0, headStart: 2000 }]);
  await page.addInitScript(addFormattedNote, '# Title\n**bold** and ==hi== and __slant__ and ++line++\n## Small');
  await page.goto('/?hour=10');
  await noteCard(page, 'Formatted').getByRole('button', { name: 'Export “Formatted” as a PDF' }).click();
  const page1 = sheet(page, 1, 1);
  await expect(page1).toContainText('Title');

  const text = (t: string) => page1.locator('text', { hasText: new RegExp(`^${t}$`) });
  await expect(text('Title')).toHaveAttribute('font-size', '15');
  await expect(text('Title')).toHaveAttribute('font-weight', '700');
  await expect(text('Small')).toHaveAttribute('font-size', '12.5');
  await expect(text('bold')).toHaveAttribute('font-weight', '700');
  await expect(text('slant')).toHaveAttribute('font-style', 'italic');
  // the inner locator is looked for inside each group, so it starts from the page
  const group = (t: string) => page1.locator('g', { has: page.locator('text', { hasText: new RegExp(`^${t}$`) }) });
  await expect(group('hi').locator('rect.pdf-highlight')).toHaveCount(1);
  await expect(group('line').locator('line')).toHaveCount(1);
  await expect(group('bold').locator('rect.pdf-highlight, line')).toHaveCount(0);
  const all = (await preview(page).textContent()) ?? '';
  expect(all).not.toContain('**');
  expect(all).not.toContain('==');
  expect(all).not.toContain('__');

  const { pdf } = await downloadPdf(page);
  expect(pdf).toContain('Helvetica-Oblique'); // the italic font is in the file
  expect(pdf).not.toContain('**');
});

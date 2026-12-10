// Formatted notes: heading sizes, bold, italic, underline and highlight, written in the note
// editor and shown wherever the note is. Notes are stored as text with small marks (src/lib/rich.ts).

import { existsSync, readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { seed } from './seed';

// a blocked word, from the admin's own list (as in moderation.spec.ts)
const WORDS = 'src/lib/blocked-words.local.json';
const blocked = existsSync(WORDS) ? (JSON.parse(readFileSync(WORDS, 'utf8')) as { words: string[] }).words[0] : '';

const composer = (page: Page) => page.locator('.composer');
const noteBox = (page: Page) => composer(page).getByRole('textbox', { name: 'Note', exact: true });
const subjectBox = (page: Page) => composer(page).getByRole('textbox', { name: 'Subject', exact: true });
const saved = (page: Page, subject: string) => page.locator('.note', { has: page.getByRole('heading', { name: subject, exact: true }) });

async function start(page: Page) {
  page.on('pageerror', (err) => {
    throw err;
  });
  await seed(page, [{ name: 'Grace', streak: 2, lastNoteDaysAgo: 1 }]);
  await page.goto('/');
  await expect(page.getByText('Trial mode · this browser only')).toBeVisible();
}

async function save(page: Page, subject: string) {
  await subjectBox(page).fill(subject);
  await page.getByRole('button', { name: 'Save note' }).click();
  await expect(saved(page, subject)).toBeVisible();
}

test('format a new note', async ({ page }) => {
  await start(page);
  const box = noteBox(page);

  // the points for the same words, unformatted
  await box.fill('Sunday\nGrace is enough and peace');
  const plainPoints = await page.locator('.analysis-points').textContent();
  await box.fill('');

  await box.click();
  await page.keyboard.type('Sunday');
  await composer(page).getByRole('combobox', { name: 'Text size' }).selectOption({ label: 'Heading' });
  await box.press('End');
  await page.keyboard.press('Enter');
  await page.keyboard.type('Grace is ');
  await page.keyboard.press('Control+b');
  await page.keyboard.type('enough');
  await page.keyboard.press('Control+b');
  await page.keyboard.type(' and ');
  await composer(page).getByRole('button', { name: 'Highlight' }).click();
  await page.keyboard.type('peace');
  await expect(composer(page).getByRole('button', { name: 'Highlight' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.analysis-points')).toHaveText(plainPoints!);
  await save(page, 'Formatted');

  const body = saved(page, 'Formatted').locator('.note-body');
  await expect(body.locator('h3')).toHaveText('Sunday');
  await expect(body.locator('strong')).toHaveText('enough');
  await expect(body.locator('mark')).toHaveText('peace');
  await page.screenshot({ path: 'e2e/screenshots/rich-notes/formatted-note.png', fullPage: true });
});

test('italic and underline and small heading', async ({ page }) => {
  await start(page);
  await noteBox(page).click();
  await composer(page).getByRole('combobox', { name: 'Text size' }).selectOption({ label: 'Small heading' });
  await page.keyboard.type('Verse');
  await page.keyboard.press('Enter');
  await page.keyboard.press('Control+i');
  await page.keyboard.type('slanted');
  await page.keyboard.press('Control+i');
  await page.keyboard.type(' then ');
  await composer(page).getByRole('button', { name: 'Underline' }).click();
  await page.keyboard.type('lined');
  await save(page, 'Styles');
  const body = saved(page, 'Styles').locator('.note-body');
  await expect(body.locator('h4')).toHaveText('Verse');
  await expect(body.locator('em')).toHaveText('slanted');
  await expect(body.locator('u')).toHaveText('lined');
});

test('typed asterisks stay asterisks', async ({ page }) => {
  await start(page);
  await noteBox(page).fill('2 * 3 = 6 and a == b and **not bold**');
  await save(page, 'Maths');
  const body = saved(page, 'Maths').locator('.note-body');
  await expect(body).toHaveText('2 * 3 = 6 and a == b and **not bold**');
  await expect(body.locator('strong')).toHaveCount(0);
});

test('paste keeps only supported styles', async ({ page }) => {
  await start(page);
  const box = noteBox(page);
  await box.click();
  await box.evaluate((el) => {
    const data = new DataTransfer();
    data.setData('text/html', '<ul><li><a href="https://example.com">link</a></li></ul><p><b>bold</b> <s>gone</s></p><img src="x">');
    data.setData('text/plain', 'link\nbold gone');
    el.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }));
  });
  await expect(box.locator('strong')).toHaveText('bold');
  await expect(box.locator('a, ul, li, s, img')).toHaveCount(0);
  await expect(box).toContainText('link');
});

test('formatted draft survives reload', async ({ page }) => {
  await start(page);
  await noteBox(page).click();
  await page.keyboard.type('Kept ');
  await page.keyboard.press('Control+b');
  await page.keyboard.type('safe');
  await page.reload();
  await expect(noteBox(page).locator('strong')).toHaveText('safe');
});

test('editor is bigger and grows', async ({ page }) => {
  await start(page);
  const box = noteBox(page);
  const first = (await box.boundingBox())!.height;
  expect(first).toBeGreaterThanOrEqual(260);
  await box.click();
  for (let i = 0; i < 40; i++) {
    await page.keyboard.insertText(`Line ${i} of a long prayer`);
    await page.keyboard.press('Enter');
  }
  const later = (await box.boundingBox())!.height;
  expect(later).toBeGreaterThan(first);
  const viewport = page.viewportSize()!.height;
  expect(later).toBeLessThanOrEqual(viewport * 0.6 + 2);
  expect(await box.evaluate((el) => el.scrollHeight > el.clientHeight)).toBe(true);
});

test('edit keeps formatting', async ({ page }) => {
  await start(page);
  await noteBox(page).click();
  await page.keyboard.press('Control+b');
  await page.keyboard.type('old words');
  await save(page, 'To edit');

  const note = saved(page, 'To edit');
  await note.getByRole('button', { name: 'Edit “To edit”' }).click();
  const form = page.getByRole('form', { name: 'Edit “To edit”' });
  const box = form.getByRole('textbox', { name: 'Note', exact: true });
  await expect(box).toBeFocused();
  await expect(box.locator('strong')).toHaveText('old words');
  await page.keyboard.press('End');
  await page.keyboard.press('Control+b');
  await page.keyboard.type(' and new');
  await form.getByRole('button', { name: 'Save changes' }).click();
  await expect(form).toBeHidden();
  await expect(note.locator('.note-body strong')).toHaveText('old words');
  await expect(note.locator('.note-body')).toHaveText('old words and new');
});

// ---------- points, bad words, the Bible and search read the words, not the marks ----------

test('formatting doesn\'t hide a bad word', async ({ page }) => {
  test.skip(!blocked || blocked.length < 3, `${WORDS} isn't on this computer`);
  await start(page);
  await noteBox(page).click();
  await page.keyboard.type('I said ');
  await page.keyboard.press('Control+b');
  await page.keyboard.type(blocked.slice(0, 2));
  await page.keyboard.press('Control+b');
  await page.keyboard.type(`${blocked.slice(2)} today`);
  await expect(composer(page).locator('.bad-word-warning')).toHaveCount(1);
  await subjectBox(page).fill('Church today');
  await page.getByRole('button', { name: 'Save note' }).click();
  await expect(composer(page).locator('.form-error')).toContainText('can’t be saved');
});

test('bolding a verse keeps its points', async ({ page }) => {
  await start(page);
  const reader = page.getByRole('dialog', { name: 'Bible' });
  await noteBox(page).fill('This morning');
  await composer(page).getByRole('button', { name: 'Bible' }).click();
  await reader.getByLabel('Book').selectOption({ label: 'John' });
  await reader.getByLabel('Chapter', { exact: true }).selectOption('3');
  await reader.locator('[data-verse="16"]').click();
  await reader.getByRole('button', { name: '+ Note' }).click();
  await expect(reader).toHaveCount(0);
  await expect(noteBox(page)).toBeFocused();
  const points = page.locator('.analysis-points');
  await expect(points).toHaveText('+9 growth');

  // select the verse's words and make them bold
  await noteBox(page)
    .locator('p', { hasText: 'For God so loved' })
    .evaluate((p) => {
      const range = document.createRange();
      range.selectNodeContents(p);
      const sel = getSelection()!;
      sel.removeAllRanges();
      sel.addRange(range);
    });
  await page.keyboard.press('Control+b');
  await expect(noteBox(page).locator('strong')).toContainText('For God so loved');
  await expect(points).toHaveText('+9 growth');
});

test('search finds formatted words', async ({ page }) => {
  await start(page);
  await noteBox(page).click();
  await page.keyboard.type('Thankful for ');
  await page.keyboard.press('Control+b');
  await page.keyboard.type('grat');
  await page.keyboard.press('Control+b');
  await page.keyboard.type('itude today');
  await save(page, 'Thanks');
  await page.getByRole('searchbox', { name: 'Search notes' }).fill('gratitude');
  await expect(saved(page, 'Thanks')).toBeVisible();
});

// ---------- shown in My notes and the pinned note ----------

test('script stays text', async ({ page }) => {
  await start(page);
  let dialogs = 0;
  page.on('dialog', (d) => {
    dialogs++;
    void d.dismiss();
  });
  const evil = '<img src=x onerror=alert(1)> **<b>bold</b>**';
  await noteBox(page).fill(evil);
  await save(page, 'Evil');
  const body = saved(page, 'Evil').locator('.note-body');
  await expect(body).toHaveText(evil);
  await expect(body.locator('img, b')).toHaveCount(0);
  expect(dialogs).toBe(0);
});

test('old note looks the same', async ({ page }) => {
  await start(page);
  // the seeded notes are plain text, written before formatting existed
  await expect(page.locator('.note .note-body').first()).toHaveText('Prayed and read the Bible.');
});

test('pinned note shows formatting', async ({ page }) => {
  await start(page);
  await noteBox(page).click();
  await page.keyboard.type('Read this, ');
  await page.keyboard.press('Control+b');
  await page.keyboard.type('friends');
  await save(page, 'For all');
  await saved(page, 'For all').getByRole('button', { name: 'Pin “For all” to your profile' }).click();
  await page.getByRole('group', { name: 'Pin “For all” to your profile' }).getByRole('button', { name: 'Yes, pin it' }).click();
  const card = page.getByRole('region', { name: /pinned note/ });
  await expect(card.locator('.pinned-body strong')).toHaveText('friends');
  await expect(card.locator('.pinned-body')).toHaveText('Read this, friends');
});

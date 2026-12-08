// The Bible in the note box (src/components/BibleReader.tsx, src/lib/bible.ts): find a verse, tap
// it, and + Note puts it in today's note. Verse text isn't your own words: it earns no growth
// beyond its reference, and the blocked-words and spam checks leave it alone.

import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { analyze } from '../src/lib/analyze';
import { BOOKS, confirmQuotes, MAX_VERSES, ownWords, parseRef, quote, tapVerse, type Version } from '../src/lib/bible';
import { checkNote } from '../src/lib/spam';
import { seed } from './seed';

const book = (v: Version, n: number) => JSON.parse(readFileSync(`public/bible/${v}/${n}.json`, 'utf8')) as string[][];
const fromDisk = async (v: Version, n: number) => book(v, n);

test.describe('the text', () => {
  test('both versions hold all 66 books, with the same verses', () => {
    expect(BOOKS).toHaveLength(66);
    let verses = 0;
    BOOKS.forEach((b, i) => {
      const kjv = book('kjv', i + 1);
      expect(kjv.length, b.en).toBe(b.chapters);
      expect(book('adb', i + 1).map((c) => c.length), b.en).toEqual(kjv.map((c) => c.length));
      verses += kjv.flat().length;
    });
    expect(verses).toBe(31102);
  });
});

test.describe('finding a verse', () => {
  const finds: [string, object | null][] = [
    ['John 3:16', { book: 43, chapter: 3, verse: 16 }],
    ['juan 3:16', { book: 43, chapter: 3, verse: 16 }],
    ['1 Cor 13', { book: 46, chapter: 13 }],
    ['1cor 13:4-7', { book: 46, chapter: 13, verse: 4, end: 7 }],
    ['Awit 23', { book: 19, chapter: 23 }],
    ['Mga Awit 23:1', { book: 19, chapter: 23, verse: 1 }],
    ['ps 23', { book: 19, chapter: 23 }],
    ['Mga Taga-Roma 8:28', { book: 45, chapter: 8, verse: 28 }],
    ['Phil 4 13', { book: 50, chapter: 4, verse: 13 }],
    ['Song of Solomon 2', { book: 22, chapter: 2 }],
    ['Jude', { book: 65, chapter: 1 }],
    ['John 99', null],
    ['hello', null],
    ['', null],
  ];
  for (const [text, want] of finds) test(`"${text}"`, () => expect(parseRef(text)).toEqual(want));

  test('every book is found by its full name, in both languages', () => {
    BOOKS.forEach((b, i) => {
      for (const name of [b.en, b.tl]) expect(parseRef(`${name} 1:1`), name).toEqual({ book: i + 1, chapter: 1, verse: 1 });
    });
  });
});

test.describe('tapping verses', () => {
  test('one, the next ones, and off again', () => {
    expect(tapVerse(null, 5)).toEqual([5, 5]);
    expect(tapVerse([5, 5], 6)).toEqual([5, 6]);
    expect(tapVerse([5, 6], 4)).toEqual([4, 6]);
    expect(tapVerse([4, 6], 6)).toEqual([4, 5]);
    expect(tapVerse([4, 6], 4)).toEqual([5, 6]);
    expect(tapVerse([5, 5], 5)).toBeNull();
  });
  test('one further away starts over', () => expect(tapVerse([4, 6], 12)).toEqual([12, 12]));
  test('stops at the most a note takes at once', () => expect(tapVerse([1, MAX_VERSES], MAX_VERSES + 1)).toEqual([1, MAX_VERSES]));
});

test.describe('a verse in a note is not your own words', () => {
  test('its text goes, its reference stays', async () => {
    const q = quote('kjv', 43, 3, [16, 17], book('kjv', 43));
    expect(q).toMatch(/^John 3:16-17 \(KJV\)\n“16 For God so loved [^]*\n17 For God sent not [^]*”$/);
    const note = `Before\n\n${q}\n\nAfter`;
    await confirmQuotes(note, fromDisk);
    expect(ownWords(note)).toBe('Before\n\nJohn 3:16-17\n\nAfter');
  });

  test('changed words are yours: nothing hides inside a made-up verse', async () => {
    const q = quote('adb', 43, 3, [16, 16], book('adb', 43)).replace('Dios', 'Dios asdfgh');
    await confirmQuotes(q, fromDisk);
    expect(ownWords(q)).toBe(q);
  });

  test('a verse that does not exist is no trouble', async () => {
    const odd = 'John 3:99 (KJV)\n“Nothing here”';
    await confirmQuotes(odd, fromDisk);
    expect(ownWords(odd)).toBe(odd);
  });

  test('any book: the reference still earns its Scripture points and passes the spam check', async () => {
    for (let n = 1; n <= 66; n++)
      for (const v of ['kjv', 'adb'] as const) {
        const q = quote(v, n, 1, [1, 2], book(v, n));
        await confirmQuotes(q, fromDisk);
        const own = ownWords(q);
        expect(analyze('', own).parts.map((p) => p.kind), own).toContain('scripture');
        expect(checkNote('', own), own).toBeNull();
      }
  });
});

const noteBox = (page: Page) => page.locator('.composer').getByRole('textbox', { name: 'Note', exact: true });
const reader = (page: Page) => page.getByRole('dialog', { name: 'Bible' });
const verse = (page: Page, n: number) => reader(page).locator(`[data-verse="${n}"]`);

async function open(page: Page) {
  page.on('pageerror', (err) => {
    throw err;
  });
  await seed(page, [{ name: 'Grace', streak: 2, lastNoteDaysAgo: 1 }]);
  await page.goto('/');
  await page.locator('.composer').getByRole('button', { name: 'Bible' }).click();
  await expect(reader(page)).toBeVisible();
}
async function go(page: Page, ref: string) {
  await reader(page).getByRole('searchbox').fill(ref);
  await reader(page).getByRole('searchbox').press('Enter');
}

test.describe('the reader', () => {
  test('tap verses, + Note, and keep writing under them', async ({ page }) => {
    await seed(page, [{ name: 'Grace', streak: 2, lastNoteDaysAgo: 1 }]);
    await page.goto('/');
    await noteBox(page).fill('This morning');
    await page.locator('.composer').getByRole('button', { name: 'Bible' }).click();
    await expect(reader(page).getByRole('button', { name: '+ Note' })).toHaveCount(0);

    await reader(page).getByLabel('Book').selectOption({ label: 'John' });
    await reader(page).getByLabel('Chapter', { exact: true }).selectOption('3');
    await verse(page, 16).click();
    await verse(page, 17).click();
    await expect(reader(page).locator('.bible-foot')).toContainText('John 3:16-17');
    await reader(page).getByRole('button', { name: '+ Note' }).click();

    await expect(reader(page)).toHaveCount(0);
    await expect(noteBox(page)).toBeFocused();
    await page.keyboard.type('He loves me.');
    await expect(noteBox(page)).toHaveValue(/^This morning\n\nJohn 3:16-17 \(KJV\)\n“16 For God so loved [^]*”\n\nHe loves me\.$/);
    // showing up 5 + one reference 4: nothing for God's, Christ's or the verse's other words
    await expect(page.locator('.analysis-points')).toHaveText('+9 growth');

    // the same after a refresh, when the app has to check the verse again
    await page.reload();
    await expect(page.locator('.analysis-points')).toHaveText('+9 growth');
    await page.getByRole('button', { name: 'Save note' }).click();
    await expect(page.locator('.note').first()).toContainText('For God so loved the world');
    await expect(page.locator('.note').first()).not.toContainText('Reflection');
  });

  test('a blocked word in a verse is fine, saving and editing; typed by hand it is still refused', async ({ page }) => {
    await seed(page, [{ name: 'Grace', streak: 2, lastNoteDaysAgo: 1 }]);
    await page.goto('/');
    await page.getByRole('button', { name: 'More' }).click();
    await page.getByRole('button', { name: 'Admin · reports' }).click();
    await page.getByRole('tab', { name: 'Blocked words' }).click();
    await page.getByLabel('Blocked words').fill('begotten');
    await page.getByRole('button', { name: 'Add' }).click();
    await expect(page.locator('.mod-word-list')).toContainText('begotten');
    await page.reload();

    await page.locator('.composer').getByRole('button', { name: 'Bible' }).click();
    await go(page, 'John 3:16');
    await reader(page).getByRole('button', { name: '+ Note' }).click();
    await page.keyboard.type('Amen');
    await expect(page.locator('.bad-word-warning')).toHaveCount(0);
    await page.getByRole('button', { name: 'Save note' }).click();
    const saved = page.locator('.note').first();
    await expect(saved).toContainText('only begotten Son');

    await page.reload(); // so editing has to look the verse up again
    await saved.getByRole('button', { name: /^Edit/ }).click();
    const box = page.locator('.note-edit').getByRole('textbox', { name: 'Note', exact: true });
    await box.press('End');
    await box.pressSequentially(', thank You');
    await page.getByRole('button', { name: 'Save changes' }).click();
    await expect(saved).toContainText('Amen, thank You');

    await noteBox(page).fill('his only begotten Son');
    await expect(page.locator('.bad-word-warning')).toContainText('begotten');
  });

  test('its button has a picture of a Bible and the word', async ({ page }) => {
    await seed(page, [{ name: 'Grace', streak: 2, lastNoteDaysAgo: 1 }]);
    await page.goto('/');
    const button = page.locator('.composer').getByRole('button', { name: 'Bible' });
    await expect(button.locator('svg')).toBeVisible();
    await expect(button).toHaveText('Bible');
  });

  test('type a reference, then read the same verse in Tagalog', async ({ page }) => {
    await open(page);
    await go(page, 'Juan 3:16');
    await expect(verse(page, 16)).toHaveAttribute('aria-pressed', 'true');
    await expect(verse(page, 16)).toBeInViewport();
    await expect(verse(page, 16)).toContainText('For God so loved');
    await reader(page).getByRole('button', { name: 'Tagalog' }).click();
    await expect(verse(page, 16)).toContainText('ang pagsinta ng Dios');
    await expect(verse(page, 16)).toHaveAttribute('aria-pressed', 'true');
    await expect(reader(page).locator('.bible-foot')).toContainText('Juan 3:16');
  });

  test('says when a reference is not found', async ({ page }) => {
    await open(page);
    await go(page, 'Hezekiah 3:16');
    await expect(reader(page).getByRole('alert')).toContainText('John 3:16');
  });

  test('next chapter goes on into the next book, and it reopens where you were', async ({ page }) => {
    await open(page);
    await go(page, 'Malachi 4');
    await reader(page).getByRole('button', { name: 'Next chapter' }).click();
    await expect(verse(page, 1)).toContainText('The book of the generation of Jesus Christ');
    await page.keyboard.press('Escape');
    await expect(reader(page)).toHaveCount(0);
    await page.reload();
    await page.locator('.composer').getByRole('button', { name: 'Bible' }).click();
    await expect(verse(page, 1)).toContainText('The book of the generation of Jesus Christ');
  });

  test('no connection: says so, and Try again works', async ({ page }) => {
    await page.route('**/bible/**', (r) => r.abort());
    await open(page);
    await expect(reader(page).getByRole('alert')).toBeVisible();
    await page.unroute('**/bible/**');
    await reader(page).getByRole('button', { name: 'Try again' }).click();
    await expect(verse(page, 1)).toBeVisible();
  });

  test('fits a phone', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 640 });
    await open(page);
    await go(page, '1 Thessalonians 5:16-18');
    await expect(reader(page).getByRole('button', { name: '+ Note' })).toBeInViewport({ ratio: 1 });
    expect((await reader(page).boundingBox())!.width).toBeGreaterThan(350); // the whole screen
    expect(await reader(page).evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
  });
});

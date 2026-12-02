// The bad-word filter (src/lib/profanity.ts): every blocked word is caught, also when it's
// written around the filter, and everyday English and Tagalog is left alone. No browser needed.
//
// The words aren't in the repository: they come from src/lib/blocked-words.local.json (kept on
// the admin's computer only, like the database's list). Without that file these tests skip.

import { existsSync, readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { findBadWords, setBlockedWords } from '../src/lib/profanity';

const FILE = 'src/lib/blocked-words.local.json';
const list = existsSync(FILE) ? (JSON.parse(readFileSync(FILE, 'utf8')) as { words: string[]; anywhere: string[] }) : null;
const all = list ? [...list.words, ...list.anywhere] : [];

test.skip(!list, `${FILE} isn't on this computer`);
test.beforeAll(() => {
  if (list) setBlockedWords([...list.words.map((word) => ({ word, anywhere: false })), ...list.anywhere.map((word) => ({ word, anywhere: true }))]);
});

const LOOK_ALIKE: Record<string, string> = { o: '0', a: '@', i: '1', e: '3', s: '$' };

/** The ways people write around a filter, for one word. */
function writtenAround(w: string): string[] {
  const ways = [
    w.toUpperCase(),
    `${w}!`,
    `“${w}”`,
    w.replace(/[oaies]/, (c) => LOOK_ALIKE[c]), // a look-alike number or symbol
    w.split('').join(' '), // letters split up
    w.split('').join('.'),
    w.split('').join('-'),
  ];
  if (w.length >= 4) ways.push(`${w[0]}*${w.slice(2)}`); // starred out
  if (!/(.)\1/.test(w)) ways.push(w + w.slice(-1).repeat(3)); // the last letter held down
  ways.push(`${w}s`, `Ikaw ay ${w} talaga`, `I said ${w} today`);
  return ways;
}

const FINE = [
  'Nagsimba ako ngayon at nagdasal', 'boboto ako bukas', 'gagawin ko ang tama', 'titingnan ko',
  'nakatitig siya sa langit', 'titiisin ko ito', 'tanging ikaw Panginoon', 'tinangay ng hangin',
  'puting damit', 'kumain ng puto', 'pakpak ng ibon', 'Tanggap ko', 'tangan ko ang Biblia', 'mag-aral ng Bibliya',
  'Salamat sa Diyos', 'magna cum laude', 'BS Nursing student', 'Balaam and his donkey', 'the breastplate of righteousness',
  'heaven and hell', 'Shiitake mushrooms', 'I passed my class', 'he was sniggering', 'Niger', 'Scunthorpe',
  'assess the situation', 'a sheet of paper', 'Mr. Bonner', 'I prayed for an hour and read Psalm 23',
];

test('blocks every word on the list', () => {
  for (const w of all) expect(findBadWords(w), w).not.toEqual([]);
});

test('sees through the ways people write around a filter', () => {
  for (const w of all) for (const text of writtenAround(w)) expect(findBadWords(text), text).not.toEqual([]);
});

test('leaves everyday words alone', () => {
  for (const text of FINE) expect(findBadWords(text), text).toEqual([]);
});

test('gives the words as they were typed, each once', () => {
  const w = list!.words[0];
  expect(findBadWords(`${w}! ${w} ${w.toUpperCase()}`)).toEqual([w]);
  expect(findBadWords('Salamat sa Diyos')).toEqual([]);
});

test('blocks nothing before the list is loaded', () => {
  setBlockedWords([]);
  expect(findBadWords(all[0])).toEqual([]);
  setBlockedWords([...list!.words.map((word) => ({ word, anywhere: false })), ...list!.anywhere.map((word) => ({ word, anywhere: true }))]);
});

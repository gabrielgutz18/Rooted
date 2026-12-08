// The Bible in the note box (src/components/BibleReader.tsx): the King James Version and Ang
// Dating Biblia (1905), both public domain, with exactly the same verse numbers. Each book is its
// own small file, public/bible/<version>/<1-66>.json: a list of chapters, each a list of verses.
//
// A verse added to a note is plain text in it: its reference, then the words in quotes. Those
// aren't the writer's own words, so the growth points, the blocked words and the spam check read
// the note without them (ownWords), with only the reference left. That counts only for text that
// is really the Bible's, letter for letter (confirmQuotes), so nothing can hide in a made-up verse.

import { useEffect, useState } from 'react';

export type Version = 'kjv' | 'adb';
/** A book's text: its chapters, each a list of verses. */
export type BookText = string[][];
/** The first and last verse picked. */
export type Range = [number, number];
export interface Place {
  book: number; // 1-66
  chapter: number;
}
export interface Ref extends Place {
  verse?: number;
  end?: number;
}

/** The most verses added to a note at once. */
export const MAX_VERSES = 10;

// The names must be ones the analyzer finds (BOOKS in src/lib/analyze.ts), so a reference earns its points.
export const BOOKS = `Genesis|Genesis|50
Exodus|Exodo|40
Leviticus|Levitico|27
Numbers|Mga Bilang|36
Deuteronomy|Deuteronomio|34
Joshua|Josue|24
Judges|Mga Hukom|21
Ruth|Ruth|4
1 Samuel|1 Samuel|31
2 Samuel|2 Samuel|24
1 Kings|1 Mga Hari|22
2 Kings|2 Mga Hari|25
1 Chronicles|1 Mga Cronica|29
2 Chronicles|2 Mga Cronica|36
Ezra|Ezra|10
Nehemiah|Nehemias|13
Esther|Ester|10
Job|Job|42
Psalms|Mga Awit|150
Proverbs|Mga Kawikaan|31
Ecclesiastes|Eclesiastes|12
Song of Solomon|Awit ni Solomon|8
Isaiah|Isaias|66
Jeremiah|Jeremias|52
Lamentations|Mga Panaghoy|5
Ezekiel|Ezekiel|48
Daniel|Daniel|12
Hosea|Oseas|14
Joel|Joel|3
Amos|Amos|9
Obadiah|Obadias|1
Jonah|Jonas|4
Micah|Mikas|7
Nahum|Nahum|3
Habakkuk|Habacuc|3
Zephaniah|Sofonias|3
Haggai|Hageo|2
Zechariah|Zacarias|14
Malachi|Malakias|4
Matthew|Mateo|28
Mark|Marcos|16
Luke|Lucas|24
John|Juan|21
Acts|Mga Gawa|28
Romans|Mga Taga-Roma|16
1 Corinthians|1 Mga Taga-Corinto|16
2 Corinthians|2 Mga Taga-Corinto|13
Galatians|Mga Taga-Galacia|6
Ephesians|Mga Taga-Efeso|6
Philippians|Mga Taga-Filipos|4
Colossians|Mga Taga-Colosas|4
1 Thessalonians|1 Mga Taga-Tesalonica|5
2 Thessalonians|2 Mga Taga-Tesalonica|3
1 Timothy|1 Timoteo|6
2 Timothy|2 Timoteo|4
Titus|Tito|3
Philemon|Filemon|1
Hebrews|Mga Hebreo|13
James|Santiago|5
1 Peter|1 Pedro|5
2 Peter|2 Pedro|3
1 John|1 Juan|5
2 John|2 Juan|1
3 John|3 Juan|1
Jude|Judas|1
Revelation|Pahayag|22`
  .split('\n')
  .map((line) => {
    const [en, tl, chapters] = line.split('|');
    return { en, tl, chapters: Number(chapters) };
  });

export const bookName = (v: Version, book: number) => BOOKS[book - 1][v === 'kjv' ? 'en' : 'tl'];

// ---------- finding a verse ----------

// other names and short forms that aren't simply the start of a name
const ALSO: Record<string, string> = {
  jn: 'john', mt: 'matthew', mk: 'mark', lk: 'luke', jas: 'james', phm: 'philemon', dt: 'deuteronomy',
  songofsongs: 'songofsolomon', mangangaral: 'ecclesiastes', zefanias: 'sofonias', hagai: 'hageo', malachias: 'malakias',
  romano: 'romans', apocalipsis: 'revelation',
};
/** "1 Mga Taga-Corinto" → "1corinto" */
const key = (name: string) => name.toLowerCase().replace(/\b(?:mga|ang|taga)\b|[^a-z1-3]/g, '');
const KEYS = BOOKS.map((b) => [key(b.en), key(b.tl)]);

/** "John 3:16", "juan 3:16-18", "1 cor 13", "awit 23": where it is, or null. */
export function parseRef(text: string): Ref | null {
  const m = /^((?:[1-3]\s*)?[a-z][a-z\s-]*?)\.?\s*(?:(\d{1,3})(?:\s*[:.\s]\s*(\d{1,3})(?:\s*[-–]\s*(\d{1,3}))?)?)?$/.exec(text.trim().toLowerCase());
  if (!m) return null;
  const typed = key(m[1]);
  const name = typed.replace(/[a-z]+/, (w) => ALSO[w] ?? w);
  if (name.replace(/\d/, '').length < 2) return null;
  const at = KEYS.findIndex((k) => k.includes(name));
  const book = (at >= 0 ? at : KEYS.findIndex((k) => k.some((n) => n.startsWith(name)))) + 1;
  if (!book) return null;
  const [chapter, verse, end] = [m[2] ? Number(m[2]) : 1, m[3] ? Number(m[3]) : undefined, m[4] ? Number(m[4]) : undefined];
  const { chapters } = BOOKS[book - 1];
  if (chapters === 1 && chapter > 1 && !verse) return { book, chapter: 1, verse: chapter }; // "Jude 5"
  if (chapter < 1 || chapter > chapters) return null;
  return { book, chapter, verse, end };
}

/** Tapping verse `n`: picks it, adds it when it's next to the ones picked, or lets it go. */
export function tapVerse(sel: Range | null, n: number): Range | null {
  if (!sel) return [n, n];
  const [a, b] = sel;
  if (n >= a && n <= b) {
    if (a === b) return null;
    return n === a ? [a + 1, b] : n === b ? [a, b - 1] : [n, n];
  }
  if (n !== a - 1 && n !== b + 1) return [n, n];
  return b - a + 1 >= MAX_VERSES ? sel : [Math.min(a, n), Math.max(b, n)];
}

// ---------- the text ----------

const loaded = new Map<string, Promise<BookText>>();
const fileOf = (v: Version, book: number) => `/bible/${v}/${book}.json`;

export function loadBook(v: Version, book: number): Promise<BookText> {
  const file = fileOf(v, book);
  let text = loaded.get(file);
  if (!text) {
    text = fetch(file).then((res) => {
      if (!res.ok) throw new Error(`${file}: ${res.status}`);
      return res.json() as Promise<BookText>;
    });
    loaded.set(file, text);
    text.catch(() => loaded.delete(file)); // so it can be tried again
  }
  return text;
}

const kept = new Set<Version>();
/**
 * Fetches the rest of a version (about 1.3 MB) quietly, so the service worker (public/sw.js) has
 * all of it for offline. Not on the dev server (no service worker), nor when the phone is saving data.
 */
export async function keepOffline(v: Version) {
  const saving = (navigator as { connection?: { saveData?: boolean } }).connection?.saveData;
  if (kept.has(v) || saving || !navigator.serviceWorker?.controller) return;
  kept.add(v);
  try {
    for (let n = 1; n <= BOOKS.length; n++) await (await fetch(fileOf(v, n))).arrayBuffer();
  } catch {
    kept.delete(v); // the connection dropped: the next time the Bible is opened
  }
}

// ---------- verses in a note ----------

export const refText = (v: Version, book: number, chapter: number, [a, b]: Range) => `${bookName(v, book)} ${chapter}:${a}${b > a ? `-${b}` : ''}`;

/** What + Note adds: the reference, then the words. */
export function quote(v: Version, book: number, chapter: number, [a, b]: Range, text: BookText): string {
  const verses = text[chapter - 1].slice(a - 1, b);
  const words = a === b ? verses[0] : verses.map((w, i) => `${a + i} ${w}`).join('\n');
  return `${refText(v, book, chapter, [a, b])} (${v.toUpperCase()})\n“${words}”`;
}

const HEADS = /^(([^\n]+) (\d{1,3}):(\d{1,3})(?:-(\d{1,3}))?) \((KJV|ADB)\)(?=\n“)/gm;
/** First lines of verses in notes → the whole quote, as the Bible has it. */
const real = new Map<string, string>();

/** Looks up the verses quoted in a note. True when it found one ownWords didn't know yet. */
export async function confirmQuotes(note: string, load = loadBook): Promise<boolean> {
  let found = false;
  for (const [head, , name, chapter, from, to, version] of note.matchAll(HEADS)) {
    if (real.has(head)) continue;
    const v = version.toLowerCase() as Version;
    const book = BOOKS.findIndex((_, i) => bookName(v, i + 1) === name) + 1;
    if (!book) continue;
    try {
      const text = await load(v, book);
      const [c, a, b] = [Number(chapter), Number(from), Number(to ?? from)];
      if (a < 1 || b < a || b > (text[c - 1]?.length ?? 0)) continue;
      real.set(head, quote(v, book, c, [a, b], text));
      found = true;
    } catch {
      /* no connection: the verse reads as typed words for now */
    }
  }
  return found;
}

/** The note without the Bible's words: each verse quoted exactly is only its reference. */
export function ownWords(note: string): string {
  let out = '';
  let at = 0;
  for (const m of note.matchAll(HEADS)) {
    const q = real.get(m[0]);
    if (m.index < at || !q || !note.startsWith(q, m.index)) continue;
    out += note.slice(at, m.index) + m[1];
    at = m.index + q.length;
  }
  return out + note.slice(at);
}

/** ownWords while a note is being written. */
export function useOwnWords(note: string): string {
  const [, again] = useState(0);
  useEffect(() => {
    let live = true;
    void confirmQuotes(note).then((found) => found && live && again((n) => n + 1));
    return () => {
      live = false;
    };
  }, [note]);
  return ownWords(note);
}

/** ownWords for saving: looks the verses up first, but never holds a note up on a bad connection. */
export async function ownWordsNow(note: string): Promise<string> {
  await Promise.race([confirmQuotes(note), new Promise((done) => setTimeout(done, 3000))]);
  return ownWords(note);
}

// ---------- where you were reading ----------

const KEY = 'rooted.bible.v1';

export function lastPlace(): Place {
  try {
    const p = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Place | null;
    if (p && p.chapter >= 1 && p.chapter <= (BOOKS[p.book - 1]?.chapters ?? 0)) return { book: p.book, chapter: p.chapter };
  } catch {
    /* blocked or unreadable: start at John */
  }
  return { book: 43, chapter: 1 };
}

export function keepPlace(p: Place) {
  try {
    localStorage.setItem(KEY, JSON.stringify(p));
  } catch {
    /* storage full or blocked */
  }
}

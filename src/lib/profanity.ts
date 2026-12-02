// Keeps cursing, slurs and sexual words out of the diary (English and Tagalog), before
// anything is saved. Diary.tsx warns as soon as one is typed and refuses to save it; trying
// anyway sends the admin a report (src/lib/backend.ts reportWords), who can ban the account.
//
// The words themselves aren't in the code (the repository is public): they live in the
// database's blocked_words table (supabase/migrations/20261202000000_moderation.sql), the admin
// adds and removes them in Admin · reports, and the app loads them (src/lib/blocked-words.ts).
// Trial mode and the tests read src/lib/blocked-words.local.json, kept on this computer only.
//
// People write around filters, so each word is also checked:
//  - with look-alike numbers and symbols read as letters (0 as o, @ as a, $ as s, ! as i)
//  - with letters held down (three or more of one letter)
//  - with letters split up: spaces, dots or dashes between the letters, or one word in two
//  - with letters starred out
//  - with Tagalog's -ng and English endings (-s, -es, -ing, -ed, -er)
// Plain and medical words, Bible words, and words with an everyday meaning (in English or
// Tagalog) belong off the list, so honest notes and verses aren't refused. Before adding a
// word, check the everyday words in e2e/profanity.spec.ts still pass.

/** One blocked word. anywhere: blocked even inside a longer word (only for words no normal word holds). */
export interface BlockedWord {
  word: string;
  anywhere: boolean;
}

const LEET: Record<string, string> = { '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't', '@': 'a', $: 's', '!': 'i', '|': 'i', '€': 'e' };

/** Lowercase, accents and hidden characters gone, look-alikes read as letters. */
function plain(s: string): string {
  return s
    .normalize('NFKD')
    .replace(/[̀-ͯ​-‍⁠﻿]/g, '')
    .toLowerCase()
    .replace(/[013457@$!|€]/g, (c) => LEET[c]);
}

/** Every blocked word, whole-word ones and "anywhere" ones alike. */
let WORD_SET = new Set<string>();
/** The "anywhere" ones. */
let STEMS: string[] = [];

/** The list to check against. */
export function setBlockedWords(list: BlockedWord[]) {
  const clean = (w: string) => plain(w).replace(/[^a-z]/g, '');
  STEMS = [...new Set(list.filter((b) => b.anywhere).map((b) => clean(b.word)).filter((w) => w.length >= 3))];
  WORD_SET = new Set([...list.filter((b) => !b.anywhere).map((b) => clean(b.word)).filter((w) => w.length >= 2), ...STEMS]);
}

export const hasBlockedWords = () => WORD_SET.size > 0;

/**
 * Letters held down: three or more of a letter read as two, and as one. Only three or more
 * counts, so everyday doubled letters ("sheet", "Bonner") are never squeezed into a blocked word.
 */
const held = (w: string) => (/(.)\1{2,}/.test(w) ? [w, w.replace(/(.)\1{2,}/g, '$1$1'), w.replace(/(.)\1+/g, '$1')] : [w]);

/**
 * Tagalog's -ng, and English endings. Not a lone -g, -in or -y: with those, "titig" (stare),
 * "titiin" (endure) and "tangay" (carried off) would be read as blocked words.
 */
const ENDINGS = ['ng', 's', 'es', 'ing', 'ed', 'er', 'ers'];
const stems = (w: string) => [w, ...ENDINGS.filter((e) => w.length > e.length + 2 && w.endsWith(e)).map((e) => w.slice(0, -e.length))];

/** Starred-out letters: * stands for any one letter. */
function starred(w: string): boolean {
  if (!w.includes('*') || w.replace(/\*/g, '').length < 2) return false;
  const re = new RegExp(`^${w.replace(/\*/g, '[a-z]')}$`);
  for (const b of WORD_SET) if (b.length >= 3 && re.test(b)) return true;
  return false;
}

function blocked(w: string): boolean {
  if (w.length < 2) return false;
  if (starred(w)) return true;
  for (const h of held(w)) {
    if (STEMS.some((s) => h.includes(s))) return true;
    for (const s of stems(h)) for (const x of held(s)) if (WORD_SET.has(x)) return true;
  }
  return false;
}

/**
 * The blocked words in `text`, as they were typed (each once, in order). Empty: nothing to block.
 */
export function findBadWords(text: string): string[] {
  if (!text || !WORD_SET.size) return [];
  // Each word as typed, and its letters only ("*" kept for starring out). Dots and dashes split
  // words too, so a word spelled out with dots is single letters, joined again below.
  const words = text
    .split(/[\s.,;:?"'“”‘’()[\]{}<>/\\_~^=+\-–—]+/)
    .map((r) => r.replace(/^[^\p{L}\p{N}*@$]+|[^\p{L}\p{N}*@$]+$/gu, '')) // "word!" is "word"
    .filter(Boolean)
    .map((typed) => ({ typed, w: plain(typed).replace(/[^a-z*]/g, '') }));
  const found: string[] = [];
  const add = (s: string) => {
    if (s && !found.some((f) => f.toLowerCase() === s.toLowerCase())) found.push(s);
  };

  for (const x of words) if (blocked(x.w)) add(x.typed);

  // Split up: three or more single letters in a row, or two or three words run together.
  let joinedAt = -1;
  for (let i = 0; i < words.length; i++) {
    let j = i;
    while (j < words.length && words[j].w.length === 1) j++;
    if (j - i >= 3) {
      if (blocked(words.slice(i, j).map((x) => x.w).join(''))) add(words.slice(i, j).map((x) => x.typed).join(' '));
      i = j - 1;
      continue;
    }
    for (const n of [2, 3]) {
      if (i + n > words.length || (n === 3 && joinedAt === i)) break; // caught as two: not again as three
      const part = words.slice(i, i + n);
      if (part.some((x) => blocked(x.w))) continue; // already caught on its own
      const joined = part.map((x) => x.w).join('');
      if (STEMS.some((s) => s.length >= 6 && held(joined).some((h) => h.includes(s)))) {
        add(part.map((x) => x.typed).join(' '));
        joinedAt = i;
      }
    }
  }
  return found;
}

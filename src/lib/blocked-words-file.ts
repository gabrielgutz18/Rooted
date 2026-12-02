// The blocked words for trial mode, from src/lib/blocked-words.local.json: a file kept on this
// computer only (it's in .gitignore, so the words never reach the public repository).
// Without the file, trial mode blocks nothing. The real list lives in the database.

import type { BlockedWord } from './profanity';

type File = { words?: string[]; anywhere?: string[] };
const found = Object.values(import.meta.glob<File>('./blocked-words.local.json', { eager: true, import: 'default' }))[0];

export const FILE_WORDS: BlockedWord[] = [
  ...(found?.words ?? []).map((word) => ({ word, anywhere: false })),
  ...(found?.anywhere ?? []).map((word) => ({ word, anywhere: true })),
];

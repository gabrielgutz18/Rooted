// What the browser holds when a test starts (Playwright's `storageState`).
//
// The app opens the newest update notice by itself, once per browser (src/App.tsx), and it
// would cover the page in every test that signs in, and so would the Christmas special's teaser
// (src/lib/christmas.ts), and the letter from the developer (src/lib/letter.ts). So tests start
// with them already read, as after anyone's first visit; e2e/updates.spec.ts, e2e/christmas.spec.ts
// and e2e/letter.spec.ts start with nothing to test them (the first two with the letter read).

import { readFileSync } from 'node:fs';
import type { Page } from '@playwright/test';
import { CHRISTMAS_SEEN_KEY, CHRISTMAS_TEASER } from '../src/lib/christmas';
import { LETTER_ID, LETTER_SEEN_KEY } from '../src/lib/letter';

// read from the source, since src/lib/updates.ts imports pictures Playwright can't load
const [, out = '', waiting = ''] = readFileSync('src/lib/updates.ts', 'utf8').split(/export const (?:UPDATES|WAITING): Update\[\] = /);
const ids = (s: string) => [...s.matchAll(/^    id: '([^']+)'/gm)].map((m) => m[1]);
/** The updates out for everyone, newest first. */
export const UPDATE_IDS = ids(out);
if (!UPDATE_IDS.length || !ids(waiting).length) throw new Error('e2e/storage.ts: no update ids found in src/lib/updates.ts');
/** 'rooted.updatesSeen' with every update out for everyone read (not those waiting for a release)… */
export const UPDATES_READ = JSON.stringify(UPDATE_IDS);
/** …and with those waiting for a release read too. */
export const ALL_UPDATES_READ = JSON.stringify([...ids(waiting), ...UPDATE_IDS]);

/** The updates (and the Christmas teaser, and the letter) read, on the dev servers at these ports. */
export const updatesRead = (...ports: number[]) => ({
  cookies: [],
  origins: ports.map((port) => ({
    origin: `http://localhost:${port}`,
    localStorage: [
      { name: 'rooted.updatesSeen', value: UPDATES_READ },
      { name: CHRISTMAS_SEEN_KEY, value: CHRISTMAS_TEASER },
      { name: LETTER_SEEN_KEY, value: LETTER_ID },
    ],
  })),
});

/** In a fresh browser: the letter already read, so it doesn't open before what's being tested. */
export const letterRead = (page: Page) =>
  page.addInitScript(([key, id]) => localStorage.setItem(key, id), [LETTER_SEEN_KEY, LETTER_ID]);

/** A browser that has never opened Rooted. */
export const freshBrowser = { cookies: [], origins: [] };

# CLAUDE.md

Rules for any AI agent working in this repository. "The owner" is the person giving you the task.

Rooted is a React + Vite + TypeScript web app (PWA) backed by Supabase. `README.md` explains every
feature, and its "Where things are" table says which file holds what. Read the section about a
feature before you change it.

## Before every commit

1. **Check.** Run these, and fix what fails:

   ```bash
   npm run typecheck                        # the app only
   npx tsc -p e2e/tsconfig.json --noEmit    # the tests, which typecheck doesn't cover
   npm run test:unit
   npx playwright test e2e/<name>.spec.ts   # the specs for what you changed
   ```

2. **Review.** Read your whole `git diff` for bugs, leftovers and anything that wasn't asked for.
3. **Is it really working?** Open the app and use the change yourself, on desktop and phone sizes if
   it's something people see. Passing checks alone don't count. Tell the owner about anything you
   couldn't test.

## Git

- **Branches:** work on `main`. Don't create a branch unless the owner tells you to.
- **Pushing:** push to `main` after the review above, never before it.
- **The repository is public.** Never commit keys, members' details or the blocked words.
  `.env.local`, `supabase/sqleditor.md`, `supabase/blocked-words.seed.sql` and
  `src/lib/blocked-words.local.json` are in `.gitignore` for that reason. Don't copy from them into
  code, tests or commit messages.

## Announce everything new

Anything new that members can see goes in the **update notice** and on the **landing page**, as part
of the same change and without being asked. For example: new items, a new or special event, new
trees, or a new function such as personal messages or invitations. If you aren't sure something
should be announced, ask the owner.

**Update notice** (`src/lib/updates.ts`):

- Add an entry at the top of `UPDATES` with a new `id` (`YYYY-MM-DD-short-name`), its `date`, and
  every text in both `en` and `tl`. Pictures go in `src/assets/updates/`; most are taken by an
  `e2e/*.shots.ts` file.
- If only the admin has it so far, put the entry in `WAITING` with the release it `needs`
  (`src/lib/releases.ts`). Members see it once the admin releases it.
- A new release key also joins the Christmas event's "Release everything" button and the
  decorations list, unless you filter it out in `EVENT_RELEASES` and `DECOR_RELEASES`.
- Editing a notice that's already online doesn't show it again to people who read it. That takes a
  new `id`.
- Update `e2e/updates.spec.ts`, which names the newest notices in order. Keep the layout of
  `updates.ts` as it is: `e2e/storage.ts` finds the ids by their indentation and by the
  `export const UPDATES` and `WAITING` lines.

**Landing page:**

- The newest notices show there by themselves, from `updates.ts`.
- **An event also needs its own card**, written by hand in `src/pages/landing-events.tsx`.
- If the app's look changed, retake the landing pictures. In Bash:
  `SHOWCASE=1 npx playwright test -c playwright.showcase.config.ts showcase`

## Easy to get wrong

- **`npm run dev` uses the real database** when `.env.local` has the Supabase keys. To try things
  out safely, use trial mode: the `rooted-trial` entry in `.claude/launch.json` (port 5177). The
  Playwright tests never touch the real database.
- **Text:** everything people read needs English and Tagalog, in `src/lib/i18n.tsx` or the
  component's own `COPY`.
- **Database changes:** add a new file in `supabase/migrations/` and never edit an old one. The owner
  runs each file by hand in Supabase, so the app has to keep working until then. Tell them which
  file to run.
- **Account function:** after changing `supabase/functions/account/index.ts`, tell the owner it has
  to be deployed again (the command is in the README, "Connect Supabase").
- **Privacy:** notes are end-to-end encrypted. Don't add anything that sends or logs a note's subject,
  text, tags or folder names unencrypted. Two features already do, on purpose: the note a member
  chooses to pin, and the report to the admin when someone tries to save blocked words.
- **Offline:** `public/sw.js` only runs in the built app (`npm run build`, then `npm run preview`),
  not in `npm run dev`.
- **Picture scripts:** plain `npx playwright test` skips `*.shots.ts` files. They need a config that
  matches them, such as a temporary `playwright.<name>-tmp.config.ts` (ignored by git).
[]
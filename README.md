# Rooted

A pixel tree that grows with your walk of faith. Write a note about what you did today
(study, church, cell group, prayer…), and the tree reads your words and grows. Animals
move in as it gets bigger, and friends can visit each other's trees.

Built with React + Vite. Data lives in Supabase (PostgreSQL — Supabase does not use SQLite).

## Run it

```bash
npm install
```

```bash
npm run dev
```

With no Supabase keys the app runs in **trial mode**: accounts and notes are kept only in
that browser. Good for trying it out.

Add `?hour=21` to the address to preview another time of day (0–23), and `?tree=sakura`
to preview another tree (`oak`, `sakura`, `maple`, `apple`, `birch`, `willow`, `pine`, `jacaranda`,
`eucalyptus`, `socotra`, `poinciana`, `goldenshower`, `magnolia`, `spruce`, `silktree`, `baobab`,
`ginkgo`, `trumpet`, `monkeypuzzle`, `coconut`).
Everyone picks their own tree on first visit, and can change it from the menu (Choose tree).

To try trial mode while Supabase keys are set, start the `rooted-trial` launch entry
(port 5177): it hides the keys from that one server only.

## Streak lamp and falling leaves

**Your daily streak** is a pixel lamp on a scrap of paper in the corner of the tree. It counts
the days in a row with at least one note (today only breaks the streak once it's over), and
its fire changes colour as the streak grows: orange (Ember), then gold at 10 days, green at 20,
sky blue at 30, deep blue at 50, violet at 100 and white Glory at 200. When a note makes the
streak longer, the lamp flares up and throws sparks, and reaching a new colour says so.
With no streak the lamp is out.

Every tree also has a small wooden lamp post in the grass, the lantern hanging from it on a
chain: yours, and your friends' (theirs with no name or numbers, just their fire's colour).
Press it to swing the lantern and stoke the fire; at night it lights the ground
(`src/components/LampPost.tsx`). The × on the card hides it, leaving a small chip with your
streak to bring it back (remembered in that browser); a new streak day is then announced over
your lamp post instead. The lantern and its fire are shared in `src/components/lantern.ts`.

A tree left alone loses its leaves: they stay full for 2 days after the last note, then dry
to brown and fall, and the branches are bare by day 14. It's only how the tree looks: no growth
points are lost, and one note brings the leaves back. Numbers are in `src/lib/streak.ts`.

## Watering a friend's tree

Visiting any friend's tree shows **Water**: a can pours at its foot, like a "like" they can see.
A healthy tree gets a flower with each pour. One that's losing its leaves wakes a few twigs.

- Each member has **5 pours a day** (Philippine days), for one friend or shared among several.
- A tree **shows** 5 pours at most, from everyone together, but every friend can still leave theirs.
  Each lasts 3 days.
- Regrowth is small on purpose: buds, then tiny leaves, then a few tufts. Only the owner's
  **next note** brings back all the leaves. Watering adds no growth points and doesn't mend a streak.
- The owner sees who watered it, under their stage. **Tell them**, always beside Water, shares a ready message with a link
  (or copies it), for friends without notifications.

The database keeps the count and the limits (`water_tree`), so they hold on every device. Trial mode
copies the rules in `src/lib/backend.ts`.

## Notifications

One switch in the menu, **On** or **Off**, for each device. On, it gets:

- a reminder at **8 PM Philippine time**, on days without a note (once a week for someone away more than 7 days)
- "Grace watered your tree", once a day per friend; several friends become one message

A browser only allows this after the person presses **Allow**, so it can't start as On. A card offers
it once, after a note is saved. An iPhone needs Rooted on the Home Screen first. Signing out turns it
off on that device. Nothing from a note is ever in a notification.

Watering and notifications are the **admin's only** until switched to Everyone on the admin page
(`watering` in `app_releases`), which also has **Send me a test notification**.

**Setting it up** (once):

1. SQL Editor → run `supabase/migrations/20261223000000_watering_and_notifications.sql`, then
   `20261223000001_water_any_tree.sql`.
2. Make a key pair, and keep the private key out of this repository. With a new pair
   later, nothing arrives until each person switches Notifications off and on again.

   ```bash
   npx web-push generate-vapid-keys
   ```

3. Give the keys to the server and deploy the function (`VAPID_SUBJECT` is the site's address):

   ```bash
   npx supabase secrets set VAPID_PUBLIC_KEY=<public> VAPID_PRIVATE_KEY=<private> VAPID_SUBJECT=https://<your-site> --project-ref <your-project-ref>
   npx supabase functions deploy push --no-verify-jwt --project-ref <your-project-ref>
   ```

4. For the 8 PM reminder, turn on the `pg_cron` and `pg_net` extensions (Database → Extensions),
   then run this in the SQL Editor (12:00 UTC is 8 PM in the Philippines):

   ```sql
   select cron.schedule('rooted-reminder', '0 12 * * *', $$
     select net.http_post(
       url := 'https://<your-project-ref>.supabase.co/functions/v1/push',
       headers := '{"Content-Type": "application/json"}'::jsonb,
       body := '{"action": "remind"}'::jsonb,
       timeout_milliseconds := 60000
     );
   $$);
   ```

   It needs no password: the database only answers between 8 and 9 PM, and once a day.

## Languages: English and Tagalog

English is the default. **Wika / Language** (on the sign-in card and at the bottom of the
menu) switches the whole app to Tagalog, including dates, stage names, prompts and the
verse you get when you tap the tree (Ang Dating Biblia 1905, public domain). The choice is
remembered in that browser.

Notes can be written in English, Tagalog or a mix: the word analyzer knows Tagalog roots
inside affixed words (*nagsimba*, *ipinagdasal*, *pinag-aralan*, *nagpapasalamat*…) and
Tagalog Bible book names (*Awit 23*, *Mga Hebreo 10:25*), so a Tagalog note grows the tree
just as much.

A note with nothing about faith in it (no theme word, no Bible reference) grows the tree
by only +2, however long it is.

## The Bible in Today's note

The little Bible at the top of Today's note opens the whole Bible: pick a book and chapter, or type
*John 3:16* or *Juan 3:16*. Tap a verse, or up to 10 in a row, and **+ Note** puts the reference
and the words in the note, to write under. English and Tagalog switch on the same verse.

- The text is the King James Version (from eBible.org) and Ang Dating Biblia 1905 (from
  getbible.net), both public domain, 66 books each, one file per book in `public/bible/`.
- The first time the Bible is opened, the installed app quietly keeps that whole version
  (about 1.3 MB) for offline, unless the phone is saving data.
- A verse isn't the writer's own words: it earns only its reference's points, and the spam and
  blocked-words checks skip it. That needs the exact text, so nothing can hide in a made-up verse.

## Spam

Before a note is saved, the app refuses random typing (*shadgjhasgd*, *asdasd*,
*a1s2d3*, *!@#$%*), the same word over and over, notes with no real words, and a copy of
a note saved in the last 24 hours. It also allows one note a minute and 10 in any 24 hours.
Because notes are encrypted, only the app can read the words; the database enforces the
24-hour limit itself (`20261119000000_note_limits.sql`) so nobody can fill it by calling
the API directly. Limits are in `src/lib/spam.ts`.

All text people read lives in `src/lib/i18n.tsx`. Any new text needs both an `en` and a
`tl` entry (TypeScript enforces it).

## Bad words, bans and appeals

Notes can't hold cursing, slurs or sexual words, in English or Tagalog. A warning shows
under the subject or note as soon as one is typed, and the note can't be saved. Disguised
spellings are caught too: look-alike numbers and symbols, held-down letters, letters
split up with spaces, dots or dashes, and starred-out letters. Trying to save anyway sends
the admin a report with the account, the blocked words, and the note they tried to save.

**Admin · reports** (in the More folder, and a notice on the admin's home page when
something is waiting) has three tabs:

- **Reports**: ban the account, or dismiss the report.
- **Appeals**: a banned member sees a screen saying why, with a form to appeal (one waiting
  at a time, three per ban). Lift the ban, or keep it, and they see the answer in the app.
- **Blocked words**: add or remove words.

A banned account can't write, edit or pin notes, or change folders. The database refuses
it too, not only the app.

**The words aren't in the code**, because the repository is public. They live in the
database (`blocked_words`), and each member's app downloads them to check notes on the
device, since notes are encrypted before they leave it. To set it up:

1. Run `supabase/migrations/20261202000000_moderation.sql` in the SQL Editor.
2. Run `supabase/blocked-words.seed.sql` for the first list.

`supabase/blocked-words.seed.sql` and `src/lib/blocked-words.local.json` (the same list,
for trial mode and the tests) are in `.gitignore` and stay on the admin's computer. Without
them, trial mode blocks nothing and `e2e/profanity.spec.ts` and `e2e/moderation.spec.ts`
skip. Matching rules are in `src/lib/profanity.ts`. Before blocking a new word, check it
isn't an everyday or Bible word in English or Tagalog.

## Signing in: usernames

Members sign up and sign in with a **username and password**, with no email needed. Only the
admin signs in with an email (type it in the same Username box; anything with an `@` is
treated as an email).

- Supabase accounts need an email, so each username gets a stand-in address,
  `<username>@rooted.invalid`. The `.invalid` domain can never receive mail, and nobody
  types or sees it (`src/lib/username.ts`).
- Members who signed up with an email before this sign in with it once more. The app then
  asks them to pick a username, and from then on only the username works. The admin still
  sees their old email in Admin · users.
- **Forgot password?** (on the sign-in card): username + recovery key + a new password.
  The same key reopens their notes, so nothing ends up locked. Recovery keys made before this
  update can't reset passwords. Members can make a new one from Menu → Recovery key (or use
  their old one once on the unlock screen) to turn it on.
- **No recovery key?** The admin can give them a new password: Admin · users → **Reset**. It
  shows a random password once, for the admin to pass on. Notes written so far reopen only with
  their recovery key. Without one, they stay locked for good.
- Wrong recovery keys are limited to 5 tries per username per hour.

## Install it like an app

Rooted is a web app that can also be installed (a PWA): menu → **Downloads**. It then
opens in its own window from the home screen, Start menu or Dock, works offline with the
last tree it saw, and keeps you signed in until you press Sign out.

Notes written offline are kept on the device (marked "waiting to upload") and saved to
Supabase automatically when the connection comes back, keeping the time they were written
(needs `20261117000000_offline_notes.sql`; without it they upload with the upload time).

- The offline cache (`public/sw.js`) only runs in the built app (`npm run build`, then
  `npm run preview`), never in `npm run dev`.
- The first visit keeps the page and its code, so the app opens offline from then on.
  `e2e/installed.spec.ts` tests that on the built app.
- The built page registers `public/sw.js` itself (`vite.config.ts`), where PWABuilder looks for it.
- Icons live in `public/icons/` and are drawn by `npm run icons` (`scripts/make-icons.mjs`).

### The downloads

Menu → **Downloads** has **Android (APK)**, **Web-based** and **Windows**. The landing page has
Android and Windows buttons, and under them a small link for an iPhone or iPad
(`src/components/Downloads.tsx`). Each opens the install window at its own part
(`src/components/InstallDialog.tsx`); `e2e/downloads.spec.ts` tests them.

- **Windows** has no file of its own: Edge or Chrome installs the site. On a Windows computer the
  button opens the browser's install dialog straight away when it can, and shows the steps when not.
- **Web-based** installs it on the device in hand, and shows the steps for an iPhone.
- **An iPhone or iPad** saves it to the Home Screen from Safari, which the app can only explain.
- Once Rooted is installed on a device, the ways for that device are left out.

### The Android app

`public/rooted.apk` is Rooted as an Android app, made by [PWABuilder](https://www.pwabuilder.com)
(Package for Stores → Android → Google Play). It opens the live site, so what's pushed reaches it
by itself. It's under **Android** in the downloads, beside the browser's own install on a phone.

- `public/.well-known/assetlinks.json` says the site and the APK belong together. Without it, the
  app shows a browser address bar. `e2e/installed.spec.ts` checks that it matches the APK.
- A new APK is only needed when the app's name, icon, shortcuts or web address change. Make it with
  the same package ID (`app.vercel.rooted_coral_six.twa`) and the **same signing key** ("Use mine"),
  raise the version code, and replace `public/rooted.apk`.
- **Never commit the signing key** (`signing.keystore`, `signing-key-info.txt`): `.gitignore` leaves
  out the whole package folder. Whoever has it can make updates to the app, and without it you can't.

## Connect Supabase

1. Create a project at supabase.com.
2. SQL Editor → paste each file in `supabase/migrations/` in order (oldest first) → Run.
   Already set up? Run only the files that are newer than your setup, oldest first
   (for example `20261118000000_private_notes.sql` for encrypted notes).
3. Authentication → Sign In / Providers → Email → turn **Confirm email** off
   (so creating an account logs you straight in; usernames can't confirm an email).
4. Copy `.env.example` to `.env.local` and fill in the project URL and publishable key
   (Project Settings → API).
5. Deploy the account server function (usernames and password resets need it):

   ```bash
   npx supabase login
   npx supabase functions deploy account --no-verify-jwt --project-ref <your-project-ref>
   ```

   `<your-project-ref>` is the part before `.supabase.co` in your project URL. Keep
   `--no-verify-jwt`: the function checks who is calling itself, and the publishable key
   isn't a JWT. (Or, in the dashboard: Edge Functions → Deploy a new function → Via editor,
   name it `account`, paste `supabase/functions/account/index.ts`, deploy, then turn
   **Verify JWT** off in its settings.)

   Deploy it again whenever `supabase/functions/account/index.ts` changes (for example,
   changing a username needs the version with `change-username`).
6. Restart `npm run dev`.

**The first account created becomes the admin.** Create yours first, with your email:
Authentication → Users → Add user → Create new user (tick **Auto Confirm User**). Members
then sign up in the app with usernames.

## Put it online

Supabase holds the database and accounts; the website itself needs a static host.
Run `npm run build` and deploy the `dist` folder to Vercel, Netlify or Cloudflare Pages,
setting the same two `VITE_SUPABASE_…` variables there.

**Sharing the link.** When the address is shared (Facebook, Messenger, WhatsApp, X…), the
preview shows `public/og-image.png`: the landing page with a sakura at sunset, 1200 × 630
(the tags are in `index.html`). Most apps need the picture's full address, which is filled in
when the site is built: by itself on Vercel and Netlify, and anywhere else from a `SITE_URL`
setting (e.g. `SITE_URL=https://rooted.example.com`). After changing the landing page's look,
retake the picture with `SHOWCASE=1 npx playwright test -c playwright.showcase.config.ts share`.
Facebook keeps a copy of a preview for a while; its Sharing Debugger fetches it again.

## Update notices

What's new is written as a letter on a scroll, in English and Tagalog, with screenshots
(`src/lib/updates.ts`, pictures in `src/assets/updates`). To announce something, add an entry
at the **top** of `UPDATES` with a new `id`:

- The next time each member **signs in or opens the app**, the scroll opens by itself, once
  (remembered per browser). It waits for anything asked first (a username, the first tree,
  the recovery key) and until the tree is showing. A brand-new account isn't shown it, since
  everything is new to them; they get the next one.
- **Menu → Updates** opens it any time, marked **New** until it has been read.
- The landing page shows the newest notices too.
- An update about something still being tried out goes in `WAITING`, with the release it
  `needs`: nobody sees it until that's released, and then it opens by itself as above, at that
  notice. One section of a notice can have its own `needs` too.
- They're listed newest first by `date`. Each browser remembers every notice it has shown
  (`rooted.updatesSeen`), so a new one opens whatever was read before it.

Changing an update that is already online, without a new `id`, doesn't open it again for
anyone who has read it. The browser tests start with the updates read
(`e2e/storage.ts`); `e2e/updates.spec.ts` tests the notice itself.

## Where things are

| What | File |
| --- | --- |
| Stage names, point thresholds, which animal arrives when, subject prompts | `src/lib/growth.ts` |
| Streak lamp colours (10, 20, 30, 50, 100, 200 days) and when leaves fall | `src/lib/streak.ts` |
| The streak lamp (pixel lantern, paper card, flare) | `src/components/StreakLamp.tsx` |
| The word analyzer (English + Tagalog keywords, points per theme, Bible reference detection) | `src/lib/analyze.ts` |
| The Bible: book names, finding a verse, verses in notes | `src/lib/bible.ts` |
| The Bible window | `src/components/BibleReader.tsx` |
| Spam check (random typing, repeats) and note limits | `src/lib/spam.ts` |
| Every piece of text in English and Tagalog, the language switch | `src/lib/i18n.tsx` |
| The trees you can grow: colours, branch shape, what falls from them | `src/scene/species.ts` |
| Wind, swaying, fluttering leaves, animals, sun and moon | `src/scene/engine.ts` |
| Leaf clumps (outlined, lit tufts) | `src/scene/foliage.ts` |
| Sky, mountains, hills, soil, landmarks, the small trees in the distance | `src/scene/backdrop.ts` |
| Each tree's native land (Japan for sakura, Canada for maple…) | `src/scene/lands.ts` |
| Pixel drawing helpers (bark shading, leaf shapes, dithering) | `src/scene/raster.ts` |
| Animal pixel art | `src/scene/sprites.ts` |
| Tree picker | `src/components/TreePicker.tsx` |
| Database tables and security rules | `supabase/migrations/` |
| Admin fixes to paste into the SQL Editor (bring back a streak, remove placeholder notes) | `supabase/sqleditor.md` |
| Note encryption (keys, locking, recovery key) | `src/lib/vault.ts` |
| Unlock screen and recovery key dialog | `src/components/Unlock.tsx` |
| Username rules and the stand-in email | `src/lib/username.ts` |
| Picking or changing a username (checks it's free as you type) | `src/components/UsernameDialog.tsx` |
| Your profile (Menu → My profile, opens inside the side menu) | `src/components/ProfilePanel.tsx` |
| Profile icons: the pixel art, background colours and how they're drawn | `src/lib/avatars.ts`, `src/components/Avatar.tsx` |
| Your church: the rule for it, the line friends see and the field it's typed in | `src/lib/church.ts`, `src/components/Church.tsx` |
| Pinned (shared) notes: the paper card under the tree, Profile → Shared note | `src/components/SharedNote.tsx` |
| Choosing or changing a username, password resets (server) | `supabase/functions/account/index.ts` |
| Note folders: colours, icons, the pixel folder, saving changes | `src/lib/folders.ts` |
| The desktop in My notes (folders, open folder window, Move) | `src/components/Folders.tsx`, `src/components/Diary.tsx` |
| Export notes as a PDF: the page template (sizes, margins, colours, page breaks) | `src/lib/notes-pdf.ts` |
| The Export PDF window: ticking the notes, the preview, Download and Print | `src/components/ExportNotes.tsx` |
| Dragging notes (mouse and touch) and picking several | `src/lib/drag.ts` |
| Christmas lights: styles, effects, colour sets, who has them, their timings | `src/lib/lights.ts` |
| Christmas balls: their colours, kept on this device | `src/lib/balls.ts` |
| Christmas decorations: the settings, a tab each (Menu → Decorations) | `src/components/Decorations.tsx` |
| Christmas balls: where they hang on each kind of tree, and drawing them | `src/scene/balls.ts` |
| Christmas lights: how each kind of tree is hung, and drawing them | `src/scene/xmas.ts` (`hangOf`) |
| The star, candy canes, lanterns, snowman and gifts: rarities, kept on this device, the one-hanging rule | `src/lib/decor.ts` |
| Their pixel art (the scene and the panel's previews share it) | `src/scene/decor-art.ts` |
| Drawing the star, candy canes and lanterns on the tree (in the balls' spots) | `src/scene/ornaments.ts` |
| Drawing the snowman and gifts on the land beside the tree | `src/scene/land-decor.ts` |
| What the admin has released to everyone (the Only me / Everyone switch) | `src/lib/releases.ts`, `supabase/migrations/20261124000000_releases.sql` |
| Watering: the limits, how long a pour lasts | `src/lib/watering.ts`, `supabase/migrations/20261223000001_water_any_tree.sql` |
| The Water button, the pouring can, the admin's switch | `src/components/Watering.tsx`, `src/scene/watering-can.ts` |
| What a watered tree grows back | `src/scene/engine.ts` (`drawWatered`) |
| Notifications: the switch and card, this device's sign-up, showing them | `src/components/Notifications.tsx`, `src/lib/push.ts`, `public/sw.js` |
| Notifications: sending them, their words (server) | `supabase/functions/push/` |
| Starlight: when the star comes, how long it shines, the 1.5× | `src/lib/starlight.ts` |
| Starlight in the scene: the big star, the Milky Way, shooting stars, its light on the ground | `src/scene/starlight.ts` |
| Light on the tree in the dark: Starlight's star, and after dark the Christmas lights', the hanging star's and the lanterns' | `src/scene/relight.ts` |
| Starlight's corner button, its panel and switch, the note box's tag | `src/components/Starlight.tsx` |
| Decorations friends see when they visit (saved on the profile, only what's released) | `src/lib/shared-decor.ts`, `supabase/migrations/20261201000004_shared_decorations.sql` |

## Christmas decorations (being tried out)

Seven decorations, a tab each in Menu → Decorations → **Christmas decorations**, in two groups:

| On the tree · one at a time | On the land · as many as you like |
|---|---|
| **Christmas lights** (legendary), **Christmas balls** (common), **Hanging star** (epic), **Candy cane** (common), **Lantern** (common) | **Snowman** (common), **Gifts** (common) |

**One hanging decoration per tree**: hanging one takes down whichever other one was up. The land
ones go with anything: the snowman, the gifts and the Christmas lights can all be out at once. For
now **only the admin** has them, to try out before everyone does (the Decorations note says
"Testing · only you"). Everyone else still sees Decorations as "Soon".

Each has the admin's own switch at the top of its tab, **Who has the …**: **Only me** (the start)
or **Everyone**. On Everyone every member gets it in Menu → Decorations (tagged "New"), for their
own tree; switching back takes it away again. Members pick up the change when they next open the
app or come back to it. The switches need `supabase/migrations/20261124000000_releases.sql`:
every member can read what's released, and the database's own rules let only the admin change
it. Until it is run, they all stay the admin's and the switch asks for it. Each item has its own
row in that table (`christmas_lights`, `christmas_balls`, `christmas_star`, `christmas_canes`,
`christmas_lanterns`, `christmas_snowman`, `christmas_gifts`); the switch adds the row the first
time, so new items need no new migration.

**Hanging star** (epic): little gold stars on gold threads that glow yellow, breathing slowly,
brighter as it gets dark; now and then one twinkles with a cross of light. **Candy canes**: red and
white, hung by their hooks, every other one facing the other way. **Lanterns**: mini lanterns with
a warm, flickering light in each. All three hang in the balls' spots on each kind of tree (the star
and lanterns take fewer of them), and swing in the wind. After dark the star and the lanterns glow
brighter and light the tree up, as the Christmas lights do: the leaves round each one warm to their
own colours, and the whole crown is lit softly (`src/scene/relight.ts`). **Snowman**: stands to the right of the
trunk in a little drift of snow, turned to face the tree. **Gifts**: a red, a blue and a green one in
a pile to the left of the trunk. Both stay inside the ground the cards and the lamp post leave clear.
These five have no settings of their own: just up or put away.

**Christmas balls**: shiny balls on short threads, red, blue, yellow and green to start with;
any of them can be changed by HEX (1 to 6 colours, and a button back to the four). Each kind of
tree has them in its own places: all over the crown (and a few under it) on most trees, on every
bough tip of the conifers, hanging low among the willow's strands, under the palm's fronds, and
on the bombax's twig tips. They're things, not lights, so the dark dims them.

### Christmas lights

- Two styles: **bulbs on a string** (fairy lights wound round the trunk and limbs, and bulbs
  strung across the crown in swags) or **hanging sticks** (glowing tubes with a star of light,
  like the "meteor shower" lights people hang in trees).
- Each kind of tree is hung its own way (`hangOf` in `src/scene/xmas.ts`):

  | Tree | Bulbs on a string | Hanging sticks |
  |---|---|---|
  | Most trees | wound round the trunk and big limbs, swags across the crown | all through the crown; a curtain under a wide, flat one (socotra) |
  | Pine, spruce | one string spiralling round the cone | from every bough tip, tier under tier |
  | Monkey puzzle | wound up the bare trunk, swags across the arms | from every bough tip |
  | Willow | wound round the trunk and limbs, swags | long ones among its strands |
  | Coconut palm | wound up the trunk, and along each frond | from the fronds as they arch over |
  | Bombax | along every branch, out to the twigs | from its branches |

- Three effects: **blink** (every other bulb, or stick, in turn), **breathe** (all together,
  slowly) and **fade in and out** (a wave along the string; on the sticks, a light falling down
  each one like a falling star). Blinking stays near one flash a second.
- Colours: 1 to 6, taken in turn along the string. Ready-made sets, or any colour by HEX
  (`#FF3B30`, or the short `#F30`). A colour picker works too.
- The first time the panel opens the lights go straight up on the tree. They sway with it, glow more
  as it gets dark, and shine steadily with reduced motion. A seed or sprout has none.
- **After dark they light the tree up** (from dusk, most at night; `src/scene/relight.ts`): the
  leaves and branches round each light get their own colours back, tinted by it (its light is half
  white, as real bulbs' is), and the whole crown is lit softly. A hanging stick lights the leaves
  all along it, and its star of light throws a bright pool round it (in fade it runs down the
  stick, lighting the leaves as it passes). A fully lit leaf is about its daytime colour, so it
  never washes out to white, and the lights' own glow isn't lit twice.

**Friends see them.** Each person's settings are kept on their device, and what's showing on their
tree is also saved on their profile (`profiles.decor`, `src/lib/shared-decor.ts`), so a friend
visiting their tree sees the same decorations. A visitor only sees what the admin has released:
nothing being tried out shows on anyone else's screen, the admin's own tree included, and an item
taken back disappears from every visited tree. The database also turns away a member's decoration
they don't have yet (released and won in the Christmas event). Needs
`supabase/migrations/20261201000004_shared_decorations.sql`; until it is run, decorations stay on
each person's own tree. In trial mode, where the first account in any browser is its "admin",
they're only on the dev server, never on the public site.

## Ending the Christmas event

The event has no end date: it stays on until the admin ends it, in Menu → More → **Christmas event** →
**End the event** (it asks first; `christmas_ended` in `app_releases`).

- **What goes:** the tasks, the Claim buttons, the buttons beside the tree and the card on the landing
  page. Days stop counting, and what was won but not claimed can't be claimed any more.
- **What stays:** every decoration and profile cover a member has claimed (`owned_items`), in Menu →
  Decorations and Menu → Profile customization, and Starlight.
- **Start it again**, in the same place, opens it again with everyone's days as they were.
- **Not the same as "Take everything back"**, which hides the items from members too, claimed or not.
- The teaser, the snow and the garland still go by the date (`CHRISTMAS_UNTIL`, `src/lib/christmas.ts`).

Needs `supabase/migrations/20261224000000_end_christmas_event.sql`. Until it is run, the database stops
counting days after December 26. `e2e/event-end.spec.ts` tests all this.

## Starlight

It came with the Christmas event and **stays after it**: there's no end date, only the admin's
switch. Every 70 minutes the sky over the tree turns dark for **10 minutes**. A big, bright star shines
over the tree, the Milky Way comes out and shooting stars cross the sky. While it shines, **a note
grows the tree 1.5×** (in whole points: 7 × 1.5 = 10.5 gives 11). Then the sky goes back to the
time of day for 60 minutes, and it comes again.

- **The same moment for everyone**, worked out from the clock with no server: counted in steps of
  70 minutes from Dec 1, 2026, 00:00 UTC. Friends see the star together, on any tree they visit
  too. The numbers are at the top of `src/lib/starlight.ts`.
- **The sky:** the scene turns to night, and so does the page, as it does after dark, then fades
  back. The star takes the moon's place in a clear sky, straight above the crown (the camera
  leaves room for it). It has a white core with a pale-gold rim, long rays that slowly breathe,
  and a warm halo in dithered rings. It lights the tree up, so its real colours show in the dark,
  brightest on the edges that face it, and falls in a pool on the ground. The Milky Way is a cloudy band with a dark rift and
  thousands of tiny twinkling stars. With reduced motion nothing twinkles and no shooting stars
  fly, but the star still shines.
- **The corner button** beside the greeting counts down to the next star ("34 min", just a star on
  a phone). While it shines it turns gold and takes the greeting's place: "The star is shining ·
  1.5× · 7:42". It opens a panel that says what Starlight is and when it comes next. The note box
  shows "Starlight · 1.5× growth" with the points, and the points float up with "×1.5".
- **It doesn't stack with Jesus's visit.** During both, His 3× counts instead. That keeps every
  note under the database's 180-point cap (a full note is 60: 60 × 1.5 = 90).
- **In the Christmas event:** it has its own section in the event's page, above the tasks, saying
  what it is (like the star that led the wise men to Jesus) and when the star shines next. The
  event's "Release everything" turns it on with the rest; "Take everything back" leaves it as it is.
- **Turning it on and off:** the star beside the greeting opens its panel, where the admin has **Who
  has Starlight?**, at Christmas and after. **Everyone** turns it on for every member, **Only me**
  turns it off for everyone else (`starlight` in `app_releases`, no new migration).
- **On the landing page:** a card under the events while it's on for everyone. After Christmas the
  section stays with just that card, as "Happening in Rooted" (`src/pages/landing-events.tsx`).
- **Its update notice** waits in `WAITING` (`src/lib/updates.ts`, `needs: 'starlight'`): nobody
  sees it until Starlight is released, then it opens by itself once for each member. It shows the
  star, the Milky Way, the 1.5× in the note box and the decorations lighting the tree at night
  (pictures from `e2e/starlight.shots.ts`, copied into `src/assets/updates/`).
- **Trying it out:** in trial mode it only comes when asked, so the browser tests are the same at
  any time of day. `?star=now` makes it shine from when the page opens, and `?star=clock` follows
  the real clock. `e2e/starlight.spec.ts` tests it, and `e2e/starlight.shots.ts` takes pictures
  of it (run with a config that matches `*.shots.ts`).

## Sharing a note

Each member can **pin one note** to their profile to share it: from My notes (**Pin**) or
Menu → My profile → **Shared note**. It shows on a sheet of ruled paper just *under* their tree
(not over it), for them and for every member who visits their tree, and in their profile.
Editing the note updates the pin; **Unpin**, or deleting the note, takes it down.

Because notes are encrypted, pinning saves a separate **readable copy** of that one note in
`shared_notes` (the app says so before pinning). The note in the diary stays locked, and so do all
the others. Needs `supabase/migrations/20261122000000_shared_notes.sql`; until it is run the app
works as before and pinning asks for that update.

## Your name

A new account's name is its username. In Menu → My profile → **Your name**, a member can put
their real name (up to 40 letters, e.g. "Juan Dela Cruz"): it shows in the menu, on their profile
and in their friends' lists. They still sign in with their username, which friends can see on
their profile, and changing the username later keeps the real name. Needs
`supabase/migrations/20261122000003_real_names.sql`; until it is run, saving a name asks for that
update.

## Your church

Members can put the church they go to (up to 60 letters, e.g. "Christ-Centered Church") in Menu →
**Profile customization**, or in Menu → My profile → **Your church**, which every member has even
while the covers aren't released. Friends see it, with a little pixel church, under their name in
the Friends list, on their profile card (hover, or hold a finger) and at the top of their profile.
Left empty, nothing shows. Blocked words are refused, as in notes. Needs
`supabase/migrations/20261208000001_profile_church.sql`; until it is run members don't see the
field, and saving one as the admin asks for that update.

## Folders

**My notes** is a little desktop. Members make pixel folders (**New folder**: a name, one of
18 colours and, if they like, one of 19 little icons stamped on the front: cross, Bible, dove,
fish, church…) and keep related notes in them, like an "Evangelism" folder for evangelism notes.
Colours and icons are drawn in `src/lib/folders.ts`; new ones can be added there (never rename
or remove one: saved folders refer to them by id).

- **With a mouse**, drag a note onto a folder, like a file. Click picks a note, Ctrl/⌘+click adds
  or takes away one, Shift+click picks a range, and a box drawn from an empty spot of the panel
  picks what it touches; dragging any picked note takes them all (so does its **Move**). Escape or
  a click on an empty spot lets go of them. Dragging a note doesn't select its text; double-click
  still selects a word. All this starts once there's a folder.
- **With a finger**, press and hold a note until it lifts, then drag it. A quick swipe still scrolls.
- What's dragged shows as a little paper file (a pile with its number for several). Meanwhile the
  folders stay in view and the page scrolls near the top and bottom of the screen. Escape puts
  the notes back.
- **Tap a folder** to open it as a window in its colour, with its notes. **Edit** in its title
  bar changes its name, icon (listed first) or colour, or deletes it (its notes go back to the
  desktop; no note is deleted). The form scrolls fully into view and, when editing, leaves the
  name unfocused so a phone's keyboard doesn't cover the icons. To take a note out, drag it
  onto **Back to desktop**.
- **Move** on any note does the same without dragging (for keyboards and screen readers).
- A note is in one folder at most. Search looks through every note and shows each one's folder.

Folders are **locked like notes**: each member's whole desk (folder names, colours, and which
note is in which) is saved as one encrypted value in `note_desks`, so the database can't read a
folder's name. Changes wait on the device and are applied to a freshly loaded desk when saved
(so two devices rarely overwrite each other), and offline they upload later with the notes.
Needs `supabase/migrations/20261123000000_note_folders.sql`; until it is run the app works as
before and making a folder asks for that update.

## Export as a PDF

Members choose which notes go into a PDF, to read or print. **Export** on a note opens the
export window with just that note ticked. **Export PDF** at the top of My notes opens it with
none ticked. The window has the notes on one side, with a tick box each (search finds them by
subject, words, tag or folder name, then **Select all** or **Clear**), and a preview of every
page on the other, exactly as the file will be. **Download PDF** saves it (one note is named
after itself, `rooted-salvation-2026-12-05.pdf`, more are `rooted-my-notes-…`), and **Print**
prints the same pages.

- The ticked notes go in **oldest first**, so it reads like a journal.
- **The look** is plain on purpose: black on white, one font (Helvetica), wide margins, A4. A
  heading (My notes, your name, the dates, how many notes), then each note's
  subject, date and time, its full text and its tags in small grey, and page numbers. Growth
  points aren't in it, and a note's heading never sits alone at the bottom of a page.
- **Made on the device.** Notes are encrypted, so the PDF is drawn in the browser (jsPDF) and
  nothing is sent anywhere. Locked notes, which the app can't read, aren't in the list (the
  window says how many).
- **One layout, three ways.** `src/lib/notes-pdf.ts` lays the pages out once, and the preview
  (SVG), the PDF file and the printout all draw that same layout, so they always match. To change
  the template, change `STYLE`, `MARGIN` and `INK` there.
- **The font only has Latin letters**, enough for English and Tagalog (ñ, é…). Curly quotes,
  dashes and "…" become their plain forms, and emoji are left out. The preview shows it the
  same way.
- jsPDF is its own file, fetched the first time the window opens, so the app doesn't get
  slower to load. The offline cache doesn't keep it, so with no connection the window says it
  couldn't load and offers **Try again**.

`e2e/export.spec.ts` tests it, and keeps the PDFs it downloaded in `e2e/screenshots/` (`export-one.pdf`,
`export.pdf`). Its update notice ("Save your notes as a PDF") is out for everyone; its picture comes
from `e2e/export.shots.ts`, copied into `src/assets/updates/export-pdf.png`.

## Privacy

Notes are **end-to-end encrypted**. They are locked in the browser before they are sent,
with a key only the writer has, so the database holds scrambled text. Nobody with database
access can read them: not friends, not Supabase, and not the admin (not even from the
dashboard's table editor or SQL editor).

- **What stays readable** (the tree and squares need it): each note's points and date, the
  number of notes, the profile (name, username, tree), the one note a member chose to pin
  (see Sharing a note), who watered whose tree and when, and the push address of each device with
  notifications on (only the server can read that). Subject, note text and tags are
  locked, and so are note folders (see Folders). Emails exist only for the admin and for members who joined before usernames, and
  only the admin can see them.
- **How the key works:** each person has a random note key (AES-256-GCM). The server
  only stores it locked twice (`note_keys` table): once with a key made from their password
  (PBKDF2-SHA256, 600,000 rounds) and once with their **recovery key**. Once unlocked, the
  key stays on the device so the app opens without the password. Sign out deletes it.
- **Recovery key:** shown once when the key is made (at sign-up, or the first time after
  this update). Menu → **Recovery key** makes a new one. It also resets a forgotten password:
  the server keeps only a SHA-256 hash of a value made from the key (HKDF, its own label, so it
  says nothing about the notes), in `reset_checks`. If an admin resets someone's password,
  their notes stay locked until they enter the recovery key. If they lose both the password
  and the recovery key, nobody can open their old notes. That's the price of the admin not
  being able to read them.
- **Older notes** saved before encryption are locked automatically the next time their
  owner opens the app. Until then they are readable in the database. Earlier plain copies
  can also stay in Supabase's backups until those expire.
- **Limits:** a weak password weakens the lock (someone holding the database could try
  guessing it), so use a good one. On the device itself, the last-seen copy of your notes
  (for offline use) isn't encrypted. Whoever controls the website's code could change it to
  capture notes, so only deploy code you trust.

Setting it up: run `supabase/migrations/20261118000000_private_notes.sql`, then deploy the
new app. After that the database refuses notes that aren't locked, so an old copy of the app
can't save notes until it reloads. The crypto lives in `src/lib/vault.ts`.

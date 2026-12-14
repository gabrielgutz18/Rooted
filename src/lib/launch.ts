// What the installed app was opened to do, from its shortcuts (long-press or right-click the
// app icon) and from the system's "new note" button: public/manifest.webmanifest points them at
//   /?open=note    today's note, ready to write
//   /?open=bible   the Bible
//
// It's read once, as the app starts, and taken out of the address straight away: a refresh
// doesn't do it again, and navigate() (route.ts), which carries the address's ?… along to
// other pages, doesn't carry it. The note form (Composer, in components/Diary.tsx) takes it
// when it first appears, which for someone not signed in yet is after they sign in.

export type Launch = 'note' | 'bible';

let pending: Launch | null = null;

{
  const url = new URL(location.href);
  const asked = url.searchParams.get('open');
  if (asked !== null) {
    if (asked === 'note' || asked === 'bible') pending = asked;
    url.searchParams.delete('open');
    history.replaceState(history.state, '', url.pathname + url.search + url.hash);
  }
}

/** What the app was opened to do, the first time it's asked; after that, nothing. */
export function takeLaunch(): Launch | null {
  const asked = pending;
  pending = null;
  return asked;
}

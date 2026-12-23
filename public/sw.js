// Rooted's service worker: makes the installed app open instantly and work offline.
//  - The page itself: network first (so new versions show up), cached copy when offline.
//  - Built files (/assets, /icons) and the fonts: cache first; their names change per build.
//  - The Bible (/bible): cache first; its text never changes.
//  - Supabase (notes, accounts) is never cached: it always goes straight to the network.
// It also shows Rooted's notifications (src/lib/push.ts), even while the app is closed.

const CACHE = 'rooted-v1';
const SHELL = ['/', '/manifest.webmanifest', '/icons/icon-192.png', '/icons/favicon-32.png'];

self.addEventListener('install', (event) => {
  event.waitUntil(keepShell());
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys()) if (key !== CACHE) await caches.delete(key);
      await self.clients.claim();
    })(),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  if (url.origin !== self.location.origin) {
    if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') event.respondWith(cacheFirst(req));
    return; // everything else (Supabase) is left alone
  }
  // (a file opened by its own address, such as /rooted.apk, isn't the page: it mustn't be kept as it)
  if (req.mode === 'navigate' && !/\.\w+$/.test(url.pathname)) {
    event.respondWith(page(req));
    return;
  }
  if (url.pathname.startsWith('/assets/') || url.pathname.startsWith('/icons/') || url.pathname.startsWith('/bible/')) event.respondWith(cacheFirst(req));
});

self.addEventListener('push', (event) => {
  let m = {};
  try {
    m = event.data.json();
  } catch {
    /* nothing readable in it: the plain one below (a browser wants every push to show something) */
  }
  event.waitUntil(
    self.registration.showNotification(typeof m.title === 'string' ? m.title : 'Rooted', {
      body: typeof m.body === 'string' ? m.body : '',
      tag: typeof m.tag === 'string' ? m.tag : 'rooted', // a newer one takes the older one's place
      icon: '/icons/icon-192.png',
    }),
  );
});

// pressing one opens Rooted: the window that's already open, or a new one
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(
    (async () => {
      const [open] = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      if (open) await open.focus();
      else await self.clients.openWindow('/');
    })(),
  );
});

/**
 * Keeps the page and the built files it needs, so the app opens offline after a single visit:
 * on that first visit they load before this worker is there to keep them.
 */
async function keepShell() {
  const cache = await caches.open(CACHE);
  await cache.addAll(SHELL);
  const html = await (await cache.match('/')).text();
  // one that fails is kept the next time it's used; it doesn't stop the install
  await Promise.allSettled([...assetsIn(html)].map(async (path) => (await cache.match(path, SAME_FILE)) || cache.add(path)));
}

// These files are the same whoever asks. Some servers answer "Vary: Origin", and then a file kept
// by keepShell() wouldn't be found when the page asks for it.
const SAME_FILE = { ignoreVary: true };

/** The built files a page uses. */
const assetsIn = (html) => new Set(html.match(/\/assets\/[^"'\s)]+/g) || []);

async function cacheFirst(req) {
  const cache = await caches.open(CACHE);
  const hit = await cache.match(req, SAME_FILE);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok || res.type === 'opaque') cache.put(req, res.clone());
  return res;
}

/** Fresh page when the network answers within a few seconds, else the cached one. */
async function page(req) {
  const cache = await caches.open(CACHE);
  try {
    const res = await Promise.race([
      fetch(req),
      new Promise((_, reject) => setTimeout(() => reject(new Error('slow')), 4000)),
    ]);
    if (res.ok) {
      await cache.put('/', res.clone());
      pruneOldAssets(cache, await res.clone().text());
    }
    return res;
  } catch {
    return (await cache.match('/')) || Response.error();
  }
}

/** Drop built files that the current page no longer uses (left over from older versions). */
async function pruneOldAssets(cache, html) {
  const live = assetsIn(html);
  if (!live.size) return;
  for (const req of await cache.keys()) {
    const path = new URL(req.url).pathname;
    if (path.startsWith('/assets/') && !live.has(path)) await cache.delete(req);
  }
}

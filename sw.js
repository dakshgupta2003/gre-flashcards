/*
 * Offline support.
 *
 * Network first, cache as the fallback. The earlier version was cache first,
 * which meant a phone that already had the app kept serving the old copy
 * forever: the new worker installed, but every request was answered from the
 * cache before the network was ever consulted.
 *
 * It had a second, nastier bug. cache.addAll() fetches through the browser's
 * normal HTTP cache, and GitHub Pages serves these files with max-age=600, so
 * a worker installing within ten minutes of a deploy would re-cache the very
 * files it was supposed to be replacing. Every asset is now requested with
 * cache: 'reload', which bypasses the HTTP cache and goes to the server.
 *
 * The trade is a network round trip when online, which for a few hundred KB is
 * nothing, in exchange for updates that actually arrive. Offline still works:
 * when the network fails, the cache answers.
 *
 * Bump CACHE on any change to the file list.
 */
const CACHE = 'gre-flashcards-v7';
const ASSETS = [
  './',
  './index.html',
  './styles.css',
  './app.js',
  './deck.json',
  './manifest.webmanifest',
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE)
      // cache: 'reload' forces each asset to come from the server rather than
      // from the browser's HTTP cache, which may still hold the old build.
      .then((c) => c.addAll(ASSETS.map((u) => new Request(u, { cache: 'reload' }))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  if (new URL(e.request.url).origin !== location.origin) return;

  e.respondWith(
    fetch(e.request)
      .then((res) => {
        // Keep the cache in step with whatever the network just returned.
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(e.request, copy));
        }
        return res;
      })
      .catch(() => caches.match(e.request).then((hit) => hit || caches.match('./index.html'))),
  );
});

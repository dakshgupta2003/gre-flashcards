/*
 * Offline support.
 *
 * The whole deck is a few hundred KB, so everything is cached on install and
 * served cache-first. That makes the app usable on a train with no signal,
 * which is the main reason this is hosted as a static site rather than as a
 * Claude artifact - artifacts block service workers.
 *
 * Bump CACHE when any file changes, or returning visitors keep the old copy.
 */
const CACHE = 'gre-flashcards-v5';
const ASSETS = [
  './',
  './index.html',
  './styles.css',
  './app.js',
  './deck.json',
  './manifest.webmanifest',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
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
  e.respondWith(
    caches.match(e.request).then((hit) => hit || fetch(e.request).then((res) => {
      // Keep the cache fresh for same-origin assets fetched after install.
      if (res.ok && new URL(e.request.url).origin === location.origin) {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(e.request, copy));
      }
      return res;
    }).catch(() => caches.match('./index.html'))),
  );
});

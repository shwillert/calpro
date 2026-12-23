// Cache the app so it opens offline. Bump VERSION when files change.
const VERSION = 'calpro-3';
const FILES = ['./', 'index.html', 'styles.css', 'manifest.webmanifest', 'data/foods.json', 'vendor/zxing.min.js', 'icons/icon-180.png', 'icons/icon-512.png',
  'js/app.js', 'js/ui.js', 'js/pip.js', 'js/store.js', 'js/scan.js', 'js/foods.js', 'js/meals.js', 'js/training.js', 'js/nutrition.js', 'js/sources.js'];
self.addEventListener('install', e => e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(hit => hit || fetch(e.request)));
});

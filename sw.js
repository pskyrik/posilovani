// Při každé změně souborů stránky zvyšte číslo verze, jinak telefon zůstane u staré.
const CACHE = 'posilovani-v3';
const FILES = [
  './', 'style.css', 'exercises.js', 'ranks.js', 'data.js', 'quotes.js', 'app.js', 'manifest.webmanifest',
  'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png',
  'fonts/barlow-condensed-latin-600-normal.woff2',
  'fonts/barlow-condensed-latin-ext-600-normal.woff2',
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE)
      .then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' }))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (e) => {
  // Úložiště sdílejí všechny stránky na stejné doméně, mažeme jen vlastní staré verze.
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((k) => k.startsWith('posilovani-') && k !== CACHE).map((k) => caches.delete(k)),
      ))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.registration.scope)) return;
  const key = e.request.mode === 'navigate' ? './' : e.request;
  e.respondWith(
    caches.open(CACHE).then((c) => c.match(key)).then((hit) => hit || fetch(e.request)),
  );
});

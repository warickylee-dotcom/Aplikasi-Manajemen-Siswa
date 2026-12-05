/**
 * sw.js — Service Worker PWA Berversi (Standar: gas-pwa-github)
 * Mengecualikan domain Google Apps Script & Google APIs dari cache lokal (Network Only)
 * dan menyajikan kerangka aplikasi statis secara instan (0ms delay).
 */
const CACHE_NAME = 'smsp-pwa-v2.5.0';
const STATIC_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './css/style.css',
  './js/config.js',
  './js/api-store.js',
  './js/ai-setup.js',
  './js/doc-print.js',
  './js/app.js',
  './data/wilayah-id.json',
  './icon-192.png',
  './icon-512.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(STATIC_ASSETS)).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.map((k) => (k !== CACHE_NAME ? caches.delete(k) : Promise.resolve())))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);

  // ATURAN WAJIB: Permintaan ke Google Apps Script / Google APIs TIDAK BOLEH di-cache SW
  if (url.origin.includes('script.google.com') || url.origin.includes('googleusercontent.com') || url.origin.includes('googleapis.com')) {
    return;
  }

  event.respondWith(
    caches.match(event.request).then((cached) => {
      const fetchPromise = fetch(event.request)
        .then((networkRes) => {
          if (networkRes && networkRes.status === 200 && url.origin === self.location.origin) {
            const clone = networkRes.clone();
            caches.open(CACHE_NAME).then((c) => c.put(event.request, clone));
          }
          return networkRes;
        })
        .catch(() => cached);
      return cached || fetchPromise;
    })
  );
});

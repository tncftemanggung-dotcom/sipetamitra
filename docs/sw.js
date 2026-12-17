// sw.js - Versi 9.6.3 (offline app shell untuk SIPETA MITRA)
const CACHE_NAME = 'sipeta-mitra-v9.6.3';

// File lokal: dicache satu per satu, jika ada yang 404 tidak menggagalkan yang lain
const LOCAL_SHELL = [
  './',
  './index.html',
  './manifest.json',
  './pwa-config.js',
  './pwa.js',
  './gas-bridge.js',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png'
];

// Library eksternal yang dibutuhkan tampilan (dicache mode no-cors)
const CDN_SHELL = [
  'https://cdn.tailwindcss.com',
  'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css',
  'https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@300;400;500;600;700;800&display=swap',
  // Logo aplikasi (no-cors/opaque; gagal cache tidak menggagalkan install
  // karena install memakai Promise.allSettled)
  'https://lh3.googleusercontent.com/d/16WbVsVEAZEKZP_D8DKLaYShhYSod72n-'
];

const BYPASS_HOSTS = [
  'script.google.com',
  'script.googleusercontent.com',
  'open-meteo.com',
  'nominatim.openstreetmap.org'
];

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      Promise.allSettled([
        ...LOCAL_SHELL.map((u) => cache.add(u)),
        ...CDN_SHELL.map((u) =>
          fetch(new Request(u, { mode: 'no-cors' })).then((res) => cache.put(u, res))
        )
      ])
    )
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.map((k) => (k !== CACHE_NAME ? caches.delete(k) : null))))
      .then(() => self.clients.claim())
  );
});

function cacheable(res) {
  return res && (res.status === 200 || res.type === 'opaque');
}

// Tampilkan dari cache dulu (cepat & aman offline), lalu perbarui cache di latar belakang
function staleWhileRevalidate(event, req, matchOpts) {
  return caches.open(CACHE_NAME).then((cache) =>
    cache.match(req, matchOpts).then((cached) => {
      const network = fetch(req)
        .then((res) => {
          if (cacheable(res)) cache.put(req, res.clone());
          return res;
        })
        .catch(() => null);
      if (cached) {
        event.waitUntil(network);
        return cached;
      }
      return network.then((res) => res || cache.match('./index.html'));
    })
  );
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (BYPASS_HOSTS.some((h) => url.hostname.includes(h))) return;

  // Halaman utama: selalu bisa dibuka offline
  if (req.mode === 'navigate') {
    event.respondWith(
      caches.open(CACHE_NAME).then((cache) =>
        cache.match('./index.html', { ignoreSearch: true }).then((cached) => {
          const network = fetch(req)
            .then((res) => {
              if (res && res.status === 200) cache.put('./index.html', res.clone());
              return res;
            })
            .catch(() => null);
          if (cached) {
            event.waitUntil(network);
            return cached;
          }
          return network.then((res) => res || Response.error());
        })
      )
    );
    return;
  }

  // Aset lain (lokal maupun CDN, font, ikon)
  event.respondWith(staleWhileRevalidate(event, req, undefined));
});

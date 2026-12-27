// Offline worker. The version and file list are filled in by vite.config.ts at build time.
const CACHE = 'yalla-imposter-77b7491f052e';
const FILES = ["./","./manifest.webmanifest","./assets/index-CHipy5QE.js","./assets/baloo-bhaijaan-2-arabic-wght-normal-C1mlNCuT.woff2","./assets/baloo-bhaijaan-2-extra-wght-normal-C7nSXFpD.woff2","./assets/baloo-bhaijaan-2-latin-wght-normal-CxTr6gmt.woff2","./assets/index-DIHUOeZt.css","./icons/apple-touch-icon.png","./icons/icon-192.png","./icons/icon-512.png","./icons/icon-maskable-512.png","./icons/icon.svg"];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('yalla-imposter-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const hit = await cache.match(e.request.mode === 'navigate' ? './' : e.request, { ignoreSearch: true, ignoreVary: true });
    return hit || fetch(e.request);
  })());
});

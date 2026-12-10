const CACHE_NAME = 'pensync-v9-8-6';
const FILES = ['./', './index.html', './style.css', './js/icons.js', './js/shapes.js', './js/app.js', './js/brushes.js', './js/i18n.js', './js/i18n-data.js', './lib/qrcode.js', './lib/pdf.min.js', './lib/pdf.worker.min.js', './manifest.json', './icon-192.png', './icon-512.png'];
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(CACHE_NAME).then(c => c.addAll(FILES))); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE_NAME).map(k => caches.delete(k))))));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.location.origin)) return;
  e.respondWith(fetch(e.request).then(r => { const c = r.clone(); caches.open(CACHE_NAME).then(x => x.put(e.request, c)); return r; }).catch(() => caches.match(e.request)));
});

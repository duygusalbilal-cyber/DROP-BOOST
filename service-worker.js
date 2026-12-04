/* DROP BOOST service worker — uygulama kabuğunu çevrimdışı için önbelleğe alır */
const CACHE = 'dropboost-v1';
const SHELL = ['./', './index.html', './style.css', './script.js', './manifest.json',
  './icons/icon.png', './icons/icon-512.png', './icons/apple-touch-icon.png', './assets/logo.jpg',
  './data/devices.json', './data/versions.json', './profiles/presets.json'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return; // ölçüm istekleri her zaman ağdan
  if (url.search.includes('r=')) return;                                    // önbelleği atlayan test istekleri
  const isData = url.pathname.endsWith('.json');
  if (isData) { // veri: önce ağ, sonra önbellek (yeni cihazlar hemen gelsin)
    e.respondWith(fetch(e.request).then(r => { const cp = r.clone(); caches.open(CACHE).then(c => c.put(e.request, cp)); return r; }).catch(() => caches.match(e.request)));
    return;
  }
  e.respondWith(caches.match(e.request).then(hit => hit || fetch(e.request).then(r => { const cp = r.clone(); caches.open(CACHE).then(c => c.put(e.request, cp)); return r; })));
});

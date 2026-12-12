/* DROP BOOST service worker — uygulama kabuğunu çevrimdışı için önbelleğe alır */
const CACHE = 'dropboost-v3';
const SHELL = ['./', './index.html', './style.css?v=3', './script.js?v=3', './pro.js?v=3', './lang/en.js?v=3', './i18n.js?v=3', './lang/ai-en.js?v=3', './manifest.json',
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
  if (/[?&]r=/.test(url.search)) return;                                    // önbelleği atlayan test istekleri
  // Önce ağ: güncellemeler hemen gelsin. Çevrimdışıysa önbellek.
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const cp = r.clone(); caches.open(CACHE).then(c => c.put(e.request, cp)); } return r; })
    .catch(() => caches.match(e.request).then(hit => hit || caches.match('./index.html'))));
});

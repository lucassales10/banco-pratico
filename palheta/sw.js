// Palheta — funcionamento offline.
// Para publicar uma atualização, aumente a versão aqui e em app.js (VERSAO).
const V = 'pa-1.0.0';
const FILES = ['./', 'index.html', 'app.css', 'musicas.js', 'logica.js', 'sintese.js', 'app.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png',
  'fontes/bowlby-one-latin-400-normal.woff2', 'fontes/barlow-semi-condensed-latin-600-normal.woff2', 'fontes/barlow-semi-condensed-latin-700-normal.woff2'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(V).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  // o Banco Prático mora no mesmo endereço: apaga só os caches deste app
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('pa-') && k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(V).then(async c => {
    const hit = await c.match(e.request, { ignoreSearch: true });
    if (hit) return hit;
    try { return await fetch(e.request); } catch (err) { return e.request.mode === 'navigate' ? c.match('index.html') : Response.error(); }
  }));
});

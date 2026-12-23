// Maré de Luz — funcionamento offline.
// Para publicar uma atualização, aumente a versão aqui e em jogo.js (VERSAO).
const V = 'ml-1.0.0';
const FILES = ['./', 'index.html', 'app.css', 'logica.js', 'modelos.js', 'cena.js', 'som.js', 'jogo.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png',
  'fontes/shrikhand-latin-400-normal.woff2', 'fontes/figtree-latin-wght-normal.woff2'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(V).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  // os outros apps moram no mesmo endereço: apaga só os caches deste
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('ml-') && k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(V).then(async c => {
    const hit = await c.match(e.request, { ignoreSearch: true });
    if (hit) return hit;
    try { return await fetch(e.request); } catch (err) { return e.request.mode === 'navigate' ? c.match('index.html') : Response.error(); }
  }));
});

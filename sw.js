// Banco Prático — service worker (funcionamento offline)
// Para publicar uma atualização do app, aumente a versão abaixo.
const V = 'bp-1.9.3';
const FILES = [
  './', 'index.html', 'app.css', 'app.js', 'manifest.webmanifest',
  'icon-192.png', 'icon-512.png', 'apple-touch-icon.png',
  'anki.js', 'vendor/anki/fflate.js', 'vendor/anki/fzstd.js', 'vendor/anki/sql-wasm.js', 'vendor/anki/sql-wasm.wasm',
  'vendor/katex/katex.min.js', 'vendor/katex/katex.min.css',
  'vendor/katex/fonts/KaTeX_AMS-Regular.woff2', 'vendor/katex/fonts/KaTeX_Caligraphic-Bold.woff2', 'vendor/katex/fonts/KaTeX_Caligraphic-Regular.woff2', 'vendor/katex/fonts/KaTeX_Fraktur-Bold.woff2', 'vendor/katex/fonts/KaTeX_Fraktur-Regular.woff2', 'vendor/katex/fonts/KaTeX_Main-Bold.woff2', 'vendor/katex/fonts/KaTeX_Main-BoldItalic.woff2', 'vendor/katex/fonts/KaTeX_Main-Italic.woff2', 'vendor/katex/fonts/KaTeX_Main-Regular.woff2', 'vendor/katex/fonts/KaTeX_Math-BoldItalic.woff2', 'vendor/katex/fonts/KaTeX_Math-Italic.woff2', 'vendor/katex/fonts/KaTeX_SansSerif-Bold.woff2', 'vendor/katex/fonts/KaTeX_SansSerif-Italic.woff2', 'vendor/katex/fonts/KaTeX_SansSerif-Regular.woff2', 'vendor/katex/fonts/KaTeX_Script-Regular.woff2', 'vendor/katex/fonts/KaTeX_Size1-Regular.woff2', 'vendor/katex/fonts/KaTeX_Size2-Regular.woff2', 'vendor/katex/fonts/KaTeX_Size3-Regular.woff2', 'vendor/katex/fonts/KaTeX_Size4-Regular.woff2', 'vendor/katex/fonts/KaTeX_Typewriter-Regular.woff2'
];

self.addEventListener('install', e => {
  // cache: 'reload' evita guardar uma cópia velha que ainda esteja no cache do navegador
  e.waitUntil(caches.open(V).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(ks => Promise.all(ks.filter(k => k.startsWith('bp-') && k !== V).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const u = new URL(e.request.url);
  if (u.origin !== location.origin) return;
  // Minha Rotina, Notícias e Quarto da Modorra moram em subpastas e têm o próprio service worker
  if (['rotina/', 'noticias/', 'modorra/'].some(p => u.pathname.startsWith(new URL(p, self.registration.scope).pathname))) return;
  // o próprio sw.js (checagem de versão) nunca sai do cache
  if (u.pathname.endsWith('/sw.js')) { e.respondWith(fetch(e.request, { cache: 'no-store' })); return; }
  // lotes de questões: sempre tenta a rede primeiro (para ver os lotes novos)
  if (u.pathname.includes('/questoes/')) { e.respondWith(fetch(e.request).catch(() => caches.match(e.request, { ignoreSearch: true }))); return; }
  e.respondWith(
    caches.match(e.request, { ignoreSearch: true }).then(hit => hit || fetch(e.request).then(res => {
      if (res.ok) { const c = res.clone(); caches.open(V).then(ca => ca.put(e.request, c)); }
      return res;
    })).catch(() => caches.match('index.html'))
  );
});

const CACHE = 'devtools-v103';
const FILES = ['./', 'index.html', 'style.css', 'brand.svg', 'vendor/ibm-plex-sans-arabic/IBMPlexSansArabic-Regular.woff2', 'vendor/ibm-plex-sans-arabic/IBMPlexSansArabic-SemiBold.woff2', 'vendor/ibm-plex-sans-arabic/IBMPlexSansArabic-Bold.woff2',  'devtools.js', 'boot.js', 'lang/de.js?v=44', 'lang/fr.js?v=44', 'lang/hi.js?v=44', 'lang/ko.js?v=44', 'lang/zh.js?v=44', 'ai-worker.js', 'schema-worker.js', 'browser-workbench.js', 'js-sandbox-worker.mjs', 'sqlite-workbench-worker.js', 'local-projects.js', 'diagram-frame.js', 'vendor/readme/markdown-it.min.js', 'vendor/readme/highlight.min.js', 'qr-reader-worker.js', 'vendor/jsqr/jsQR.js', 'file-tools-worker.js', 'vendor/pdf-lib/pdf-lib.min.js', 'vendor/fflate/fflate.js', 'vendor/diff3/diff3.js', 'project-recipes.js', 'git-snapshot-worker.js', 'vendor/isomorphic-git/git-read.min.js', 'vendor/bcryptjs/bcrypt.js', 'emoji-data.js', 'handoff-audit.js', 'handoff-ui.js', 'rag-evidence.js', 'rag-evidence-ui.js', 'vendor/prettier/standalone.js', 'vendor/prettier/babel.js', 'vendor/prettier/estree.js', 'vendor/openpgp/openpgp.min.js'];
self.addEventListener('install', e => {
  // Per-file network precache: any failure rejects the install, so the previous
  // complete cache keeps serving; nothing half-populated ever activates.
  e.waitUntil(
    caches.open(CACHE).then(c =>
      Promise.all(FILES.map(f =>
        fetch(f, { cache: 'no-cache' }).then(r => {
          if (!r.ok) throw new Error('precache failed: ' + f + ' (' + r.status + ')');
          return c.put(f, r);
        })
      ))
    ).then(() => self.skipWaiting())
  );
});
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.indexOf('devtools-v') === 0 && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const requested = new URL(e.request.url);
  // Auth redirects and authenticated pilot traffic must never enter the offline cache.
  if (requested.pathname.startsWith(new URL('shared-diagram-pilot/', self.registration.scope).pathname) || requested.origin === 'https://hvtavexqkikgtfdpoksp.supabase.co') return;
  // Owner-managed QR targets must come from the current deployment, never an old offline cache.
  if (new URL(e.request.url).pathname.startsWith(new URL('go/', self.registration.scope).pathname)) return;
  e.respondWith(fetch(e.request).then(async r => {
    if (r.ok || r.type === 'opaque') {
      try { const cache = await caches.open(CACHE); await cache.put(e.request, r.clone()); } catch (_) { /* HTTP response is usable even if storage is full. */ }
    }
    return r;
  }).catch(async () => {
    const cache = await caches.open(CACHE);
    return (await cache.match(e.request)) || (e.request.mode === 'navigate' && await cache.match('index.html')) || Response.error();
  }));
});

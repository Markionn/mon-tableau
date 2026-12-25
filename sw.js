// Toujours la dernière version quand il y a du réseau, la copie gardée sinon.
const NOM = 'tableau-1', COQUE = ['./', 'index.html', 'app.css', 'app.js', 'coffre.js', 'moteur.js', 'mots.js', 'd3.min.js', 'manifest.webmanifest', 'icones/icone-180.png', 'icones/icone-192.png'];
self.addEventListener('install', (e) => e.waitUntil(caches.open(NOM).then((c) => c.addAll(COQUE.map((u) => new Request(u, {cache: 'reload'})))).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((l) => Promise.all(l.filter((k) => k !== NOM).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const cle = e.request.mode === 'navigate' ? new URL('./', self.registration.scope).href : u.origin + u.pathname;
  e.respondWith((async () => {
    const cache = await caches.open(NOM), garde = await cache.match(cle);
    const reseau = fetch(cle, {cache: 'no-cache'}).then((r) => { if (r.ok) e.waitUntil(cache.put(cle, r.clone())); return r; });
    if (!garde) return reseau;
    const attente = new Promise((ok) => setTimeout(ok, 4000)); reseau.catch(() => {});
    try { const r = await Promise.race([reseau, attente]); return r && r.ok ? r : garde; } catch (x) { return garde; }
  })());
});

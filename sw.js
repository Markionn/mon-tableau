// L'appli s'ouvre depuis l'appareil, sans attendre le réseau. Les données chiffrées, elles, sont toujours redemandées.
// VERSION est calculée par outils/version.mjs à partir des fichiers : ne pas l'écrire à la main.
const VERSION = 'tableau-c418ee6001', DONNEES = 'tableau-donnees', VIVANTS = ['donnees.bin', 'cle.json'];
const COQUE = ['./', 'index.html', 'app.css', 'app.js', 'coffre.js', 'moteur.js', 'mots.js', 'd3.min.js', 'manifest.webmanifest', 'icones/maison-180.png', 'icones/maison-192.png'];
self.addEventListener('install', (e) => e.waitUntil(caches.open(VERSION).then((c) => c.addAll(COQUE.map((u) => new Request(u, {cache: 'reload'})))).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  const coffre = await caches.open(DONNEES);
  for (const k of await caches.keys()) {
    if (k === VERSION || k === DONNEES) continue;
    const vieux = await caches.open(k);
    for (const f of VIVANTS) { const u = new URL(f, self.registration.scope).href, r = await vieux.match(u); if (r && !(await coffre.match(u))) await coffre.put(u, r); }
    await caches.delete(k);
  }
  await self.clients.claim();
})()));
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const cle = e.request.mode === 'navigate' ? new URL('./', self.registration.scope).href : u.origin + u.pathname;
  const vivant = VIVANTS.some((f) => cle === new URL(f, self.registration.scope).href);
  e.respondWith((async () => {
    const cache = await caches.open(vivant ? DONNEES : VERSION), garde = await cache.match(cle);
    if (garde && !vivant) return garde;
    const reseau = fetch(cle, {cache: 'no-cache'}).then((r) => { if (r.ok) e.waitUntil(cache.put(cle, r.clone())); return r; });
    if (!garde) return reseau;
    const attente = new Promise((ok) => setTimeout(ok, 4000)); reseau.catch(() => {});
    try { const r = await Promise.race([reseau, attente]); return r && r.ok ? r : garde; } catch (x) { return garde; }
  })());
});

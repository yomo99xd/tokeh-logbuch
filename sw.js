/* Betrieb ohne Netz: Beim ersten Öffnen legt der Browser alle Dateien auf dem Gerät ab und startet die App danach immer von dort.
   Das geht auch weiter, wenn es die Internetadresse nicht mehr gibt.
   WICHTIG: Nach jeder Änderung an einer Datei VERSION hochzählen, sonst zeigt die App weiter die alte Fassung.
   Einträge und Fotos liegen in der IndexedDB und bleiben davon unberührt. */
const VERSION = '11';
const LAGER = 'tokeh-dateien-' + VERSION;
const SEITE = './';
const DATEIEN = [
  'style.css', 'start.js', 'geraet.js', 'app.js', 'manifest.webmanifest',
  'kopf.webp', 'rumpf.webp', 'schwanz.webp', 'tiere.webp', 'tokeh-ganz.webp', 'tokeh-haengt.webp', 'tokeh-klettert.webp', 'laeufer.webp',
  'schrift-400.woff', 'schrift-700.woff',
  'icon-kopf-180.png', 'icon-kopf-192.png', 'icon-kopf-512.png', 'icon-kopf-maskable.png',
  'ruf.wav'
];

async function ablegen() {
  const lager = await caches.open(LAGER);
  await Promise.all([SEITE, ...DATEIEN].map(async name => {
    const a = await fetch(new Request(name, { cache: 'reload' }));
    if (!a.ok) throw new Error(name + ': ' + a.status);
    // Als frische Antwort ablegen: Eine umgeleitete Antwort nimmt der Browser beim Start der Seite nicht an
    await lager.put(name, new Response(await a.blob(), { headers: { 'content-type': a.headers.get('content-type') || '' } }));
  }));
}

self.addEventListener('install', e => e.waitUntil(ablegen().then(() => self.skipWaiting())));

self.addEventListener('activate', e => e.waitUntil(
  caches.keys()
    .then(n => Promise.all(n.filter(x => x.startsWith('tokeh-dateien-') && x !== LAGER).map(x => caches.delete(x))))
    .then(() => self.clients.claim())
));

self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
  e.respondWith(caches.open(LAGER)
    .then(lager => lager.match(r.mode === 'navigate' ? SEITE : r, { ignoreSearch: true }))
    .then(da => da || fetch(r)));
});

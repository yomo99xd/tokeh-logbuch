/* Betrieb ohne Netz: Beim ersten Öffnen legt der Browser alle Dateien auf dem Gerät ab und startet die App danach immer von dort.
   Das geht auch weiter, wenn es die Internetadresse nicht mehr gibt.
   Von den Geckoarten liegen am Anfang nur die Karten für die Auswahl da. Die übrigen Bilder kommen dazu, sobald jemand die Art wählt.
   WICHTIG: Nach jeder Änderung an einer Datei VERSION hochzählen, sonst zeigt die App weiter die alte Fassung.
   Einträge und Fotos liegen in der IndexedDB und bleiben davon unberührt. */
const VERSION = '14';
const LAGER = 'tokeh-dateien-' + VERSION;
const SEITE = './';
const DATEIEN = [
  'style.css', 'arten.js', 'start.js', 'geraet.js', 'app.js', 'manifest.webmanifest',
  'kopf.webp', 'rumpf.webp', 'schwanz.webp', 'tiere.webp', 'tokeh-ganz.webp', 'tokeh-haengt.webp', 'tokeh-klettert.webp', 'laeufer.webp',
  ...['leopard', 'krone', 'tag', 'fett', 'tokeh', 'riese'].map(a => `arten/${a}/karte.webp`),
  'schrift-400.woff', 'schrift-700.woff',
  'icon-kopf-180.png', 'icon-kopf-192.png', 'icon-kopf-512.png', 'icon-kopf-maskable.png',
  'ruf.wav'
];
const WURZEL = new URL(SEITE, location.href).pathname;
const name = url => new URL(url, location.href).pathname.slice(WURZEL.length);
const istArtbild = n => /^arten\/[a-z]+\/[a-z]+\.webp$/.test(n) && !DATEIEN.includes(n);
const alteLager = async () => (await caches.keys()).filter(n => n.startsWith('tokeh-dateien-') && n !== LAGER);

async function lege(lager, datei) {
  const a = await fetch(new Request(datei, { cache: 'reload' }));
  if (!a.ok) throw new Error(datei + ': ' + a.status);
  // Als frische Antwort ablegen: Eine umgeleitete Antwort nimmt der Browser beim Start der Seite nicht an
  await lager.put(datei, new Response(await a.blob(), { headers: { 'content-type': a.headers.get('content-type') || '' } }));
}

async function ablegen() {
  const lager = await caches.open(LAGER);
  await Promise.all([SEITE, ...DATEIEN].map(d => lege(lager, d)));
  // Bilder der gewählten Art, die schon auf dem Gerät sind, gleich mit erneuern. Fehlt danach eins, holt es die App beim nächsten Start
  const da = new Set();
  for (const n of await alteLager()) for (const r of await (await caches.open(n)).keys()) if (istArtbild(name(r.url))) da.add(name(r.url));
  await Promise.all([...da].map(d => lege(lager, d).catch(() => {})));
}

self.addEventListener('install', e => e.waitUntil(ablegen().then(() => self.skipWaiting())));

self.addEventListener('activate', e => e.waitUntil(
  alteLager().then(n => Promise.all(n.map(x => caches.delete(x)))).then(() => self.clients.claim())
));

// Die App nennt alle Bilder der gewählten Art. Was noch fehlt, kommt hier ins Lager
self.addEventListener('message', e => {
  const bilder = e.data && e.data.bilder;
  if (Array.isArray(bilder)) e.waitUntil(caches.open(LAGER).then(lager => Promise.all(bilder.map(async b => {
    const d = name(b);
    if (istArtbild(d) && !await lager.match(d)) await lege(lager, d).catch(() => {});
  }))));
});

async function antwort(e, r) {
  const lager = await caches.open(LAGER), da = await lager.match(r.mode === 'navigate' ? SEITE : r, { ignoreSearch: true });
  if (da) return da;
  const a = await fetch(r);
  if (a.ok && a.status === 200 && istArtbild(name(r.url))) e.waitUntil(lager.put(name(r.url), a.clone()));
  return a;
}
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method === 'GET' && new URL(r.url).origin === location.origin) e.respondWith(antwort(e, r));
});

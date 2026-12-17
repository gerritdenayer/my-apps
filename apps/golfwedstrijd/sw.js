/* Offline cache voor de Golfwedstrijd-app.
   Werkwijze "eerst netwerk, dan cache": met netwerk krijg je altijd de nieuwste versie van de
   app (en die wordt meteen in de cache gezet), zonder netwerk opent de app uit de cache.
   Verzoeken naar andere sites (JSONBin) worden niet onderschept. Verhoog CACHE_NAAM als je
   bestanden toevoegt of hernoemt. */
const CACHE_NAAM = "golfwedstrijd-v4.6";
const BESTANDEN = [
  "./",
  "index.html",
  "app.js",
  "style.css",
  "baan.json",
  "categorieen.json",
  "teeregels.json",
  "baantestregels.json",
  "opmerkingen.json",
  "manifest.webmanifest",
  "favicon.ico",
  "icons/icon.svg",
  "icons/icon-32.png",
  "icons/icon-180.png",
  "icons/icon-192.png",
  "icons/icon-512.png"
];

self.addEventListener("install", event => {
  event.waitUntil(caches.open(CACHE_NAAM).then(cache => cache.addAll(BESTANDEN)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys()
      .then(namen => Promise.all(namen.filter(n => n.startsWith("golfwedstrijd-") && n !== CACHE_NAAM).map(n => caches.delete(n))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", event => {
  const req = event.request;
  if (req.method !== "GET" || !req.url.startsWith(self.registration.scope)) return;
  event.respondWith(
    fetch(req, { cache: "no-cache" })
      .then(resp => {
        if (resp && resp.ok) {
          const kopie = resp.clone();
          event.waitUntil(caches.open(CACHE_NAAM).then(cache => cache.put(req, kopie)));
        }
        return resp;
      })
      .catch(async () => {
        const cache = await caches.open(CACHE_NAAM);
        const cached = await cache.match(req, { ignoreSearch: true });
        if (cached) return cached;
        if (req.mode === "navigate") {
          const shell = await cache.match("index.html");
          if (shell) return shell;
        }
        return Response.error();
      })
  );
});

const CACHE_NAME = "atom-axis-v1";
const ASSETS = [
  "./",
  "./index.html",
  "./manifest.json",
  "./games/potion-fraction-foundry/index.html",
  "./games/sky-island-sanctuary/index.html",
  "./games/clockwork-kaleidoscope/index.html",
  "./games/cargo-glider-canyon/index.html",
  "./games/robo-sub-rescue/index.html"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS))
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  event.respondWith(
    caches.match(event.request).then((cached) => cached || fetch(event.request))
  );
});

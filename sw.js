// GENERATED into sw.js by scripts/build-sw.js. Edit this template, not sw.js.
const CACHE_NAME = "atom-and-axis-f2a7692a";
const ASSETS = [
  "./",
  "./games.json",
  "./games/bazaar-change-lab/index.html",
  "./games/bazaar-change-lab/levels.json",
  "./games/cargo-glider-canyon/index.html",
  "./games/clockwork-kaleidoscope/index.html",
  "./games/potion-fraction-foundry/index.html",
  "./games/potion-fraction-foundry/potion-game.html",
  "./games/robo-sub-rescue/index.html",
  "./games/sky-island-sanctuary/index.html",
  "./index.html",
  "./js/lab-enhancements.js",
  "./js/portal.js",
  "./manifest.json"
];

// Install: cache files safely without failing if one is missing
self.addEventListener("install", (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      Promise.allSettled(ASSETS.map((url) => cache.add(url)))
    )
  );
});

// Activate: delete old caches
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)))
    ).then(() => self.clients.claim())
  );
});

// Fetch: network first, fall back to cache when offline
self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  event.respondWith(
    fetch(event.request)
      .then((networkResponse) => {
        if (networkResponse && networkResponse.ok) {
          const copy = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
        }
        return networkResponse;
      })
      .catch(() => caches.match(event.request))
  );
});

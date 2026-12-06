const CACHE_NAME = "atom-and-axis-v3";
const ASSETS = [
  "./",
  "./index.html",
  "./manifest.json",
  "./games/potion-fraction-foundry/index.html",
  "./games/sky-island-sanctuary/index.html",
  "./games/clockwork-kaleidoscope/index.html",
  "./games/cargo-glider-canyon/index.html",
  "./games/robo-sub-rescue/index.html",
  "./games/bazaar-change-lab/index.html",
  "./js/lab-enhancements.js"
];

// Install: cache core files safely without failing if one file is still deploying
self.addEventListener("install", (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      Promise.allSettled(ASSETS.map((url) => cache.add(url)))
    )
  );
});

// Activate: delete old v1 caches immediately
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))
      )
    ).then(() => self.clients.claim())
  );
});

// Fetch: Always try live network first; fall back to cache when offline (never throws ERR_FAILED)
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

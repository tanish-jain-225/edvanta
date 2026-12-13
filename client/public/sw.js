// Edvanta Service Worker - Offline Support & Performance Cache
const CACHE_VERSION = "edvanta-v3";
const CACHE_NAME = `${CACHE_VERSION}-all`;

const STATIC_ASSETS = [
  "/",
  "/index.html",
  "/manifest.json",
  "/edvanta-logo.png",
  "/default-avatar.svg",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) =>
        cache.addAll(STATIC_ASSETS).catch((err) => {
          console.debug("[Service Worker] Cache addAll error:", err);
        })
      )
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith("edvanta-") && key !== CACHE_NAME)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);

  if (request.method !== "GET" || url.pathname.startsWith("/api/")) {
    return;
  }

  const isFontOrigin =
    url.href.includes("fonts.googleapis.com") ||
    url.href.includes("fonts.gstatic.com");

  if (url.origin !== self.location.origin && !isFontOrigin) {
    return;
  }

  // 1. HTML navigations: Network-First so fresh deploys take effect right away
  if (request.mode === "navigate" || request.destination === "document") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.status === 200) {
            const clone = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
          }
          return response;
        })
        .catch(() =>
          caches.match(request).then((res) => res || caches.match("/index.html"))
        )
    );
    return;
  }

  // 2. Content-hashed Vite assets (/assets/...): Cache-First for instant loads
  if (url.origin === self.location.origin && url.pathname.startsWith("/assets/")) {
    event.respondWith(
      caches.match(request).then((cached) => {
        if (cached) return cached;
        return fetch(request).then((response) => {
          if (response && response.status === 200) {
            const clone = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
          }
          return response;
        });
      })
    );
    return;
  }

  // 3. Fonts, icons, and manifests: Stale-While-Revalidate
  event.respondWith(
    caches.match(request, { ignoreSearch: true }).then((cachedResponse) => {
      const networkFetch = fetch(request)
        .then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200) {
            const clone = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
          }
          return networkResponse;
        })
        .catch(() => cachedResponse);

      if (cachedResponse) {
        return cachedResponse;
      }

      return networkFetch.then((res) => {
        if (res) return res;
        if (request.destination === "image") {
          return caches.match("/default-avatar.svg");
        }
        return new Response("Offline - Resource not cached", {
          status: 503,
          statusText: "Service Unavailable",
          headers: new Headers({ "Content-Type": "text/plain" }),
        });
      });
    })
  );
});

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});

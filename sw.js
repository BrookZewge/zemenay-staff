const CACHE_NAME = "zemenay-staff-shell-v2";
const SHELL_ASSETS = [
  "./",
  "./index.html",
  "./manifest.json",
  "./logo.png",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/icon-512-maskable.png",
  "./icons/apple-touch-icon.png",
  "./icons/icon.svg"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(SHELL_ASSETS))
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key.startsWith("zemenay-staff-shell-") && key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

function isForbiddenToCache(url) {
  const host = url.hostname.toLowerCase();
  const path = url.pathname.toLowerCase();
  if (
    host.includes("firebaseio.com") ||
    host.includes("firebasedatabase.app") ||
    host.includes("googleapis.com") ||
    host.includes("firebaseapp.com") ||
    url.searchParams.has("auth")
  ) {
    return true;
  }
  // Never cache cross-origin assets or API JSON endpoints
  if (url.origin !== self.location.origin) {
    return true;
  }
  if (path.endsWith(".json") && !path.endsWith("/manifest.json")) {
    return true;
  }
  return false;
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  const url = new URL(req.url);
  if (isForbiddenToCache(url)) {
    // Pass straight to network without touching caches
    return;
  }

  // Network-first for HTML navigations so staff receive updates immediately
  if (req.mode === "navigate" || url.pathname.endsWith("/") || url.pathname.endsWith("/index.html")) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.ok && res.type === "basic") {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put("./index.html", copy));
          }
          return res;
        })
        .catch(() => caches.match("./index.html").then((cached) => cached || caches.match("./")))
    );
    return;
  }

  // Cache-first for static shell assets (icons & manifest)
  event.respondWith(
    caches.match(req).then((cached) => {
      if (cached) return cached;
      return fetch(req).then((res) => {
        if (res && res.ok && res.type === "basic") {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
        }
        return res;
      });
    })
  );
});

// Pinpoint Toronto service worker: offline play and faster repeat visits.
// - App pages: network first, falling back to cache (so a new puzzle shows
//   up as soon as you're online, and the last one works offline).
// - Static assets (/_next/static, icons, MapLibre worker): cache first.
// - Map tiles, styles, fonts and Wikimedia photos: stale-while-revalidate,
//   capped so the cache doesn't grow forever.
const VERSION = "v1";
const PAGES = `pages-${VERSION}`;
const STATIC = `static-${VERSION}`;
const RUNTIME = `runtime-${VERSION}`;
const PRECACHE = ["/", "/play", "/practice", "/explore", "/manifest.webmanifest", "/maplibre/maplibre-gl-worker.mjs"];
const RUNTIME_HOSTS = ["tiles.openfreemap.org", "upload.wikimedia.org", "thumb.wikimedia.org"];
const RUNTIME_MAX = 1500;

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(PAGES).then((c) => c.addAll(PRECACHE)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => !k.endsWith(VERSION)).map((k) => caches.delete(k))),
    ).then(() => self.clients.claim()),
  );
});

async function trim(cacheName, max) {
  const c = await caches.open(cacheName);
  const keys = await c.keys();
  for (let i = 0; i < keys.length - max; i++) await c.delete(keys[i]);
}

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  if (url.origin === self.location.origin) {
    if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icons/") || url.pathname.startsWith("/maplibre/")) {
      e.respondWith(
        caches.match(req).then(
          (hit) => hit || fetch(req).then((res) => {
            const copy = res.clone();
            caches.open(STATIC).then((c) => c.put(req, copy));
            return res;
          }),
        ),
      );
      return;
    }
    if (req.mode === "navigate") {
      e.respondWith(
        fetch(req)
          .then((res) => {
            const copy = res.clone();
            caches.open(PAGES).then((c) => c.put(req, copy));
            return res;
          })
          .catch(() => caches.match(req).then((hit) => hit || caches.match("/"))),
      );
    }
    return;
  }

  if (RUNTIME_HOSTS.includes(url.hostname)) {
    e.respondWith(
      caches.open(RUNTIME).then(async (c) => {
        const hit = await c.match(req);
        const net = fetch(req)
          .then((res) => {
            if (res.ok || res.type === "opaque") {
              c.put(req, res.clone());
              trim(RUNTIME, RUNTIME_MAX);
            }
            return res;
          })
          .catch(() => hit);
        return hit || net;
      }),
    );
  }
});

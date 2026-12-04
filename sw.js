const CACHE_NAME = "chinese-game-v5";

const PRECACHE_URLS = [
  "./",
  "index.html",
  "style.css",
  "game.js",
  "data.js",
  "music.js",
  "data/lessons/lessons.js",
  "js/lessons/exercises.js",
  "js/lessons/session.js",
  "js/lessons/progress.js",
  "js/lessons/ui.js",
  "js/options.js",
  "js/hanzi/catalog.js",
  "js/hanzi/list.js",
  "js/hanzi/detail.js",
  "js/vendor/hanzi-writer.min.js",
  "hanzi.html",
  "manifest.json",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "icons/icon-maskable-192.png",
  "icons/icon-maskable-512.png",
];

// Archivos de código/contenido: se piden siempre a la red primero para que
// las actualizaciones (nuevos caracteres, canciones, lógica) se vean de
// inmediato; si no hay conexión, se usa la copia en caché.
const NETWORK_FIRST_RE = /\.(html|js|css|json)$/;

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE_URLS)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE_NAME && key !== STROKE_CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

// Datos de trazos de Hanzi Writer (uno por carácter, en jsDelivr). Se guardan
// al verlos por primera vez para que la ficha funcione después sin conexión,
// en una caché propia que no se borra al publicar una nueva versión de la app.
const STROKE_DATA_RE = /^\/npm\/hanzi-writer-data@/;
const STROKE_CACHE = "hanzi-trazos-v1";

function networkFirst(req) {
  // Las páginas (p. ej. hanzi.html?c=字) se guardan sin la query: una sola
  // copia sirve para cualquier carácter cuando no hay conexión.
  const key = req.mode === "navigate" ? new URL(req.url).pathname : req;
  return fetch(req, { cache: "no-store" })
    .then((res) => {
      if (res.ok) {
        const copy = res.clone();
        caches.open(CACHE_NAME).then((cache) => cache.put(key, copy));
      }
      return res;
    })
    .catch(() => caches.match(key, { ignoreSearch: true }));
}

function cacheFirst(req, cacheName = CACHE_NAME) {
  return caches.match(req).then((cached) => {
    if (cached) return cached;
    return fetch(req).then((res) => {
      if (res.ok) {
        const copy = res.clone();
        caches.open(cacheName).then((cache) => cache.put(req, copy));
      }
      return res;
    });
  });
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  const url = new URL(req.url);
  if (req.method !== "GET") return;
  if (url.hostname === "cdn.jsdelivr.net" && STROKE_DATA_RE.test(url.pathname)) {
    event.respondWith(cacheFirst(req, STROKE_CACHE));
    return;
  }
  if (url.origin !== self.location.origin) return;

  const isAppShell = req.mode === "navigate" || url.pathname === "/" || NETWORK_FIRST_RE.test(url.pathname);

  event.respondWith(isAppShell ? networkFirst(req) : cacheFirst(req));
});

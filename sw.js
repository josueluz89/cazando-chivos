// Drinkers · service worker PWA.
// - App shell: cache-first (la web abre sin conexión).
// - app.json en vivo: network-first (cartelera fresca; copia en caché si no hay red).
// - Afiches: stale-while-revalidate.
const VERSION = "drinkers-v7"; // subir en cada subida web
const SHELL = [
  "./", "./index.html", "./manifest.webmanifest",
  "./css/base.css", "./css/layout.css", "./css/components.css",
  "./js/app.js", "./js/config.js", "./js/utils.js", "./js/state.js",
  "./js/api.js", "./js/actions.js", "./js/filters.js", "./js/components.js", "./js/views.js",
  "./icons/icon.svg", "./icons/icon-192.png", "./icons/icon-512.png", "./video/drinkers-brindis.mp4",
  "./data/app.json",
];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== "GET") return;

  // Datos en vivo: red primero, caché como respaldo.
  if (url.pathname.endsWith("/data/app.json")) {
    event.respondWith(
      fetch(event.request)
        .then((res) => {
          const copy = res.clone();
          caches.open(VERSION).then((c) => c.put(event.request, copy));
          return res;
        })
        .catch(() => caches.match(event.request).then((r) => r || caches.match("./data/app.json")))
    );
    return;
  }

  // Afiches e imágenes: servir de caché y refrescar detrás.
  if (event.request.destination === "image") {
    event.respondWith(
      caches.match(event.request).then((cached) => {
        const network = fetch(event.request).then((res) => {
          if (res.ok) caches.open(VERSION).then((c) => c.put(event.request, res.clone()));
          return res;
        }).catch(() => cached);
        return cached || network;
      })
    );
    return;
  }

  // Resto (shell): caché primero, red de respaldo y navegación al index.
  event.respondWith(
    caches.match(event.request, { ignoreSearch: true }).then((cached) =>
      cached || fetch(event.request).catch(() =>
        event.request.mode === "navigate" ? caches.match("./index.html") : Response.error()
      )
    )
  );
});

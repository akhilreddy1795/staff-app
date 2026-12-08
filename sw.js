// Staff App wrapper service worker (Dec 8, 2026, suggestions item 41).
// Purpose: satisfy Chrome's installability criteria so the wrapper page can
// offer a one-tap Install. It caches ONLY the wrapper shell (this page, the
// manifest, the icons). It NEVER caches or intercepts the Apps Script app
// inside the iframe — that traffic is cross-origin and passes straight to
// the network, as does everything else that is not a shell file.
var CACHE = "staff-app-shell-v1";
var SHELL_PATHS = [
  "/staff-app/",
  "/staff-app/index.html",
  "/staff-app/manifest.webmanifest",
  "/staff-app/icon-192.png",
  "/staff-app/icon-512.png",
  "/staff-app/icon-maskable-512.png"
];

self.addEventListener("install", function (e) {
  e.waitUntil(
    caches.open(CACHE)
      .then(function (c) { return c.addAll(SHELL_PATHS); })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener("activate", function (e) {
  e.waitUntil(
    caches.keys()
      .then(function (keys) {
        return Promise.all(keys.map(function (k) {
          return k === CACHE ? null : caches.delete(k);
        }));
      })
      .then(function () { return self.clients.claim(); })
  );
});

self.addEventListener("fetch", function (e) {
  if (e.request.method !== "GET") return;
  var url = new URL(e.request.url);
  if (url.origin !== self.location.origin) return; // Apps Script iframe etc.: untouched
  if (SHELL_PATHS.indexOf(url.pathname) === -1) return; // anything else (incl. manager console): untouched

  if (e.request.mode === "navigate") {
    // The wrapper page itself: network first so a wrapper update lands
    // immediately; the cache is only an offline fallback.
    e.respondWith(
      fetch(e.request)
        .then(function (res) {
          var copy = res.clone();
          caches.open(CACHE).then(function (c) { c.put("/staff-app/index.html", copy); });
          return res;
        })
        .catch(function () { return caches.match("/staff-app/index.html"); })
    );
    return;
  }

  // Icons + manifest: cache first (they change only with a CACHE version bump).
  e.respondWith(
    caches.match(e.request).then(function (hit) { return hit || fetch(e.request); })
  );
});

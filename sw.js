/* Neon City Fullscreen Player — service worker (site root)
   Living at the root lets this worker control the player page itself,
   which is what Chrome requires before it will offer Install /
   Add to Home screen. It also keeps the player shell available
   offline after the first visit. */
var CACHE = 'neon-city-player-v3';

function shellUrls() {
  return [
    new URL('index.html', self.location.href).href,
    new URL('assets/manifest.webmanifest', self.location.href).href,
    new URL('assets/icon-192.png', self.location.href).href,
    new URL('assets/icon-512.png', self.location.href).href,
    new URL('assets/icon-512-maskable.png', self.location.href).href,
    new URL('assets/apple-touch-icon.png', self.location.href).href,
    /* The DOSBox engine ships with the app now — cache it on install so
       Add-a-game (DOS) works offline after the first visit. */
    new URL('dosbox/js-dos.js', self.location.href).href,
    new URL('dosbox/wdosbox.js', self.location.href).href,
    new URL('dosbox/wdosbox.wasm.js', self.location.href).href
  ];
}

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE).then(function (cache) {
      return cache.addAll(shellUrls());
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (k) {
        return k === CACHE ? null : caches.delete(k);
      }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (event) {
  var req = event.request;
  if (req.method !== 'GET') return;
  /* Page loads: network first so updates arrive, cache as offline fallback. */
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req).then(function (res) {
        var copy = res.clone();
        caches.open(CACHE).then(function (cache) { cache.put(req, copy); });
        return res;
      }).catch(function () {
        return caches.match(req).then(function (hit) {
          return hit || caches.match(new URL('index.html', self.location.href).href);
        });
      })
    );
    return;
  }
  /* Everything else: cache first, then network (and remember it).
     The DOSBox engine is pre-cached from the app's own files above; this
     still catches anything else loaded at runtime. */
  event.respondWith(
    caches.match(req).then(function (hit) {
      if (hit) return hit;
      return fetch(req).then(function (res) {
        if (res && (res.status === 200 || res.type === 'opaque')) {
          var copy = res.clone();
          caches.open(CACHE).then(function (cache) { cache.put(req, copy); });
        }
        return res;
      });
    })
  );
});

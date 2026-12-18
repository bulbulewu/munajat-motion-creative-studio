/* Munajat Motion Video Studio — service worker (Phase 37).
   Offline shell for the Home dashboard only: precaches the small core
   assets, network-first for pages, cache-first + background refresh for
   static assets. Never caches API calls, non-GET requests, cross-origin
   responses, or video files. Bump CACHE on every release. */
'use strict';
var CACHE = 'munajat-pwa-v1.5.0-phase45';
var CORE = [
  './',
  './index.html',
  './manifest.json',
  './css/app-theme.css',
  './css/home.css',
  './css/munajat-motion-ui.css?v=20261216-2234',
  './js/munajat-motion-ui.js?v=20261216-2234',
  './js/app-font-size.js',
  './js/app-theme.js',
  './js/pwa-install.js',
  './js/home.js',
  './css/phase44.css',
  './js/phase44-library.js',
  './js/phase44-tools.js',
  './js/phase45-bg-picker.js',
  './js/munajat-whatsnew.js',
  './js/phase34-tools.js',
  './js/phase35-tools.js',
  './js/phase36-tools.js',
  './js/phase37-tools.js',
  './js/phase37b-tools.js',
  './motion_creator_2_gaps16.js',
  './talking-head/talking-head.html',
  './talking-head/talking-head.js',
  './cartoon-studio-2/cs2-data.js',
  './motionz-pro/motionz-pro.html',
  './motionz-pro/motionz-pro.js',
  './munajat-easy-motion/munajat-easy-motion.html',
  './munajat-easy-motion/munajat-easy-motion.js',
  './munajat-easy-motion/easy-motion-data.js',
  './js/easy-motion-embed.js',
  './assets/munajat-logo-icon.png',
  './assets/icon-192.png',
  './assets/icon-512.png',
  './assets/maskable-512.png',
  './assets/examples/poster-cha-er-bil.webp',
  './assets/examples/poster-tuntun-proshno.webp',
  './assets/examples/poster-english-bazar.webp',
  './assets/examples/poster-biggan-gach.webp'
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE).then(function (cache) {
      /* Individual failures must not block the whole install. */
      return Promise.all(CORE.map(function (url) {
        return cache.add(url).catch(function () {});
      }));
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (key) {
        if (key.indexOf('munajat-pwa-') === 0 && key !== CACHE) return caches.delete(key);
        return null;
      }));
    }).then(function () { return self.clients.claim(); })
  );
});

function isStaticAsset(url) {
  return /\.(css|js|json|png|jpe?g|webp|svg|ico|woff2?|ttf)$/i.test(url.pathname);
}

self.addEventListener('fetch', function (event) {
  var req = event.request;
  if (req.method !== 'GET') return;
  var url;
  try { url = new URL(req.url); } catch (e) { return; }
  if (url.origin !== self.location.origin) return;      /* cross-origin: network only */
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return;
  if (url.pathname.indexOf('/api/') !== -1) return;      /* API: never cache */
  if (/\.(webm|mp4|mov|mp3|wav|ogg)$/i.test(url.pathname)) return; /* media: network only */

  var isPage = req.mode === 'navigate'
    || (req.headers.get('accept') || '').indexOf('text/html') !== -1
    || /\.html$/i.test(url.pathname)
    || /version\.json$/i.test(url.pathname);

  if (isPage) {
    /* Network-first so updates arrive immediately; cache is the offline fallback. */
    event.respondWith(
      fetch(req).then(function (res) {
        if (res && res.ok) {
          var copy = res.clone();
          caches.open(CACHE).then(function (cache) { cache.put(req, copy); }).catch(function () {});
        }
        return res;
      }).catch(function () {
        return caches.match(req, { ignoreSearch: true }).then(function (hit) {
          return hit || caches.match('./index.html', { ignoreSearch: true });
        });
      })
    );
    return;
  }

  if (!isStaticAsset(url)) return;
  /* Cache-first with background refresh (stale-while-revalidate). */
  event.respondWith(
    caches.match(req, { ignoreSearch: false }).then(function (hit) {
      var refresh = fetch(req).then(function (res) {
        if (res && res.ok) {
          var copy = res.clone();
          caches.open(CACHE).then(function (cache) { cache.put(req, copy); }).catch(function () {});
        }
        return res;
      }).catch(function () { return hit; });
      return hit || refresh;
    })
  );
});

/* 实习日志 Pro · Service Worker
   页面缓存优先，后台更新；新版本安装时预取最新 HTML，避免弱网卡住。 */
var CACHE = 'sjlog-pwa-v5';
var ASSETS = [
  './manifest.json',
  './icon-192.png',
  './icon-512.png',
  './icon-maskable-512.png',
  './apple-touch-icon.png'
];

function ft(u, ms) {
  var c = new AbortController();
  var t = setTimeout(function () { c.abort(); }, ms);
  return fetch(new Request(u, { cache: 'reload', signal: c.signal }))
    .then(function (r) { clearTimeout(t); return r; })
    .catch(function () { clearTimeout(t); return null; });
}

self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(CACHE).then(function (c) {
      var list = ASSETS.concat(['./index.html', './']);
      return Promise.all(list.map(function (u) {
        return ft(u, 6000).then(function (r) {
          if (r && r.ok) return c.put(u, r);
        });
      }));
    }).then(function () {
      return self.skipWaiting();
    })
  );
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) {
        return k !== CACHE;
      }).map(function (k) {
        return caches.delete(k);
      }));
    }).then(function () {
      return self.clients.claim();
    })
  );
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;

  var url;
  try { url = new URL(req.url); } catch (err) { return; }
  if (url.origin !== location.origin) return;

  if (req.mode === 'navigate') {
    e.respondWith(
      caches.match('./index.html').then(function (hit) {
        var net = fetch(req).then(function (res) {
          if (res && res.ok) {
            var cp = res.clone();
            caches.open(CACHE).then(function (c) { c.put('./index.html', cp); });
          }
          return res;
        });
        if (hit) {
          net.catch(function () {});
          return hit;
        }
        return net.catch(function () {
          return caches.match('./');
        });
      })
    );
    return;
  }

  e.respondWith(
    caches.match(req).then(function (hit) {
      if (hit) return hit;
      return fetch(req).then(function (res) {
        if (res && res.status === 200 && res.type === 'basic') {
          var cp = res.clone();
          caches.open(CACHE).then(function (c) { c.put(req, cp); });
        }
        return res;
      });
    })
  );
});

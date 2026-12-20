/* MusicFind Service Worker — 静态资源缓存：缓存优先 + 后台更新，二次访问秒开 */
var CACHE = 'musicfind-v11';
var CORE = ['/', '/index.html', '/core.min.js', '/favicon.ico', '/img/quark.png', '/img/baidu.png', '/img/favicon.svg'];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) {
    return Promise.all(CORE.map(function (u) {
      return fetch(new Request(u, { cache: 'reload' })).then(function (res) { if (res && res.ok) return c.put(u, res); }).catch(function () {});
    }));
  }));
  self.skipWaiting();
});

self.addEventListener('message', function (e) {
  if (e.data && e.data.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.map(function (k) { return k === CACHE ? null : caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.origin !== location.origin) return; // 外链头像/统计不拦截
  e.respondWith(
    caches.open(CACHE).then(function (cache) {
      return cache.match(req, { ignoreSearch: true }).then(function (cached) {
        // 后台向网络拉最新版本并写回缓存（失败静默忽略，继续用缓存）
        var network = fetch(req).then(function (res) {
          if (res && res.ok && res.type === 'basic') cache.put(req, res.clone());
          return res;
        });
        if (cached) {
          e.waitUntil(network.catch(function () {}));
          return cached; // 命中缓存立即返回，二次访问秒开
        }
        return network.catch(function () {
          if (req.mode === 'navigate') return cache.match('/index.html').then(function (r) { return r || Response.error(); });
          return Response.error();
        });
      });
    })
  );
});

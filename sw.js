var C = 'stw-slides-v1';
var ASSETS = ['./', 'index.html', 'style.css', 'app.js', 'slides.js', 'manifest.json', '27-icon-192.png', '28-icon-512.png', '29-icon-maskable-512.png', '4-apple-touch-icon.png'];
self.addEventListener('install', function (e) {
  e.waitUntil(fetch('slides.js', { cache: 'reload' }).then(function (r) { return r.text(); }).then(function (t) {
    var m = t.match(/"src":"([^"]+)"/g) || [];
    m.forEach(function (x) { ASSETS.push(x.slice(7, -1)); });
    return caches.open(C).then(function (c) {
      return Promise.all(ASSETS.map(function (a) {
        return fetch(a, { cache: 'reload' }).then(function (r) { if (r && r.ok) return c.put(a, r); }).catch(function () {});
      }));
    });
  }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k !== C; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET') return;
  if (e.request.mode === 'navigate') {
    e.respondWith(fetch(e.request, { cache: 'reload' }).then(function (res) {
      var cp = res.clone(); caches.open(C).then(function (c) { c.put(e.request, cp); }); return res;
    }).catch(function () { return caches.match(e.request).then(function (r) { return r || caches.match('index.html'); }); }));
    return;
  }
  e.respondWith(caches.match(e.request).then(function (r) {
    var net = fetch(e.request).then(function (res) {
      var cp = res.clone(); caches.open(C).then(function (c) { c.put(e.request, cp); }); return res;
    }).catch(function () { return r; });
    return r || net;
  }));
});

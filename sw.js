/* BEC · service worker
   - Hace que BEC se pueda instalar en celular, tableta y computadora.
   - Abre la versión nueva primero y, sin internet, muestra la última guardada.
   - No toca Supabase ni ninguna otra dirección externa, ni el panel admin.html.
   - Recibe notificaciones push y abre BEC al tocarlas.
   Para forzar que todos reciban una versión nueva, cambia el número de VERSION. */
var VERSION = 'bec-v5';
var CORE = ['./', 'index.html', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'apple-touch-icon.png', 'badge-96.png'];

self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(VERSION).then(function (c) {
      /* uno por uno: si falta un archivo, igual se instala */
      return Promise.all(CORE.map(function (u) {
        return c.add(new Request(u, { cache: 'reload' })).catch(function () {});
      }));
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (ks) {
      return Promise.all(ks.filter(function (k) { return k !== VERSION; }).map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (e) {
  var req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;   /* Supabase, fuentes, etc.: directo a internet */
  if (/\/admin\.html$/.test(url.pathname)) return;                           /* el panel siempre va directo */

  /* Páginas: primero la red; sin internet, la última copia guardada */
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req).then(function (res) {
        if (res && res.ok) { var cp = res.clone(); caches.open(VERSION).then(function (c) { c.put('index.html', cp); }); }
        return res;
      }).catch(function () {
        return caches.match('index.html').then(function (r) { return r || caches.match('./'); });
      })
    );
    return;
  }

  /* Iconos y demás archivos: usa la copia guardada y la actualiza en segundo plano */
  e.respondWith(
    caches.match(req).then(function (hit) {
      var net = fetch(req).then(function (res) {
        if (res && res.ok) { var cp = res.clone(); caches.open(VERSION).then(function (c) { c.put(req, cp); }); }
        return res;
      }).catch(function () { return hit; });
      return hit || net;
    })
  );
});

/* ===== Notificaciones push ===== */
self.addEventListener('push', function (e) {
  var d = {};
  try { d = e.data ? e.data.json() : {}; }
  catch (x) { try { d = { body: e.data.text() }; } catch (y) { d = {}; } }
  var title = d.title || 'BEC';
  var opts = {
    body: d.body || '',
    icon: 'icon-192.png',
    badge: 'badge-96.png',
    data: { url: d.url || './' }
  };
  /* siempre se muestra algo (iPhone y Chrome lo exigen) */
  e.waitUntil(self.registration.showNotification(title, opts));
});

self.addEventListener('notificationclick', function (e) {
  e.notification.close();
  var target;
  try { target = new URL((e.notification.data && e.notification.data.url) || './', self.registration.scope).href; }
  catch (x) { target = self.registration.scope; }
  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (list) {
      for (var i = 0; i < list.length; i++) {
        if (list[i].url.indexOf(self.registration.scope) === 0) {
          return list[i].focus().then(function (w) {
            if (w && 'navigate' in w) return w.navigate(target).catch(function () {});
          });
        }
      }
      return self.clients.openWindow(target);
    })
  );
});

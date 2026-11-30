/* BEC · service worker
   - Guarda el "cascarón" de la app para abrirla sin conexión.
   - index.html: red primero (así las actualizaciones llegan), caché como respaldo.
   - Fuentes y librerías de CDN: caché con actualización en segundo plano.
   - NUNCA toca Supabase (auth, base de datos, storage) ni peticiones que no sean GET.
   Para publicar una versión nueva de estos archivos, sube el número de VERSION. */
var VERSION = 'bec-v1';
var SHELL = ['./', 'index.html', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png'];
var CDN = ['fonts.googleapis.com', 'fonts.gstatic.com', 'cdn.jsdelivr.net', 'unpkg.com', 'cdnjs.cloudflare.com'];

self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(VERSION).then(function (c) {
      /* un archivo que falle no debe impedir la instalación */
      return Promise.all(SHELL.map(function (u) { return c.add(u).catch(function () {}); }));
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

function guardar(req, res) {
  if (res && (res.ok || res.type === 'opaque')) {
    var copia = res.clone();
    caches.open(VERSION).then(function (c) { c.put(req, copia); }).catch(function () {});
  }
  return res;
}

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url;
  try { url = new URL(req.url); } catch (x) { return; }
  if (url.protocol !== 'https:' && url.hostname !== 'localhost') return;

  /* Páginas: red primero, caché como respaldo sin conexión */
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req).then(function (r) { return guardar(new Request('index.html'), r); })
        .catch(function () {
          return caches.match('index.html').then(function (r) { return r || caches.match('./'); });
        })
    );
    return;
  }

  var mismoOrigen = url.origin === self.location.origin;
  var esCdn = CDN.indexOf(url.hostname) !== -1;
  if (!mismoOrigen && !esCdn) return;               /* Supabase y demás: directo a la red */

  /* Recursos estáticos: caché primero y se refresca en segundo plano */
  e.respondWith(
    caches.match(req).then(function (hit) {
      var red = fetch(req).then(function (r) { return guardar(req, r); }).catch(function () { return hit; });
      return hit || red;
    })
  );
});

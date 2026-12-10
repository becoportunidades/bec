/* ===== BEC · Auto-actualización instantánea =====
   Al subir archivos a GitHub, cada dispositivo abierto se actualiza solo,
   sin salir, sin cerrar sesión y sin tocar nada:
   - Si solo cambió el diseño (CSS): se aplica al instante, sin recargar.
   - Si cambió código (JS) o index.html: se recarga solo en la misma pantalla
     (la sesión y la ruta se conservan).
   Revisa cada 10 s mientras la app está visible, y de inmediato al volver a ella. */
(function () {
  "use strict";
  if (window.__becAuto2) return; window.__becAuto2 = 1;
  var KEY = "bec_sig_v2", EVERY = 10000, MIN = 3000, WAIT_MAX = 30000;
  var busy = false, last = 0, esperaDesde = 0;

  function sello(u) { return u + (u.indexOf("?") > -1 ? "&" : "?") + "_t=" + Date.now(); }

  function urls() {
    var seen = {}, out = [];
    function add(u) {
      try {
        var a = new URL(u, location.href);
        if (a.origin !== location.origin) return;
        a.hash = ""; a.search = "";
        if (!seen[a.href]) { seen[a.href] = 1; out.push(a.href); }
      } catch (e) {}
    }
    add(location.href.split("#")[0].split("?")[0]);
    [].forEach.call(document.querySelectorAll("script[src],link[rel=stylesheet][href],link[rel=manifest][href]"), function (n) {
      add(n.getAttribute("src") || n.getAttribute("href"));
    });
    return out;
  }

  function firma(u) {
    return fetch(sello(u), { method: "HEAD", cache: "no-store" }).then(function (r) {
      if (!r.ok) return null;
      var h = r.headers;
      return (h.get("etag") || h.get("last-modified") || "") + "|" + (h.get("content-length") || "");
    }).catch(function () { return null; });
  }

  function leer() { try { return JSON.parse(localStorage.getItem(KEY) || "null"); } catch (e) { return null; } }
  function guardar(o) { try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) {} }
  function esCss(u) { return /\.css(\?|$)/i.test(u); }
  function sinQ(u) { return u.split("?")[0]; }

  function ocupado() {
    var a = document.activeElement, t = a && a.tagName;
    if ((t === "INPUT" || t === "TEXTAREA") && a.value) return true;
    return false;
  }

  /* CSS en caliente: sin recargar */
  function cambiarCss(u, marca) {
    var links = document.querySelectorAll("link[rel=stylesheet]");
    for (var i = 0; i < links.length; i++) {
      var old = links[i], h;
      try { h = new URL(old.getAttribute("href"), location.href).href; } catch (e) { continue; }
      if (sinQ(h) !== sinQ(u)) continue;
      var nl = old.cloneNode();
      nl.href = sinQ(u) + "?v=" + encodeURIComponent(marca);
      nl.onload = function (o) { return function () { if (o.parentNode) o.parentNode.removeChild(o); }; }(old);
      nl.onerror = function (n) { return function () { if (n.parentNode) n.parentNode.removeChild(n); }; }(nl);
      old.parentNode.insertBefore(nl, old.nextSibling);
    }
  }

  function limpiarCaches() {
    var p = [];
    try {
      if (navigator.serviceWorker && navigator.serviceWorker.getRegistrations) {
        p.push(navigator.serviceWorker.getRegistrations().then(function (rs) {
          return Promise.all(rs.map(function (r) { return r.update().catch(function () {}); }));
        }).catch(function () {}));
      }
      if (window.caches && caches.keys) {
        p.push(caches.keys().then(function (ks) { return Promise.all(ks.map(function (k) { return caches.delete(k); })); }).catch(function () {}));
      }
    } catch (e) {}
    return Promise.all(p);
  }

  function aplicar(cambios, nueva) {
    var soloCss = cambios.every(esCss);
    if (soloCss) {
      cambios.forEach(function (u) { cambiarCss(u, nueva[u]); });
      guardar(nueva);
      return;
    }
    limpiarCaches().then(function () {
      return Promise.all(cambios.map(function (u) { return fetch(u, { cache: "reload" }).catch(function () {}); }));
    }).then(function () {
      guardar(nueva);
      location.reload();
    });
  }

  function revisar(forzar) {
    var now = Date.now();
    if (busy || (!forzar && now - last < MIN) || navigator.onLine === false) return;
    busy = true; last = now;
    var lista = urls();
    Promise.all(lista.map(firma)).then(function (fs) {
      var nueva = {}, cambios = [], vieja = leer();
      lista.forEach(function (u, i) { if (fs[i] !== null) nueva[u] = fs[i]; });
      if (!vieja) { guardar(nueva); return; }
      Object.keys(nueva).forEach(function (u) { if (vieja[u] !== nueva[u]) cambios.push(u); });
      /* archivos que ya no existen en la lista: ignorar; nuevos: contar como cambio */
      if (!cambios.length) { esperaDesde = 0; return; }
      if (!esCssTodo(cambios) && ocupado()) {
        if (!esperaDesde) esperaDesde = now;
        if (now - esperaDesde < WAIT_MAX) return; /* reintenta en el siguiente ciclo */
      }
      esperaDesde = 0;
      aplicar(cambios, nueva);
    }).catch(function () {}).then(function () { busy = false; });
  }
  function esCssTodo(c) { return c.every(esCss); }

  document.addEventListener("visibilitychange", function () { if (!document.hidden) revisar(true); });
  window.addEventListener("focus", function () { revisar(true); });
  window.addEventListener("online", function () { revisar(true); });
  window.addEventListener("pageshow", function () { revisar(true); });
  document.addEventListener("resume", function () { revisar(true); });
  setInterval(function () { if (!document.hidden) revisar(); }, EVERY);
  setTimeout(function () { revisar(true); }, 1500);
})();

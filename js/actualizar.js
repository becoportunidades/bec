/* ===== Actualización automática =====
   Cada 90 s (y al volver a la app) compara la "huella" de los archivos de la app en el servidor
   (ETag / Last-Modified). Si cambió algo, limpia cachés y recarga sola, sin deslizar ni cerrar sesión.
   - No recarga mientras la persona escribe en un campo o tiene un panel abierto: espera a que termine.
   - Máximo 3 recargas automáticas por hora (protección contra bucles). */
(function () {
  var h0 = location.hostname;
  if (location.protocol !== "https:" && h0 !== "localhost" && h0 !== "127.0.0.1") return;

  var KEY = "bec_build_fp", TRIES = "bec_build_reloads", CADA = 90 * 1000, MAX_HORA = 3;
  var trabajando = false;

  function rutas() {
    var out = [location.pathname], visto = {};
    [].forEach.call(document.querySelectorAll("script[src],link[rel=stylesheet][href]"), function (el) {
      try {
        var x = new URL(el.src || el.href, location.href);
        if (x.origin === location.origin) out.push(x.pathname);
      } catch (e) {}
    });
    return out.filter(function (u) { return visto[u] ? false : (visto[u] = 1); });
  }

  function hash(s) {
    var x = 5381, i = s.length;
    while (i) x = (x * 33) ^ s.charCodeAt(--i);
    return (x >>> 0).toString(36);
  }

  function huella() {
    return Promise.all(rutas().map(function (u) {
      return fetch(u + "?_=" + Date.now(), { method: "HEAD", cache: "no-store", credentials: "same-origin" })
        .then(function (r) {
          if (!r.ok) throw new Error("http " + r.status);
          var e = (r.headers.get("etag") || "").replace(/^W\//, "");
          return u + "=" + (e || r.headers.get("last-modified") || r.headers.get("content-length") || "?");
        });
    })).then(function (p) { return hash(p.join("|")); });
  }

  function seguro() {
    var a = document.activeElement;
    if (a && (/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) || a.isContentEditable)) return false;
    var ov = document.getElementById("ov");
    if (ov && ov.classList.contains("on")) return false;
    return true;
  }

  function limpiar() {
    var p = Promise.resolve();
    if (window.caches && caches.keys) {
      p = caches.keys().then(function (ks) {
        return Promise.all(ks.map(function (k) { return caches.delete(k); }));
      });
    }
    return p.then(function () {
      return Promise.all(rutas().map(function (u) {
        return fetch(u, { cache: "reload", credentials: "same-origin" }).catch(function () {});
      }));
    });
  }

  function aplicar(fp) {
    if (trabajando) return;
    trabajando = true;
    (function esperar() {
      if (!seguro()) { setTimeout(esperar, 4000); return; }
      var ahora = Date.now(), lista = [];
      try { lista = JSON.parse(localStorage.getItem(TRIES) || "[]").filter(function (t) { return ahora - t < 3600000; }); } catch (e) {}
      if (lista.length >= MAX_HORA) { trabajando = false; return; }
      lista.push(ahora);
      try { localStorage.setItem(TRIES, JSON.stringify(lista)); localStorage.setItem(KEY, fp); } catch (e) {}
      try { soon2("Actualizando BEC…"); } catch (e) {}
      setTimeout(function () {
        limpiar().then(function () { location.reload(); }, function () { location.reload(); });
      }, 500);
    })();
  }

  function revisar() {
    if (trabajando || document.hidden || navigator.onLine === false) return Promise.resolve();
    try {
      if (navigator.serviceWorker && navigator.serviceWorker.getRegistrations) {
        navigator.serviceWorker.getRegistrations().then(function (rs) { rs.forEach(function (r) { r.update().catch(function () {}); }); }).catch(function () {});
      }
    } catch (e) {}
    return huella().then(function (fp) {
      var base = null;
      try { base = localStorage.getItem(KEY); } catch (e) {}
      if (base === null) { try { localStorage.setItem(KEY, fp); } catch (e) {} return; }
      if (base !== fp) aplicar(fp);
    }).catch(function () {});
  }

  window.becActualizar = { revisar: revisar };
  setTimeout(revisar, 4000);
  setInterval(revisar, CADA);
  document.addEventListener("visibilitychange", function () { if (!document.hidden) setTimeout(revisar, 800); });
  window.addEventListener("focus", function () { setTimeout(revisar, 800); });
  window.addEventListener("online", function () { setTimeout(revisar, 800); });
})();

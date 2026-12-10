/* ===== BEC · Auto-actualización =====
   Cuando subes archivos nuevos a GitHub, cada dispositivo abierto (celular, PC,
   app instalada) detecta el cambio, descarga los archivos nuevos y recarga solo.
   Revisa: al abrir, al volver a la app, al recuperar internet y cada 90 s. */
(function () {
  "use strict";
  if (window.__becAuto) return; window.__becAuto = 1;
  var KEY = "bec_sig_v1", EVERY = 90000, busy = false, last = 0;

  function urls() {
    var set = {}, base = location.href.split("#")[0].split("?")[0], out = [];
    function add(u) {
      try {
        var a = new URL(u, location.href);
        if (a.origin !== location.origin) return;
        a.hash = "";
        var k = a.href;
        if (!set[k]) { set[k] = 1; out.push(k); }
      } catch (e) {}
    }
    add(base);
    [].forEach.call(document.querySelectorAll("script[src],link[rel=stylesheet][href],link[rel=manifest][href]"), function (n) {
      add(n.getAttribute("src") || n.getAttribute("href"));
    });
    return out;
  }

  function firma(u) {
    return fetch(u, { method: "HEAD", cache: "no-store" }).then(function (r) {
      if (!r.ok) return u + "|" + r.status;
      return (r.headers.get("etag") || r.headers.get("last-modified") || "") + "|" + (r.headers.get("content-length") || "");
    }).catch(function () { return null; });
  }

  function leer() { try { return JSON.parse(localStorage.getItem(KEY) || "null"); } catch (e) { return null; } }
  function guardar(o) { try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) {} }

  function ocupado() {
    var a = document.activeElement, t = a && a.tagName;
    if (t === "INPUT" || t === "TEXTAREA" || t === "SELECT") return true;
    var ov = document.getElementById("ov"), cv = document.getElementById("cv");
    if (ov && ov.classList.contains("on")) return true;
    if (cv && !cv.hidden) return true;
    return false;
  }

  function aplicar(lista, nueva) {
    /* refresca la caché del navegador con la versión nueva y recarga */
    return Promise.all(lista.map(function (u) {
      return fetch(u, { cache: "reload" }).catch(function () {});
    })).then(function () {
      guardar(nueva);
      location.reload();
    });
  }

  function revisar(forzar) {
    var now = Date.now();
    if (busy || (!forzar && now - last < 20000) || navigator.onLine === false) return;
    busy = true; last = now;
    var lista = urls();
    Promise.all(lista.map(firma)).then(function (fs) {
      var nueva = {}, cambios = [];
      lista.forEach(function (u, i) { if (fs[i] !== null) nueva[u] = fs[i]; });
      var vieja = leer();
      if (!vieja) { guardar(nueva); return; }
      Object.keys(nueva).forEach(function (u) { if (vieja[u] !== nueva[u]) cambios.push(u); });
      if (!cambios.length) return;
      (function esperar() {
        if (ocupado()) { setTimeout(esperar, 15000); return; }
        aplicar(cambios, nueva);
      })();
    }).catch(function () {}).then(function () { busy = false; });
  }

  document.addEventListener("visibilitychange", function () { if (!document.hidden) revisar(); });
  window.addEventListener("focus", function () { revisar(); });
  window.addEventListener("online", function () { revisar(true); });
  window.addEventListener("pageshow", function (e) { if (e.persisted) revisar(true); });
  setInterval(function () { if (!document.hidden) revisar(); }, EVERY);
  setTimeout(function () { revisar(true); }, 2500);
})();

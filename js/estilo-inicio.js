/* ===== Estilo Inicio =====
   1) "Lo más nuevo": fotos de los productos más recientes que se deslizan solas
      en la pantalla de inicio.
   2) Las tarjetas de producto muestran "Sin calificar" mientras no exista un
      sistema real de calificaciones (ponlo en true cuando lo tengas). */
window.BEC_CALIFICACIONES = window.BEC_CALIFICACIONES === true;
(function () {
  "use strict";
  var d = document, hom = d.getElementById("hom");
  var STAR = '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.2 6.5 20.2l1-6.2L3 9.6l6.2-.9z"/></svg>';
  var ARROW = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
  var MAX = 6, MS = 3800;

  /* ---------- calificaciones ---------- */
  function sinCal() {
    if (window.BEC_CALIFICACIONES) return;
    var rs = d.querySelectorAll(".pcd-r:not([data-sc])");
    for (var i = 0; i < rs.length; i++) {
      var el = rs[i], s = el.querySelector("svg");
      el.setAttribute("data-sc", "1");
      el.innerHTML = (s ? s.outerHTML : STAR) + "<span>Sin calificar</span>";
    }
  }
  var rq = 0;
  new MutationObserver(function () {
    cancelAnimationFrame(rq);
    rq = requestAnimationFrame(sinCal);
  }).observe(d.body, { childList: true, subtree: true });
  sinCal();

  /* ---------- datos ---------- */
  function lista() {
    var a = [];
    try { if (typeof L === "function") a = L(); } catch (e) {}
    if (!a || !a.length) {
      try { a = JSON.parse(localStorage.getItem("bec_l") || "[]"); } catch (e) { a = []; }
    }
    return Array.isArray(a) ? a : [];
  }
  var IMG = /^(data:image|blob:|https?:\/\/|\/?[\w\-.\/]+\.(png|jpe?g|webp|gif|avif)(\?|$))/i;
  var CLAVES = ["img", "imgs", "im", "foto", "fotos", "photo", "photos", "pics", "pic", "ph", "imagen", "imagenes", "i", "f"];
  function esImg(v) { return typeof v === "string" && IMG.test(v); }
  function foto(n) {
    var i, v;
    for (i = 0; i < CLAVES.length; i++) {
      v = n[CLAVES[i]];
      if (esImg(v)) return v;
      if (Array.isArray(v) && esImg(v[0])) return v[0];
      if (v && typeof v === "object" && esImg(v.src || v.url)) return v.src || v.url;
    }
    for (var k in n) {
      v = n[k];
      if (esImg(v)) return v;
      if (Array.isArray(v) && esImg(v[0])) return v[0];
    }
    return "";
  }
  function marca(n) {
    var ks = ["ts", "c", "cr", "created", "at", "d", "date", "time", "t0"], i, v;
    for (i = 0; i < ks.length; i++) {
      v = n[ks[i]];
      if (typeof v === "number") return v;
      if (typeof v === "string" && !isNaN(Date.parse(v))) return Date.parse(v);
    }
    v = parseInt(String(n.id).replace(/\D/g, "").slice(0, 13), 10);
    return isNaN(v) ? 0 : v;
  }
  function recientes() {
    var a = lista().filter(function (n) { return n && n.k === "p" && n.id != null; });
    var conMarca = a.some(function (n) { return marca(n) > 0; });
    if (conMarca) a = a.slice().sort(function (x, y) { return marca(y) - marca(x); });
    return a.slice(0, MAX);
  }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function precio(n) {
    var p = n.p;
    if (p == null || p === "") return "";
    if (typeof p === "number" || /^\d+(\.\d+)?$/.test(String(p))) return "RD$ " + Number(p).toLocaleString("es-DO");
    return String(p);
  }

  /* ---------- carrusel ---------- */
  var box = null, firma = "", timer = 0, pausa = false;

  function ir(i) {
    var tr = box && box.querySelector(".nuv-track");
    if (!tr) return;
    tr.scrollTo({ left: i * tr.clientWidth, behavior: "smooth" });
  }
  function actual() {
    var tr = box.querySelector(".nuv-track");
    return Math.round(tr.scrollLeft / (tr.clientWidth || 1));
  }
  function puntos() {
    var n = actual(), ds = box.querySelectorAll(".nuv-d i");
    for (var i = 0; i < ds.length; i++) ds[i].classList.toggle("on", i === n);
  }
  function siguiente() {
    if (!box || pausa || d.hidden || (hom && hom.hidden)) return;
    var tr = box.querySelector(".nuv-track"), n = box.querySelectorAll(".nuv-s").length;
    if (n < 2) return;
    ir((actual() + 1) % n);
  }
  function arrancar() {
    clearInterval(timer);
    var reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!reduce) timer = setInterval(siguiente, MS);
  }

  function construir() {
    if (!hom) return;
    var items = recientes();
    var f = items.map(function (n) { return n.id; }).join("|");
    if (f === firma && box && box.isConnected) return;
    firma = f;
    if (box) { box.remove(); box = null; }
    clearInterval(timer);
    if (!items.length) return;

    box = d.createElement("section");
    box.className = "nuv";
    box.setAttribute("aria-label", "Lo más nuevo");
    box.innerHTML = '<div class="nuv-track">' + items.map(function (n) {
      var im = foto(n), pr = precio(n);
      return '<button type="button" class="nuv-s" data-id="' + esc(n.id) + '">' +
        (im ? '<img src="' + esc(im) + '" alt="" loading="lazy" draggable="false">' : "") +
        '<span class="nuv-tag">Lo más nuevo</span>' +
        '<span class="nuv-t">' + esc(n.t || "Producto nuevo") + '</span>' +
        (pr ? '<span class="nuv-p">' + esc(pr) + '</span>' : "") +
        '<span class="nuv-go">' + ARROW + '</span></button>';
    }).join("") + '</div><div class="nuv-d">' + items.map(function (_, i) { return "<i" + (i ? "" : ' class="on"') + "></i>"; }).join("") + "</div>";

    var tr = box.querySelector(".nuv-track");
    tr.addEventListener("scroll", function () { requestAnimationFrame(puntos); }, { passive: true });
    tr.addEventListener("click", function (e) {
      var s = e.target.closest(".nuv-s");
      if (s && typeof det === "function") det(s.getAttribute("data-id"));
    });
    ["touchstart", "pointerdown", "mouseenter"].forEach(function (ev) { box.addEventListener(ev, function () { pausa = true; }, { passive: true }); });
    ["touchend", "touchcancel", "pointerup", "mouseleave"].forEach(function (ev) { box.addEventListener(ev, function () { setTimeout(function () { pausa = false; }, 1500); }, { passive: true }); });

    hom.insertBefore(box, hom.firstChild);
    arrancar();
  }

  var rc = 0;
  function pronto() { clearTimeout(rc); rc = setTimeout(construir, 120); }
  window.addEventListener("hashchange", pronto);
  window.addEventListener("storage", pronto);
  d.addEventListener("visibilitychange", function () { pausa = d.hidden; if (!d.hidden) pausa = false; });
  var hf = d.getElementById("hf");
  if (hf) new MutationObserver(pronto).observe(hf, { childList: true });
  setTimeout(construir, 400);
  setTimeout(construir, 1800);
})();

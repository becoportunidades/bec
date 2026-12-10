/* ===== Estilo Inicio =====
   1) Recuadro de la pantalla de inicio (sin texto) con los 5 productos más
      recientes publicados; se deslizan solos. Solo existe en el inicio.
   2) Las tarjetas de producto muestran "Sin calificar" mientras no exista un
      sistema real de calificaciones (ponlo en true cuando lo tengas). */
window.BEC_CALIFICACIONES = window.BEC_CALIFICACIONES === true;
(function () {
  "use strict";
  if (window.__estiloInicio) return;
  window.__estiloInicio = 1;
  var d = document, hom = d.getElementById("hom");
  var STAR = '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.2 6.5 20.2l1-6.2L3 9.6l6.2-.9z"/></svg>';
  var ARROW = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
  var MAX = 5, MS = 3800;

  /* ---------- quitar el cuadro viejo "Lo más nuevo de la tienda" ---------- */
  function norm(t) { return String(t || "").replace(/\s+/g, " ").trim().toLowerCase(); }
  var PROT = /^(html|body|main|header|footer|nav)$/i;
  function protegido(el) {
    return PROT.test(el.tagName) || /^(hom|vw|mv|hf|top|cv|lgp|ov)$/.test(el.id) ||
      (el.classList && (el.classList.contains("wrap") || el.classList.contains("feat") || el.classList.contains("hero") || el.classList.contains("rcn")));
  }
  function plano(t) {
    return norm(t).normalize ? norm(t).normalize("NFD").replace(/[\u0300-\u036f]/g, "") : norm(t);
  }
  function tieneVerAhora(n) {
    var bs = n.querySelectorAll("a,button,span,div,p");
    for (var i = 0; i < bs.length; i++) if (plano(bs[i].textContent).indexOf("ver ahora") === 0 && bs[i].textContent.length < 30) return true;
    return false;
  }
  function ocultar(n) {
    if (n.getAttribute("data-rcn-off")) return;
    n.setAttribute("data-rcn-off", "1");
    n.style.setProperty("display", "none", "important");
    n.setAttribute("aria-hidden", "true");
  }
  function quitarViejo() {
    var tw = d.createTreeWalker(d.body, NodeFilter.SHOW_TEXT, null), nodo, hechos = [];
    while ((nodo = tw.nextNode())) {
      var t = plano(nodo.nodeValue);
      if (t.length > 140) continue;
      if (t.indexOf("lo mas nuevo de la tienda") === -1 && t.indexOf("publicados por la comunidad") === -1) continue;
      var el = nodo.parentElement;
      if (!el || el.closest(".rcn") || el.closest("[data-rcn-off]")) continue;
      /* 1) el cuadro completo = el contenedor más pequeño con el botón "Ver ahora" */
      var cur = el, box = null;
      while (cur && !protegido(cur) && plano(cur.textContent).length <= 220) {
        if (tieneVerAhora(cur)) { box = cur; break; }
        cur = cur.parentElement;
      }
      /* 2) sin botón: el contenedor más grande que no tenga productos ni campos */
      if (!box) {
        box = el; cur = el.parentElement;
        while (cur && !protegido(cur) && !cur.querySelector(".pcd,.hc,.feat,input") && plano(cur.textContent).length <= 220) { box = cur; cur = cur.parentElement; }
      }
      if (box && !protegido(box)) hechos.push(box);
    }
    hechos.forEach(ocultar);
  }
  setInterval(quitarViejo, 1200);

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
    rq = requestAnimationFrame(function () { sinCal(); quitarViejo(); });
  }).observe(d.body, { childList: true, subtree: true });
  sinCal();
  quitarViejo();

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


  /* ---------- estilos del recuadro ---------- */
  (function () {
    if (d.getElementById("rcn-css")) return;
    var s = d.createElement("style");
    s.id = "rcn-css";
    s.textContent =
      ".rcn{position:relative;margin:4px 0 20px;border-radius:22px;overflow:hidden;background:transparent}" +
      ".rcn-track{display:flex;overflow-x:auto;scroll-snap-type:x mandatory;scrollbar-width:none;-webkit-overflow-scrolling:touch}" +
      ".rcn-track::-webkit-scrollbar{display:none}" +
      ".rcn-s{position:relative;flex:0 0 100%;scroll-snap-align:start;aspect-ratio:16/10;border:0;padding:0;margin:0;background:#1a1a1a;color:#fff;text-align:left;cursor:pointer;overflow:hidden;min-width:0}" +
      "@media(min-width:900px){.rcn-s{aspect-ratio:21/9}}" +
      ".rcn-bg{position:absolute;inset:-24px;width:calc(100% + 48px);height:calc(100% + 48px);object-fit:cover;filter:blur(22px) brightness(.8);display:block}" +
      ".rcn-fg{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;display:block}" +
      ".rcn-s::after{content:'';position:absolute;left:0;right:0;bottom:0;height:45%;background:linear-gradient(180deg,rgba(0,0,0,0),rgba(0,0,0,.55));pointer-events:none}" +
      ".rcn-info{position:absolute;left:16px;bottom:14px;z-index:2;max-width:calc(100% - 32px);display:flex;flex-direction:column;align-items:flex-start;gap:2px}" +
      ".rcn-t{display:block;max-width:100%;font-size:16px;font-weight:700;line-height:21px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;text-shadow:0 1px 3px rgba(0,0,0,.5)}" +
      ".rcn-p{display:block;font-size:20px;font-weight:800;line-height:25px;letter-spacing:-.4px;text-shadow:0 1px 3px rgba(0,0,0,.5)}" +
      ".rcn-d{position:absolute;right:14px;top:14px;z-index:3;display:flex;gap:5px;padding:5px 7px;border-radius:99px;background:rgba(0,0,0,.3)}" +
      ".rcn-d i{width:6px;height:6px;border-radius:50%;background:rgba(255,255,255,.55);transition:width .25s,background .25s}" +
      ".rcn-d i.on{width:16px;border-radius:99px;background:#fff}";
    d.head.appendChild(s);
  })();

  /* ---------- carrusel ---------- */
  var box = null, firma = "", timer = 0, pausa = false;

  function ir(i) {
    var tr = box && box.querySelector(".rcn-track");
    if (!tr) return;
    tr.scrollTo({ left: i * tr.clientWidth, behavior: "smooth" });
  }
  function actual() {
    var tr = box.querySelector(".rcn-track");
    return Math.round(tr.scrollLeft / (tr.clientWidth || 1));
  }
  function puntos() {
    var n = actual(), ds = box.querySelectorAll(".rcn-d i");
    for (var i = 0; i < ds.length; i++) ds[i].classList.toggle("on", i === n);
  }
  function siguiente() {
    if (!box || pausa || d.hidden || (hom && hom.hidden)) return;
    var tr = box.querySelector(".rcn-track"), n = box.querySelectorAll(".rcn-s").length;
    if (n < 2) return;
    ir((actual() + 1) % n);
  }
  function arrancar() {
    clearInterval(timer);
    var reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!reduce) timer = setInterval(siguiente, MS);
  }

  function limpiar() {
    var v = d.querySelectorAll(".nuv, .rcn");
    for (var i = 0; i < v.length; i++) if (!hom || !hom.contains(v[i])) v[i].remove();
    var o = hom && hom.querySelector(".nuv");
    if (o) o.remove();
  }

  function construir() {
    limpiar();
    if (!hom) return;
    var items = recientes();
    var f = items.map(function (n) { return n.id; }).join("|");
    if (f === firma && box && box.isConnected) return;
    firma = f;
    if (box) { box.remove(); box = null; }
    clearInterval(timer);
    if (!items.length) return;

    box = d.createElement("section");
    box.className = "rcn";
    box.setAttribute("aria-label", "Productos recientes");
    box.innerHTML = '<div class="rcn-track">' + items.map(function (n) {
      var im = foto(n), pr = precio(n);
      return '<button type="button" class="rcn-s" data-id="' + esc(n.id) + '">' +
        (im ? '<img class="rcn-bg" src="' + esc(im) + '" alt="" aria-hidden="true" loading="lazy" draggable="false"><img class="rcn-fg" src="' + esc(im) + '" alt="" loading="lazy" draggable="false">' : "") +
        '<span class="rcn-info"><span class="rcn-t">' + esc(n.t || "Producto nuevo") + '</span>' +
        (pr ? '<span class="rcn-p">' + esc(pr) + '</span>' : "") + '</span>' +
        '</button>';
    }).join("") + '</div><div class="rcn-d">' + items.map(function (_, i) { return "<i" + (i ? "" : ' class="on"') + "></i>"; }).join("") + "</div>";

    var tr = box.querySelector(".rcn-track");
    tr.addEventListener("scroll", function () { requestAnimationFrame(puntos); }, { passive: true });
    tr.addEventListener("click", function (e) {
      var s = e.target.closest(".rcn-s");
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

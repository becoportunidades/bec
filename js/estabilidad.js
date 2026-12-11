/* ===== BEC · Estabilidad visual =====
   1) Sin parpadeos: al cambiar de pestaña o de categoría (p. ej. Comida → Ropa) la pantalla
      se oculta un instante mientras todos los módulos terminan de dibujarla, y se muestra ya
      completa. Así nunca se ve una versión anterior o a medio armar.
   2) Letras siempre legibles: si una letra se parece al color de su fondo, se cambia sola:
      fondo claro → letras oscuras; fondo oscuro → letras blancas. */
(function () {
  "use strict";
  if (window.__becEstab) return; window.__becEstab = 1;
  var d = document, H = d.documentElement;

  /* ---------- 1) Sin parpadeos ---------- */
  var relT = 0, failT = 0;
  function liberar() {
    clearTimeout(relT);
    requestAnimationFrame(function () {
      requestAnimationFrame(function () {
        relT = setTimeout(function () { H.classList.remove("rend"); }, 40);
      });
    });
  }
  function puerta(fn) {
    var g = function () {
      H.classList.add("rend");
      clearTimeout(failT);
      failT = setTimeout(function () { H.classList.remove("rend"); }, 700);
      try { return fn.apply(this, arguments); } finally { liberar(); }
    };
    g.__g = 1;
    return g;
  }
  ["drawV", "route", "drawAccount"].forEach(function (n) {
    var f = window[n];
    if (typeof f === "function" && !f.__g) window[n] = puerta(f);
  });

  /* ---------- 2) Contraste de letras ---------- */
  var MIN = 3;                 /* por debajo de este contraste la letra se corrige */
  var OSC = "#111111", CLA = "#ffffff";
  var SKIP = /^(SCRIPT|STYLE|NOSCRIPT|SVG|PATH|CIRCLE|RECT|USE|IMG|VIDEO|CANVAS|BR|HR|OPTION)$/i;

  function parse(c) {
    var m = /rgba?\(([^)]+)\)/.exec(c || "");
    if (!m) return null;
    var p = m[1].split(/[ ,\/]+/).filter(Boolean).map(parseFloat);
    if (p.length < 3 || p.some(function (v, i) { return i < 3 && isNaN(v); })) return null;
    return { r: p[0], g: p[1], b: p[2], a: p.length > 3 && !isNaN(p[3]) ? p[3] : 1 };
  }
  function lum(c) {
    function f(v) { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }
    return .2126 * f(c.r) + .7152 * f(c.g) + .0722 * f(c.b);
  }
  function ratio(a, b) {
    var x = lum(a), y = lum(b);
    return (Math.max(x, y) + .05) / (Math.min(x, y) + .05);
  }
  function sobre(t, b) {
    var a = t.a;
    return { r: t.r * a + b.r * (1 - a), g: t.g * a + b.g * (1 - a), b: t.b * a + b.b * (1 - a), a: 1 };
  }
  function base() {
    return H.getAttribute("data-theme") === "light" ? { r: 255, g: 255, b: 255, a: 1 } : { r: 11, g: 11, b: 11, a: 1 };
  }

  var memo = new Map();
  /* Color de fondo real de un elemento (null = no se puede saber: degradado o imagen) */
  function fondo(n) {
    if (!n || n.nodeType !== 1) return base();
    if (memo.has(n)) return memo.get(n);
    var cs = getComputedStyle(n), r;
    if (cs.backgroundImage && cs.backgroundImage !== "none") r = null;
    else {
      var c = parse(cs.backgroundColor);
      if (!c || c.a === 0) r = n === H ? base() : fondo(n.parentElement);
      else if (c.a >= .99) r = c;
      else { var p = n === H ? base() : fondo(n.parentElement); r = p ? sobre(c, p) : null; }
    }
    memo.set(n, r);
    return r;
  }

  /* ¿Está sobre una foto/video (texto blanco intencional)? */
  function sobreMedia(el) {
    var n = el;
    for (var i = 0; n && n.nodeType === 1 && i < 5; i++, n = n.parentElement) {
      var pos = getComputedStyle(n).position;
      if ((pos === "absolute" || pos === "fixed") && n.parentElement && n.parentElement.querySelector("img,video,picture")) return true;
    }
    return false;
  }

  function tieneTexto(el) {
    var t = el.tagName;
    if (t === "INPUT" || t === "TEXTAREA" || t === "SELECT") return true;
    for (var n = el.firstChild; n; n = n.nextSibling) if (n.nodeType === 3 && /\S/.test(n.nodeValue)) return true;
    return false;
  }

  function arreglar(el) {
    if (SKIP.test(el.tagName) || el.closest("#splash,svg") || !tieneTexto(el)) return;
    if (!el.getClientRects().length) return;
    var cs = getComputedStyle(el), col = parse(cs.color);
    if (!col || col.a === 0 || cs.visibility === "hidden") return;
    var bg = fondo(el);
    if (!bg) return;
    var txt = col.a < 1 ? sobre(col, bg) : col;
    if (ratio(txt, bg) >= MIN) return;
    if (sobreMedia(el)) return;
    var nuevo = ratio({ r: 17, g: 17, b: 17, a: 1 }, bg) >= ratio({ r: 255, g: 255, b: 255, a: 1 }, bg) ? OSC : CLA;
    if (!el.hasAttribute("data-ac")) {
      el.__acv = el.style.getPropertyValue("color");
      el.__acp = el.style.getPropertyPriority("color");
      el.setAttribute("data-ac", "1");
    }
    el.style.setProperty("color", nuevo, "important");
  }

  function deshacer() {
    var l = d.querySelectorAll("[data-ac]");
    for (var i = 0; i < l.length; i++) {
      var el = l[i];
      el.style.removeProperty("color");
      if (el.__acv) el.style.setProperty("color", el.__acv, el.__acp || "");
      el.removeAttribute("data-ac");
    }
  }

  /* Cola: se procesa en trozos pequeños para no trabar celulares de gama baja */
  var cola = [], corriendo = 0;
  var idle = window.requestIdleCallback || function (f) { return setTimeout(function () { f({ timeRemaining: function () { return 8; } }); }, 24); };

  function encolar(raiz) {
    if (!raiz || raiz.nodeType !== 1 || raiz.closest("#splash")) return;
    cola.push(raiz);
    if (!corriendo) { corriendo = 1; memo = new Map(); idle(trabajo); }
  }
  function trabajo(dl) {
    var n = 0;
    while (cola.length && n < 160 && (dl.timeRemaining ? dl.timeRemaining() > 2 : true)) {
      var r = cola[0];
      if (!r.__lista) { r.__lista = [r].concat([].slice.call(r.querySelectorAll("*"))); r.__i = 0; }
      while (r.__i < r.__lista.length && n < 160) { try { arreglar(r.__lista[r.__i]); } catch (e) {} r.__i++; n++; }
      if (r.__i >= r.__lista.length) { r.__lista = null; cola.shift(); }
    }
    if (cola.length) idle(trabajo); else corriendo = 0;
  }

  var tm = 0, nuevos = [];
  function observar() {
    new MutationObserver(function (ms) {
      for (var i = 0; i < ms.length; i++) {
        var m = ms[i];
        for (var j = 0; j < m.addedNodes.length; j++) if (m.addedNodes[j].nodeType === 1) nuevos.push(m.addedNodes[j]);
        if (m.type === "characterData" && m.target.parentElement) nuevos.push(m.target.parentElement);
      }
      if (nuevos.length && !tm) tm = setTimeout(function () { var l = nuevos; nuevos = []; tm = 0; l.forEach(encolar); }, 120);
    }).observe(d.body, { childList: true, subtree: true });

    /* cambio de tema claro/oscuro: se recalcula todo */
    new MutationObserver(function () { setTimeout(todo, 80); }).observe(H, { attributes: true, attributeFilter: ["data-theme"] });
    if (window.matchMedia) {
      var mq = matchMedia("(prefers-color-scheme: dark)");
      if (mq.addEventListener) mq.addEventListener("change", function () { setTimeout(todo, 120); });
    }
  }
  function todo() { deshacer(); memo = new Map(); encolar(d.body); }

  function iniciar() { observar(); setTimeout(todo, 500); }
  if (d.body) iniciar(); else d.addEventListener("DOMContentLoaded", iniciar);
  window.becContraste = { revisar: todo };
})();

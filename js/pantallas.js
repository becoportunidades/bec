/* ===== Pantallas completas =====
   Todo lo que antes se abría como ventana (publicaciones, favoritos,
   agendados, formularios de compra, de agendar, de postularse, avisos…) ahora
   se abre como pantalla completa.
   - Arriba: botón para volver a la izquierda y el título en el centro.
   - El botón "atrás" del teléfono o del navegador vuelve a la pantalla anterior
     (por ejemplo, del formulario de compra a la publicación) y luego cierra.
   - Si se cambia de pestaña con el menú de abajo, la pantalla se cierra sola. */
(function () {
  "use strict";
  var ov = document.getElementById("ov"), sh = document.getElementById("sht");
  if (!ov || !sh) return;

  var TIPO = { j: "Empleo", s: "Servicio", p: "Producto" };
  var NOMBRES = { myFav: "Mis favoritos", myOrd: "Agendados" };
  var pila = [];            // [{id, clave, nombre?, args?, html?, scroll}]
  var nid = 0, interno = false, cerrando = false, llamador = null;
  var fns = {};

  /* ---------- barra superior ---------- */
  function titulo() {
    if (llamador && llamador.nombre === "det") {
      var a = null;
      try { a = jobBy(llamador.args[0]); } catch (e) {}
      return (a && TIPO[a.k]) || "Publicación";
    }
    var h = sh.querySelector(":scope > h3, :scope > h2");
    if (h) { h.classList.add("pg-h"); return h.textContent.replace(/\s+/g, " ").trim(); }
    return (llamador && NOMBRES[llamador.nombre]) || "";
  }

  function barra(txt) {
    var b = sh.querySelector(":scope > .pgbar");
    if (!b) {
      b = document.createElement("div");
      b.className = "pgbar";
      b.innerHTML = '<button type="button" class="pgbk" aria-label="Volver" onclick="history.back()"><svg class="i" aria-hidden="true" style="transform:rotate(180deg)"><use href="#ar"/></svg></button><b></b>';
      sh.insertBefore(b, sh.firstChild);
    }
    b.querySelector("b").textContent = txt;
  }

  function activar() {
    ov.classList.add("pg");
    document.documentElement.classList.add("pg-on");
  }
  function quitar() {
    ov.classList.remove("pg");
    document.documentElement.classList.remove("pg-on");
  }

  /* ---------- open_: toda ventana se vuelve pantalla ---------- */
  var oOrig = window.open_;
  if (typeof oOrig !== "function") return;

  window.open_ = function () {
    var top = pila[pila.length - 1];
    if (top && !interno && ov.classList.contains("on")) {
      top.html = sh.innerHTML;          // guardar cómo estaba, para volver
      top.scroll = sh.scrollTop;
    }
    var r = oOrig.apply(this, arguments);
    activar();
    var t = titulo();
    barra(t);
    if (interno) return r;

    var clave = llamador
      ? (llamador.nombre === "det" ? "det:" + llamador.args[0] : llamador.nombre)
      : "h:" + t;

    if (top && top.clave === clave && !cerrando) {
      // La misma pantalla se volvió a dibujar (cambio de pestaña interna, quitar un artículo…)
      if (llamador) { top.nombre = llamador.nombre; top.args = llamador.args; }
      top.html = null;
      sh.scrollTop = top.scroll || 0;
    } else {
      cerrando = false;                  // se cerró una y se abrió otra enseguida: se apila encima
      var e = { id: ++nid, clave: clave, scroll: 0 };
      if (llamador) { e.nombre = llamador.nombre; e.args = llamador.args; }
      pila.push(e);
      try { history.pushState({ becpg: e.id }, "", location.href); } catch (x) {}
      sh.scrollTop = 0;
      if (window.becAnimPantalla) window.becAnimPantalla("adelante");
    }
    return r;
  };

  /* ---------- pantallas que se vuelven a dibujar con datos frescos al regresar ---------- */
  function envolver(nombre) {
    var f = window[nombre];
    if (typeof f !== "function") return;
    fns[nombre] = f;
    window[nombre] = function () {
      var antes = llamador;
      llamador = { nombre: nombre, args: [].slice.call(arguments) };
      try {
        var r = f.apply(this, arguments);
        if (ov.classList.contains("on") && ov.classList.contains("pg")) barra(titulo());
        return r;
      } finally { llamador = antes; }
    };
  }
  ["det", "myFav", "myOrd"].forEach(envolver);

  /* ---------- cerrar ---------- */
  var clOrig = window.cl;
  window.cl = function () {
    var top = pila[pila.length - 1];
    if (top && !interno && ov.classList.contains("on")) { top.html = sh.innerHTML; top.scroll = sh.scrollTop; }
    var r = clOrig.apply(this, arguments);
    quitar();
    if (!interno && pila.length) {
      cerrando = true;
      setTimeout(function () {
        if (!cerrando) return;           // se abrió otra pantalla justo después: se conserva el historial
        cerrando = false;
        if (ov.classList.contains("on")) return;
        var n = pila.length;
        pila = [];
        interno = true;
        try { history.go(-n); } catch (x) {}
        setTimeout(function () { interno = false; }, 400);
      }, 0);
    }
    return r;
  };

  function cerrarTodo() {
    pila = [];
    cerrando = false;
    interno = true;
    try { clOrig(); } finally { interno = false; }
    quitar();
  }

  /* ---------- volver ---------- */
  function mostrar(e) {
    interno = true;
    try {
      if (e.nombre && fns[e.nombre]) {
        llamador = { nombre: e.nombre, args: e.args };
        try { fns[e.nombre].apply(window, e.args); } finally { llamador = null; }
      } else if (e.html) {
        sh.innerHTML = e.html;
        ov.classList.add("on");
      } else {
        interno = false;
        pila.pop();
        history.back();
        return;
      }
      activar();
    } finally { interno = false; }
    sh.scrollTop = e.scroll || 0;
    if (window.becAnimPantalla) window.becAnimPantalla("atras");
  }

  window.addEventListener("popstate", function (ev) {
    if (interno) return;
    var id = ev.state && ev.state.becpg, i = -1, k;
    for (k = 0; k < pila.length; k++) if (pila[k].id === id) i = k;
    if (i >= 0) {
      pila = pila.slice(0, i + 1);
      mostrar(pila[i]);
    } else if (pila.length) {
      cerrarTodo();
    }
  });

  window.addEventListener("hashchange", function () {
    if (pila.length) cerrarTodo();
  });
})();

/* ===== Sin sesión (explorar sin cuenta): ocultar Publicar ===== */
(function () {
  "use strict";
  var d = document, H = d.documentElement;
  function revisar() {
    var u = null;
    try { u = me(); } catch (e) {}
    H.classList.toggle("sin-sesion", !u);
  }
  function luego() { setTimeout(revisar, 0); }
  window.addEventListener("hashchange", luego);
  window.addEventListener("storage", luego);
  d.addEventListener("click", luego);
  var au = d.getElementById("au");              // se redibuja al entrar o salir
  if (au) new MutationObserver(revisar).observe(au, { childList: true, subtree: true });
  revisar();
})();

/* ===== Filtros: la fila no vuelve al inicio al elegir uno ===== */
(function () {
  "use strict";
  var original = window.drawV;
  if (typeof original !== "function") return;
  window.drawV = function () {
    var fila = document.querySelector("#vw .chips");
    var titulo = document.querySelector("#vw .vh h2");
    var x = fila ? fila.scrollLeft : 0, antes = titulo && titulo.textContent;
    var r = original.apply(this, arguments);
    var nueva = document.querySelector("#vw .chips");
    var ahora = document.querySelector("#vw .vh h2");
    if (nueva && ahora && ahora.textContent === antes) nueva.scrollLeft = x;   // solo en la misma pestaña
    return r;
  };
})();

/* ===== Encabezado de escritorio: el botón Publicar no debe tapar el menú =====
   En pantallas medianas (por ejemplo laptops de 1366 px) la barra de herramientas
   (Publicar, notificaciones, tipo de cuenta) no cabe junto al menú
   y se encima sobre "Mensajes". Se mide el choque y, solo si existe, se compacta:
   1) menú y botones más juntos, 2) se oculta la etiqueta del tipo de cuenta
   (el cambio de cuenta sigue en Mi cuenta → Cambiar de cuenta). */
(function () {
  "use strict";
  var d = document, H = d.documentElement, raf = 0;

  var st = d.createElement("style");
  st.id = "hdr-fix";
  st.textContent =
    "html.hd-1 header .dnav{gap:0!important}" +
    "html.hd-1 header .dnav a{padding-left:10px!important;padding-right:10px!important}" +
    "html.hd-1 header #dtools{gap:6px!important}" +
    "html.hd-2 header [data-hdpill]{display:none!important}";
  d.head.appendChild(st);

  function marcarPildora(h) {
    if (h.querySelector("[data-hdpill]")) return;
    var els = h.querySelectorAll("button,a,div,span"), i, t;
    for (i = 0; i < els.length; i++) {
      if (els[i].id === "dtools" || els[i].id === "au") continue;
      t = (els[i].textContent || "").replace(/\s+/g, " ").trim();
      if (/^Cuenta (personal|de emprendimiento|de empresa)$/.test(t)) {
        els[i].setAttribute("data-hdpill", "1");   // el primero en el documento es el más externo
        return;
      }
    }
  }

  function choca(nav, grupos) {
    var a = nav.getBoundingClientRect(), fin = a.right, k, r, l = nav.lastElementChild;
    if (l) fin = Math.max(fin, l.getBoundingClientRect().right);
    for (k = 0; k < grupos.length; k++) {
      if (!grupos[k]) continue;
      r = grupos[k].getBoundingClientRect();
      if (r.width > 0 && r.height > 0 && fin > r.left - 6) return true;
    }
    return false;
  }

  function ajustar() {
    raf = 0;
    var h = d.querySelector("header"), nav = h && h.querySelector(".dnav");
    H.classList.remove("hd-1", "hd-2");
    if (!h || !nav || !nav.offsetWidth) return;          // móvil: el menú de arriba no se muestra
    marcarPildora(h);
    var grupos = [d.getElementById("dtools"), d.getElementById("au")];
    if (!choca(nav, grupos)) return;
    H.classList.add("hd-1");
    if (!choca(nav, grupos)) return;
    H.classList.add("hd-2");
  }

  function pedir() { if (!raf) raf = requestAnimationFrame(ajustar); }

  window.addEventListener("resize", pedir);
  window.addEventListener("hashchange", pedir);
  window.addEventListener("load", pedir);
  window.addEventListener("storage", pedir);
  var h0 = d.querySelector("header");
  if (h0) new MutationObserver(pedir).observe(h0, { childList: true, subtree: true, characterData: true });
  if (d.fonts && d.fonts.ready) d.fonts.ready.then(pedir);
  pedir();
})();

/* ===== Globo con el número de mensajes: el número siempre se ve =====
   Modo oscuro: globo blanco y número negro. Modo claro: globo negro y número blanco.
   Además se le da tamaño al globo y al texto para que el número nunca quede oculto
   (en computadora: junto a "Mensajes"; en celular: arriba y en la barra de abajo). */
(function () {
  "use strict";
  var s = document.createElement("style");
  s.id = "msg-badge-fix";
  var ids = ["#mbd", "#mbd2", "#mbd3", "#mbd4"];
  function sel(t) { return ids.map(function (x) { return 'html[data-theme="' + t + '"] ' + x + ":not([hidden])"; }).join(","); }
  var base = ids.map(function (x) { return x + ":not([hidden])"; }).join(",");
  s.textContent =
    base + "{display:inline-flex!important;align-items:center!important;justify-content:center!important;" +
      "box-sizing:border-box!important;width:auto!important;min-width:18px!important;height:18px!important;" +
      "padding:0 5px!important;border-radius:9px!important;font:800 11px/1 system-ui,-apple-system,'Segoe UI',Roboto,sans-serif!important;" +
      "font-style:normal!important;letter-spacing:0!important;text-indent:0!important;text-align:center!important;" +
      "overflow:visible!important;opacity:1!important;visibility:visible!important}" +
    "#mbd4:not([hidden]){margin-left:6px!important;vertical-align:middle!important}" +
    sel("dark") + "{background:#fff!important;color:#000!important;-webkit-text-fill-color:#000!important;text-shadow:none!important}" +
    sel("light") + "{background:#000!important;color:#fff!important;-webkit-text-fill-color:#fff!important;text-shadow:none!important}";
  document.head.appendChild(s);
})();

/* ===== Menú lateral (botón de tres rayas) =====
   Las pestañas de abajo quedan siempre visibles para lo principal (Inicio, Empleos,
   Servicios, Tienda, Mensajes, Cuenta). Este menú guarda "el resto": mi actividad,
   preferencias, ayuda, información legal y la cuenta. */
(function () {
  "use strict";
  var d = document, H = d.documentElement, btn, ov, dr, abierto = false, previo = null;

  /* ---------- íconos propios (no dependen del sprite) ---------- */
  var P = {
    menu: "M4 6h16M4 12h16M4 18h16", x: "M18 6 6 18M6 6l12 12", ch: "m9 18 6-6-6-6",
    pin: "M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11ZM12 12.4a2.4 2.4 0 1 0 0-4.8 2.4 2.4 0 0 0 0 4.8Z",
    heart: "M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z",
    bag: "M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4ZM3 6h18M16 10a4 4 0 0 1-8 0",
    cal: "M8 2v4M16 2v4M3 10h18M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z",
    bell: "M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.94 1.94 0 0 0 3.4 0",
    help: "M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20ZM9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3M12 17h.01",
    flag: "M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1zM4 22v-7",
    share: "M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8M16 6l-4-4-4 4M12 2v13",
    doc: "M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2zM14 2v6h6M16 13H8M16 17H8M10 9H8",
    shield: "M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z",
    law: "m16 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1ZM2 16l3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1ZM7 21h10M12 3v18M3 7h2c2 0 5-1 7-2 2 1 5 2 7 2h2",
    cfg: "M21 4h-7M10 4H3M21 12h-9M8 12H3M21 20h-5M12 20H3M14 2v4M8 10v4M16 18v4",
    swap: "M8 3 4 7l4 4M4 7h16M16 21l4-4-4-4M20 17H4",
    out: "M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"
  };
  function ic(n, c) {
    return '<svg class="bdr-i ' + (c || "") + '" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="' + P[n] + '"/></svg>';
  }
  function e(t) { return typeof esc === "function" ? esc(t) : String(t == null ? "" : t).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }

  /* ---------- estilos ---------- */
  var st = d.createElement("style");
  st.id = "bdr-css";
  st.textContent =
    ".bdr-btn{display:none;position:absolute;left:6px;top:50%;transform:translateY(-50%);z-index:3;width:42px;height:42px;padding:0;border:0;border-radius:50%;background:transparent;color:inherit;cursor:pointer;align-items:center;justify-content:center;-webkit-tap-highlight-color:transparent}" +
    ".bdr-btn:active{background:rgba(127,127,127,.18)}" +
    ".bdr-btn:focus-visible,.bdr-row:focus-visible,.bdr-x:focus-visible,.bdr-seg button:focus-visible{outline:2px solid #3b82f6;outline-offset:2px}" +
    "html.m-ham .bdr-btn{display:inline-flex}" +
    "html.m-ham .bdr-btn{left:4px;width:36px}" +
    "html.m-ham header .logo{margin-left:34px!important;margin-right:auto!important}" +
    "html.m-ham header .htitle{margin-left:34px!important}" +
    "html:not(.m-ham) header .logo{margin-left:0!important}" +
    "html.bdr-open{overflow:hidden}" +
    ".bdr-ov{position:fixed;inset:0;z-index:8000;background:rgba(0,0,0,.55);opacity:0;visibility:hidden;transition:opacity .25s ease,visibility 0s linear .25s}" +
    ".bdr-ov.on{opacity:1;visibility:visible;transition:opacity .25s ease}" +
    ".bdr{position:fixed;top:0;bottom:0;left:0;z-index:8001;width:min(86vw,340px);display:flex;flex-direction:column;box-sizing:border-box;" +
      "padding:env(safe-area-inset-top,0px) 0 env(safe-area-inset-bottom,0px);overflow:hidden;transform:translateX(-104%);visibility:hidden;" +
      "transition:transform .28s cubic-bezier(.2,.8,.2,1),visibility 0s linear .28s;box-shadow:8px 0 32px rgba(0,0,0,.35);" +
      "font-family:'Plus Jakarta Sans',Figtree,system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;touch-action:pan-y;overscroll-behavior:contain}" +
    ".bdr.on{transform:none;visibility:visible;transition:transform .28s cubic-bezier(.2,.8,.2,1)}" +
    "html[data-theme='dark'] .bdr{background:#121212;color:#f5f5f5;--bdm:#9a9a9a;--bdl:rgba(255,255,255,.09);--bdh:rgba(255,255,255,.07);--bdon:#fff;--bdoff:#000}" +
    "html[data-theme='light'] .bdr,.bdr{background:#fff;color:#111;--bdm:#666;--bdl:rgba(0,0,0,.09);--bdh:rgba(0,0,0,.05);--bdon:#000;--bdoff:#fff}" +
    ".bdr-top{display:flex;align-items:center;justify-content:space-between;padding:14px 16px 6px 20px;flex:none}" +
    ".bdr-top b{font-size:20px;font-weight:800;letter-spacing:-.02em}" +
    ".bdr-x{width:40px;height:40px;border:0;border-radius:50%;background:transparent;color:inherit;display:inline-flex;align-items:center;justify-content:center;cursor:pointer}" +
    ".bdr-x:active,.bdr-row:active{background:var(--bdh)}" +
    ".bdr-sc{flex:1;overflow-y:auto;-webkit-overflow-scrolling:touch;padding:0 12px 20px}" +
    ".bdr-who{display:flex;align-items:center;gap:12px;width:100%;padding:12px;margin:4px 0 6px;border:1px solid var(--bdl);border-radius:16px;background:transparent;color:inherit;text-align:left;font:inherit;cursor:pointer}" +
    ".bdr-av{flex:none;width:44px;height:44px;border-radius:50%;background:var(--bdon);color:var(--bdoff);display:flex;align-items:center;justify-content:center;font-weight:800;font-size:18px}" +
    ".bdr-who div{min-width:0;flex:1}.bdr-who strong,.bdr-who small{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}" +
    ".bdr-who strong{font-size:15px;font-weight:700}.bdr-who small{font-size:12.5px;color:var(--bdm);margin-top:2px}" +
    ".bdr-guest{padding:14px 12px;margin:4px 0 6px;border:1px solid var(--bdl);border-radius:16px}" +
    ".bdr-guest strong{display:block;font-size:15px;font-weight:700}.bdr-guest p{margin:4px 0 12px;font-size:13px;color:var(--bdm);line-height:1.4}" +
    ".bdr-gb{display:flex;gap:8px}.bdr-gb button{flex:1;height:42px;border-radius:999px;border:1px solid var(--bdl);background:transparent;color:inherit;font:inherit;font-weight:700;font-size:14px;cursor:pointer}" +
    ".bdr-gb button.p{background:var(--bdon);color:var(--bdoff);border-color:var(--bdon)}" +
    ".bdr-h{margin:18px 8px 6px;font-size:11.5px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:var(--bdm)}" +
    ".bdr-row{display:flex;align-items:center;gap:14px;width:100%;min-height:50px;padding:8px 10px;border:0;border-radius:12px;background:transparent;color:inherit;font:inherit;font-size:15px;font-weight:600;text-align:left;cursor:pointer;-webkit-tap-highlight-color:transparent}" +
    ".bdr-row span.t{flex:1;min-width:0}.bdr-row small{display:block;margin-top:1px;font-size:12.5px;font-weight:500;color:var(--bdm)}" +
    ".bdr-row .ch{flex:none;opacity:.45}.bdr-row.dg{color:#ef4444}" +
    ".bdr-i{flex:none}" +
    ".bdr-sw{flex:none;position:relative;width:46px;height:28px;border-radius:999px;background:var(--bdl);transition:background .2s}" +
    ".bdr-sw::after{content:'';position:absolute;top:3px;left:3px;width:22px;height:22px;border-radius:50%;background:#fff;box-shadow:0 1px 3px rgba(0,0,0,.35);transition:transform .2s}" +
    ".bdr-sw.on{background:#22c55e}.bdr-sw.on::after{transform:translateX(18px)}" +
    ".bdr-seg{display:flex;gap:4px;margin:2px 4px 4px;padding:4px;border-radius:12px;background:var(--bdh)}" +
    ".bdr-seg button{flex:1;height:38px;border:0;border-radius:9px;background:transparent;color:inherit;font:inherit;font-size:13.5px;font-weight:600;cursor:pointer}" +
    ".bdr-seg button[aria-checked='true']{background:var(--bdon);color:var(--bdoff)}" +
    ".bdr-foot{margin:22px 8px 4px;font-size:12px;color:var(--bdm);text-align:center}" +
    "@media (prefers-reduced-motion:reduce){.bdr,.bdr.on,.bdr-ov,.bdr-ov.on{transition:none}}";
  d.head.appendChild(st);

  /* ---------- contenido ---------- */
  function fila(act, icono, titulo, sub, extra) {
    return '<button type="button" class="bdr-row' + (extra && extra.dg ? " dg" : "") + '" data-a="' + act + '"' + (extra && extra.sw !== undefined ? ' role="switch" aria-checked="' + !!extra.sw + '"' : "") + ">" +
      ic(icono) + '<span class="t">' + titulo + (sub ? "<small>" + sub + "</small>" : "") + "</span>" +
      (extra && extra.sw !== undefined ? '<span class="bdr-sw' + (extra.sw ? " on" : "") + '"></span>' : (extra && extra.dg ? "" : ic("ch", "ch"))) + "</button>";
  }
  function pref() { try { return localStorage.getItem("bec_theme2") || "dark"; } catch (x) { return "dark"; } }
  function instalada() { try { return navigator.standalone === true || matchMedia("(display-mode: standalone)").matches; } catch (x) { return false; } }
  function usuario() { try { return me(); } catch (x) { return null; } }

  function html() {
    var u = usuario(), s = "";
    if (u) {
      var mio = window.becMiSeccion ? window.becMiSeccion() : null;
      s += '<p class="bdr-h">Mi actividad</p>' +
        (mio ? fila("mio", mio.icono, mio.texto) : "") +
        fila("fav", "heart", "Favoritos") + (window.becTieneCarro && window.becTieneCarro() ? "" : fila("carro", "bag", "Mi carrito" + (window.becNCarro && window.becNCarro() ? " (" + window.becNCarro() + ")" : ""))) + fila("ord", "cal", "Agendados");
    } else {
      s += '<div class="bdr-guest"><strong>Bienvenido a BEC</strong><p>Entra para publicar, guardar favoritos y postularte.</p><div class="bdr-gb"><button type="button" class="p" data-a="login">Iniciar sesión</button><button type="button" data-a="reg">Crear cuenta</button></div></div>';
    }
    var p = pref(), seg = [["light", "Claro"], ["dark", "Oscuro"], ["auto", "Automático"]].map(function (t) {
      return '<button type="button" role="radio" aria-checked="' + (p === t[0]) + '" data-a="tema:' + t[0] + '">' + t[1] + "</button>";
    }).join("");
    var nt = false; try { nt = notifOn(); } catch (x) {}
    s += '<p class="bdr-h">Preferencias</p><div class="bdr-seg" role="radiogroup" aria-label="Apariencia">' + seg + "</div>" +
      (window.becElegirUbicacion ? fila("ubi", "pin", "Provincia y municipio", (function () { var a = window.becUbicacion(); return a ? e(a.m + ", " + a.p) : "Sin elegir"; })()) : "") +
      fila("notif", "bell", "Notificaciones", "Avisos de actividad", { sw: nt }) +
      (instalada() ? "" : fila("app", "share", "Instalar BEC", "Úsala como una app"));
    s += '<p class="bdr-h">Ayuda</p>' +
      fila("ayuda", "help", "Centro de ayuda") + fila("rep", "flag", "Reportar un problema") + fila("share", "share", "Compartir BEC", "Envía el enlace a un amigo");
    s += '<p class="bdr-h">Legal</p>' +
      fila("t", "doc", "Términos de servicio") + fila("p", "shield", "Política de privacidad") + fila("l", "law", "Aviso legal");
    if (u) {
      s += '<p class="bdr-h">Cuenta</p>' +
        fila("salir", "out", "Cerrar sesión", "", { dg: 1 });
    }
    s += '<p class="bdr-foot">BEC · Buscar, Emprender, Contratar</p>';
    return s;
  }

  function pintar() {
    var sc = dr.querySelector(".bdr-sc"), y = sc ? sc.scrollTop : 0;
    dr.innerHTML = '<div class="bdr-top"><b>Menú</b><button type="button" class="bdr-x" data-a="cerrar" aria-label="Cerrar menú">' + ic("x") + '</button></div><div class="bdr-sc">' + html() + "</div>";
    sc = dr.querySelector(".bdr-sc"); if (sc) sc.scrollTop = y;
  }

  /* ---------- abrir / cerrar ---------- */
  function abrir() {
    if (abierto) return;
    abierto = true; previo = d.activeElement;
    pintar();
    ov.classList.add("on"); dr.classList.add("on");
    dr.removeAttribute("inert"); dr.setAttribute("aria-hidden", "false");
    btn.setAttribute("aria-expanded", "true");
    H.classList.add("bdr-open");
    var x = dr.querySelector(".bdr-x"); if (x) setTimeout(function () { try { x.focus({ preventScroll: true }); } catch (z) {} }, 60);
  }
  function cerrar(devolverFoco) {
    if (!abierto) return;
    abierto = false;
    ov.classList.remove("on"); dr.classList.remove("on");
    dr.setAttribute("inert", ""); dr.setAttribute("aria-hidden", "true");
    btn.setAttribute("aria-expanded", "false");
    H.classList.remove("bdr-open");
    if (devolverFoco !== false && previo && previo.focus) { try { previo.focus({ preventScroll: true }); } catch (z) {} }
  }

  function go(f) { try { f(); } catch (x) { console.warn("menú lateral", x); } }
  var ACC = {
    cerrar: function () { cerrar(); },
    cuenta: function () { location.hash = "#/cuenta"; },
    login: function () { openAuth("login"); }, reg: function () { openAuth("reg"); },
    mio: function () { window.becAbrirMiSeccion(); },
    carro: function () { window.becVerCarrito(); },
    fav: function () { myFav(); }, ord: function () { myOrd(); },
    ayuda: function () { doc_("a"); }, rep: function () { reportar(); }, share: function () { shareApp(); },
    t: function () { doc_("t"); }, p: function () { doc_("p"); }, l: function () { doc_("l"); },
    ubi: function () { window.becElegirUbicacion(); },
    app: function () { becInstall(); },
    salir: function () { salir(); }
  };

  function clic(ev) {
    var b = ev.target.closest && ev.target.closest("[data-a]");
    if (!b || !dr.contains(b)) return;
    var a = b.getAttribute("data-a");
    if (a.indexOf("tema:") === 0) {               // no cierra: se ve el cambio al instante
      go(function () { setThemePref(a.slice(5)); });
      pintar(); return;
    }
    if (a === "notif") {                          // no cierra: puede pedir permiso
      go(function () { tgNotif(); });
      pintar(); setTimeout(function () { if (abierto) pintar(); }, 700);
      return;
    }
    if (a === "cerrar") { cerrar(); return; }
    cerrar(false);
    if (ACC[a]) setTimeout(function () { go(ACC[a]); }, 0);
  }

  /* ---------- montar ---------- */
  function montar() {
    var h = d.querySelector("header");
    if (!h || d.getElementById("bdr-btn")) return;
    if (getComputedStyle(h).position === "static") h.style.position = "relative";

    btn = d.createElement("button");
    btn.id = "bdr-btn"; btn.type = "button"; btn.className = "bdr-btn";
    btn.setAttribute("aria-label", "Abrir menú"); btn.setAttribute("aria-haspopup", "dialog"); btn.setAttribute("aria-expanded", "false");
    btn.innerHTML = ic("menu");
    btn.addEventListener("click", function () { abierto ? cerrar() : abrir(); });
    h.insertBefore(btn, h.firstChild);

    ov = d.createElement("div"); ov.className = "bdr-ov"; ov.addEventListener("click", function () { cerrar(); });
    dr = d.createElement("aside"); dr.id = "bdr"; dr.className = "bdr";
    dr.setAttribute("role", "dialog"); dr.setAttribute("aria-modal", "true"); dr.setAttribute("aria-label", "Menú");
    dr.setAttribute("aria-hidden", "true"); dr.setAttribute("inert", "");
    dr.addEventListener("click", clic);
    d.body.appendChild(ov); d.body.appendChild(dr);

    d.addEventListener("keydown", function (ev) {
      if (!abierto) return;
      if (ev.key === "Escape") { ev.preventDefault(); cerrar(); return; }
      if (ev.key !== "Tab") return;
      var f = [].slice.call(dr.querySelectorAll("button")).filter(function (n) { return n.offsetParent !== null; });
      if (!f.length) return;
      var a = f[0], z = f[f.length - 1];
      if (ev.shiftKey && d.activeElement === a) { ev.preventDefault(); z.focus(); }
      else if (!ev.shiftKey && d.activeElement === z) { ev.preventDefault(); a.focus(); }
    });

    /* deslizar hacia la izquierda sobre el menú lo cierra */
    var x0 = null, y0 = 0;
    dr.addEventListener("touchstart", function (ev) { var t = ev.touches[0]; x0 = t.clientX; y0 = t.clientY; }, { passive: true });
    dr.addEventListener("touchend", function (ev) {
      if (x0 === null) return;
      var t = ev.changedTouches[0], dx = t.clientX - x0, dy = Math.abs(t.clientY - y0);
      x0 = null;
      if (dx < -70 && dy < 50) cerrar();
    }, { passive: true });

    window.addEventListener("hashchange", function () { cerrar(false); });
    window.addEventListener("storage", function () { if (abierto) pintar(); });
    mostrar();
  }

  /* el menú está disponible en celular y computadora (ahí viven las opciones de configuración) */
  function mostrar() {
    var enInicio = /^(#\/?(inicio)?)?$/i.test(location.hash);
    H.classList.toggle("m-ham", enInicio);
    if (!enInicio) cerrar(false);
  }
  window.addEventListener("hashchange", mostrar);
  window.addEventListener("popstate", function () { setTimeout(mostrar, 0); });

  if (d.readyState === "loading") d.addEventListener("DOMContentLoaded", montar); else montar();
})();

/* ===== Mi actividad en el menú lateral =====
   "Mis publicaciones" (emprendimiento), "Mis postulaciones" (personal) y
   "Mis empleos publicados" (empresa) se quitan de la pantalla Cuenta y se abren desde el menú. */
(function () {
  "use strict";
  var d = document;
  var TIPOS = {
    personal: { texto: "Mis postulaciones", icono: "doc", re: /^\W*mis postulaciones/i },
    emprendimiento: { texto: "Mis publicaciones", icono: "bag", re: /^\W*mis (publicaciones|productos)/i },
    empresa: { texto: "Mis empleos publicados", icono: "doc", re: /^\W*(mis )?empleos publicados/i }
  };
  var CLIC = "button,a,[onclick],[role=button],[role=tab]";
  var originales = {};   // botón original de cada sección, si ya se dibujó en Cuenta

  function tipo() {
    var h = d.querySelector("header"), t = h ? h.textContent : "";
    var m = /Cuenta (personal|de emprendimiento|de empresa|empresarial)/i.exec(t);
    if (m) return /emprend/i.test(m[1]) ? "emprendimiento" : /empres/i.test(m[1]) ? "empresa" : "personal";
    var u = null; try { u = me(); } catch (e) {}
    if (!u) return null;
    return u.coData ? "empresa" : u.empData ? "emprendimiento" : "personal";
  }
  function buscar(re) {
    var xs = d.querySelectorAll("#vw " + CLIC.split(",").join(",#vw ") + ",#mv " + CLIC.split(",").join(",#mv "));
    for (var i = 0; i < xs.length; i++) {
      var t = xs[i].textContent.replace(/\s+/g, " ").trim();
      if (t.length < 90 && re.test(t)) return xs[i];
    }
    return null;
  }
  function ocultar() {
    if (!/^#\/cuenta/.test(location.hash)) return;
    Object.keys(TIPOS).forEach(function (k) {
      var b = buscar(TIPOS[k].re);
      if (b) originales[k] = b;
      if (b && b.style.display !== "none") b.style.setProperty("display", "none", "important");
    });
  }
  window.becTipoCuenta = tipo;
  window.becMiSeccion = function () { var k = tipo(); return k ? TIPOS[k] : null; };
  function publicaciones(k) {
    var u = me(), lista = [];
    if (k === "personal") {
      lista = Object.keys(u.acts || {}).filter(function (id) { return u.acts[id]; })
        .map(function (id) { try { return jobBy(id); } catch (e) { return null; } })
        .filter(function (a) { return a && a.k === "j"; });
    } else {
      lista = L().filter(function (a) { return a && a.own === u.email && (k !== "empresa" || a.k === "j"); });
    }
    return lista;
  }
  function pantallaPropia(k) {
    var lista = publicaciones(k), vacio = {
      personal: "Aún no te has postulado a ningún empleo.",
      emprendimiento: "Aún no tienes publicaciones.",
      empresa: "Aún no has publicado empleos."
    }[k];
    var html = "<h3>" + TIPOS[k].texto + '</h3><div class="bec-mia">' +
      (lista.length ? window.becGrupos(lista) : '<p class="em">' + vacio + "</p>") + "</div>";
    var ov = d.getElementById("ov"), sh = d.getElementById("sht");
    window.open_(html);
    if (!sh.querySelector(".bec-mia")) sh.innerHTML = html;
    ov.classList.add("on");
  }
  window.becAbrirMiSeccion = function () {
    var k = tipo(); if (!k) return;
    var ov = d.getElementById("ov"), antes = location.hash, b = originales[k];
    if (b && b.getAttribute("onclick")) {       // usa la pantalla original si abre sin ir a Cuenta
      try { b.click(); } catch (e) {}
      if (ov.classList.contains("on") && location.hash === antes) return;
      if (location.hash !== antes) history.back();
    }
    try { pantallaPropia(k); }
    catch (e) { console.warn("mi actividad", e); if (typeof soon2 === "function") soon2("No se pudo abrir " + TIPOS[k].texto); }
  };
  var st = d.createElement("style");
  st.textContent = ".bec-mia{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:12px;padding:12px 0;align-items:start}.bec-mia>.em{grid-column:1/-1;text-align:center}";
  d.head.appendChild(st);
  ["vw", "mv"].forEach(function (id) {
    var n = d.getElementById(id);
    if (n) new MutationObserver(ocultar).observe(n, { childList: true, subtree: true });
  });
  window.addEventListener("hashchange", function () { setTimeout(ocultar, 0); });
  ocultar();
})();

/* ===== Computadora: botón de cuenta arriba a la derecha (sin etiqueta de tipo de cuenta) ===== */
(function () {
  "use strict";
  var d = document;
  var st = d.createElement("style");
  st.textContent =
    "#bec-cta{display:none}" +
    "@media(min-width:900px){html header [data-hdpill]{display:none!important}" +
    "#bec-cta{display:inline-flex;align-items:center;gap:8px;order:99;flex:none;height:42px;padding:0 14px 0 5px;border-radius:999px;border:1px solid rgba(127,127,127,.3);background:transparent;color:inherit;font:700 14px/1 'Plus Jakarta Sans',system-ui,sans-serif;cursor:pointer;white-space:nowrap}" +
    "#bec-cta:hover{background:rgba(127,127,127,.12)}" +
    "#bec-cta i{width:32px;height:32px;border-radius:50%;overflow:hidden;display:grid;place-items:center;background:#1f4e79;color:#fff;font-style:normal;font-weight:800}" +
    "#bec-cta i img{width:100%;height:100%;object-fit:cover}}";
  d.head.appendChild(st);

  function marcar(h) {
    var els = h.querySelectorAll("button,a,div,span");
    for (var i = 0; i < els.length; i++) {
      if (/^(dtools|au|bec-cta)$/.test(els[i].id)) continue;
      if (/^Cuenta (personal|de emprendimiento|de empresa|empresarial)$/i.test(els[i].textContent.replace(/\s+/g, " ").trim())) {
        if (!els[i].hasAttribute("data-hdpill")) els[i].setAttribute("data-hdpill", "1");
        return;
      }
    }
  }
  function pintar() {
    var h = d.querySelector("header"), tools = d.getElementById("dtools");
    if (!h || !tools) return;
    marcar(h);
    var u = null; try { u = me(); } catch (e) {}
    var b = d.getElementById("bec-cta");
    if (!u) { if (b) b.remove(); return; }
    if (!b) {
      b = d.createElement("button"); b.id = "bec-cta"; b.type = "button";
      b.onclick = function () { location.hash = "#/cuenta"; };
    }
    var destino = tools.hidden ? h : tools;
    if (b.parentNode !== destino) destino.appendChild(b);
    b.style.marginLeft = destino === h ? "auto" : "";
    // Primero se muestra la inicial; la foto solo la reemplaza si de verdad carga.
    var fotos = fotosDe(u), clave = (u.nombre || "") + "|" + fotos.map(function (x) { return x.length + x.slice(-40); }).join("|");
    if (b.getAttribute("data-k") === clave) return;
    b.setAttribute("data-k", clave);
    b.innerHTML = "<i></i><span>Mi cuenta</span>";
    var i = b.firstChild;
    i.textContent = (u.nombre || "?").trim().charAt(0).toUpperCase();
    (function probar(n) {
      if (n >= fotos.length) return;
      var im = new Image();
      im.alt = "";
      im.onload = function () { if (b.getAttribute("data-k") === clave) { i.textContent = ""; i.appendChild(im); } };
      im.onerror = function () { probar(n + 1); };
      im.src = fotos[n];
    })(0);
  }
  function fotosDe(u) {
    var xs = [];
    function mas(v) { if (typeof v === "string" && /^(data:image|blob:|https?:|\.?\/|img\/)/i.test(v) && xs.indexOf(v) < 0) xs.push(v); }
    [].forEach.call(d.querySelectorAll("#barAcc .fbav img,#fbAccBtn img,#au img"), function (x) { mas(x.getAttribute("src")); });
    [u, u.pcm, u.empData, u.coData].forEach(function (o) { if (o) ["foto", "avatar", "logo", "img"].forEach(function (k) { mas(o[k]); }); });
    return xs;
  }
  var h = d.querySelector("header");
  if (h) new MutationObserver(pintar).observe(h, { childList: true, subtree: true });
  window.addEventListener("hashchange", function () { setTimeout(pintar, 0); });
  window.addEventListener("storage", pintar);
  window.addEventListener("load", pintar);
  var barra = d.getElementById("barAcc");
  if (barra) new MutationObserver(pintar).observe(barra, { childList: true, subtree: true, attributes: true, attributeFilter: ["src"] });
  setTimeout(pintar, 0);
})();

/* ===== Menú de abajo: la pestaña activa muestra su icono pintado ===== */
(function () {
  "use strict";
  var s = document.createElement("style");
  s.textContent =
    "html body #bar#bar a svg.i{fill:none!important;stroke:currentColor!important;stroke-width:1.8!important;stroke-linecap:round;stroke-linejoin:round;overflow:visible;background:none!important}" +
    "html body #bar#bar a svg.i use.o{display:inline!important;opacity:1!important;visibility:visible!important}" +
    "html body #bar#bar a svg.i use.f{display:none!important}" +
    /* pestaña activa: solo el icono pintado, sin óvalo ni rayas */
    "html body #bar#bar a.on svg.i{fill:currentColor!important}" +
    "html body #bar#bar a.on svg.i use.o{display:none!important}" +
    "html body #bar#bar a.on svg.i use.f{display:inline!important;opacity:1!important;visibility:visible!important}" +
    "html body #bar#bar a,html body #bar#bar a.on{background:none!important;box-shadow:none!important}" +
    "html body #bar#bar a.on:before,html body #bar#bar a.on:after{display:none!important}" +
    "html body #bar#bar a.on span{font-weight:800!important}";
  document.head.appendChild(s);
})();

/* ===== Currículum: verlo en pantalla; descargar es opcional ===== */
(function () {
  "use strict";
  var d = document, proto = HTMLAnchorElement.prototype, clicOrig = proto.click, envioOrig = proto.dispatchEvent, directo = false, capa = null, url = null;
  var EXT = /\.(pdf|docx?|png|jpe?g|webp|html?|txt)$/i;

  function esCV(a) {
    if (directo || !a.hasAttribute("download")) return false;
    var h = a.getAttribute("href") || "", n = a.getAttribute("download") || "";
    return /^(blob:|data:)/.test(h) ? EXT.test(n) || /^data:(application\/pdf|image\/)/.test(h) : /\.pdf(\?|$)/i.test(h);
  }
  function script(src) {
    return new Promise(function (ok, mal) {
      var s = d.createElement("script"); s.src = src; s.onload = ok; s.onerror = mal; d.head.appendChild(s);
    });
  }
  function cerrar() {
    if (!capa) return;
    capa.remove(); capa = null;
    if (url) URL.revokeObjectURL(url); url = null;
  }
  function descargar(nombre) {
    var a = d.createElement("a"); a.href = url; a.download = nombre;
    directo = true; try { clicOrig.call(a); } finally { directo = false; }
  }
  function aviso(c, t) { c.innerHTML = '<p style="text-align:center;padding:30px 20px;color:#111"></p>'; c.firstChild.textContent = t; }

  function pdf(blob, c) {
    var base = "https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/";
    return (window.pdfjsLib ? Promise.resolve() : script(base + "pdf.min.js")).then(function () {
      pdfjsLib.GlobalWorkerOptions.workerSrc = base + "pdf.worker.min.js";
      return blob.arrayBuffer();
    }).then(function (buf) { return pdfjsLib.getDocument({ data: buf }).promise; }).then(function (doc) {
      c.innerHTML = "";
      var cadena = Promise.resolve();
      for (var i = 1; i <= doc.numPages; i++) (function (n) {
        cadena = cadena.then(function () { return doc.getPage(n); }).then(function (pg) {
          var v = pg.getViewport({ scale: 1.8 }), cv = d.createElement("canvas");
          cv.width = v.width; cv.height = v.height;
          cv.style.cssText = "display:block;width:100%;height:auto;background:#fff;margin:0 0 10px";
          c.appendChild(cv);
          return pg.render({ canvasContext: cv.getContext("2d"), viewport: v }).promise;
        });
      })(i);
      return cadena;
    });
  }
  function marco(html, c) {
    c.innerHTML = "";
    var f = d.createElement("iframe");
    f.setAttribute("sandbox", ""); f.title = "Currículum";
    f.style.cssText = "width:100%;height:100%;border:0;background:#fff";
    f.srcdoc = '<meta name="viewport" content="width=device-width,initial-scale=1"><style>body{font-family:system-ui,sans-serif;margin:16px;line-height:1.5}img{max-width:100%}</style>' + html;
    c.appendChild(f);
  }

  function ver(href, nombre) {
    cerrar();
    var datos = fetch(href).then(function (r) { return r.blob(); });   // se lee ya, antes de que se libere el enlace
    capa = d.createElement("div");
    capa.setAttribute("role", "dialog"); capa.setAttribute("aria-label", "Currículum");
    capa.style.cssText = "position:fixed;inset:0;z-index:9500;display:flex;flex-direction:column;background:#111;color:#fff;padding:env(safe-area-inset-top,0px) 0 env(safe-area-inset-bottom,0px)";
    var bt = "height:40px;border-radius:999px;border:1px solid rgba(255,255,255,.3);background:transparent;color:#fff;font:700 14px system-ui,sans-serif;padding:0 16px;cursor:pointer";
    capa.innerHTML = '<div style="display:flex;gap:10px;align-items:center;justify-content:space-between;padding:10px 12px"><button type="button" style="' + bt + '">Volver</button><b>Currículum</b><button type="button" style="' + bt + '">Descargar</button></div><div style="flex:1;overflow:auto;background:#e5e7eb;padding:10px"><div style="max-width:820px;margin:auto;height:100%"></div></div>';
    d.body.appendChild(capa);
    var b = capa.querySelectorAll("button"), c = capa.lastChild.firstChild;
    var prev = history.state && history.state.becpg;
    try { history.pushState({ becpg: prev, becv: 1 }, "", location.href); } catch (e) {}
    b[0].onclick = function () { if (history.state && history.state.becv) history.back(); else cerrar(); };
    b[1].disabled = true;
    aviso(c, "Abriendo…");
    datos.then(function (blob) {
      return blob.slice(0, 5).text().then(function (ini) {
        if (ini === "%PDF-") return new Blob([blob], { type: "application/pdf" });
        if (ini.slice(0, 2) === "PK" && !/\.docx$/i.test(nombre)) nombre += ".docx";
        return blob;
      });
    }).then(function (blob) {
      url = URL.createObjectURL(blob);
      b[1].disabled = false; b[1].onclick = function () { descargar(nombre); };
      var t = blob.type, n = nombre.toLowerCase();
      if (/pdf/.test(t) || /\.pdf$/.test(n)) return pdf(blob, c);
      if (/^image\//.test(t)) { c.innerHTML = ""; var im = d.createElement("img"); im.src = url; im.alt = "Currículum"; im.style.width = "100%"; c.appendChild(im); return; }
      if (/\.docx$/.test(n) || /wordprocessingml/.test(t))
        return (window.mammoth ? Promise.resolve() : script("https://cdn.jsdelivr.net/npm/mammoth@1.8.0/mammoth.browser.min.js"))
          .then(function () { return blob.arrayBuffer(); })
          .then(function (buf) { return mammoth.convertToHtml({ arrayBuffer: buf }); })
          .then(function (r) { marco(r.value, c); });
      if (/html/.test(t) || /\.html?$/.test(n)) return blob.text().then(function (x) { marco(x, c); });
      if (/^text\/plain/.test(t) || /\.txt$/.test(n)) return blob.text().then(function (x) { marco("<pre style='white-space:pre-wrap'>" + x.replace(/&/g, "&amp;").replace(/</g, "&lt;") + "</pre>", c); });
      aviso(c, "Este formato (.doc) no se puede mostrar aquí. Puedes descargarlo.");
    }).catch(function () { aviso(c, "No se pudo mostrar el currículum. Revisa tu conexión o descárgalo."); });
  }

  /* El botón "Ver currículum" (viewData) abre el visor, sin descargar */
  var CAMPOS = /^(data:(?!,)|blob:|https?:\/\/)/i;
  function buscar(doc) {
    if (typeof doc === "string") return CAMPOS.test(doc) ? { href: doc, nombre: "curriculum" } : null;
    if (!doc || typeof doc !== "object") return null;
    var href = "", nombre = "";
    Object.keys(doc).forEach(function (k) {
      var v = doc[k];
      if (typeof v !== "string") return;
      if (!href && CAMPOS.test(v)) href = v;
      else if (!nombre && EXT.test(v)) nombre = v;
    });
    return href ? { href: href, nombre: nombre || "curriculum" } : null;
  }
  var espera = 0;   // si viewData busca el archivo por su cuenta, se captura lo que intente abrir
  function enEspera(h) { return !directo && Date.now() < espera && CAMPOS.test(h || ""); }
  function envolver() {
    var orig = window.viewData;
    if (typeof orig !== "function" || orig.becVisor) return;
    var nuevo = function (doc) {
      var x = buscar(doc);
      if (x) return ver(x.href, x.nombre);
      espera = Date.now() + 8000;
      return orig.apply(this, arguments);
    };
    nuevo.becVisor = true; window.viewData = nuevo;
  }
  envolver(); window.addEventListener("load", envolver);
  var abrirOrig = window.open;
  window.open = function (h) {
    if (enEspera(String(h || ""))) { espera = 0; ver(String(h), "curriculum"); return null; }
    return abrirOrig.apply(window, arguments);
  };

  proto.click = function () {
    if (enEspera(this.href)) { espera = 0; return ver(this.href, this.getAttribute("download") || "curriculum"); }
    if (esCV(this)) return ver(this.href, this.getAttribute("download") || "curriculum.pdf");
    return clicOrig.apply(this, arguments);
  };
  proto.dispatchEvent = function (ev) {
    if (ev && ev.type === "click" && esCV(this)) { ver(this.href, this.getAttribute("download") || "curriculum.pdf"); return true; }
    return envioOrig.apply(this, arguments);
  };
  d.addEventListener("click", function (ev) {
    var a = ev.target.closest && ev.target.closest("a[download]");
    if (a && esCV(a)) { ev.preventDefault(); ev.stopPropagation(); ver(a.href, a.getAttribute("download") || "curriculum.pdf"); }
  }, true);
  window.addEventListener("hashchange", cerrar);
  window.addEventListener("popstate", cerrar);
})();

/* ===== Logo: la C del nombre igual que la B y la E ===== */
(function () {
  "use strict";
  var s = document.createElement("style");
  s.textContent = "html body header .bname .bc{font:inherit!important;font-variant:normal!important;text-transform:uppercase!important;letter-spacing:inherit!important;vertical-align:baseline!important;transform:none!important}";
  document.head.appendChild(s);
})();

/* ===== Animaciones suaves ===== */
(function () {
  "use strict";
  var d = document, curva = "cubic-bezier(.22,1,.36,1)";
  function quieto() { return window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches; }
  function entrar(el, cuadros, ms) {
    if (el && !el.hidden && el.animate && !quieto()) el.animate(cuadros, { duration: ms, easing: curva });
  }
  var s = d.createElement("style");
  s.textContent = "@media(prefers-reduced-motion:no-preference){" +
    "html body .bdr{transition:transform .42s " + curva + ",visibility 0s linear .42s}" +
    "html body .bdr.on{transition:transform .42s " + curva + "}" +
    "html body .bdr-ov{transition:opacity .36s ease,visibility 0s linear .36s}" +
    "html body .bdr-ov.on{transition:opacity .36s ease}" +
    "html body #bar a svg.i{transition:background-color .3s ease,padding .3s " + curva + "}}";
  d.head.appendChild(s);
  function pantallas() {
    window.becAnimPantalla = function (dir) {
      var x = dir === "atras" ? -14 : 14;
      entrar(d.getElementById("sht"), [{ opacity: 0, transform: "translateX(" + x + "px)" }, { opacity: 1, transform: "none" }], 340);
    };
  }
  window.addEventListener("load", pantallas);
  if (d.readyState === "complete") pantallas();
  window.addEventListener("hashchange", function () {
    requestAnimationFrame(function () {
      ["hom", "vw", "mv"].forEach(function (id) { entrar(d.getElementById(id), [{ opacity: .3 }, { opacity: 1 }], 300); });
    });
  });
})();

/* ===== Imágenes que no cargan y teclado ===== */
(function () {
  "use strict";
  var d = document;
  var AVATAR = ".fbav,.rf-av,.cvav,.pcd-i,#barAcc";
  function arreglar(im) {
    var src = im.getAttribute("src");
    if (!src || im.closest("#splash,#bec-cta")) return;
    setTimeout(function () {                       // deja que la app intente primero su propio reemplazo
      if (!im.isConnected || im.getAttribute("src") !== src || (im.complete && im.naturalWidth > 0)) return;
      var caja = im.closest(AVATAR);
      if (caja) {
        var u = null; try { u = me(); } catch (e) {}
        var fila = im.closest(".rf-card,.rf-dt,.pcd"), n = fila && fila.querySelector("b,.pcd-n");
        var nombre = n ? n.textContent : (u && u.nombre) || "?";
        var t = d.createElement("span");
        t.textContent = nombre.trim().charAt(0).toUpperCase() || "?";
        im.replaceWith(t);
      } else {
        im.style.visibility = "hidden";            // evita el icono de imagen rota
        im.addEventListener("load", function () { im.style.visibility = ""; }, { once: true });
      }
    }, 300);
  }
  d.addEventListener("error", function (ev) { if (ev.target && ev.target.tagName === "IMG") arreglar(ev.target); }, true);
  [].forEach.call(d.images, function (im) {        // las que fallaron antes de cargar este archivo
    if (im.complete && !im.naturalWidth && !/\.svg|image\/svg/i.test(im.getAttribute("src") || "")) arreglar(im);
  });

  d.addEventListener("keydown", function (ev) {
    var t = ev.target;
    if (ev.key === "Escape") {
      var v = d.querySelector('[role=dialog][aria-label="Currículum"] button');
      if (v) v.click();
      return;
    }
    if ((ev.key !== "Enter" && ev.key !== " ") || !t.closest) return;
    // Teclado sobre el corazón u otro botón de una tarjeta: que no abra además la tarjeta.
    if (t.tagName === "BUTTON" && t.closest(".rf-card")) ev.stopPropagation();
    else if (ev.key === " " && t.matches(".rf-card[role=button]")) { ev.preventDefault(); t.click(); }
  }, true);
})();

/* ===== Calificar: estrellas y comentario ===== */
(function () {
  "use strict";
  var d = document, CLAVE = "bec_rev";
  function leer() { try { return JSON.parse(localStorage.getItem(CLAVE) || "{}") || {}; } catch (e) { return {}; } }
  function yo() { try { return me(); } catch (e) { return null; } }
  function aviso(t) { if (typeof soon2 === "function") soon2(t); }
  function lista(id) { var o = leer()[id] || {}; return Object.keys(o).map(function (k) { return o[k]; }); }
  function media(xs) { return xs.reduce(function (a, x) { return a + x.n; }, 0) / xs.length; }
  function el(tag, css, txt) { var e = d.createElement(tag); if (css) e.style.cssText = css; if (txt != null) e.textContent = txt; return e; }

  function abrir(id) {
    var u = yo();
    if (!u) { if (typeof openAuth === "function") openAuth("login"); return; }
    var a = null; try { a = jobBy(id); } catch (e) {}
    if (a && a.own === u.email) return aviso("No puedes calificar tu propia publicación.");
    var previa = (leer()[id] || {})[u.email], nota = previa ? previa.n : 0;
    var oscuro = getComputedStyle(d.body).color.match(/\d+/g), claroTexto = oscuro && +oscuro[0] > 150;
    var capa = el("div", "position:fixed;inset:0;z-index:9400;background:rgba(0,0,0,.55);display:flex;align-items:center;justify-content:center;padding:18px");
    var caja = el("div", "width:100%;max-width:380px;border-radius:20px;padding:20px;font-family:inherit;" + (claroTexto ? "background:#1b1f24;color:#fff" : "background:#fff;color:#111"));
    capa.setAttribute("role", "dialog"); capa.setAttribute("aria-label", "Calificar");
    caja.appendChild(el("h3", "margin:0 0 4px;font-size:19px", "Tu calificación"));
    caja.appendChild(el("p", "margin:0 0 10px;opacity:.7", a ? a.t : ""));
    var fila = el("div", "display:flex;justify-content:center;gap:4px;margin:6px 0 12px"), estrellas = [];
    function pintar() { estrellas.forEach(function (b, i) { b.textContent = i < nota ? "★" : "☆"; b.style.color = i < nota ? "#f5a623" : "inherit"; b.setAttribute("aria-pressed", i < nota); }); }
    [1, 2, 3, 4, 5].forEach(function (n) {
      var b = el("button", "border:0;background:none;font-size:38px;line-height:1;cursor:pointer;padding:4px");
      b.type = "button"; b.setAttribute("aria-label", n + (n === 1 ? " estrella" : " estrellas"));
      b.onclick = function () { nota = n; pintar(); };
      estrellas.push(b); fila.appendChild(b);
    });
    var txt = el("textarea", "width:100%;box-sizing:border-box;min-height:80px;border-radius:12px;border:1px solid rgba(127,127,127,.4);background:transparent;color:inherit;padding:10px;font:inherit;font-size:16px");
    txt.placeholder = "Comentario (opcional)"; txt.maxLength = 300; txt.value = previa ? previa.t : "";
    var pie = el("div", "display:flex;gap:10px;margin-top:14px");
    function boton(t, principal) {
      var b = el("button", "flex:1;height:44px;border-radius:999px;font:700 15px inherit;font-family:inherit;cursor:pointer;" + (principal ? "border:0;background:#1f4e79;color:#fff" : "border:1px solid rgba(127,127,127,.4);background:transparent;color:inherit"), t);
      b.type = "button"; pie.appendChild(b); return b;
    }
    function cerrar() { capa.remove(); window.removeEventListener("hashchange", cerrar); window.removeEventListener("popstate", cerrar); }
    boton("Cancelar").onclick = cerrar;
    boton("Enviar", true).onclick = function () {
      if (!nota) return aviso("Elige de 1 a 5 estrellas.");
      var r = leer(); r[id] = r[id] || {};
      r[id][u.email] = { n: nota, t: txt.value.trim(), nombre: u.nombre || "Usuario", f: Date.now() };
      try { localStorage.setItem(CLAVE, JSON.stringify(r)); } catch (e) { return aviso("No se pudo guardar."); }
      cerrar(); mostrar(); aviso("Calificación guardada");
    };
    capa.onclick = function (ev) { if (ev.target === capa) cerrar(); };
    window.addEventListener("hashchange", cerrar); window.addEventListener("popstate", cerrar);
    caja.appendChild(fila); caja.appendChild(txt); caja.appendChild(pie); capa.appendChild(caja); d.body.appendChild(capa);
    pintar();
  }

  function mostrar() {
    var r = leer();
    [].forEach.call(d.querySelectorAll(".rf-card[data-id]"), function (c) {
      var rt = c.querySelector(".rf-rt"), id = c.getAttribute("data-id");
      if (!rt || !r[id]) return;
      var xs = lista(id), m = media(xs), k = m.toFixed(2) + "|" + xs.length;
      if (rt.getAttribute("data-rev") === k) return;
      rt.setAttribute("data-rev", k);
      [].forEach.call(rt.querySelectorAll("svg"), function (s, i) { s.classList.toggle("f", i < Math.round(m)); });
      var t = rt.querySelector("span"); if (t) t.textContent = m.toFixed(1).replace(".", ",");
    });
    var b = d.querySelector("#sht .rf-rate .rf-lk"), x = b && /becCalificar\('(.*)'\)/.exec(b.getAttribute("onclick") || "");
    if (!x || !r[x[1]]) return;
    var ys = lista(x[1]), k = JSON.stringify(ys), st = b.parentNode.querySelector(".rf-st");
    if (!st || st.getAttribute("data-rev") === k) return;
    st.setAttribute("data-rev", k);
    st.textContent = "★ " + media(ys).toFixed(1).replace(".", ",") + " (" + ys.length + (ys.length === 1 ? " opinión)" : " opiniones)");
    var vieja = d.querySelector("#sht .bec-ops"); if (vieja) vieja.remove();
    var sec = el("section"); sec.className = "rf-box bec-ops";
    sec.appendChild(el("h4", "", "Opiniones"));
    ys.forEach(function (o) { sec.appendChild(el("p", "", "★ " + o.n + " · " + o.nombre + (o.t ? ": " + o.t : ""))); });
    var fila = b.parentNode; fila.parentNode.insertBefore(sec, fila.nextSibling);
  }

  function instalar() { window.becCalificar = abrir; }   // referencia.js define la anterior; esta la sustituye
  window.addEventListener("load", instalar);
  if (d.readyState === "complete") instalar();
  var raf = 0;
  new MutationObserver(function () { if (!raf) raf = requestAnimationFrame(function () { raf = 0; mostrar(); }); })
    .observe(d.body, { childList: true, subtree: true });
})();

/* ===== Buscador de Inicio: oculta el menú de abajo mientras se busca ===== */
(function () {
  "use strict";
  var d = document, H = d.documentElement, campo = null, reloj = 0;
  var st = d.createElement("style");
  st.textContent = "html.bec-buscando #bar{display:none!important}";
  d.head.appendChild(st);
  function esBuscador(t) {
    return t && t.tagName === "INPUT" && (t.type === "search" || /busc|search/i.test((t.placeholder || "") + " " + (t.getAttribute("data-bec-ph") || "") + " " + (t.getAttribute("aria-label") || "") + " " + (t.name || "") + " " + (t.id || "")));
  }
  function fin() { H.classList.remove("bec-buscando"); campo = null; clearInterval(reloj); }
  function revisar() {
    if (campo && (!campo.isConnected || !campo.getClientRects().length || (d.activeElement !== campo && !campo.value))) fin();
  }
  d.addEventListener("focusin", function (ev) {
    if (!esBuscador(ev.target)) return;
    campo = ev.target; H.classList.add("bec-buscando");
    clearInterval(reloj); reloj = setInterval(revisar, 400);
  });
  d.addEventListener("focusout", function () { setTimeout(revisar, 200); });
  window.addEventListener("hashchange", fin);
})();

/* ===== Sin mensajería; las notificaciones abren lo que anuncian ===== */
(function () {
  "use strict";
  var d = document, CHAT = /^#\/?(mensajes|chat)/i;
  var st = d.createElement("style");
  st.textContent = 'a[href^="#/mensajes"],a[href^="#/chat"],#msgb{display:none!important}';
  d.head.appendChild(st);
  function sinChat() { if (CHAT.test(location.hash)) location.replace("#/"); }
  window.addEventListener("hashchange", sinChat);
  window.addEventListener("load", function () {
    window.msgTo = function () { if (typeof soon2 === "function") soon2("La mensajería ya no está disponible."); };
    sinChat();
  });

  function enAvisos(t) {
    var caja = t.closest('[id*="notif" i],[class*="notif" i],[id*="ntf" i],[class*="ntf" i]');
    if (caja && caja !== d.body && caja !== d.documentElement) return true;
    var sh = t.closest("#sht"), h = sh && sh.querySelector("h2,h3,.pgbar b");
    return !!(h && /notificaciones|avisos/i.test(h.textContent)) || /^#\/(notificaciones|avisos)/i.test(location.hash);
  }
  function destino(texto) {
    var t = texto.toLowerCase(), a = null;
    try {
      a = SEED.concat(L()).filter(function (x) { return x && x.t && x.t.length > 3 && t.indexOf(x.t.toLowerCase()) >= 0; })
        .sort(function (x, y) { return y.t.length - x.t.length; })[0];
    } catch (e) {}
    if (a && typeof det === "function") return function () { det(a.id); };
    if (/pedido|orden|compra|reserv/.test(t) && typeof myOrd === "function") return function () { myOrd(); };
    if (/postul|solicitud|currículum|empleo/.test(t) && window.becAbrirMiSeccion) return function () { window.becAbrirMiSeccion(); };
    return function () {
      var ov = d.getElementById("ov"), sh = d.getElementById("sht");
      var html = '<h3>Notificación</h3><p class="bec-aviso" style="padding:16px 0;line-height:1.5"></p>';
      window.open_(html);
      if (!sh.querySelector(".bec-aviso")) sh.innerHTML = html;
      sh.querySelector(".bec-aviso").textContent = texto;
      ov.classList.add("on");
    };
  }
  window.addEventListener("click", function (ev) {
    var t = ev.target;
    if (!t.closest || t.closest(".bec-aviso,#bec-cta,.bdr,#fbNotif,.nbell,input,label,select,textarea") || !enAvisos(t)) return;
    var item = t.closest("li,article,a,button,[onclick],[role=button],[data-id]");
    if (!item || item.matches("ul,ol,#sht,#vw,#mv,body")) return;
    var texto = item.textContent.replace(/\s+/g, " ").trim();
    // Los controles (cerrar, activar, borrar…) siguen haciendo lo suyo.
    if (texto.length < 20 || /^(cerrar|volver|marcar|borrar|eliminar|activar|desactivar|limpiar|ver todas)/i.test(texto)) return;
    ev.preventDefault(); ev.stopImmediatePropagation();
    item.style.opacity = ".6";
    try { destino(texto)(); } catch (e) { console.warn("notificación", e); }
  }, true);
})();

/* ===== Inicio: solo el logo, sin el nombre ===== */
(function () {
  "use strict";
  var s = document.createElement("style");
  s.textContent = "html.m-ham body header .bname{display:none!important}";
  document.head.appendChild(s);
})();

/* ===== Editor de fotos: mover, ampliar, girar y recortar antes de subir ===== */
(function () {
  "use strict";
  var d = document, listo = false;
  function el(tag, css, txt) { var e = d.createElement(tag); if (css) e.style.cssText = css; if (txt) e.textContent = txt; return e; }
  var BT = "height:40px;border-radius:999px;border:1px solid rgba(255,255,255,.35);background:transparent;color:#fff;font:700 14px system-ui,sans-serif;padding:0 14px;cursor:pointer";
  function boton(t, principal) { var b = el("button", BT + (principal ? ";background:#2563eb;border-color:#2563eb" : ""), t); b.type = "button"; return b; }

  function editar(file, ratio0) {                       // devuelve: archivo recortado, el original, o null si cancela
    return new Promise(function (fin) {
      var url = URL.createObjectURL(file), img = new Image();
      img.onerror = function () { URL.revokeObjectURL(url); fin(file); };
      img.onload = function () {
        var giro = 0, fuente, ratio = ratio0 || 0, zoom = 1, x = 0, y = 0, W = 0, H = 0, s = 1;
        var capa = el("div", "position:fixed;inset:0;z-index:9800;background:#0b0b0c;color:#fff;display:flex;flex-direction:column;padding:env(safe-area-inset-top,0px) 0 env(safe-area-inset-bottom,0px)");
        capa.setAttribute("role", "dialog"); capa.setAttribute("aria-label", "Editar foto");
        var cab = el("div", "display:flex;justify-content:space-between;align-items:center;padding:10px 12px;gap:8px");
        var no = boton("Cancelar"), si = boton("Usar foto", true);
        cab.appendChild(no); cab.appendChild(el("b", "", "Editar foto")); cab.appendChild(si);
        var zona = el("div", "flex:1;min-height:0;display:flex;align-items:center;justify-content:center;padding:8px");
        var marco = el("div", "position:relative;overflow:hidden;touch-action:none;cursor:grab;outline:2px solid #fff;background:#222");
        zona.appendChild(marco);
        var rango = el("input", "width:min(420px,86%);margin:8px auto"); rango.type = "range"; rango.min = 1; rango.max = 4; rango.step = .01; rango.value = 1; rango.setAttribute("aria-label", "Ampliar");
        var pie = el("div", "display:flex;gap:8px;justify-content:center;flex-wrap:wrap;padding:6px 10px 14px");
        var formas = [["Original", 0], ["Cuadrada", 1], ["4:5", .8], ["4:3", 4 / 3], ["16:9", 16 / 9]].map(function (f) {
          var b = boton(f[0]); b.onclick = function () { ratio = f[1]; marcar(b); ajustar(); }; pie.appendChild(b); return b;
        });
        var girar = boton("Girar ↻"); pie.appendChild(girar);
        function marcar(b) { formas.forEach(function (o) { o.style.background = o === b ? "#fff" : "transparent"; o.style.color = o === b ? "#000" : "#fff"; }); }
        function preparar() {
          var k = Math.min(1, 2000 / Math.max(img.width, img.height)), w = img.width * k, h = img.height * k, c = el("canvas"), g;
          c.width = giro % 2 ? h : w; c.height = giro % 2 ? w : h;
          g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height);
          g.translate(c.width / 2, c.height / 2); g.rotate(giro * Math.PI / 2); g.drawImage(img, -w / 2, -h / 2, w, h);
          c.style.cssText = "position:absolute;max-width:none;pointer-events:none";
          fuente = c; marco.innerHTML = ""; marco.appendChild(c);
        }
        function limitar() {
          var w = fuente.width * s, h = fuente.height * s;
          x = Math.min(0, Math.max(W - w, x)); y = Math.min(0, Math.max(H - h, y));
          fuente.style.width = w + "px"; fuente.style.height = h + "px"; fuente.style.left = x + "px"; fuente.style.top = y + "px";
        }
        function ajustar() {
          var r = ratio || fuente.width / fuente.height, mw = zona.clientWidth - 16, mh = zona.clientHeight - 16;
          W = Math.min(mw, mh * r); H = W / r; marco.style.width = W + "px"; marco.style.height = H + "px";
          zoom = 1; rango.value = 1; s = Math.max(W / fuente.width, H / fuente.height);
          x = (W - fuente.width * s) / 2; y = (H - fuente.height * s) / 2; limitar();
        }
        function ampliar(z, cx, cy) {
          z = Math.min(4, Math.max(1, z));
          var base = Math.max(W / fuente.width, H / fuente.height), ns = base * z;
          x = cx - (cx - x) * ns / s; y = cy - (cy - y) * ns / s; s = ns; zoom = z; rango.value = z; limitar();
        }
        var dedos = {};
        function punto(ev) { var r = marco.getBoundingClientRect(); return { x: ev.clientX - r.left, y: ev.clientY - r.top }; }
        marco.onpointerdown = function (ev) { marco.setPointerCapture(ev.pointerId); dedos[ev.pointerId] = punto(ev); };
        marco.onpointermove = function (ev) {
          var antes = dedos[ev.pointerId]; if (!antes) return;
          var p = punto(ev), otro = Object.keys(dedos).filter(function (k) { return +k !== ev.pointerId; })[0];
          if (otro) {                            // dos dedos: ampliar
            var o = dedos[otro], d0 = Math.hypot(antes.x - o.x, antes.y - o.y), d1 = Math.hypot(p.x - o.x, p.y - o.y);
            if (d0) ampliar(zoom * d1 / d0, (p.x + o.x) / 2, (p.y + o.y) / 2);
          } else { x += p.x - antes.x; y += p.y - antes.y; limitar(); }
          dedos[ev.pointerId] = p;
        };
        marco.onpointerup = marco.onpointercancel = function (ev) { delete dedos[ev.pointerId]; };
        marco.onwheel = function (ev) { ev.preventDefault(); var p = punto(ev); ampliar(zoom * (ev.deltaY < 0 ? 1.08 : .93), p.x, p.y); };
        rango.oninput = function () { ampliar(+rango.value, W / 2, H / 2); };
        girar.onclick = function () { giro = (giro + 1) % 4; preparar(); ajustar(); };
        function cerrar(r) { window.removeEventListener("resize", ajustar); capa.remove(); URL.revokeObjectURL(url); fin(r); }
        no.onclick = function () { cerrar(null); };
        si.onclick = function () {
          var sw = W / s, sh = H / s, k = Math.min(1, 1280 / Math.max(sw, sh)), c = el("canvas");
          c.width = Math.round(sw * k); c.height = Math.round(sh * k);
          c.getContext("2d").drawImage(fuente, -x / s, -y / s, sw, sh, 0, 0, c.width, c.height);
          c.toBlob(function (b) { cerrar(b ? new File([b], file.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" }) : file); }, "image/jpeg", .86);
        };
        capa.appendChild(cab); capa.appendChild(zona); capa.appendChild(rango); capa.appendChild(pie); d.body.appendChild(capa);
        marcar(formas[ratio0 === 1 ? 1 : 0]); preparar(); ajustar(); window.addEventListener("resize", ajustar);
      };
      img.src = url;
    });
  }

  function esFoto(t) {
    if (!t || t.tagName !== "INPUT" || t.type !== "file" || !t.files || !t.files.length) return false;
    if (/pdf|doc/i.test(t.accept || "")) return false;       // currículum y documentos no se tocan
    return [].every.call(t.files, function (f) { return /^image\/(?!gif|svg)/.test(f.type); });
  }
  function alCambiar(ev) {
    var t = ev.target;
    if (listo || !esFoto(t) || typeof DataTransfer !== "function") return;
    ev.stopImmediatePropagation();
    if (ev.type !== "change") return;
    var files = [].slice.call(t.files), out = [], cadena = Promise.resolve();
    files.forEach(function (f) { cadena = cadena.then(function () { return editar(f, +t.getAttribute("data-bec-ratio") || 0); }).then(function (r) { if (r) out.push(r); }); });
    cadena.then(function () {
      if (!out.length) { t.value = ""; return; }
      var dt = new DataTransfer(); out.forEach(function (f) { dt.items.add(f); }); t.files = dt.files;
      listo = true;
      try { t.dispatchEvent(new Event("input", { bubbles: true })); t.dispatchEvent(new Event("change", { bubbles: true })); }
      finally { listo = false; }
    });
  }
  window.addEventListener("change", alCambiar, true);
  window.addEventListener("input", alCambiar, true);
  // Selectores de archivo creados por código, sin estar en la página
  var clic = HTMLInputElement.prototype.click;
  HTMLInputElement.prototype.click = function () {
    if (this.type === "file" && !this.isConnected) { this.style.display = "none"; d.body.appendChild(this); }
    return clic.apply(this, arguments);
  };
})();

/* ===== Publicar: si el botón de la app no responde, se abre este formulario ===== */
(function () {
  "use strict";
  var d = document, ultimoAviso = 0;
  function yo() { try { return me(); } catch (e) { return null; } }
  function aviso(t) { if (typeof soon2 === "function") soon2(t); }
  window.addEventListener("load", function () {
    var a = window.soon2;
    if (typeof a === "function") window.soon2 = function () { ultimoAviso = Date.now(); return a.apply(this, arguments); };
  });
  function campoFoto() {                        // averigua en qué campo guarda la app la foto
    var v = "data:image/png;base64,AAAA", ks = ["img", "foto", "photo", "image", "ph", "pic", "imagen", "imgs", "fotos"];
    for (var i = 0; i < ks.length; i++) {
      var a = { id: "__prueba", k: "p" }; a[ks[i]] = /s$/.test(ks[i]) ? [v] : v;
      try { if (String(imgOf(a) || "").indexOf(v) >= 0) return ks[i]; } catch (e) {}
    }
    return "img";
  }
  function achicar(file) {
    return new Promise(function (ok) {
      var url = URL.createObjectURL(file), im = new Image();
      im.onload = function () {
        var k = Math.min(1, 900 / Math.max(im.width, im.height)), c = d.createElement("canvas");
        c.width = im.width * k; c.height = im.height * k; c.getContext("2d").drawImage(im, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url); ok(c.toDataURL("image/jpeg", .8));
      };
      im.onerror = function () { ok(""); };
      im.src = url;
    });
  }
  function sinServicios() { return !!(window.becTipoCuenta && window.becTipoCuenta() === "empresa"); }
  function sinEmpleos() { return !!(window.becTipoCuenta && window.becTipoCuenta() === "emprendimiento"); }
  function formulario() {
    var u = yo(); if (!u) return;
    var ov = d.getElementById("ov"), sh = d.getElementById("sht"); if (!ov || !sh) return;
    var css = "width:100%;box-sizing:border-box;margin:6px 0;padding:12px 14px;border-radius:12px;border:1px solid rgba(127,127,127,.45);background:transparent;color:inherit;font:inherit;font-size:16px";
    var html = '<h3>Publicar</h3><div class="bec-pub">' +
      '<select name="k" aria-label="Tipo"><option value="p">Producto</option>' + (sinServicios() ? "" : '<option value="s">Servicio</option>') + (sinEmpleos() ? "" : '<option value="j">Empleo</option>') + '</select>' +
      '<input name="t" placeholder="Título" maxlength="80"><input name="p" placeholder="Precio o salario (RD$)">' +
      '<select name="c" aria-label="Categoría"><option value="General">General</option><option>Ropa</option><option>Calzado</option><option>Comida</option><option>Tecnología</option><option>Hogar</option><option>Belleza</option><option>Construcción</option><option>Otros</option></select><input name="l" placeholder="Ubicación">' +
      '<input name="tel" type="tel" placeholder="WhatsApp"><textarea name="d" placeholder="Descripción" rows="4"></textarea>' +
      '<label style="display:block;margin:6px 0">Foto<input name="f" type="file" accept="image/*"></label><img class="bec-vista" alt="" hidden style="width:100%;border-radius:12px">' +
      '<p class="bec-err" role="alert" style="color:#d14343;font-weight:600"></p><button type="button" class="btn">Publicar ahora</button></div>';
    window.open_(html);
    if (!sh.querySelector(".bec-pub")) sh.innerHTML = html;
    ov.classList.add("on");
    var f = sh.querySelector(".bec-pub"), foto = "";
    [].forEach.call(f.querySelectorAll("input,select,textarea"), function (c) { c.style.cssText = css; });
    var q = function (n) { return f.querySelector('[name="' + n + '"]'); };
    var perfil = u.coData || u.empData || u.pcm || {};
    q("tel").value = perfil.tel || "";
    if (u.coData && !sinEmpleos()) q("k").value = "j";
    q("f").addEventListener("change", function () {
      var a = q("f").files[0]; if (!a) return;
      achicar(a).then(function (x) { foto = x; var v = f.querySelector(".bec-vista"); v.src = x; v.hidden = !x; });
    });
    f.querySelector("button.btn").onclick = function () {
      var v = function (n) { return q(n).value.trim(); }, err = f.querySelector(".bec-err");
      if (!v("t") || !v("l")) { err.textContent = "Escribe al menos el título y la ubicación."; return; }
      var ahora = Date.now(), a = { id: "u" + ahora, k: v("k"), t: v("t"), p: v("p"), c: v("c") || "General", l: v("l"), d: v("d"),
        tel: v("tel"), w: perfil.empresa || perfil.negocio || perfil.nombre || u.nombre || "Anunciante", own: u.email, ts: ahora, at: ahora };
      if (foto) { var k = campoFoto(); a[k] = /s$/.test(k) ? [foto] : foto; }
      try {
        var lista = JSON.parse(localStorage.getItem("bec_l") || "[]"); lista.unshift(a);
        localStorage.setItem("bec_l", JSON.stringify(lista));
      } catch (e) { err.textContent = "No hay espacio para guardar. Prueba con una foto más pequeña."; return; }
      if (typeof cl === "function") cl(); else ov.classList.remove("on");
      try { if (typeof drawHome === "function") drawHome(); if (d.getElementById("vl") && typeof drawL === "function") drawL(); } catch (e) {}
      aviso("Publicado");
    };
  }
  function esPublicar(t) {
    var b = t.closest && t.closest("button,a,[role=button]");
    if (!b || b.closest("#sht,.bec-pub")) return false;
    if (b.id === "fbPlus") return true;
    var n = (b.getAttribute("aria-label") || b.textContent || "").replace(/[+＋]/g, "").trim();
    return /^publicar( empleo| producto| servicio| ahora)?$/i.test(n);
  }
  window.addEventListener("click", function (ev) {
    var u = yo();
    if (!u || !(u.coData || u.empData) || !esPublicar(ev.target)) return;
    var ov = d.getElementById("ov"), sh = d.getElementById("sht"), t0 = Date.now();
    function foto() { return location.hash + "|" + (ov && ov.classList.contains("on")) + "|" + (sh ? sh.innerHTML.length : 0) + "|" + d.querySelectorAll("[role=dialog]").length; }
    var antes = foto();
    setTimeout(function () { if (foto() === antes && ultimoAviso < t0) formulario(); }, 600);
  }, true);
})();

/* ===== Favoritos y Mis publicaciones: las mismas tarjetas de Inicio ===== */
(function () {
  "use strict";
  var d = document;
  var TITULOS = /favorit|guardad|mis publicaciones|mis productos|mis servicios|empleos publicados|mis empleos|mis postulaciones/i;
  var GRUPOS = [["p", "Productos"], ["s", "Servicios"], ["j", "Empleos"]];
  var st = d.createElement("style");
  st.textContent = ".bec-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:12px;align-items:start;margin:8px 0 16px}" +
    ".bec-grid.j{grid-template-columns:repeat(auto-fill,minmax(270px,1fr))}.bec-grupo{margin:14px 0 4px;font-size:17px}" +
    "html body .bec-mia{display:block}.bec-extra{display:flex;gap:6px;flex-wrap:wrap;margin-top:6px}";
  d.head.appendChild(st);

  function tarjeta(a) {
    window.becFilaEmpleo = true;
    try { return window.pcard(a); } finally { window.becFilaEmpleo = false; }
  }
  window.becGrupos = function (lista) {
    var varios = GRUPOS.filter(function (g) { return lista.some(function (a) { return a.k === g[0]; }); }).length > 0;
    return GRUPOS.map(function (g) {
      var xs = lista.filter(function (a) { return a.k === g[0]; });
      if (!xs.length) return "";
      return (varios ? '<h4 class="bec-grupo">' + g[1] + "</h4>" : "") + '<div class="bec-grid ' + g[0] + '">' + xs.map(tarjeta).join("") + "</div>";
    }).join("");
  };

  // Convierte en tarjetas las filas de las pantallas propias de la app, sin tocar lo demás (p. ej. candidatos guardados)
  function idDe(n) {
    var x = /\b(?:det|fav)\(\s*'([^']+)'|\b(?:det|fav)\(\s*(\d+)/.exec(n.getAttribute("onclick") || "");
    return x ? x[1] || x[2] : null;
  }
  function ids(n) {
    var r = [];
    [n].concat([].slice.call(n.querySelectorAll("[onclick]"))).forEach(function (e) { var i = idDe(e); if (i !== null && r.indexOf(i) < 0) r.push(i); });
    return r;
  }
  function convertir() {
    var sh = d.getElementById("sht"); if (!sh || sh.querySelector(".bec-mia")) return;
    var h = sh.querySelector("h2,h3,.pgbar b");
    if (!h || !TITULOS.test(h.textContent)) return;
    var hechas = [];
    [].forEach.call(sh.querySelectorAll("[onclick]"), function (n) {
      if (!n.isConnected || n.closest(".rf-card,.bec-grid,.pgbar")) return;
      var id = idDe(n), a = null;
      if (id === null) return;
      try { a = jobBy(id); } catch (e) {}
      if (!a || !/^[psj]$/.test(a.k)) return;
      var fila = n;                               // la fila completa de esta publicación
      while (fila.parentElement && fila.parentElement !== sh && ids(fila.parentElement).length === 1 &&
             !fila.parentElement.querySelector("h2,h3,h4,.rf-card")) fila = fila.parentElement;
      if (hechas.indexOf(fila) >= 0) return;
      var caja = d.createElement("div");
      caja.innerHTML = tarjeta(a);
      var extra = d.createElement("div"); extra.className = "bec-extra";
      // Se conservan los botones de la fila (editar, eliminar, etc.)
      [].forEach.call(fila.querySelectorAll("button"), function (b) {
        if (!/\b(det|fav)\(/.test(b.getAttribute("onclick") || "") && b.textContent.trim()) extra.appendChild(b);
      });
      if (extra.children.length) caja.appendChild(extra);
      hechas.push(caja);
      var ant = fila.previousElementSibling;
      if (ant && ant.classList.contains("bec-grid") && ant.getAttribute("data-k") === a.k) { ant.appendChild(caja); fila.remove(); }
      else {
        var g = d.createElement("div"); g.className = "bec-grid " + a.k; g.setAttribute("data-k", a.k);
        g.appendChild(caja); fila.replaceWith(g);
      }
    });
  }
  var sht = d.getElementById("sht"), raf = 0;
  if (sht) new MutationObserver(function () { if (!raf) raf = requestAnimationFrame(function () { raf = 0; try { convertir(); } catch (e) { console.warn("tarjetas", e); } }); })
    .observe(sht, { childList: true, subtree: true });
})();

/* ===== Publicar: datos obligatorios, tallas de ropa y filtro por talla ===== */
(function () {
  "use strict";
  var d = document, ROPA = /\b(ropa|moda|vestimenta)\b/i;
  var TALLAS = ["XS", "S", "M", "L", "XL", "XXL", "28", "30", "32", "34", "36", "38", "40", "Única"];
  function yo() { try { return me(); } catch (e) { return null; } }
  function guardadas() { try { return JSON.parse(localStorage.getItem("bec_l") || "[]"); } catch (e) { return []; } }
  function el(tag, cls, txt) { var e = d.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
  var st = d.createElement("style");
  st.textContent = ".bec-tallas{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:8px 0}.bec-tallas>b,.bec-tallas>p{width:100%;margin:0}" +
    ".bec-tallas button{min-width:44px;height:38px;padding:0 14px;border-radius:999px;border:1px solid rgba(127,127,127,.5);background:transparent;color:inherit;font:inherit;font-weight:700;cursor:pointer}" +
    ".bec-tallas button[aria-pressed=true]{background:#1f4e79;border-color:#1f4e79;color:#fff}" +
    ".bec-falta{outline:2px solid #d14343!important}.bec-msg{color:#d14343;font-weight:700;margin:8px 0}" +
    ".bec-nuevo{width:100%;box-sizing:border-box;margin:6px 0;padding:12px 14px;border-radius:12px;border:1px solid rgba(127,127,127,.45);background:transparent;color:inherit;font:inherit;font-size:16px}" +
    ".bec-sintalla{display:none!important}";
  d.head.appendChild(st);

  /* ---------- formulario de publicar (el de la app o el de respaldo) ---------- */
  function pista(c) {
    var l = c.id && d.querySelector('label[for="' + CSS.escape(c.id) + '"]'), env = c.closest("label"), ant = c.previousElementSibling;
    return [c.placeholder, c.name, c.id, c.getAttribute("aria-label"), l && l.textContent,
      env && env !== c && env.firstChild && env.firstChild.textContent,
      ant && /^(LABEL|P|SPAN|SMALL|B)$/.test(ant.tagName) ? ant.textContent : ""].join(" ").toLowerCase();
  }
  function campos(sh) { return [].slice.call(sh.querySelectorAll("input,select,textarea")).filter(function (c) { return !/^(file|hidden|checkbox)$/.test(c.type); }); }
  function campo(sh, re, extra) { return campos(sh).filter(function (c) { return (extra && extra(c)) || re.test(pista(c)); })[0]; }
  var F = {
    titulo: function (sh) { return campo(sh, /t[ií]tulo|puesto|cargo|nombre del|\bt\b/); },
    lugar: function (sh) { return campo(sh, /ubicaci|lugar|ciudad|provincia|direcci|municipio/); },
    wa: function (sh) { return campo(sh, /whats|tel[eé]fono|celular|\btel\b/, function (c) { return c.type === "tel"; }); },
    desc: function (sh) { return campo(sh, /descripci/, function (c) { return c.tagName === "TEXTAREA"; }); },
    cat: function (sh) { return campo(sh, /categor/); }
  };
  function texto(c) { return !c ? "" : c.tagName === "SELECT" ? (c.selectedIndex >= 0 ? c.options[c.selectedIndex].text : "") : c.value; }
  function botonPublicar(b) { return b && /^(publicar|publicar (ahora|empleo|producto|servicio)|guardar cambios)$/i.test(b.textContent.replace(/[+＋]/g, "").trim()); }
  function formulario() {
    var sh = d.getElementById("sht"); if (!sh) return null;
    var b = [].filter.call(sh.querySelectorAll("button,input[type=submit]"), function (x) { return botonPublicar(x.tagName === "INPUT" ? { textContent: x.value } : x); })[0];
    return b && campos(sh).length >= 2 ? { sh: sh, boton: b } : null;
  }
  var chip = "";                                  // categoría elegida con botones
  function tipo(sh) {
    var s = sh.querySelector('select[name="k"],select[name="tipo"],input[name="k"]:checked,input[name="tipo"]:checked');
    var h = sh.querySelector("h3,h2,.pgbar b");
    var t = ((s ? s.value + " " + texto(s) : "") || (h && h.textContent) || "").toLowerCase();
    if (/^j\b|empleo|vacante/.test(t)) return "j";
    if (/^s\b|servicio/.test(t)) return "s";
    if (/^p\b|producto|art[ií]culo|ropa/.test(t)) return "p";
    return F.wa(sh) && !campo(sh, /salario|sueldo/) ? "p" : campo(sh, /salario|sueldo|puesto|cargo/) ? "j" : "p";
  }
  function esRopa(sh) { return tipo(sh) === "p" && (ROPA.test(texto(F.cat(sh))) || ROPA.test(chip)); }

  function nuevoCampo(f, tag, nombre, ph) {
    var c = el(tag, "bec-nuevo"); c.name = nombre; c.placeholder = ph; c.setAttribute("aria-label", ph);
    if (tag === "input" && nombre === "tel") c.type = "tel";
    if (tag === "textarea") c.rows = 4;
    f.boton.parentNode.insertBefore(c, f.boton);
    return c;
  }
  function quitarProhibidos(sh) {
    var t = window.becTipoCuenta && window.becTipoCuenta(), re = t === "emprendimiento" ? /^\s*(publicar )?(empleo|vacante)s?\s*$/i : t === "empresa" ? /^\s*(publicar )?servicios?\s*$/i : null;
    if (!re) return;
    [].forEach.call(sh.querySelectorAll("select"), function (sel) {
      var quito = false;
      [].slice.call(sel.options).forEach(function (o) { if (re.test(o.text)) { quito = true; o.remove(); } });
      if (quito && sel.selectedIndex < 0 && sel.options.length) { sel.selectedIndex = 0; sel.dispatchEvent(new Event("change", { bubbles: true })); }
    });
    [].forEach.call(sh.querySelectorAll("label,button,[role=radio],[role=tab],.chip"), function (e) {
      if (re.test(e.textContent) && !e.closest(".bec-grid,.rf-card")) e.remove();
    });
  }
  function preparar() {
    var f = formulario(); if (!f) return;
    quitarProhibidos(f.sh);
    var sh = f.sh, k = tipo(sh), u = yo() || {}, perfil = u.coData || u.empData || u.pcm || {};
    if (k === "j") {
      if (!F.lugar(sh)) nuevoCampo(f, "input", "ubicacion", "Ubicación del trabajo (obligatorio)");
      if (!F.desc(sh)) nuevoCampo(f, "textarea", "descripcion", "Descripción del empleo (obligatorio)");
    } else if (!F.wa(sh)) nuevoCampo(f, "input", "tel", "WhatsApp (obligatorio)").value = perfil.tel || "";
    if (k === "p" && !F.cat(sh) && !sh.querySelector(".bec-escat")) {
      var lab = el("label", "bec-escat"), ch = el("input"); ch.type = "checkbox"; ch.style.marginRight = "8px";
      lab.appendChild(ch); lab.appendChild(d.createTextNode("Es ropa"));
      ch.onchange = function () { chip = ch.checked ? "Ropa" : ""; preparar(); };
      f.boton.parentNode.insertBefore(lab, f.boton);
    }
    var caja = sh.querySelector(".bec-tallas.form");
    if (!esRopa(sh)) { if (caja) caja.remove(); return; }
    if (caja) return;
    caja = el("div", "bec-tallas form");
    caja.appendChild(el("b", "", "Tallas disponibles (obligatorio)"));
    var t = F.titulo(sh), previa = t && t.value ? guardadas().filter(function (a) { return a.own === u.email && a.t === t.value; })[0] : null;
    TALLAS.forEach(function (n) {
      var b = el("button", "", n); b.type = "button";
      b.setAttribute("aria-pressed", !!(previa && (previa.tallas || []).indexOf(n) >= 0));
      b.onclick = function () { b.setAttribute("aria-pressed", b.getAttribute("aria-pressed") !== "true"); };
      caja.appendChild(b);
    });
    var c = F.cat(sh) || sh.querySelector(".bec-escat");
    if (c && c.parentNode) c.parentNode.insertBefore(caja, c.nextSibling); else f.boton.parentNode.insertBefore(caja, f.boton);
  }
  function elegidas(sh) { return [].map.call(sh.querySelectorAll('.bec-tallas.form button[aria-pressed="true"]'), function (b) { return b.textContent; }); }

  function validar(f) {
    var sh = f.sh, k = tipo(sh), faltas = [];
    var tc = window.becTipoCuenta && window.becTipoCuenta();
    if ((k === "j" && tc === "emprendimiento") || (k === "s" && tc === "empresa")) {
      var m0 = sh.querySelector(".bec-msg"); if (m0) m0.remove();
      m0 = el("p", "bec-msg", tc === "empresa" ? "Las cuentas de empresa no publican servicios." : "Las cuentas de emprendimiento no publican vacantes."); f.boton.parentNode.insertBefore(m0, f.boton); return false;
    }
    function exigir(c, mal, msg) { if (c) c.classList.toggle("bec-falta", mal); if (mal) faltas.push({ c: c, msg: msg }); }
    if (k === "j") {
      var l = F.lugar(sh), ds = F.desc(sh);
      exigir(l, !l || !l.value.trim(), "la ubicación del trabajo");
      exigir(ds, !ds || !ds.value.trim(), "la descripción del empleo");
    } else {
      var w = F.wa(sh);
      exigir(w, !w || w.value.replace(/\D/g, "").length < 10, "un número de WhatsApp de 10 dígitos");
      if (esRopa(sh)) exigir(sh.querySelector(".bec-tallas.form"), !elegidas(sh).length, "al menos una talla");
    }
    var m = sh.querySelector(".bec-msg"); if (m) m.remove();
    if (!faltas.length) return true;
    m = el("p", "bec-msg", "Para publicar falta " + faltas.map(function (x) { return x.msg; }).join(" y ") + ".");
    m.setAttribute("role", "alert");
    f.boton.parentNode.insertBefore(m, f.boton);
    if (faltas[0].c) faltas[0].c.scrollIntoView({ block: "center", behavior: "smooth" });
    return false;
  }
  // Tras publicar, añade a la publicación lo que la app no guarda por sí sola
  function completar(f) {
    var sh = f.sh, u = yo(); if (!u) return;
    var k = tipo(sh), datos = {};
    if (k !== "j") datos.tel = F.wa(sh).value.trim();
    else datos.l = F.lugar(sh).value.trim();
    var ds = F.desc(sh); if (ds && ds.value.trim()) datos.d = ds.value.trim();
    if (esRopa(sh)) datos.tallas = elegidas(sh);
    var tit = F.titulo(sh), titulo = tit ? tit.value.trim() : "";
    var antes = {}; guardadas().forEach(function (a) { antes[a.id] = JSON.stringify(a); });
    var n = 0;
    (function mirar() {
      var lista = guardadas(), hecho = false;
      lista.forEach(function (a) {
        if (a.own !== u.email || antes[a.id] === JSON.stringify(a)) return;
        if (titulo && a.t !== titulo && antes[a.id]) return;
        Object.keys(datos).forEach(function (c) { a[c] = datos[c]; });
        hecho = true;
      });
      if (hecho) {
        try { localStorage.setItem("bec_l", JSON.stringify(lista)); } catch (e) {}
        chip = "";
        try { if (typeof drawHome === "function") drawHome(); if (d.getElementById("vl") && typeof drawL === "function") drawL(); } catch (e) {}
      } else if (++n < 30) setTimeout(mirar, 300);
    })();
  }
  window.addEventListener("click", function (ev) {
    var t = ev.target.closest && ev.target.closest("button,input[type=submit],[role=button],label");
    if (!t) return;
    var sh = t.closest("#sht");
    if (sh && !t.closest(".bec-tallas") && t.textContent.trim().length < 30) {
      if (ROPA.test(t.textContent)) { chip = "Ropa"; setTimeout(preparar, 50); }
      else if (/^(producto|servicio|empleo|comida|tecnolog|hogar|otros|calzado|belleza)/i.test(t.textContent.trim())) { chip = ""; setTimeout(preparar, 50); }
    }
    var f = formulario();
    if (!f || t !== f.boton) return;
    preparar();
    if (!validar(f)) { ev.preventDefault(); ev.stopImmediatePropagation(); return; }
    completar(f);
  }, true);
  window.addEventListener("submit", function (ev) {
    var f = formulario();
    if (f && ev.target.contains(f.boton) && !validar(f)) { ev.preventDefault(); ev.stopImmediatePropagation(); }
  }, true);
  d.addEventListener("change", function (ev) { if (ev.target.closest && ev.target.closest("#sht")) setTimeout(preparar, 0); });

  /* ---------- ropa: elegir talla ---------- */
  var talla = "", abierto = false, activaClic = false;
  function marcada(e) { return e.getAttribute("aria-pressed") === "true" || e.getAttribute("aria-selected") === "true" || /(^|\s)(on|act|active|sel|selected)(\s|$)/.test(e.className); }
  function enRopa() {
    var v = d.getElementById("vw"); if (!v || v.hidden) return false;
    if (/ropa|moda/i.test(decodeURIComponent(location.hash))) return true;
    if ([].some.call(v.querySelectorAll("select"), function (s) { return ROPA.test(texto(s)); })) return true;
    var xs = [].filter.call(v.querySelectorAll("button,a,[role=button],[role=tab]"), function (e) { return !e.closest(".rf-card,.bec-tallas") && e.textContent.trim().length < 25 && ROPA.test(e.textContent); });
    return xs.some(marcada) || (activaClic && xs.length > 0);
  }
  window.addEventListener("click", function (ev) {
    var t = ev.target.closest && ev.target.closest("#vw button,#vw a,#vw [role=button],#vw [role=tab]");
    if (!t || t.closest(".rf-card,.bec-tallas")) return;
    activaClic = ROPA.test(t.textContent) && t.textContent.trim().length < 25;
    setTimeout(filtrar, 80);
  }, true);
  function filtrar() {
    var v = d.getElementById("vw"); if (!v) return;
    var barra = d.getElementById("bec-filtro-talla");
    if (!enRopa()) {
      if (barra) barra.remove();
      talla = ""; abierto = false;
      [].forEach.call(d.querySelectorAll(".bec-sintalla"), function (c) { c.classList.remove("bec-sintalla"); });
      return;
    }
    var lista = d.getElementById("vl") || v.querySelector(".rf-card");
    if (!lista) lista = v.lastElementChild;
    if (lista && lista.classList.contains("rf-card")) lista = lista.parentNode;
    if (!lista) return;
    if (!barra) {
      barra = el("div", "bec-tallas"); barra.id = "bec-filtro-talla";
      lista.parentNode.insertBefore(barra, lista);
    }
    var clave = talla + "|" + abierto;
    if (barra.getAttribute("data-k") !== clave) {
      barra.setAttribute("data-k", clave); barra.innerHTML = "";
      var p = el("button", "", talla ? "Talla: " + talla + " ▾" : "Elige tu talla ▾"); p.type = "button";
      p.setAttribute("aria-pressed", !!talla);
      p.onclick = function () { abierto = !abierto; filtrar(); };
      barra.appendChild(p);
      if (abierto) [""].concat(TALLAS).forEach(function (n) {
        var b = el("button", "", n || "Todas"); b.type = "button"; b.setAttribute("aria-pressed", n === talla);
        b.onclick = function () { talla = n; abierto = false; filtrar(); };
        barra.appendChild(b);
      });
    }
    var porId = {}; guardadas().forEach(function (a) { porId[a.id] = a; });
    var visibles = 0, cards = lista.querySelectorAll(".rf-card[data-id]");
    [].forEach.call(cards, function (c) {
      var a = porId[c.getAttribute("data-id")], fuera = !!talla && !(a && (a.tallas || []).indexOf(talla) >= 0);
      c.classList.toggle("bec-sintalla", fuera); if (!fuera) visibles++;
    });
    var vacio = barra.querySelector("p");
    if (talla && !visibles) { if (!vacio) barra.appendChild(el("p", "", "No hay ropa publicada en talla " + talla + ".")); }
    else if (vacio) vacio.remove();
  }
  window.addEventListener("hashchange", function () { activaClic = false; setTimeout(filtrar, 100); });

  /* ---------- tallas en la pantalla del producto ---------- */
  function enDetalle() {
    var sh = d.getElementById("sht"), dt = sh && sh.querySelector(".rf-dt");
    if (!dt || dt.querySelector(".bec-disp")) return;
    var b = dt.querySelector('[onclick*="becCalificar"]'), m = b && /becCalificar\('(.*)'\)/.exec(b.getAttribute("onclick"));
    var a = m && guardadas().filter(function (x) { return String(x.id) === m[1]; })[0];
    if (!a || !a.tallas || !a.tallas.length) return;
    var p = el("p", "bec-disp", "Tallas disponibles: " + a.tallas.join(", ")); p.style.fontWeight = "700";
    b.parentNode.parentNode.insertBefore(p, b.parentNode.nextSibling);
  }
  var raf = 0;
  new MutationObserver(function () {
    if (!raf) raf = requestAnimationFrame(function () {
      raf = 0;
      try { if (!d.querySelector("#sht .bec-nuevo,#sht .bec-tallas.form")) preparar(); filtrar(); enDetalle(); }
      catch (e) { console.warn("ropa", e); }
    });
  }).observe(d.body, { childList: true, subtree: true });
})();

/* ===== Carrito de compras y foto de la barra de abajo ===== */
(function () {
  "use strict";
  var d = document, CLAVE = "bec_carro";
  var st = d.createElement("style");
  st.textContent =
    ".rf-pc .rf-ph{position:relative}" +
    "html body .rf-cart{position:absolute;right:8px;bottom:8px;z-index:3;width:28px;height:28px;padding:0;display:grid;place-items:center;border-radius:50%;border:1.5px solid rgba(255,255,255,.85);background:rgba(17,17,17,.55);-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px);box-shadow:0 3px 10px rgba(0,0,0,.28);color:#fff;cursor:pointer;-webkit-tap-highlight-color:transparent;transition:transform .2s ease,background-color .2s ease}" +
    "html body .rf-cart svg{width:15px;height:15px;fill:none;stroke:currentColor;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round}" +
    "html body .rf-cart:active{transform:scale(.9);background:rgba(17,17,17,.75)}" +
    "html body .rf-cart.ok{background:rgba(17,17,17,.8)}" +
    // foto de perfil en el menú de abajo: redonda, y sin el icono de persona detrás
    "html[data-theme] body #bar#bar #barAcc.rf-conf>svg.i{display:none!important}" +
    "html[data-theme] body #bar#bar #barAcc .fbav{display:grid!important;place-items:center;width:28px!important;height:28px!important;min-width:28px;border-radius:50%!important;overflow:hidden;box-sizing:border-box;border:2px solid transparent;margin:0 auto}" +
    "html[data-theme] body #bar#bar #barAcc.on .fbav{border-color:var(--fb-active,var(--ac))}" +
    "html[data-theme] body #bar#bar #barAcc .fbav img,html[data-theme] body #bar#bar #barAcc img.fbav{width:100%!important;height:100%!important;object-fit:cover;border-radius:50%!important;display:block}" +
    "html body #sht .bec-car{display:flex;flex-direction:column;gap:14px;padding:4px 0 8px;color:var(--rf-ink,#111)}" +
    "html body #sht .bec-car .bcr-top{display:flex;justify-content:space-between;align-items:center;gap:8px;font-size:14px;color:var(--rf-mu,#6b6f76)}" +
    "html body #sht .bec-car .bcr-link{border:0;background:none;color:var(--rf-mu,#6b6f76);font:inherit;font-weight:600;font-size:14px;padding:8px;border-radius:10px;cursor:pointer}" +
    "html body #sht .bec-car .bcr-link:hover{color:var(--rf-red,#e11d48)}" +
    "html body #sht .bec-car .bcr-g{background:var(--rf-box,#fff);border:1px solid var(--rf-line,#e3e3e6);border-radius:24px;padding:4px 16px 16px}" +
    "html body #sht .bec-car .bcr-gh{display:flex;justify-content:space-between;align-items:baseline;gap:8px;padding:14px 0 4px}" +
    "html body #sht .bec-car .bcr-gh b{font-size:15px;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}" +
    "html body #sht .bec-car .bcr-gh span{font-size:13px;color:var(--rf-mu,#6b6f76);white-space:nowrap}" +
    "html body #sht .bec-car .bcr-i{display:grid;grid-template-columns:84px 1fr;gap:14px;padding:14px 0;animation:bcrin .22s ease both}" +
    "html body #sht .bec-car .bcr-i+.bcr-i{border-top:1px solid var(--rf-line,#e3e3e6)}" +
    "html body #sht .bec-car .bcr-img{width:84px;height:84px;border-radius:18px;object-fit:cover;background:var(--rf-ph,#e3e8f0);display:block}" +
    "html body #sht .bec-car .bcr-t{min-width:0;display:flex;flex-direction:column;gap:4px}" +
    "html body #sht .bec-car .bcr-n{font-size:15px;font-weight:600;line-height:1.3;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}" +
    "html body #sht .bec-car .bcr-p{font-size:15px;font-weight:700}" +
    "html body #sht .bec-car .bcr-nota{font-size:12.5px;color:var(--rf-mu,#6b6f76)}" +
    "html body #sht .bec-car .bcr-r{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:4px}" +
    "html body #sht .bec-car .bcr-q{display:inline-flex;align-items:center;background:var(--rf-chip2,#e7e9ed);border-radius:999px}" +
    "html body #sht .bec-car .bcr-q button{width:36px;height:36px;border:0;background:none;border-radius:50%;font:inherit;font-size:18px;font-weight:600;color:inherit;cursor:pointer}" +
    "html body #sht .bec-car .bcr-q button:disabled{opacity:.3;cursor:default}" +
    "html body #sht .bec-car .bcr-q output{min-width:24px;text-align:center;font-weight:700;font-size:14px}" +
    "html body #sht .bec-car .bcr-x{border:0;background:none;color:var(--rf-mu,#6b6f76);font:inherit;font-size:13px;font-weight:600;padding:8px;border-radius:10px;cursor:pointer}" +
    "html body #sht .bec-car .bcr-x:hover{color:var(--rf-red,#e11d48)}" +
    "html body #sht .bec-car .bcr-b{display:flex;align-items:center;justify-content:center;gap:8px;width:100%;height:52px;border:0;border-radius:999px;background:var(--rf-btn,#111);color:var(--rf-btnt,#fff);font:inherit;font-size:16px;font-weight:700;cursor:pointer;transition:transform .12s ease,opacity .12s ease}" +
    "html body #sht .bec-car .bcr-b:active{transform:scale(.98)}" +
    "html body #sht .bec-car .bcr-wa{background:#1f8f4e;color:#fff;margin-top:10px}" +
    "html body #sht .bec-car .bcr-ord{margin-top:10px}" +
    "html body #sht .bcr-res{list-style:none;margin:8px 0 12px;padding:0;display:flex;flex-direction:column;gap:8px}" +
    "html body #sht .bcr-res li{display:flex;justify-content:space-between;gap:12px;font-size:14.5px}" +
    "html body #sht .bcr-res li span{min-width:0}" +
    "html body #sht .bec-car .bcr-b svg{width:20px;height:20px;fill:currentColor;flex:none}" +
    "html body #sht .bec-car .bcr-bar{position:sticky;bottom:0;z-index:2;display:flex;flex-direction:column;gap:10px;background:var(--rf-bg,#f6f6f7);border-top:1px solid var(--rf-line,#e3e3e6);border-radius:24px 24px 0 0;padding:14px 4px calc(12px + env(safe-area-inset-bottom,0px))}" +
    "html body #sht .bec-car .bcr-sum{display:flex;justify-content:space-between;align-items:baseline;font-size:14px;color:var(--rf-mu,#6b6f76)}" +
    "html body #sht .bec-car .bcr-sum b{font-size:20px;color:var(--rf-ink,#111)}" +
    "html body #sht .bec-car .bcr-hint{margin:0;text-align:center;font-size:13px;color:var(--rf-mu,#6b6f76);line-height:1.4}" +
    "html body #sht .bec-car .bcr-vacio{margin:10vh auto 0;max-width:320px;text-align:center;display:flex;flex-direction:column;align-items:center;gap:12px}" +
    "html body #sht .bec-car .bcr-c{width:96px;height:96px;border-radius:50%;display:grid;place-items:center;background:var(--rf-box,#fff);border:1px solid var(--rf-line,#e3e3e6)}" +
    "html body #sht .bec-car .bcr-c svg{width:40px;height:40px;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}" +
    "html body #sht .bec-car .bcr-vacio h4{margin:4px 0 0;font-size:20px}" +
    "html body #sht .bec-car .bcr-vacio p{margin:0;font-size:15px;line-height:1.45;color:var(--rf-mu,#6b6f76)}" +
    "html body #sht .bec-car .bcr-vacio .bcr-b{width:auto;padding:0 28px;margin-top:6px}" +
    "#bec-car-sn{position:fixed;left:50%;bottom:calc(24px + env(safe-area-inset-bottom,0px));z-index:9800;transform:translate(-50%,14px);opacity:0;pointer-events:none;display:flex;align-items:center;gap:12px;max-width:min(92vw,460px);padding:12px 12px 12px 20px;border-radius:999px;background:#16191d;color:#fff;font:600 14px/1.3 system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;box-shadow:0 8px 24px rgba(0,0,0,.3);transition:opacity .2s ease,transform .2s ease}" +
    "#bec-car-sn.on{opacity:1;transform:translate(-50%,0);pointer-events:auto}" +
    "#bec-car-sn button{border:0;background:rgba(255,255,255,.18);color:#fff;font:inherit;font-weight:700;font-size:13px;border-radius:999px;padding:8px 14px;cursor:pointer;white-space:nowrap}" +
    "html body #sht .bec-car button:focus-visible,#bec-car-sn button:focus-visible{outline:3px solid #3b82f6;outline-offset:2px}" +
    "@keyframes bcrin{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}" +
    "@media(prefers-reduced-motion:reduce){html body #sht .bec-car .bcr-i{animation:none}#bec-car-sn,html body #sht .bec-car .bcr-b{transition:none}}";
  d.head.appendChild(st);

  function usuario() { try { return me(); } catch (e) { return null; } }
  function llave() { var u = usuario(); return u && u.email ? CLAVE + ":" + u.email : ""; }   // cada cuenta tiene su carrito
  function leer() { var k = llave(); if (!k) return {}; try { return JSON.parse(localStorage.getItem(k) || "{}") || {}; } catch (e) { return {}; } }
  function guardar(c) { var k = llave(); if (!k) return; try { localStorage.setItem(k, JSON.stringify(c)); } catch (e) {} }
  function aviso(t) { if (typeof soon2 === "function") soon2(t); }
  function pub(id) { try { return jobBy(id); } catch (e) { return null; } }
  function precio(a) { var n = parseFloat(String(a.p == null ? "" : a.p).replace(/[^\d.]/g, "")); return isNaN(n) ? 0 : n; }
  function rd(n) { return "RD$ " + n.toLocaleString("es-DO"); }
  function esc(t) { return String(t == null ? "" : t).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  window.becTieneCarro = function () { return !!existente(ABRIR) || !!d.querySelector('a[href="#/carrito"]'); };
  function cuentaPropia() { var c = leer(); return Object.keys(c).reduce(function (n, k) { return n + c[k]; }, 0); }
  window.becNCarro = function () { return cuentaPropia(); };

  // Si la app ya trae su carrito, se usa ese (por nombre de función conocido); si no, el de respaldo de abajo.
  var PROPIO = ["addToCart", "addCart", "cartAdd", "agregarCarrito", "agregarAlCarrito", "anadirCarrito", "carritoAdd", "addCarrito"];
  var ABRIR = ["openCart", "myCart", "verCarrito", "showCart", "cartOpen", "abrirCarrito"];
  function existente(nombres) {
    for (var i = 0; i < nombres.length; i++) if (typeof window[nombres[i]] === "function" && !window[nombres[i]].becMio) return window[nombres[i]];
    return null;
  }
  // Sin sesión: se pregunta si quiere iniciar sesión o crear una cuenta
  function pedirCuenta() {
    var viejo = d.getElementById("bec-pedir"); if (viejo) viejo.remove();
    var oscuro = (d.documentElement.getAttribute("data-theme") || "") === "dark";
    var capa = d.createElement("div"); capa.id = "bec-pedir"; capa.setAttribute("role", "dialog"); capa.setAttribute("aria-modal", "true"); capa.setAttribute("aria-label", "Inicia sesión");
    capa.style.cssText = "position:fixed;inset:0;z-index:9600;display:flex;align-items:flex-end;justify-content:center;background:rgba(0,0,0,.5);padding:0 0 env(safe-area-inset-bottom,0px)";
    var caja = d.createElement("div");
    caja.style.cssText = "width:100%;max-width:420px;box-sizing:border-box;padding:22px 20px 20px;border-radius:24px 24px 0 0;font-family:inherit;text-align:center;" + (oscuro ? "background:#1a1d21;color:#fff" : "background:#fff;color:#111");
    caja.innerHTML = '<h3 style="margin:0 0 6px;font-size:20px">Necesitas una cuenta</h3><p style="margin:0 0 16px;opacity:.7;line-height:1.4">Inicia sesión o crea tu cuenta para usar el carrito.</p>';
    function boton(t, principal, accion) {
      var b = d.createElement("button"); b.type = "button"; b.textContent = t;
      b.style.cssText = "display:block;width:100%;height:48px;margin:8px 0;border-radius:999px;font:700 16px inherit;font-family:inherit;cursor:pointer;" + (principal ? (oscuro ? "border:0;background:#fff;color:#111" : "border:0;background:#111;color:#fff") : "border:1px solid rgba(127,127,127,.5);background:transparent;color:inherit");
      b.onclick = accion; caja.appendChild(b); return b;
    }
    function cerrar() { capa.remove(); d.removeEventListener("keydown", tecla, true); }
    function tecla(ev) { if (ev.key === "Escape") cerrar(); }
    function ir(modo) { cerrar(); if (typeof openAuth === "function") openAuth(modo); else location.hash = "#/cuenta"; }
    var primero = boton("Iniciar sesión", true, function () { ir("login"); });
    boton("Crear cuenta", false, function () { ir("reg"); });
    boton("Ahora no", false, cerrar).style.border = "0";
    capa.onclick = function (ev) { if (ev.target === capa) cerrar(); };
    d.addEventListener("keydown", tecla, true);
    capa.appendChild(caja); d.body.appendChild(capa); primero.focus();
  }
  window.becPedirCuenta = pedirCuenta;
  function duplicar(id) { var c = leer(); c[id] = (c[id] || 0) + 1; guardar(c); }
  PROPIO.forEach(function (n) {              // el carrito de la app tampoco acepta servicios ni empleos
    window.addEventListener("load", function () {
      var f = window[n]; if (typeof f !== "function" || f.becMio) return;
      var g = function (x) {
        if (!usuario()) return pedirCuenta();
        var a = x && typeof x === "object" ? x : pub(x);
        if (a && a.k && a.k !== "p") return aviso("Al carrito solo se añaden productos de la tienda.");
        return f.apply(this, arguments);
      };
      g.becMio = false; window[n] = g;
    });
  });
  window.becCarrito = function (id) {
    var a = pub(id), u = usuario();
    if (!u) return pedirCuenta();
    if (!a) return;
    if (a.k !== "p") return aviso("Al carrito solo se añaden productos de la tienda.");
    var suyo = existente(PROPIO);
    if (suyo) { try { suyo(id); duplicar(id); return; } catch (e) { console.warn("carrito de la app", e); } }
    if (u && a.own === u.email) return aviso("Esta publicación es tuya.");
    var c = leer(); c[id] = (c[id] || 0) + 1; guardar(c);
    aviso("Añadido al carrito (" + c[id] + ")");
    [].forEach.call(d.querySelectorAll('.rf-card[data-id="' + String(id).replace(/"/g, "") + '"] .rf-cart'), function (b) {
      b.classList.add("ok"); setTimeout(function () { b.classList.remove("ok"); }, 700);
    });
  };

  var WA = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm5.2 14.2c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .2-3.3-.7-2.8-1.2-4.6-4-4.7-4.2-.1-.2-1.1-1.5-1.1-2.8s.7-2 1-2.3c.2-.3.5-.3.7-.3h.5c.2 0 .4 0 .6.5l.8 2c.1.2.1.3 0 .5l-.3.5-.4.4c-.1.2-.3.3-.1.6.2.3.8 1.3 1.7 2.1 1.2 1 2.1 1.3 2.4 1.5.3.1.5.1.6-.1l.9-1.1c.2-.3.4-.2.6-.1l1.9.9c.3.1.5.2.5.3.1.2.1.8-.1 1.4Z"/></svg>';
  var BOLSA = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 4h2.2l2.1 10.2a1.5 1.5 0 0 0 1.5 1.2h8a1.5 1.5 0 0 0 1.5-1.1L20 8H6.2"/><circle cx="9.5" cy="19" r="1.3"/><circle cx="17" cy="19" r="1.3"/></svg>';
  var snT = 0;
  function snack(txt, accion, fn) {                 // aviso con botón (por ejemplo "Deshacer")
    var s = d.getElementById("bec-car-sn");
    if (!s) { s = d.createElement("div"); s.id = "bec-car-sn"; s.setAttribute("role", "status"); s.setAttribute("aria-live", "polite"); d.body.appendChild(s); }
    s.innerHTML = "<span></span>" + (accion ? '<button type="button"></button>' : "");
    s.firstChild.textContent = txt;
    var b = s.querySelector("button");
    if (b) { b.textContent = accion; b.onclick = function () { s.classList.remove("on"); clearTimeout(snT); fn(); }; }
    s.classList.add("on"); clearTimeout(snT);
    snT = setTimeout(function () { s.classList.remove("on"); }, accion ? 5500 : 3000);
  }
  function refrescar() { try { if (window.becPintarCarro) window.becPintarCarro(); } catch (e) {} }

  function datos() {
    var c = leer(), grupos = {}, orden = [], fuera = [], n = 0, total = 0;
    Object.keys(c).forEach(function (id) {
      var q = c[id]; if (!(q > 0)) return;
      var a = pub(id);
      if (!a) { fuera.push({ id: id, n: q }); return; }
      var vend = a.w || "Vendedor", g = grupos[vend];
      if (!g) { g = grupos[vend] = { v: vend, tel: a.tel || "", xs: [], total: 0, n: 0 }; orden.push(vend); }
      if (!g.tel && a.tel) g.tel = a.tel;
      g.xs.push({ a: a, n: q, id: id }); g.n += q; g.total += precio(a) * q;
      n += q; total += precio(a) * q;
    });
    orden.sort(function (x, y) { return x.localeCompare(y, "es"); });   // el orden de los vendedores no cambia al quitar o deshacer
    return { gs: orden.map(function (v) { return grupos[v]; }), fuera: fuera, total: total, n: n };
  }
  function fila(x) {
    var a = x.a, im = "", p = precio(a);
    try { im = imgOf(a) || ""; } catch (e) {}
    return '<div class="bcr-i" data-id="' + esc(x.id) + '">' +
      (im ? '<img class="bcr-img" alt="" src="' + esc(im) + '">' : '<span class="bcr-img"></span>') +
      '<div class="bcr-t"><b class="bcr-n">' + esc(a.t) + "</b>" +
      '<span class="bcr-p">' + (p ? rd(p) : "Precio a convenir") + "</span>" +
      '<div class="bcr-r"><div class="bcr-q" role="group" aria-label="Cantidad">' +
      '<button type="button" data-bcar="menos" aria-label="Quitar una unidad">−</button><output aria-live="polite">' + x.n + "</output>" +
      '<button type="button" data-bcar="mas" aria-label="Añadir una unidad"' + (x.n >= 99 ? " disabled" : "") + ">+</button></div>" +
      '<button type="button" class="bcr-x" data-bcar="quitar">Quitar</button></div></div></div>';
  }
  function filaFuera(x) {
    return '<div class="bcr-i" data-id="' + esc(x.id) + '"><span class="bcr-img"></span><div class="bcr-t">' +
      '<b class="bcr-n">Publicación no disponible</b><span class="bcr-nota">El vendedor la quitó. No se incluye en el pedido.</span>' +
      '<div class="bcr-r"><span></span><button type="button" class="bcr-x" data-bcar="quitar">Quitar</button></div></div></div>';
  }
  function cuerpo(r) {
    var o = '<div class="bec-car">';
    if (!r.gs.length && !r.fuera.length) {
      window.becGruposCarro = [];
      return o + '<div class="bcr-vacio"><div class="bcr-c">' + BOLSA + "</div><h4>Tu carrito está vacío</h4>" +
        "<p>Cuando añadas productos de la tienda, aparecerán aquí para que hagas tu pedido.</p>" +
        '<button type="button" class="bcr-b" data-bcar="cerrar">Ver la tienda</button></div></div>';
    }
    o += '<div class="bcr-top"><span>' + (r.n === 1 ? "1 producto" : r.n + " productos") + '</span><button type="button" class="bcr-link" data-bcar="vaciar">Vaciar carrito</button></div>';
    r.gs.forEach(function (g, i) {
      o += '<section class="bcr-g"><div class="bcr-gh"><b>' + esc(g.v) + "</b><span>" + (g.total ? rd(g.total) : "A convenir") + "</span></div>" +
        g.xs.map(fila).join("") +
        (r.gs.length > 1 ? '<button type="button" class="bcr-b bcr-ord" data-bcar="orden" data-g="' + i + '">Hacer pedido a ' + esc(g.v) + '</button><button type="button" class="bcr-b bcr-wa" data-bcar="pedir" data-g="' + i + '">' + WA + "Pedir por WhatsApp</button>" : "") +
        "</section>";
    });
    if (r.fuera.length) o += '<section class="bcr-g"><div class="bcr-gh"><b>No disponibles</b></div>' + r.fuera.map(filaFuera).join("") + "</section>";
    window.becGruposCarro = r.gs.map(function (g) { return { v: g.v, g: g }; });
    o += '<div class="bcr-bar"><div class="bcr-sum"><span>Total</span><b>' + (r.total ? rd(r.total) : "A convenir") + "</b></div>" +
      (r.gs.length === 1
        ? '<button type="button" class="bcr-b" data-bcar="orden" data-g="0">Hacer pedido</button><button type="button" class="bcr-b bcr-wa" style="margin-top:0" data-bcar="pedir" data-g="0">' + WA + "Pedir por WhatsApp</button>"
        : (r.gs.length > 1 ? '<p class="bcr-hint">Tienes productos de ' + r.gs.length + " vendedores. Haz un pedido a cada uno.</p>" : "")) +
      '<p class="bcr-hint">El pago y la entrega se acuerdan directamente con el vendedor.</p></div></div>';
    return o;
  }
  function html() { return "<h3>Mi carrito</h3>" + cuerpo(datos()); }
  function pintar() { var sh = d.getElementById("sht"), z = sh && sh.querySelector(".bec-car"); if (z) z.outerHTML = cuerpo(datos()); }

  function quitar(id) {
    var c = leer(), q = c[id]; if (!q) return;
    delete c[id]; guardar(c); pintar(); refrescar();
    var a = pub(id);
    snack("Quitaste «" + (a && a.t ? a.t : "el producto") + "»", "Deshacer", function () { var k = leer(); k[id] = q; guardar(k); pintar(); refrescar(); });
  }
  function vaciar() {
    var c = leer(); if (!Object.keys(c).length) return;
    guardar({}); pintar(); refrescar();
    snack("Carrito vaciado", "Deshacer", function () { guardar(c); pintar(); refrescar(); });
  }
  window.becRefrescarCarro = function () { pintar(); refrescar(); };   // lo usa carrito-sync.js cuando llegan cambios del servidor
  window.becCarMas = function (id, n) {
    var c = leer(), q = (c[id] || 0) + n;
    if (q <= 0) return quitar(id);
    c[id] = Math.min(q, 99); guardar(c); pintar(); refrescar();
  };
  window.becPedir = function (i) {
    var x = (window.becGruposCarro || [])[i]; if (!x) return;
    var tel = String(x.g.tel || "").replace(/\D/g, "");
    if (tel.length < 10) return aviso("Este vendedor no tiene WhatsApp registrado.");
    if (tel.length === 10) tel = "1" + tel;
    var u = usuario() || {}, nom = u.nombre || u.name || "";
    var total = 0, lineas = x.g.xs.map(function (y) { total += precio(y.a) * y.n; return "• " + y.n + " × " + y.a.t + (precio(y.a) ? " — " + rd(precio(y.a) * y.n) : ""); });
    var msg = "Hola, quiero hacer este pedido que vi en BEC:\n\n" + lineas.join("\n") + (total ? "\n\nTotal: " + rd(total) : "") + (nom ? "\n\nMi nombre: " + nom : "");
    var url = "https://wa.me/" + tel + "?text=" + encodeURIComponent(msg);
    if (!window.open(url, "_blank", "noopener")) location.href = url;
    var ids = x.g.xs.map(function (y) { return y.id; });
    snack("Pedido abierto en WhatsApp", "Quitar del carrito", function () {
      var k = leer(); ids.forEach(function (id) { delete k[id]; }); guardar(k); pintar(); refrescar();
    });
  };
  d.addEventListener("click", function (ev) {
    var t = ev.target && ev.target.closest ? ev.target.closest("[data-bcar]") : null; if (!t) return;
    var acc = t.getAttribute("data-bcar"), f = t.closest(".bcr-i"), id = f && f.getAttribute("data-id");
    if (acc === "mas") window.becCarMas(id, 1);
    else if (acc === "menos") window.becCarMas(id, -1);
    else if (acc === "quitar") quitar(id);
    else if (acc === "pedir") window.becPedir(parseInt(t.getAttribute("data-g"), 10));
    else if (acc === "orden") window.becPedidoCarrito(parseInt(t.getAttribute("data-g"), 10));
    else if (acc === "vaciar") vaciar();
    else if (acc === "cerrar") { if (typeof cl === "function") cl(); }
  });
  function val(id) { var e = d.getElementById(id); return e ? e.value : ""; }
  function pedibles(x, u) {                      // productos de este vendedor que sí se pueden pedir
    return x.g.xs.filter(function (y) { return !(y.a.own && u && y.a.own == u.email) && !((u.pe || {})[y.id]); });
  }
  window.becPedidoCarrito = function (i) {
    var x = (window.becGruposCarro || [])[i]; if (!x) return;
    var u = okRole(1); if (!u) return;
    var xs = pedibles(x, u), omitidos = x.g.xs.length - xs.length;
    if (!xs.length) return aviso("No hay productos para pedir: ya los pediste o son tuyos.");
    var total = 0, lista = xs.map(function (y) {
      total += precio(y.a) * y.n;
      return '<li><span>' + y.n + " × " + esc(y.a.t) + "</span><b>" + (precio(y.a) ? rd(precio(y.a) * y.n) : "A convenir") + "</b></li>";
    }).join("");
    window.open_('<h3>Hacer pedido</h3><p class="sub">' + esc(x.v) + "</p>" +
      '<ul class="bcr-res">' + lista + "</ul>" +
      '<p class="note">Total estimado: <b>' + (total ? rd(total) : "A convenir") + "</b> (sin envío)" +
      (omitidos ? "<br>" + omitidos + " producto(s) no se incluyen porque ya los pediste." : "") + "</p>" +
      '<form onsubmit="event.preventDefault();becEnviarPedidoCarrito(' + i + ')">' +
      '<label class="fl" for="be">Entrega</label><select class="in" id="be" onchange="document.getElementById(\'ad\').style.display=this.value==\'Envío a domicilio\'?\'\':\'none\'"><option>Envío a domicilio</option><option>Retiro con el vendedor</option></select>' +
      domF(dom0(u)) +
      '<label class="fl" for="bd">Notas para el vendedor</label><textarea class="in" id="bd" maxlength="300" placeholder="Opcional: color, talla, hora preferida…"></textarea>' +
      payF() + '<p class="er" id="er" role="alert"></p><button class="btn" type="submit">Enviar pedido</button>' +
      '<button class="btn o" type="button" onclick="becVerCarrito()">Volver al carrito</button></form>');
  };
  window.becEnviarPedidoCarrito = function (i) {
    var x = (window.becGruposCarro || [])[i]; if (!x) return;
    var u = me(); if (!u) return;
    var xs = pedibles(x, u); if (!xs.length) return err("No hay productos para pedir.");
    var ent = val("be"), dom = readDom(ent == "Envío a domicilio"); if (!dom) return;
    var largo = xs.filter(function (y) { return y.n > 20; })[0];
    if (largo) return err("La cantidad máxima por pedido es 20. Baja la cantidad de «" + largo.a.t + "» en el carrito.");
    var guardarDom = !!(d.getElementById("bg") && d.getElementById("bg").checked), nota = val("bd").trim(), pago = val("by"), recs = [];
    mod(function (z) {
      if (guardarDom) z.dom = dom;
      z.pe = z.pe || {}; z.acts = z.acts || {};
      xs.forEach(function (y) {
        var p = precio(y.a), rec = { t: y.a.t, w: y.a.w, q: y.n, ent: ent, dom: dom, nota: nota, pago: pago,
          total: p ? "RD$ " + (p * y.n).toLocaleString("en-US") : "", estado: "Pendiente", creado: new Date().toISOString().slice(0, 10) };
        z.pe[y.id] = rec; z.acts[y.id] = 1; recs.push([y.id, rec]);
      });
    });
    var c = leer(); xs.forEach(function (y) { delete c[y.id]; }); guardar(c);
    var yo = me();
    recs.forEach(function (r) { try { window.BECX && window.BECX.request("pe", r[0], yo, r[1]); } catch (e) { console.warn("BEC pedido", e); } });
    cl(); refrescar();
    soon2(recs.length > 1 ? "Pedidos enviados. El vendedor los verá en sus notificaciones." : "Pedido enviado. El vendedor lo verá en sus notificaciones.");
    try { drawL(); } catch (e) {}
  };
  window.becVerCarrito = function () {
    if (!usuario()) return pedirCuenta();
    var suyo = existente(ABRIR);
    if (suyo) { try { return suyo(); } catch (e) { console.warn("carrito de la app", e); } }
    var h = html(), sh = d.getElementById("sht"), ov = d.getElementById("ov");
    window.open_(h);
    if (!sh.querySelector(".bec-car")) sh.innerHTML = h;
    ov.classList.add("on");
  };
})();

/* ===== Botón flotante del carrito: solo aparece cuando hay productos ===== */
(function () {
  "use strict";
  var d = document, b = null, ultimo = -1;
  var st = d.createElement("style");
  st.textContent =
    "#bec-fab{position:fixed;right:16px;bottom:24px;z-index:900;width:48px;height:48px;padding:0;border:0;border-radius:50%;display:grid;place-items:center;background:#16191d;color:#fff;" +
    "box-shadow:0 8px 22px rgba(0,0,0,.35),0 0 0 1px rgba(255,255,255,.14);cursor:pointer;-webkit-tap-highlight-color:transparent;opacity:0;transform:translateY(14px) scale(.8);visibility:hidden;" +
    "transition:opacity .3s ease,transform .38s cubic-bezier(.22,1,.36,1),bottom .3s cubic-bezier(.22,1,.36,1),visibility 0s linear .38s}" +
    "#bec-fab.on{opacity:1;transform:none;visibility:visible;transition:opacity .3s ease,transform .38s cubic-bezier(.22,1,.36,1),bottom .3s cubic-bezier(.22,1,.36,1)}" +
    "#bec-fab:active{transform:scale(.93)}#bec-fab.sube{animation:becfab .45s cubic-bezier(.22,1,.36,1)}" +
    "@keyframes becfab{40%{transform:scale(1.14)}100%{transform:none}}" +
    "#bec-fab svg{width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round}" +
    "#bec-fab b{position:absolute;top:-4px;right:-4px;min-width:19px;height:19px;padding:0 5px;box-sizing:border-box;border-radius:10px;background:#e5484d;color:#fff;border:2px solid #fff;font:800 11px/15px system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;text-align:center}" +
    "html[data-theme=light] body #bec-fab{background:#fff!important;color:#111!important;box-shadow:0 6px 18px rgba(0,0,0,.18),0 0 0 1px rgba(0,0,0,.1)!important}" +
    "#bec-top{display:none}" +
    "@media(min-width:900px){#bec-fab{display:none!important}" +
    "#bec-top{order:98;flex:none;position:relative;width:42px;height:42px;padding:0;border:1px solid rgba(127,127,127,.3);border-radius:50%;background:transparent;color:inherit;cursor:pointer;place-items:center;-webkit-tap-highlight-color:transparent;transition:background-color .2s ease,transform .2s ease}" +
    "#bec-top.on{display:inline-grid}#bec-top:hover{background:rgba(127,127,127,.14)}#bec-top:active{transform:scale(.93)}" +
    "#bec-top svg{width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round}" +
    "#bec-top b{position:absolute;top:-5px;right:-5px;min-width:20px;height:20px;padding:0 5px;box-sizing:border-box;border-radius:10px;background:#e5484d;color:#fff;font:800 11px/16px system-ui,sans-serif;text-align:center;border:2px solid var(--bg,#fff)}}" +
    "@media(prefers-reduced-motion:reduce){#bec-fab,#bec-fab.on{transition:none}#bec-fab.sube{animation:none}}";
  d.head.appendChild(st);

  function crear() {
    b = d.createElement("button"); b.id = "bec-fab"; b.type = "button";
    b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 4h2.2l2.1 10.2a1.5 1.5 0 0 0 1.5 1.2h8a1.5 1.5 0 0 0 1.5-1.1L20 8H6.2"/><circle cx="9.5" cy="19" r="1.3"/><circle cx="17" cy="19" r="1.3"/></svg><b></b>';
    b.onclick = function () { window.becVerCarrito(); };
    d.body.appendChild(b);
  }
  function altura() {                           // queda justo encima del menú de abajo, o en la esquina si no hay menú
    var bar = d.getElementById("bar"), r = bar && bar.getClientRects().length ? bar.getBoundingClientRect() : null;
    return r && r.height ? Math.round(innerHeight - r.top + 14) : 24;
  }
  var top = null;
  function pintarArriba(n, ver) {                 // computadora: el carrito va a la derecha de la barra de arriba, no junto a una pestaña
    if (!top) {
      top = d.createElement("button"); top.id = "bec-top"; top.type = "button";
      top.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 4h2.2l2.1 10.2a1.5 1.5 0 0 0 1.5 1.2h8a1.5 1.5 0 0 0 1.5-1.1L20 8H6.2"/><circle cx="9.5" cy="19" r="1.3"/><circle cx="17" cy="19" r="1.3"/></svg><b></b>';
      top.onclick = function () { window.becVerCarrito(); };
    }
    var cta = d.getElementById("bec-cta"), caja = cta ? cta.parentNode : (d.getElementById("dtools") || d.querySelector("header"));
    if (caja && (top.parentNode !== caja || (cta && top.nextSibling !== cta))) caja.insertBefore(top, cta && cta.parentNode === caja ? cta : null);
    top.classList.toggle("on", ver);
    top.setAttribute("aria-label", "Ver carrito, " + n + (n === 1 ? " producto" : " productos"));
    top.querySelector("b").textContent = n > 99 ? "99+" : n;
  }
  function pintar() {
    if (!b) crear();
    var n = window.becNCarro ? window.becNCarro() : 0, ov = d.getElementById("ov");
    var tapado = (ov && ov.classList.contains("on")) || [].some.call(d.querySelectorAll("[role=dialog]"), function (x) {
      return x.getAttribute("aria-hidden") !== "true" && !x.hasAttribute("inert") && x.getClientRects().length > 0;   // el menú lateral cerrado no cuenta
    });
    var ver = n > 0 && !tapado && !!(window.me && (function () { try { return me(); } catch (e) { return null; } })());
    pintarArriba(n, ver);
    b.classList.toggle("on", ver);
    b.style.bottom = "calc(" + altura() + "px + env(safe-area-inset-bottom,0px)" + (d.getElementById("bar") && d.getElementById("bar").getClientRects().length ? " - env(safe-area-inset-bottom,0px)" : "") + ")";
    b.setAttribute("aria-label", "Ver carrito, " + n + (n === 1 ? " producto" : " productos"));
    b.setAttribute("aria-hidden", ver ? "false" : "true"); b.tabIndex = ver ? 0 : -1;
    b.querySelector("b").textContent = n > 99 ? "99+" : n;
    if (n !== ultimo && ultimo >= 0 && n > ultimo && ver) { b.classList.remove("sube"); void b.offsetWidth; b.classList.add("sube"); }
    ultimo = n;
  }
  window.becPintarCarro = pintar;
  setInterval(pintar, 700);
  ["hashchange", "resize", "storage", "focusin", "focusout", "load"].forEach(function (ev) { window.addEventListener(ev, function () { setTimeout(pintar, 30); }); });
  d.addEventListener("click", function () { setTimeout(pintar, 60); }, true);
  pintar();
})();

/* ===== Formularios: el nombre de cada casilla va arriba a la izquierda, no dentro ===== */
(function () {
  "use strict";
  var d = document;
  var st = d.createElement("style");
  st.textContent = "label.bec-lab{display:block;margin:12px 0 4px 4px;font:700 12.5px/1.2 inherit;font-family:inherit;letter-spacing:.01em;opacity:.78;text-align:left;color:inherit}" +
    "label.bec-lab+*{margin-top:0}";
  d.head.appendChild(st);
  var EXCLUIR = /^(file|hidden|checkbox|radio|range|search|submit|button|image|color)$/;
  function nControles(e) { return e.querySelectorAll("input:not([type=hidden]),select,textarea").length; }
  function esTipo(c) { return /^(k|tipo)$/i.test(c.name || "") ; }
  function contenedor(c) {
    var e = c, sh = c.closest("#sht,#ov,form") || d.body;
    while (e.parentElement && e.parentElement !== sh && nControles(e.parentElement) === 1 &&
           !e.parentElement.querySelector("h1,h2,h3,button,.pgbar")) e = e.parentElement;
    return e;
  }
  function texto(c) {
    var t = c.getAttribute("data-bec-ph");
    if (t == null) t = c.getAttribute("placeholder") || c.getAttribute("aria-label") || "";
    return t.replace(/\s*\((obligatorio)\)\s*$/i, " (obligatorio)").trim();
  }
  function aplicar(c) {
    if (/^(e|p|p2)$/.test(c.id) && c.closest(".lgc")) return;   // login y registro: sus nombres se ponen más abajo
    if (EXCLUIR.test(c.type) || esTipo(c) || c.closest("header,#bar,.bdr,.rf-chips,[role=search],.bec-sinlab")) return;
    var zona = c.closest("#sht,#ov") || (c.form && c.form.querySelector('input[type=password]') ? c.form : null) ||
               (c.type === "password" || c.closest("[class*=auth i],[id*=auth i],[class*=login i],[class*=reg i]") ? d.body : null);
    if (!zona) return;
    var ph = c.getAttribute("placeholder");
    if (ph) { c.setAttribute("data-bec-ph", ph); if (!c.getAttribute("aria-label")) c.setAttribute("aria-label", ph); c.setAttribute("placeholder", ""); }
    var t = texto(c);
    if (!t || (c.id && d.querySelector('label[for="' + CSS.escape(c.id) + '"]:not(.bec-lab)'))) return;
    var l = c._becLab;
    if (!l || !l.isConnected) {
      var caja = contenedor(c);
      if (caja.previousElementSibling && caja.previousElementSibling.classList.contains("bec-lab")) { l = caja.previousElementSibling; }
      else { l = d.createElement("label"); l.className = "bec-lab"; caja.parentNode.insertBefore(l, caja); }
      c._becLab = l;
    }
    if (c.id) l.htmlFor = c.id; else { c.id = "bec-c" + (++n); l.htmlFor = c.id; }
    if (l.textContent !== t) l.textContent = t;
  }
  var n = 0, raf = 0;
  function revisar() {
    [].forEach.call(d.querySelectorAll("#sht input,#sht select,#sht textarea,#ov input,#ov select,#ov textarea,form input,form textarea,input[type=password]"), aplicar);
  }
  new MutationObserver(function () { if (!raf) raf = requestAnimationFrame(function () { raf = 0; try { revisar(); } catch (e) { console.warn("etiquetas", e); } }); })
    .observe(d.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["placeholder"] });
  revisar();
})();

/* ===== Buscador: sugerencias por letra, corrección de errores e historial por persona ===== */
(function () {
  "use strict";
  var d = document, campo = null, panel = null, oculto = false, hist = [];
  var st = d.createElement("style");
  st.textContent =
    "#bec-sug{position:fixed;z-index:9300;max-height:min(60vh,420px);overflow:auto;overscroll-behavior:contain;border-radius:16px;padding:6px;background:var(--surf,#fff);color:var(--ink,#111);box-shadow:0 12px 32px rgba(0,0,0,.28),0 0 0 1px rgba(127,127,127,.25);font-family:inherit}" +
    "html[data-theme=dark] #bec-sug{background:#1a1d21;color:#fff}" +
    "#bec-sug h5{margin:8px 10px 4px;font:700 12px/1.2 inherit;font-family:inherit;opacity:.65;letter-spacing:.02em;text-transform:uppercase;display:flex;justify-content:space-between;align-items:center}" +
    "#bec-sug h5 button{border:0;background:none;color:inherit;font:inherit;text-transform:none;cursor:pointer;opacity:.9;text-decoration:underline}" +
    "#bec-sug .f{display:flex;align-items:center;gap:12px;width:100%;box-sizing:border-box;min-height:46px;padding:6px 10px;border:0;border-radius:12px;background:none;color:inherit;font:inherit;text-align:left;cursor:pointer}" +
    "#bec-sug .f:hover,#bec-sug .f:active,#bec-sug .f:focus-visible{background:rgba(127,127,127,.16)}" +
    "#bec-sug .f svg{flex:none;width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round;opacity:.65}" +
    "#bec-sug .f span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#bec-sug .f small{opacity:.6;flex:none}" +
    "#bec-sug .f b{font-weight:800}#bec-sug .x{flex:none;width:34px;height:34px;display:grid;place-items:center;border-radius:50%;border:0;background:none;color:inherit;opacity:.6;cursor:pointer;font-size:18px}" +
    "#bec-sug .mal{padding:10px;margin:2px 0 4px;border-radius:12px;background:rgba(127,127,127,.12)}#bec-sug .vacio{padding:14px 12px;opacity:.7}";
  d.head.appendChild(st);

  function yo() { try { return me(); } catch (e) { return null; } }
  function clave() { var u = yo(); return "bec_busq:" + (u && u.email ? u.email : "invitado"); }
  function leerH() { try { return JSON.parse(localStorage.getItem(clave()) || "[]") || []; } catch (e) { return []; } }
  function guardarH(xs) { try { localStorage.setItem(clave(), JSON.stringify(xs.slice(0, 10))); } catch (e) {} }
  function anotar(t) {
    t = String(t || "").trim(); if (t.length < 2) return;
    var xs = leerH().filter(function (x) { return norm(x) !== norm(t); }); xs.unshift(t); guardarH(xs);
  }
  function norm(t) { return String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9ñ ]+/g, " ").replace(/\s+/g, " ").trim(); }
  function esc(t) { return String(t == null ? "" : t).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }

  /* ---- datos: las publicaciones de la base ---- */
  var cache = { n: -1, items: [], vocab: [] }, TIPOS = { p: "Producto", s: "Servicio", j: "Empleo" };
  function datos() {
    var xs = [], vistos = {};
    try { (typeof SEED !== "undefined" ? SEED : []).concat(typeof L === "function" ? L() : []).forEach(function (a) { if (a && a.t && !vistos[a.id]) { vistos[a.id] = 1; xs.push(a); } }); } catch (e) {}
    if (xs.length !== cache.n) {
      var voc = {};
      xs.forEach(function (a) { (norm(a.t) + " " + norm(a.c)).split(" ").forEach(function (w) { if (w.length >= 3) voc[w] = (voc[w] || 0) + 1; }); });
      cache = { n: xs.length, items: xs, vocab: Object.keys(voc) };
    }
    return cache;
  }
  function dist(a, b) {                          // distancia de edición con intercambio de letras
    var m = a.length, n = b.length, i, j, t, D = [];
    for (i = 0; i <= m; i++) { D[i] = [i]; }
    for (j = 1; j <= n; j++) D[0][j] = j;
    for (i = 1; i <= m; i++) for (j = 1; j <= n; j++) {
      t = a[i - 1] === b[j - 1] ? 0 : 1;
      D[i][j] = Math.min(D[i - 1][j] + 1, D[i][j - 1] + 1, D[i - 1][j - 1] + t);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) D[i][j] = Math.min(D[i][j], D[i - 2][j - 2] + 1);
    }
    return D[m][n];
  }
  function corregir(q) {                         // "camizeta" → "camiseta"; corrige palabra por palabra
    var vocab = datos().vocab, cambio = false;
    var out = q.split(" ").map(function (w) {
      if (w.length < 3 || vocab.indexOf(w) >= 0 || vocab.some(function (v) { return v.indexOf(w) === 0; })) return w;
      var mejor = null, md = 99, max = w.length <= 4 ? 1 : 2;
      vocab.forEach(function (v) {
        var x = Math.min(dist(w, v), v.length > w.length ? dist(w, v.slice(0, w.length)) + 1 : 99);
        if (x < md && x <= max) { md = x; mejor = v; }
      });
      if (mejor) cambio = true;
      return mejor || w;
    }).join(" ");
    return cambio ? out : "";
  }
  function buscar(q) {
    var xs = datos().items, qs = q.split(" ");
    return xs.map(function (a) {
      var t = norm(a.t), c = norm(a.c), w = norm(a.w), pts = 0;
      if (t.indexOf(q) === 0) pts = 100; else if ((" " + t).indexOf(" " + q) >= 0) pts = 80; else if (t.indexOf(q) >= 0) pts = 60;
      else if (qs.every(function (x) { return (t + " " + c + " " + w).indexOf(x) >= 0; })) pts = 40;
      else if (c.indexOf(q) >= 0) pts = 30;
      return { a: a, pts: pts };
    }).filter(function (x) { return x.pts; }).sort(function (x, y) { return y.pts - x.pts; }).map(function (x) { return x.a; });
  }
  function resaltar(t, q) {
    var i = norm(t).indexOf(q);
    return i < 0 || norm(t).length !== t.length ? esc(t) : esc(t.slice(0, i)) + "<b>" + esc(t.slice(i, i + q.length)) + "</b>" + esc(t.slice(i + q.length));
  }
  var LUPA = '<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>';
  var RELOJ = '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>';

  /* ---- panel ---- */
  function colocar() {
    if (!panel || !campo) return;
    var r = campo.getBoundingClientRect(), vv = window.visualViewport, alto = vv ? vv.height : innerHeight, ancho = vv ? vv.width : innerWidth;
    var x = Math.max(8, Math.min(r.left, ancho - 308)), w = Math.min(Math.max(r.width, 300), ancho - 16);
    panel.style.left = x + "px"; panel.style.width = w + "px"; panel.style.top = (r.bottom + 8) + "px";
    panel.style.maxHeight = Math.max(160, Math.min(420, alto - r.bottom - 16)) + "px";
  }
  function cerrar() { if (panel) { panel.remove(); panel = null; } }
  function elegir(t) {
    anotar(t); oculto = true; cerrar();
    campo.value = t;
    campo.dispatchEvent(new Event("input", { bubbles: true }));
    campo.dispatchEvent(new Event("change", { bubbles: true }));
    ["keydown", "keypress", "keyup"].forEach(function (n) { campo.dispatchEvent(new KeyboardEvent(n, { key: "Enter", code: "Enter", keyCode: 13, which: 13, bubbles: true })); });
    var f = campo.form; if (f && f.requestSubmit) try { f.requestSubmit(); } catch (e) {}
    campo.blur();
  }
  function fila(icono, html, txt, extra) {
    return '<button type="button" class="f" data-t="' + esc(txt) + '">' + icono + "<span>" + html + "</span>" + (extra ? "<small>" + esc(extra) + "</small>" : "") + "</button>";
  }
  function pintar() {
    if (!campo || oculto) return cerrar();
    var q = norm(campo.value), h = "";
    if (!q) {
      hist = leerH();
      if (!hist.length) return cerrar();
      h = '<h5>Búsquedas recientes <button type="button" data-borrar="1">Borrar todo</button></h5>' +
        hist.map(function (t, i) { return '<div style="display:flex;align-items:center">' + fila(RELOJ, esc(t), t).replace('class="f"', 'class="f" style="flex:1"') + '<button type="button" class="x" aria-label="Quitar" data-quitar="' + i + '">×</button></div>'; }).join("");
    } else {
      var directos = buscar(q), fix = "";
      if (directos.length < 3) { fix = corregir(q); if (fix && fix !== q) directos = directos.concat(buscar(fix).filter(function (a) { return directos.indexOf(a) < 0; })); else fix = ""; }
      if (fix) h += '<div class="mal">¿Quisiste decir <button type="button" class="f" style="display:inline;min-height:0;padding:0;width:auto;font-weight:800;text-decoration:underline" data-t="' + esc(fix) + '">' + esc(fix) + "</button>?</div>";
      var vistos = {}, filas = directos.filter(function (a) { var k = norm(a.t); if (vistos[k]) return false; vistos[k] = 1; return true; }).slice(0, 8);
      h += filas.length ? filas.map(function (a) { return fila(LUPA, resaltar(a.t, fix && norm(a.t).indexOf(q) < 0 ? fix : q), a.t, TIPOS[a.k] || ""); }).join("")
        : '<div class="vacio">No encontramos resultados para «' + esc(campo.value.trim()) + "».</div>";
    }
    if (!panel) {
      panel = d.createElement("div"); panel.id = "bec-sug"; panel.setAttribute("role", "listbox");
      panel.addEventListener("pointerdown", function (ev) { ev.preventDefault(); });   // el campo no pierde el foco
      panel.addEventListener("click", function (ev) {
        var b = ev.target.closest("button"); if (!b) return;
        if (b.hasAttribute("data-borrar")) { guardarH([]); return pintar(); }
        if (b.hasAttribute("data-quitar")) { var xs = leerH(); xs.splice(+b.getAttribute("data-quitar"), 1); guardarH(xs); return pintar(); }
        if (b.hasAttribute("data-t")) elegir(b.getAttribute("data-t"));
      });
      d.body.appendChild(panel);
    }
    panel.innerHTML = h; colocar();
  }
  function esCampo(t) { return t && t.tagName === "INPUT" && (t.type === "search" || /busc|search/i.test((t.placeholder || "") + " " + (t.getAttribute("data-bec-ph") || "") + " " + (t.getAttribute("aria-label") || "") + " " + (t.name || "") + " " + (t.id || ""))) && !t.closest("#sht .bec-pub,form[data-bec]"); }
  d.addEventListener("focusin", function (ev) { if (esCampo(ev.target)) { campo = ev.target; oculto = false; campo.setAttribute("autocomplete", "off"); pintar(); } });
  d.addEventListener("input", function (ev) { if (ev.target === campo) { oculto = false; pintar(); } });
  d.addEventListener("keydown", function (ev) {
    if (ev.target !== campo || !panel && ev.key !== "Enter") return;
    if (ev.key === "Enter") { anotar(campo.value); oculto = true; cerrar(); }
    else if (ev.key === "Escape") { oculto = true; cerrar(); }
    else if (ev.key === "ArrowDown" && panel) { var f = panel.querySelector(".f"); if (f) { ev.preventDefault(); f.focus(); } }
  }, true);
  d.addEventListener("focusout", function (ev) {
    if (ev.target !== campo) return;
    setTimeout(function () { if (d.activeElement !== campo) { if (campo && campo.value.trim().length >= 3 && !oculto) anotar(campo.value); cerrar(); } }, 150);
  });
  window.addEventListener("resize", colocar);
  if (window.visualViewport) window.visualViewport.addEventListener("resize", colocar);
  window.addEventListener("scroll", colocar, true);
  window.addEventListener("hashchange", function () { cerrar(); });
})();

/* ===== Resultados de búsqueda: de dos en dos, como en Inicio ===== */
(function () {
  "use strict";
  var d = document, raf = 0;
  var st = d.createElement("style");
  st.textContent = ".bec-2col{display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:12px!important;align-items:start}" +
    ".bec-2col>.rf-card{width:100%!important;max-width:none!important;margin:0!important;min-width:0}" +
    ".bec-2col>:not(.rf-pc){grid-column:1/-1}";
  d.head.appendChild(st);
  function buscando() {
    if (/busc|search/i.test(location.hash)) return true;
    var c = d.activeElement;
    return [].some.call(d.querySelectorAll('input[type=search],input[placeholder*="usc" i],input[data-bec-ph*="usc" i],input[aria-label*="usc" i]'), function (i) {
      return i.getClientRects().length && (i === c || i.value.trim());
    });
  }
  function columnas(e) {
    var g = getComputedStyle(e);
    return g.display === "grid" ? g.gridTemplateColumns.split(" ").filter(Boolean).length : 0;
  }
  function revisar() {
    var activo = buscando();
    [].forEach.call(d.querySelectorAll(".bec-2col"), function (e) { if (!activo || !e.querySelector(":scope>.rf-pc")) e.classList.remove("bec-2col"); });
    if (!activo) return;
    var vistos = [];
    [].forEach.call(d.querySelectorAll(".rf-pc"), function (c) {
      var pa = c.parentElement;
      if (!pa || vistos.indexOf(pa) >= 0 || pa.classList.contains("bec-2col")) return;
      vistos.push(pa);
      if (pa.closest("#bec-sug,.bec-grid,#hf,.feat")) return;       // Destacados, tarjetas de Favoritos y similares ya tienen su forma
      if (columnas(pa) >= 2) return;                                // ya está de dos en dos (o más)
      pa.classList.add("bec-2col");
    });
  }
  function pedir() { if (!raf) raf = requestAnimationFrame(function () { raf = 0; try { revisar(); } catch (e) { console.warn("búsqueda", e); } }); }
  new MutationObserver(pedir).observe(d.body, { childList: true, subtree: true });
  ["input", "focusin", "focusout", "hashchange", "resize"].forEach(function (n) { window.addEventListener(n, function () { setTimeout(pedir, 30); }, true); });
  pedir();
})();

/* ===== Menú de abajo: pegado al borde (lo hacen tus estilos) y se esconde al deslizar, como Facebook =====
   Al bajar por la pantalla, aunque sea un poco, desaparece; al subir, vuelve. */
(function () {
  "use strict";
  var d = document, ult = 0, acum = 0, oculto = false, raf = 0;
  var st = d.createElement("style");
  st.textContent = "@media(max-width:899px){" +
    "html[data-theme] body #bar#bar{transition:transform .3s cubic-bezier(.32,.72,0,1)!important}" +
    "html[data-theme] body #bar#bar.bec-baja{transform:translate3d(0,calc(100% + 2px),0)!important;pointer-events:none!important}}" +
    "@media(prefers-reduced-motion:reduce){html[data-theme] body #bar#bar{transition:none!important}}";
  d.head.appendChild(st);
  function poner(v) {
    var bar = d.getElementById("bar");
    if (!bar || v === oculto) return;
    oculto = v; bar.classList.toggle("bec-baja", v);
    if (window.becPintarCarro) window.becPintarCarro();
  }
  function revisar() {
    raf = 0;
    var y = Math.max(0, window.pageYOffset || d.documentElement.scrollTop || 0), dy = y - ult; ult = y;
    var largo = d.documentElement.scrollHeight - innerHeight;
    if (y < 24 || largo < 120) { acum = 0; return poner(false); }       // arriba del todo o página corta: siempre visible
    if (dy > 0) { acum = acum > 0 ? acum + dy : dy; if (acum >= 3) poner(true); }      // bajando: se va casi de inmediato
    else if (dy < 0) { acum = acum < 0 ? acum + dy : dy; if (acum <= -6) poner(false); } // subiendo: vuelve
  }
  window.addEventListener("scroll", function () { if (!raf) raf = requestAnimationFrame(revisar); }, { passive: true });
  ["hashchange", "focusin", "resize", "orientationchange"].forEach(function (n) { window.addEventListener(n, function () { acum = 0; ult = Math.max(0, window.pageYOffset || 0); poner(false); }); });
})();

/* ===== Iniciar sesión y crear cuenta: nombres de las casillas y registro por pasos ===== */
(function () {
  "use strict";
  var d = document;
  var st = d.createElement("style");
  st.textContent = "html body form label.bec-lab{display:block!important;position:static!important;visibility:visible!important;opacity:1!important;width:auto!important;height:auto!important;clip:auto!important;transform:none!important;margin:12px 2px 6px!important;font-size:14px!important;font-weight:700!important;line-height:1.3!important;text-align:left!important;color:inherit!important}" +
    "html body form label.bec-lab-vieja{display:none!important}html body form label.bec-lab.bec-oculto{display:none!important}" +
    // crear cuenta: sin textos de más y con desplazamiento para ver todas las opciones
    ".lgc:has(form[data-bec-pasos])>h1,.lgc:has(form[data-bec-pasos])>p.sub,.bec-texto-extra{display:none!important}" +
    "html body #lgp:not([hidden]){max-height:100vh!important;max-height:100dvh!important;overflow-y:auto!important;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;justify-content:safe center!important;align-content:safe center!important;padding-bottom:calc(24px + env(safe-area-inset-bottom,0px))!important}" +
    "html body #lgp .lgc{height:auto!important;max-height:none!important;overflow:visible!important;flex-shrink:0!important}" +
    ".bec-oculto{display:none!important}" +
    ".bec-reg-cab small{display:block;opacity:.65;font-weight:700;font-size:12.5px;margin:2px 0 6px}.bec-reg-cab h2{margin:0 0 4px;font-size:22px;line-height:1.2}.bec-reg-cab p{margin:0 0 12px;opacity:.75;line-height:1.4}" +
    ".bec-reg-nav{display:flex;flex-direction:column;gap:10px;margin-top:18px}.bec-reg-nav .btn{margin:0}" +
    ".bec-foto{display:flex;flex-direction:column;align-items:center;gap:14px;padding:8px 0 4px}" +
    ".bec-foto .vista{width:132px;height:132px;border-radius:50%;overflow:hidden;display:grid;place-items:center;background:rgba(127,127,127,.18);border:2px dashed rgba(127,127,127,.5);font-size:44px;color:rgba(127,127,127,.9)}" +
    ".bec-foto .vista img{width:100%;height:100%;object-fit:cover;display:block}.bec-foto .vista.ok{border-style:solid}" +
    ".bec-foto input[type=file]{position:absolute;width:1px;height:1px;opacity:0;pointer-events:none}.bec-omitir{background:none;border:0;color:inherit;opacity:.7;text-decoration:underline;cursor:pointer;font:inherit}" +
    ".bec-ayuda{margin:8px 2px 0;font-size:13.5px}";
  d.head.appendChild(st);

  function el(tag, cls, txt) { var e = d.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
  function aviso(t) { if (typeof err === "function") err(t); else { var e = d.getElementById("er"); if (e) e.textContent = t; } }
  function tipo() { return window.TIPO || ""; }

  /* ---- 1) Nombres de las casillas del login y del registro (arriba, no dentro) ---- */
  var ROT = { e: "Correo electrónico", p: "Contraseña", p2: "Confirmar contraseña" };
  function etiquetar(form) {
    Object.keys(ROT).forEach(function (id) {
      var c = d.getElementById(id); if (!c || c.form !== form) return;
      if (!form.querySelector('label.bec-lab[for="' + id + '"]')) {
        var l = el("label", "bec-lab", ROT[id]); l.htmlFor = id;
        var caja = c.closest(".pw") || c, m = c.parentNode;      // si la casilla tiene botón de "ver", el nombre va encima de todo
        if (caja === c && m !== form && m.querySelector("button") && m.querySelectorAll("input").length === 1) caja = m;
        caja.parentNode.insertBefore(l, caja);
        [].forEach.call(form.querySelectorAll('label[for="' + id + '"]:not(.bec-lab)'), function (v) { v.classList.add("bec-lab-vieja"); });
      }
      c.setAttribute("aria-label", ROT[id]); c.setAttribute("placeholder", "");
    });
  }

  /* ---- 2) Registro por pasos ---- */
  var PASOS = ["tipo", "nombre", "foto", "correo", "clave", "fin"];
  var TITULOS = {
    tipo: ["Tipo de cuenta", ""],
    nombre: null,
    foto: ["Pon tu foto de perfil", "Ayuda a que te reconozcan."],
    correo: ["¿Cuál es tu correo?", "Usa uno que ya tengas o crea uno nuevo."],
    clave: ["Crea tu contraseña", "Mínimo 8 caracteres. Escríbela dos veces."],
    fin: ["Todo listo", "Acepta los términos y crea tu cuenta."]
  };
  var est = { nombre: "", apellido: "", negocio: "", foto: "" };

  function pasoDe(e) {
    if (e.id === "n" || e.querySelector("#n")) return "nombre";
    if (e.id === "e" || e.querySelector("#e")) return "correo";
    if (/^p2?$/.test(e.id) || e.querySelector("#p,#p2")) return "clave";
    if (e.matches(".ck") || e.querySelector("#t1,.ck") || e.id === "t1" || e.matches("button[type=submit]") || e.querySelector("button[type=submit]")) return "fin";
    if (e.matches(".tp,.tpi,.tph") || e.querySelector(".tpi")) return "tipo";
    if (e.matches("label[for]")) { var f = e.getAttribute("for"); return f === "n" ? "nombre" : f === "e" ? "correo" : /^p2?$/.test(f) ? "clave" : f === "t1" ? "fin" : null; }
    if (e.matches(".er") || e.id === "er") return "siempre";
    return null;
  }
  function paradas(e) {                                   // ¿contiene varios pasos a la vez?
    var s = {}; [].forEach.call(e.children, function (h) { var p = pasoDe(h); if (p && p !== "siempre") s[p] = 1; });
    return Object.keys(s).length > 1;
  }
  function recoger(raiz, out, pend) {
    [].forEach.call(raiz.children, function (h) {
      if (h.classList.contains("bec-reg") || h.matches("script,style")) return;
      var p = pasoDe(h);
      if (p && paradas(h) && !/^(p|p2|n|e)$/.test(h.id)) return recoger(h, out, pend);
      if (!p) { pend.push(h); return; }
      pend.splice(0).forEach(function (x) { out.push({ el: x, paso: p === "siempre" ? "siempre" : p }); });
      out.push({ el: h, paso: p });
    });
    return out;
  }

  function montar(form) {
    var lgc = form.closest(".lgc") || form.parentNode, pend = [], bs = recoger(form, [], pend);
    pend.forEach(function (x) { bs.push({ el: x, paso: "fin" }); });
    form.setAttribute("data-bec-pasos", "1");
    // tipo de cuenta fuera del formulario, y accesos extra (Google, "ya tengo cuenta")
    var fuera = [];
    [].forEach.call(lgc.children, function (h) {
      if (h === form || h.matches("h1,p.sub,#rv,.bec-reg")) return;
      if (h.matches(".tp,.tpi") || h.querySelector(".tpi")) bs.push({ el: h, paso: "tipo" });
      else fuera.push(h);
    });
    var cab = el("div", "bec-reg bec-reg-cab"), nav = el("div", "bec-reg bec-reg-nav");
    var sig = el("button", "btn", "Continuar"), atras = el("button", "btn o2", "Atrás");
    sig.type = atras.type = "button"; nav.appendChild(sig); nav.appendChild(atras);
    form.insertBefore(cab, form.firstChild); form.appendChild(nav);

    // bloque propio del nombre (según el tipo de cuenta) y de la foto
    var bn = el("div", "bec-reg"), bf = el("div", "bec-reg bec-foto");
    form.insertBefore(bn, nav); form.insertBefore(bf, nav);
    bs.forEach(function (b) { if (b.paso === "nombre") b.el.classList.add("bec-oculto-fijo"); });
    st.textContent += ".bec-oculto-fijo{display:none!important}";
    bs.push({ el: bn, paso: "nombre" }); bs.push({ el: bf, paso: "foto" });

    function campo(id, texto, valor, auto, cb) {
      var l = el("label", "fl", texto); l.htmlFor = id;
      var i = el("input", "in"); i.id = id; i.type = "text"; i.value = valor || ""; i.autocomplete = auto; i.setAttribute("aria-label", texto);
      i.oninput = function () { cb(i.value); sincronizar(); };
      bn.appendChild(l); bn.appendChild(i); return i;
    }
    function sincronizar() {
      var n = d.getElementById("n"); if (!n) return;
      n.value = tipo() === "personal" ? (est.nombre.trim() + " " + est.apellido.trim()).trim() : est.negocio.trim();
      n.dispatchEvent(new Event("input", { bubbles: true }));
    }
    function pintarNombre() {
      bn.innerHTML = ""; var t = tipo();
      if (t === "personal") { campo("bec-nom", "Nombre", est.nombre, "given-name", function (v) { est.nombre = v; }); campo("bec-ape", "Apellido", est.apellido, "family-name", function (v) { est.apellido = v; }); }
      else campo("bec-neg", t === "empresa" ? "Nombre de la empresa" : "Nombre del emprendimiento", est.negocio, "organization", function (v) { est.negocio = v; });
    }
    function pintarFoto() {
      bf.innerHTML = "";
      var vista = el("div", "vista" + (est.foto ? " ok" : ""));
      if (!est.foto) vista.innerHTML = '<svg viewBox="0 0 24 24" width="62" height="62" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4.5 20.5a7.5 7.5 0 0 1 15 0"/></svg>';
      if (est.foto) { var im = el("img"); im.src = est.foto; im.alt = "Tu foto de perfil"; vista.appendChild(im); }
      var inp = el("input"); inp.type = "file"; inp.accept = "image/*"; inp.id = "bec-foto"; inp.setAttribute("data-bec-ratio", "1");
      var lab = el("label", "btn o2", est.foto ? "Cambiar foto" : "Elegir foto"); lab.htmlFor = "bec-foto"; lab.style.cssText = "display:inline-flex;align-items:center;justify-content:center;width:auto;padding:0 22px;cursor:pointer";
      inp.addEventListener("change", function () {
        var f = inp.files && inp.files[0]; if (!f) return;
        var u = URL.createObjectURL(f), im = new Image();
        im.onload = function () {
          var k = Math.min(1, 512 / Math.max(im.width, im.height)), c = el("canvas"); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
          c.getContext("2d").drawImage(im, 0, 0, c.width, c.height); est.foto = c.toDataURL("image/jpeg", .85); URL.revokeObjectURL(u); pintarFoto();
        };
        im.onerror = function () { URL.revokeObjectURL(u); aviso("Elige una imagen válida."); }; im.src = u;
      });
      bf.appendChild(vista); bf.appendChild(inp); bf.appendChild(lab);
      var om = el("button", "bec-omitir", est.foto ? "Quitar foto" : "Omitir por ahora"); om.type = "button";
      om.onclick = function () { if (est.foto) { est.foto = ""; pintarFoto(); } else avanzar(true); };
      bf.appendChild(om);
    }

    var actual = 0;
    function ver(n) {
      actual = Math.max(0, Math.min(PASOS.length - 1, n)); var k = PASOS[actual];
      if (k === "nombre") pintarNombre(); if (k === "foto") pintarFoto();
      bs.forEach(function (b) {
        var v = b.paso === "siempre" || b.paso === k; b.el.classList.toggle("bec-oculto", !v);
      });
      fuera.forEach(function (h) { h.classList.toggle("bec-oculto", k !== "tipo"); });
      var t = TITULOS[k] || [tipo() === "personal" ? "¿Cómo te llamas?" : tipo() === "empresa" ? "¿Cómo se llama tu empresa?" : "¿Cómo se llama tu emprendimiento?", tipo() === "personal" ? "Escribe tu nombre y apellido." : "Este nombre se mostrará en tu perfil."];
      cab.innerHTML = ""; cab.appendChild(el("small", "", "Paso " + (actual + 1) + " de " + PASOS.length)); cab.appendChild(el("h2", "", t[0])); if (t[1]) cab.appendChild(el("p", "", t[1]));
      atras.classList.toggle("bec-oculto", actual === 0); sig.classList.toggle("bec-oculto", k === "fin");
      aviso("");
      if (k === "correo" && !form.querySelector(".bec-ayuda")) {
        var ay = el("p", "bec-ayuda"), a = el("a", "", "¿No tienes correo? Crea uno en Gmail"); a.href = "https://accounts.google.com/signup"; a.target = "_blank"; a.rel = "noopener"; ay.appendChild(a);
        var ce = d.getElementById("e"); if (ce) ce.insertAdjacentElement("afterend", ay);
      }
      var foco = k === "nombre" ? bn.querySelector("input") : k === "correo" ? d.getElementById("e") : k === "clave" ? d.getElementById("p") : null;
      if (foco) setTimeout(function () { try { foco.focus({ preventScroll: true }); } catch (e) {} }, 60);
    }
    function falta() {
      var k = PASOS[actual];
      if (k === "tipo") return tipo() ? "" : "Elige un tipo de cuenta para continuar.";
      if (k === "nombre") {
        if (tipo() === "personal") return est.nombre.trim().length < 2 || est.apellido.trim().length < 2 ? "Escribe tu nombre y tu apellido." : "";
        return est.negocio.trim().length < 2 ? (tipo() === "empresa" ? "Escribe el nombre de la empresa." : "Escribe el nombre de tu emprendimiento.") : "";
      }
      if (k === "correo") { var c = d.getElementById("e"); return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test((c && c.value || "").trim()) ? "" : "Escribe un correo válido, por ejemplo nombre@correo.com."; }
      if (k === "clave") {
        var p = (d.getElementById("p") || {}).value || "", p2 = (d.getElementById("p2") || {}).value || "";
        return p.length < 8 ? "La contraseña debe tener al menos 8 caracteres." : p !== p2 ? "Las contraseñas no coinciden." : "";
      }
      return "";
    }
    function avanzar(saltar) { var m = saltar === true ? "" : falta(); if (m) aviso(m); else if (actual < PASOS.length - 1) { sincronizar(); ver(actual + 1); } }
    sig.onclick = function () { avanzar(); };
    atras.onclick = function () { ver(actual - 1); };
    form.addEventListener("keydown", function (ev) {
      if (ev.key === "Enter" && ev.target.tagName === "INPUT" && ev.target.type !== "checkbox" && PASOS[actual] !== "fin") { ev.preventDefault(); ev.stopPropagation(); avanzar(); }
    }, true);
    form.addEventListener("click", function (ev) {                 // elegir un tipo de cuenta
      if (PASOS[actual] === "tipo" && ev.target.closest(".tpi")) setTimeout(function () { aviso(""); }, 0);
    });
    // Solo se envía desde el último paso; antes, Enter o el botón del formulario avanzan
    window.addEventListener("submit", function (ev) {
      if (ev.target !== form) return;
      if (PASOS[actual] !== "fin") { ev.preventDefault(); ev.stopImmediatePropagation(); avanzar(); }
      else { sincronizar(); recordarFoto(); }
    }, true);
    ver(0);
  }

  /* La foto se guarda en la cuenta cuando esta ya existe (en personal al terminar; en las demás, tras la verificación) */
  var cola = null;
  function recordarFoto() {
    var c = d.getElementById("e"); if (!c || !est.foto) return;
    cola = { email: c.value.trim().toLowerCase(), foto: est.foto, hasta: Date.now() + 10 * 60 * 1000 };
  }
  setInterval(function () {
    if (!cola) return;
    if (Date.now() > cola.hasta) { cola = null; return; }
    var u = null; try { u = me(); } catch (e) {}
    if (u && u.email === cola.email && typeof mod === "function") {
      try { var f = cola.foto; mod(function (w) { w.foto = f; }); } catch (e) { console.warn("foto de perfil", e); }
      cola = null;
    }
  }, 700);

  function revisar() {
    var lgp = d.getElementById("lgp"); if (!lgp || lgp.hidden) return;
    var f = lgp.querySelector(".lgc form"); if (!f) return;
    etiquetar(f);
    if (f.hasAttribute("data-bec-pasos") || d.getElementById("n")) [].forEach.call(f.closest(".lgc").querySelectorAll("h1,h2,h3,p,small,span,div"), function (x) {
      if (!x.children.length && !x.closest(".bec-reg") && /elige tu tipo de cuenta|elige una opci[oó]n para continuar|cambiar de cuenta/i.test(x.textContent)) x.classList.add("bec-texto-extra");
    });
    if (d.getElementById("n") && d.getElementById("n").form === f && !f.hasAttribute("data-bec-pasos")) { try { montar(f); } catch (e) { console.warn("registro por pasos", e); [].forEach.call(f.querySelectorAll(".bec-oculto,.bec-oculto-fijo"), function (x) { x.classList.remove("bec-oculto", "bec-oculto-fijo"); }); } }
    // en la verificación (empresa / emprendimiento) ya se conoce el nombre: se rellena
    var cn = d.getElementById("cn") || d.getElementById("en");
    if (cn && !cn.value && est.negocio) cn.value = est.negocio;
  }
  var raf = 0;
  function pedir() { if (!raf) raf = requestAnimationFrame(function () { raf = 0; revisar(); }); }
  var lgp0 = d.getElementById("lgp");
  new MutationObserver(pedir).observe(lgp0 || d.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["hidden"] });
  window.addEventListener("hashchange", function () { est = { nombre: "", apellido: "", negocio: "", foto: "" }; setTimeout(pedir, 50); });
  pedir();
})();

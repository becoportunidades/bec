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
        fila("fav", "heart", "Favoritos") + fila("ord", "cal", "Agendados");
    } else {
      s += '<div class="bdr-guest"><strong>Bienvenido a BEC</strong><p>Entra para publicar, guardar favoritos, postularte y escribir mensajes.</p><div class="bdr-gb"><button type="button" class="p" data-a="login">Iniciar sesión</button><button type="button" data-a="reg">Crear cuenta</button></div></div>';
    }
    var p = pref(), seg = [["light", "Claro"], ["dark", "Oscuro"], ["auto", "Automático"]].map(function (t) {
      return '<button type="button" role="radio" aria-checked="' + (p === t[0]) + '" data-a="tema:' + t[0] + '">' + t[1] + "</button>";
    }).join("");
    var nt = false; try { nt = notifOn(); } catch (x) {}
    s += '<p class="bdr-h">Preferencias</p><div class="bdr-seg" role="radiogroup" aria-label="Apariencia">' + seg + "</div>" +
      fila("notif", "bell", "Notificaciones", "Avisos de mensajes nuevos", { sw: nt }) +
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
    fav: function () { myFav(); }, ord: function () { myOrd(); },
    ayuda: function () { doc_("a"); }, rep: function () { reportar(); }, share: function () { shareApp(); },
    t: function () { doc_("t"); }, p: function () { doc_("p"); }, l: function () { doc_("l"); },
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
      (lista.length ? lista.map(function (a) { return window.pcard(a); }).join("") : '<p class="em">' + vacio + "</p>") + "</div>";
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
    var foto = d.querySelector("#barAcc .fbav img");
    var clave = (u.nombre || "") + "|" + (foto ? foto.src : "");
    if (b.getAttribute("data-k") === clave) return;
    b.setAttribute("data-k", clave);
    b.innerHTML = "<i></i><span>Mi cuenta</span>";
    var i = b.firstChild;
    if (foto) i.appendChild(foto.cloneNode()); else i.textContent = (u.nombre || "?").trim().charAt(0).toUpperCase();
  }
  var h = d.querySelector("header");
  if (h) new MutationObserver(pintar).observe(h, { childList: true, subtree: true });
  window.addEventListener("hashchange", function () { setTimeout(pintar, 0); });
  window.addEventListener("storage", pintar);
  window.addEventListener("load", pintar);
  setTimeout(pintar, 0);
})();

/* ===== Menú de abajo: la pestaña activa conserva la forma de su icono ===== */
(function () {
  "use strict";
  var s = document.createElement("style");
  s.textContent =
    "html body #bar#bar a svg.i use.o{display:inline!important;opacity:1!important;visibility:visible!important}" +
    "html body #bar#bar a svg.i use.f{display:none!important}" +
    "html body #bar#bar a svg.i{fill:none!important;stroke:currentColor!important;stroke-width:1.8!important;stroke-linecap:round;stroke-linejoin:round;overflow:visible}" +
    "html body #bar#bar a.on svg.i{stroke-width:2.3!important;background:rgba(127,127,127,.18);border-radius:999px;box-sizing:content-box;padding:3px 13px;margin-top:-3px;margin-bottom:-3px}";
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

  proto.click = function () {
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

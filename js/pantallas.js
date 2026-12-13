/* ===== Pantallas completas =====
   Todo lo que antes se abría como ventana (publicaciones, favoritos, carrito,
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
  var NOMBRES = { myFav: "Mis favoritos", myCart: "Mi carrito", myOrd: "Agendados" };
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
  ["det", "myFav", "myCart", "myOrd"].forEach(envolver);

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
   (Publicar, favoritos, carrito, agendados, tipo de cuenta, foto) no cabe junto al menú
   y se encima sobre "Mensajes". Se mide el choque y, solo si existe, se compacta:
   1) menú y botones más juntos, 2) se oculta la etiqueta del tipo de cuenta
   (el cambio de cuenta sigue en Configuración → Cambiar de cuenta). */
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

/* ===== Menú lateral (botón de tres rayas, solo en celular) =====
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
    "html.m-ham header .logo{margin-left:44px!important}" +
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
  function usuario() { try { return me(); } catch (x) { return null; } }

  function html() {
    var u = usuario(), s = "";
    if (u) {
      var nom = u.nombre || (u.email || "").split("@")[0] || "Mi cuenta", tipo = "";
      try { tipo = (typeof PN !== "undefined" && PN[u.activo]) || ""; } catch (x) {}
      s += '<button type="button" class="bdr-who" data-a="cuenta"><span class="bdr-av" aria-hidden="true">' + e(nom.trim().charAt(0).toUpperCase() || "B") + '</span><div><strong>' + e(nom) + "</strong><small>" + e(tipo ? "Cuenta " + tipo.toLowerCase() + " · " + u.email : u.email) + "</small></div>" + ic("ch", "ch") + "</button>";
      s += '<p class="bdr-h">Mi actividad</p>' +
        fila("fav", "heart", "Favoritos") + fila("cart", "bag", "Carrito") + fila("ord", "cal", "Agendados");
    } else {
      s += '<div class="bdr-guest"><strong>Bienvenido a BEC</strong><p>Entra para publicar, guardar favoritos, postularte y escribir mensajes.</p><div class="bdr-gb"><button type="button" class="p" data-a="login">Iniciar sesión</button><button type="button" data-a="reg">Crear cuenta</button></div></div>';
    }
    var p = pref(), seg = [["light", "Claro"], ["dark", "Oscuro"], ["auto", "Automático"]].map(function (t) {
      return '<button type="button" role="radio" aria-checked="' + (p === t[0]) + '" data-a="tema:' + t[0] + '">' + t[1] + "</button>";
    }).join("");
    var nt = false; try { nt = notifOn(); } catch (x) {}
    s += '<p class="bdr-h">Preferencias</p><div class="bdr-seg" role="radiogroup" aria-label="Apariencia">' + seg + "</div>" +
      fila("notif", "bell", "Notificaciones", "Avisos de mensajes nuevos", { sw: nt });
    s += '<p class="bdr-h">Ayuda</p>' +
      fila("ayuda", "help", "Centro de ayuda") + fila("rep", "flag", "Reportar un problema") + fila("share", "share", "Compartir BEC", "Envía el enlace a un amigo");
    s += '<p class="bdr-h">Legal</p>' +
      fila("t", "doc", "Términos de servicio") + fila("p", "shield", "Política de privacidad") + fila("l", "law", "Aviso legal");
    if (u) {
      s += '<p class="bdr-h">Cuenta</p>' +
        fila("cuenta", "cfg", "Configuración") + fila("swap", "swap", "Cambiar de cuenta") + fila("salir", "out", "Cerrar sesión", "", { dg: 1 });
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
    fav: function () { myFav(); }, cart: function () { myCart(); }, ord: function () { myOrd(); },
    ayuda: function () { doc_("a"); }, rep: function () { reportar(); }, share: function () { shareApp(); },
    t: function () { doc_("t"); }, p: function () { doc_("p"); }, l: function () { doc_("l"); },
    swap: function () { pickAcct(); }, salir: function () { salir(); }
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

  /* el botón solo aparece cuando el menú de arriba (versión computadora) no se muestra */
  function mostrar() {
    var nav = d.querySelector("header .dnav");
    var movil = !nav || nav.offsetWidth === 0;
    H.classList.toggle("m-ham", movil);
    if (!movil && abierto) cerrar(false);
  }
  window.addEventListener("resize", mostrar);
  window.addEventListener("orientationchange", mostrar);

  if (d.readyState === "loading") d.addEventListener("DOMContentLoaded", montar); else montar();
})();

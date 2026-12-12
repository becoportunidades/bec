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
   Modo oscuro: globo blanco y número negro. Modo claro: globo negro y número blanco. */
(function () {
  "use strict";
  var s = document.createElement("style");
  s.id = "msg-badge-fix";
  var ids = "#mbd,#mbd2,#mbd3,#mbd4";
  function sel(t) { return ids.split(",").map(function (x) { return 'html[data-theme="' + t + '"] ' + x; }).join(","); }
  s.textContent =
    sel("dark") + "{background:#fff!important;color:#000!important;-webkit-text-fill-color:#000!important;text-shadow:none!important}" +
    sel("light") + "{background:#000!important;color:#fff!important;-webkit-text-fill-color:#fff!important;text-shadow:none!important}";
  document.head.appendChild(s);
})();

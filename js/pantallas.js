/* ===== Pantallas completas =====
   La publicación (det), Favoritos (myFav), Carrito (myCart) y Agendados (myOrd)
   se abren como pantalla completa en lugar de la ventana que sube desde abajo.
   - Arriba: botón para volver a la izquierda y el título en el centro.
   - El botón "atrás" del teléfono o del navegador vuelve a la pantalla anterior
     (por ejemplo, de una publicación a Favoritos) y luego cierra.
   - Si se cambia de pestaña con el menú, la pantalla se cierra sola. */
(function () {
  "use strict";
  var ov = document.getElementById("ov"), sh = document.getElementById("sht");
  if (!ov || !sh) return;

  var TIPO = { j: "Empleo", s: "Servicio", p: "Producto" };
  var pila = [];          // [{id, clave, nombre, args}]
  var nid = 0, interno = false, pendiente = 0;
  var fns = {};

  function titulo(nombre, args) {
    if (nombre === "det") {
      var a = null;
      try { a = jobBy(args[0]); } catch (e) {}
      return (a && TIPO[a.k]) || "Publicación";
    }
    var h = sh.querySelector(":scope > h3");
    if (h) { h.classList.add("pg-h"); return h.textContent.trim(); }
    return { myFav: "Mis favoritos", myCart: "Mi carrito", myOrd: "Agendados" }[nombre] || "";
  }

  function barra(txt) {
    var b = sh.querySelector(":scope > .pgbar");
    if (!b) {
      b = document.createElement("div");
      b.className = "pgbar";
      b.innerHTML = '<button type="button" class="pgbk" aria-label="Volver"><svg class="i" aria-hidden="true" style="transform:rotate(180deg)"><use href="#ar"/></svg></button><b></b>';
      b.querySelector(".pgbk").addEventListener("click", function () { history.back(); });
      sh.insertBefore(b, sh.firstChild);
    }
    b.querySelector("b").textContent = txt;
  }

  function aplicar(nombre, args) {
    if (!ov.classList.contains("on")) return false;
    ov.classList.add("pg");
    document.documentElement.classList.add("pg-on");
    barra(titulo(nombre, args));
    return true;
  }

  function quitar() {
    ov.classList.remove("pg");
    document.documentElement.classList.remove("pg-on");
  }

  function envolver(nombre, claveDe) {
    var f = window[nombre];
    if (typeof f !== "function") return;
    fns[nombre] = f;
    window[nombre] = function () {
      var args = [].slice.call(arguments);
      var antesArriba = sh.scrollTop;
      var r = f.apply(this, args);
      if (interno) { aplicar(nombre, args); return r; }
      if (!aplicar(nombre, args)) return r;   // no abrió nada (p. ej. pidió iniciar sesión)
      var clave = claveDe(args), top = pila[pila.length - 1];
      if (top && top.clave === clave) {
        // Misma pantalla re-dibujada (cambiar de pestaña interna, quitar un artículo…)
        top.args = args;
        sh.scrollTop = antesArriba;
      } else {
        if (pendiente) pendiente = 0;      // se abrió otra pantalla justo después de cerrar
        var e = { id: ++nid, clave: clave, nombre: nombre, args: args };
        pila.push(e);
        try { history.pushState({ becpg: e.id }, "", location.href); } catch (x) {}
        sh.scrollTop = 0;
      }
      return r;
    };
  }

  envolver("det", function (a) { return "det:" + a[0]; });
  envolver("myFav", function () { return "fav"; });
  envolver("myCart", function () { return "cart"; });
  envolver("myOrd", function () { return "agenda"; });

  // cl() cierra la ventana: si había pantallas completas, limpia su historial
  var clOrig = window.cl;
  if (typeof clOrig === "function") {
    window.cl = function () {
      var r = clOrig.apply(this, arguments);
      quitar();
      if (!interno && pila.length) {
        var n = pila.length;
        pila = [];
        pendiente = n;
        setTimeout(function () {
          // Solo retrocede si no se abrió otra cosa (un formulario, otra pantalla)
          if (pendiente && !ov.classList.contains("on")) {
            interno = true;
            try { history.go(-pendiente); } catch (x) {}
            setTimeout(function () { interno = false; }, 400);
          }
          pendiente = 0;
        }, 0);
      }
      return r;
    };
  }

  // Si se abre una ventana normal encima (sin pasar por las funciones de arriba), no queda en modo pantalla
  var oOrig = window.open_;
  if (typeof oOrig === "function") {
    window.open_ = function () { quitar(); return oOrig.apply(this, arguments); };
  }

  function mostrar(e) {
    interno = true;
    try { fns[e.nombre].apply(window, e.args); aplicar(e.nombre, e.args); }
    finally { interno = false; }
    sh.scrollTop = 0;
  }

  window.addEventListener("popstate", function (ev) {
    if (interno) return;
    var id = ev.state && ev.state.becpg, i = -1, k;
    for (k = 0; k < pila.length; k++) if (pila[k].id === id) i = k;
    if (i >= 0) {
      pila = pila.slice(0, i + 1);
      mostrar(pila[i]);
    } else if (pila.length) {
      pila = [];
      interno = true;
      try { clOrig(); } finally { interno = false; }
      quitar();
    }
  });

  // Cambiar de pestaña con el menú cierra la pantalla completa
  window.addEventListener("hashchange", function () {
    if (!pila.length) return;
    pila = [];
    interno = true;
    try { clOrig(); } finally { interno = false; }
    quitar();
  });
})();

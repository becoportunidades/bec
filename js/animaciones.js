/* ===== Animaciones =====
   Transiciones suaves y cortas al cambiar de pestaña (Inicio, Empleos, Servicios,
   Tienda, Mensajes, Cuenta…). El contenido aparece con un leve desvanecido hacia
   arriba y las tarjetas visibles entran una tras otra, muy rápido.
   Respeta "reducir movimiento" del teléfono y el modo ligero con red lenta. */
(function () {
  "use strict";
  var d = document, H = d.documentElement;
  var CURVA = "cubic-bezier(.2,.8,.2,1)";
  var TARJETAS = ".pcd,.hc:not(.sk),.fc,.lc,.st,.cri,.cr,.it,.pf,.fq,.ptl,.tpi,.mgrp,.pc";
  var rm = window.matchMedia ? matchMedia("(prefers-reduced-motion: reduce)") : null;

  function puede() {
    return !(rm && rm.matches) && !H.classList.contains("lite") && !H.classList.contains("rm") && !!d.body.animate;
  }

  function visibles() {
    return ["top", "hom", "vw", "mv"].map(function (id) { return d.getElementById(id); })
      .filter(function (el) { return el && !el.hidden; });
  }

  function entrar() {
    if (!puede()) return;
    var cont = visibles();
    cont.forEach(function (el) {
      el.animate(
        [{ opacity: 0, transform: "translate3d(0,8px,0)" }, { opacity: 1, transform: "none" }],
        { duration: 260, easing: CURVA }
      );
    });
    // Tarjetas que se ven en pantalla: entran escalonadas (máximo 8)
    var n = 0, alto = innerHeight;
    cont.forEach(function (el) {
      el.querySelectorAll(TARJETAS).forEach(function (c) {
        if (n >= 8) return;
        var r = c.getBoundingClientRect();
        if (r.bottom < 0 || r.top > alto || !r.height) return;
        c.setAttribute("data-rv", "x");   // evita que la otra animación de aparición la repita
        c.animate(
          [{ opacity: 0, transform: "translate3d(0,12px,0)" }, { opacity: 1, transform: "none" }],
          { duration: 320, delay: 60 + n * 35, easing: CURVA, fill: "backwards" }
        );
        n++;
      });
    });
  }

  var raf = 0;
  window.addEventListener("hashchange", function () {
    // Se espera un cuadro para que la pestaña ya esté dibujada
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(entrar);
  });

  // Al abrir la app: una sola entrada suave
  function inicio() { requestAnimationFrame(entrar); }
  d.readyState === "loading" ? d.addEventListener("DOMContentLoaded", inicio) : inicio();

  /* Pantallas completas: entran desde la derecha y, al volver, desde la izquierda */
  window.becAnimPantalla = function (dir) {
    var sh = d.getElementById("sht");
    if (!sh || !puede()) return;
    var x = dir === "atras" ? -18 : 28;
    sh.animate(
      [{ opacity: 0, transform: "translate3d(" + x + "px,0,0)" }, { opacity: 1, transform: "none" }],
      { duration: 280, easing: CURVA }
    );
  };
})();

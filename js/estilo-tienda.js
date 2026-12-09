/* ===== Estilo Tienda =====
   Agrega, solo en la pestaña Tienda, el banner destacado de la referencia
   (arriba de las categorías). Es solo visual: no cambia datos ni funciones. */
(function () {
  "use strict";
  var vw = document.getElementById("vw");
  if (!vw) return;

  function esTienda() {
    var h = vw.querySelector(".vh h2");
    return !vw.hidden && /^#\/tienda/.test(location.hash) && (!h || /tienda/i.test(h.textContent));
  }

  function poner() {
    if (!esTienda() || vw.querySelector(".tdb")) return;
    var lista = vw.querySelector("#vl") || vw.querySelector(".feat");
    var ancla = vw.querySelector(".chips") || vw.querySelector(".vh");
    if (!ancla) return;
    var b = document.createElement("div");
    b.className = "tdb";
    b.innerHTML = '<span class="tdn">Nuevo</span><h3>Lo más nuevo de la tienda</h3><p>Productos publicados por la comunidad BEC.</p><button type="button" class="btn">Ver ahora</button>';
    b.querySelector(".btn").addEventListener("click", function () {
      if (lista && lista.scrollIntoView) lista.scrollIntoView({ behavior: "smooth", block: "start" });
    });
    ancla.parentNode.insertBefore(b, ancla);
  }

  new MutationObserver(poner).observe(vw, { childList: true });
  window.addEventListener("hashchange", function () { setTimeout(poner, 0); });
  poner();
})();

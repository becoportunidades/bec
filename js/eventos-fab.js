/* ===== Evento del botón "Más opciones" (antes onclick en el HTML) ===== */
(function () {
  var b = document.getElementById("fabMore");
  if (b) b.addEventListener("click", function (event) { toggleFabMenu(event); });
})();

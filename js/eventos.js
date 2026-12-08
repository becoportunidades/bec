/* ===== Eventos del marcado estático (antes eran atributos onclick en el HTML) ===== */
(function () {
  function $(id) { return document.getElementById(id); }
  function alClic(id, fn) { var el = $(id); if (el) el.addEventListener("click", fn); }

  alClic("fbPlus", function () { fabPublish(); });
  alClic("fbSearch", function () {
    gsearch("");
    setTimeout(function () {
      var i = document.querySelector("#vw input[name=q]");
      if (i) i.focus();
    }, 80);
  });
  alClic("fbAccBtn", function () { location.hash = "#/cuenta"; });
  alClic("msgb", function () { inbox(); });
  alClic("acb", function () { location.hash = "#/cuenta"; });

  alClic("lnkTerminos", function () { doc_("t"); });
  alClic("lnkPrivacidad", function () { doc_("p"); });
  alClic("lnkAviso", function () { doc_("l"); });
  alClic("lnkAyuda", function () { doc_("a"); });

  alClic("ov", function (event) { if (event.target == this) cl(); });
})();

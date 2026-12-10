/* ===== BEC · Precios automáticos =====
   1) En cualquier campo de precio/tarifa/costo/salario aparece fijo "RD$" a la
      izquierda; la persona solo escribe la cantidad.
   2) Todo precio que se muestre en el sitio sale como "RD$ 1,500" (RD en
      mayúscula y símbolo de dinero), aunque venga escrito de otra forma. */
(function () {
  "use strict";
  if (window.__becPrecios) return; window.__becPrecios = 1;
  var d = document;

  /* ---------- campos de entrada ---------- */
  var RE_CAMPO = /precio|price|tarifa|costo|monto|salario|sueldo/i;
  var RE_PREF = /^\s*(rd\s*\$?|\$)\s*/i;

  function textoCampo(inp) {
    var t = (inp.id || "") + " " + (inp.name || "") + " " + (inp.placeholder || "") + " " + (inp.getAttribute("aria-label") || "");
    var lb = null;
    if (inp.id) lb = d.querySelector('label[for="' + inp.id.replace(/"/g, "") + '"]');
    if (!lb && inp.closest) { var ff = inp.closest(".ff"); if (ff) lb = ff.querySelector(".fl,label"); }
    if (!lb) { var p = inp.previousElementSibling; if (p && /^(LABEL)$/i.test(p.tagName) || (p && p.classList && p.classList.contains("fl"))) lb = p; }
    return t + " " + (lb ? lb.textContent : "");
  }

  function prefijar(inp) {
    if (inp.getAttribute("data-rd")) return;
    var tipo = (inp.type || "text").toLowerCase();
    if (inp.tagName !== "INPUT" || !/^(text|number|tel|search|)$/.test(tipo) || tipo === "search") return;
    if (inp.closest(".rd-wrap") || /filtro|buscar|search|min|max/i.test(inp.id + " " + inp.name)) return;
    if (!RE_CAMPO.test(textoCampo(inp))) return;
    inp.setAttribute("data-rd", "1");
    var w = d.createElement("span");
    w.className = "rd-wrap";
    inp.parentNode.insertBefore(w, inp);
    w.appendChild(inp);
    var s = d.createElement("span");
    s.className = "rd-pre";
    s.textContent = "RD$";
    s.setAttribute("aria-hidden", "true");
    w.appendChild(s);
    inp.addEventListener("input", function () {
      if (inp.type !== "number" && RE_PREF.test(inp.value)) inp.value = inp.value.replace(RE_PREF, "");
    });
  }

  /* ---------- precios mostrados ---------- */
  var SEL = ".pcd-p,.pcd-p s,.hv-pm,.hm strong,.lf b,.rcn-p";
  function fijar(el) {
    var n = el.firstChild;
    for (; n; n = n.nextSibling) {
      if (n.nodeType !== 3) continue;
      var v = n.nodeValue, nv = v;
      if (/^\s*\d[\d.,]*\s*$/.test(v)) nv = "RD$ " + v.trim();
      else nv = v.replace(/^(\s*)(?:rd\s*\$?|\$)\s*(?=\d)/i, "$1RD$ ");
      if (nv !== v) n.nodeValue = nv;
    }
  }

  function pasada() {
    var i, a = d.querySelectorAll("input"), b = d.querySelectorAll(SEL);
    for (i = 0; i < a.length; i++) prefijar(a[i]);
    for (i = 0; i < b.length; i++) fijar(b[i]);
  }

  var rq = 0;
  function pronto() { cancelAnimationFrame(rq); rq = requestAnimationFrame(pasada); }
  new MutationObserver(pronto).observe(d.body, { childList: true, subtree: true, characterData: true });
  pasada();
})();

/* ===== Notificaciones del encabezado =====
   Los pedidos, citas, postulaciones, ofertas y mensajes llegan como conversaciones.
   La campana muestra un punto rojo cuando llega algo que todavía no se ha visto. */
(function () {
  "use strict";
  var d = document;
  var st = d.createElement("style");
  st.textContent =
    ".nbell{position:relative}" +
    "header .nbell .ndot{position:absolute;top:6px;right:7px;width:10px;height:10px;border-radius:50%;background:#ef4444;box-shadow:0 0 0 2px var(--bg,#fff)}" +
    "header .nbell .ndot[hidden]{display:none}" +
    ".ntl{display:flex;flex-direction:column;gap:8px}" +
    ".nti{display:flex;gap:12px;align-items:flex-start;width:100%;padding:14px;border:1px solid rgba(127,127,127,.22);border-radius:14px;background:transparent;color:inherit;font:inherit;text-align:left;cursor:pointer}" +
    ".nti div{flex:1;min-width:0}.nti b,.nti small{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}" +
    ".nti small{opacity:.7;margin-top:2px}.nti i{flex:none;width:10px;height:10px;margin-top:5px;border-radius:50%;background:#ef4444}" +
    ".nti time{flex:none;font-size:12px;opacity:.6}";
  d.head.appendChild(st);

  function yo() { try { return me(); } catch (e) { return null; } }
  function clave(u) { return "bec_ntf_" + u.email; }
  function vistos(u) { try { return JSON.parse(localStorage.getItem(clave(u)) || "{}"); } catch (e) { return {}; } }
  function mias(u) { try { return MS().filter(function (c) { return mMine(c, u.email); }); } catch (e) { return []; } }

  /* mensajes recibidos que no se han leído ni visto en la campana */
  function nuevos(c, u, v) {
    var desde = Math.max((c.r || {})[u.email] || 0, v[c.id] || 0);
    return c.msgs.slice(desde).filter(function (m) { return m.f != u.email; }).length;
  }

  function pintarPunto() {
    var u = yo(), v = u ? vistos(u) : {};
    var hay = !!u && mias(u).some(function (c) { return nuevos(c, u, v) > 0; });
    [].forEach.call(d.querySelectorAll(".nbell .ndot"), function (p) {
      if (p.hidden === hay) p.hidden = !hay;
    });
  }

  function ultimo(c, u) {
    for (var i = c.msgs.length - 1; i >= 0; i--) if (c.msgs[i].f != u.email) return c.msgs[i];
    return null;
  }

  window.openNotifs = function () {
    var u = yo();
    if (!u) return openAuth("login");
    var v = vistos(u);
    var lista = mias(u).map(function (c) { return { c: c, m: ultimo(c, u) }; })
      .filter(function (x) { return x.m; })
      .sort(function (a, b) { return (b.m.ts || 0) - (a.m.ts || 0); });
    var filas = lista.map(function (x) {
      var c = x.c, quien = c.a == u.email ? c.bn : c.an;
      return '<button type="button" class="nti" data-c="' + esc(c.id) + '" onclick="abrirNotif(this.dataset.c)">' +
        (nuevos(c, u, v) ? '<i aria-label="Nueva"></i>' : "") +
        "<div><b>" + esc(quien || "BEC") + " · " + esc(c.t || "") + "</b><small>" + esc(x.m.x || "Nueva solicitud") + "</small></div>" +
        (x.m.ts ? "<time>" + esc(fT(x.m.ts)) + "</time>" : "") + "</button>";
    }).join("");
    open_("<h3>Notificaciones</h3>" + (filas ? '<div class="ntl">' + filas + "</div>" : '<p class="em">No tienes notificaciones.</p>'));
    mias(u).forEach(function (c) { v[c.id] = c.msgs.length; });
    try { localStorage.setItem(clave(u), JSON.stringify(v)); } catch (e) {}
    pintarPunto();
  };

  window.abrirNotif = function (id) {
    cl();
    setTimeout(function () { chat(id); }, 120);
  };

  window.addEventListener("storage", pintarPunto);
  window.addEventListener("hashchange", function () { setTimeout(pintarPunto, 0); });
  setInterval(function () { if (!d.hidden) pintarPunto(); }, 1500);
  pintarPunto();
})();

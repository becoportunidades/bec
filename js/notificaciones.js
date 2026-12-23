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
    return c.msgs.slice(desde).filter(function (m) { return m.p ? m.p == u.email : m.f != u.email; }).length;
  }

  function pintarPunto() {
    var u = yo(), v = u ? vistos(u) : {};
    var hay = !!u && mias(u).some(function (c) { return nuevos(c, u, v) > 0; });
    [].forEach.call(d.querySelectorAll(".nbell .ndot"), function (p) {
      if (p.hidden === hay) p.hidden = !hay;
    });
  }

  function ultimo(c, u) {
    for (var i = c.msgs.length - 1; i >= 0; i--) if (c.msgs[i].p ? c.msgs[i].p == u.email : c.msgs[i].f != u.email) return c.msgs[i];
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
      return '<button type="button" class="nti" data-c="' + esc(c.id) + '" data-r="' + esc(x.m.card && x.m.card.t == "pe" ? x.m.card.rid : "") + '" onclick="abrirNotif(this.dataset.c,this.dataset.r)">' +
        (nuevos(c, u, v) ? '<i aria-label="Nueva"></i>' : "") +
        "<div><b>" + esc(quien || "BEC") + " · " + esc(c.t || "") + "</b><small>" + esc(String(x.m.x || "Nueva solicitud").split("\n")[0]) + "</small></div>" +
        (x.m.ts ? "<time>" + esc(fT(x.m.ts)) + "</time>" : "") + "</button>";
    }).join("");
    open_("<h3>Notificaciones</h3>" + (filas ? '<div class="ntl">' + filas + "</div>" : '<p class="em">No tienes notificaciones.</p>'));
    mias(u).forEach(function (c) { v[c.id] = c.msgs.length; });
    try { localStorage.setItem(clave(u), JSON.stringify(v)); } catch (e) {}
    pintarPunto();
  };

  window.abrirNotif = function (id, rid) {
    cl();
    /* un pedido nuevo se abre como tarjeta (con aceptar / rechazar); lo demás, como conversación */
    setTimeout(function () { if (rid && window.becPedidoCard) window.becPedidoCard(id, rid); else chat(id); }, 120);
  };

  window.addEventListener("storage", pintarPunto);
  window.addEventListener("hashchange", function () { setTimeout(pintarPunto, 0); });
  setInterval(function () { if (!d.hidden) pintarPunto(); }, 1500);
  pintarPunto();
})();

/* ===== Avisos de postulaciones, solicitudes de servicio y pedidos =====
   No hay eventos nuevos: se usan los que ya existen (enviar postulación, retirarla, agendar, comprar,
   cancelar y cambiar el estado desde el panel). Cada uno deja un aviso en la conversación entre las dos
   partes, que es lo que ya muestra la campana. Cada aviso lleva "p" (para quién es) para que cada
   parte vea solo el suyo. */
(function () {
  "use strict";
  var REVELA = ["Preseleccionado", "Entrevista", "Contratado"];
  var NOMBRE = { apps: "postulación", sv: "solicitud", pe: "pedido" };

  function yo() { try { return me(); } catch (e) { return null; } }
  function pub(id) { try { return jobBy(id); } catch (e) { return null; } }
  function lin(t, v) { v = String(v == null ? "" : v).trim(); return v ? t + v : ""; }
  function unir(a) { return a.filter(Boolean).join("\n"); }
  function dir(d) { d = d || {}; return [d.calle, d.sec, d.prov].filter(Boolean).join(", "); }
  function tel(d) { d = d || {}; return d.n ? d.n + (String(d.tel || "").replace(/\D/g, "").length == 10 ? " (teléfono disponible con el botón de WhatsApp)" : "") : ""; }

  function avisar(id, actor, rec, kind, paraDueno, paraActor, extra, remitente) {
    try {
      var l = pub(id), all = MS(), cid = "c_" + id + "_" + actor.email;
      var c = all.filter(function (x) { return x.id == cid; })[0], ahora = Date.now();
      if (!c) {
        c = { id: cid, lid: id, t: (l && l.t) || rec.t, a: actor.email,
          an: kind == "apps" ? fn1(actor.nombre) : actor.nombre,
          b: (l && l.own) || "", bn: (l && l.w) || rec.w || "", msgs: [], r: {} };
        all.push(c);
      }
      /* sin duplicados: no repetir el mismo aviso para la misma persona en los últimos 10 segundos */
      var repetido = function (p, x) {
        return c.msgs.some(function (q) { return q.p == p && q.x == x && ahora - (q.ts || 0) < 10000; });
      };
      if (paraDueno && repetido(c.b, paraDueno)) paraDueno = "";
      if (paraActor && repetido(actor.email, paraActor)) paraActor = "";
      if (!paraDueno && !paraActor) return;
      if (paraDueno && c.b && c.b != actor.email) {
        var m = { f: (remitente || actor).email, p: c.b, n: 1, x: paraDueno, ts: ahora };
        if (extra) for (var k in extra) m[k] = extra[k];
        c.msgs.push(m);
      }
      if (paraActor) c.msgs.push({ f: (remitente || actor).email, p: actor.email, n: 1, x: paraActor, ts: ahora + 1 });
      SMS(all);
    } catch (e) { console.warn("BEC avisos", e); }
  }

  /* ---- textos ---- */
  function textoPostulacion(u, rec) {
    var p = getP(u), edu = (p.edu || []).filter(function (x) { return x.titulo; }).slice(0, 2)
      .map(function (x) { return x.titulo + (x.inst ? " (" + x.inst + ")" : ""); }).join("; ");
    var exp = p.sinExp ? "Sin experiencia" : (p.exp || []).filter(function (x) { return x.cargo; }).slice(0, 2)
      .map(function (x) { return x.cargo + (x.empresa ? " en " + x.empresa : ""); }).join("; ");
    return unir(["Nueva postulación: " + rec.t,
      "Candidato: " + fn1(u.nombre),
      lin("Perfil: ", [p.puesto, p.ciudad].filter(Boolean).join(" · ")),
      lin("Disponibilidad: ", [p.jornada, p.modal, p.disp].filter(Boolean).join(" · ")),
      lin("Formación: ", edu), lin("Experiencia: ", exp), lin("Habilidades: ", p.hab),
      lin("Currículum: ", rec.cv), lin("Carta: ", rec.carta),
      "El contacto se habilita cuando preseleccionas la postulación."]);
  }
  function textoSolicitud(u, rec) {
    return unir(["Nueva solicitud de servicio: " + rec.t,
      "Cliente: " + u.nombre,
      lin("Fecha: ", [rec.fecha, rec.hora].filter(Boolean).join(" · ")),
      lin("Lugar: ", dir(rec.dom)), lin("Referencia: ", (rec.dom || {}).ref),
      lin("Contacto: ", tel(rec.dom)), lin("Detalle: ", rec.desc), lin("Pago: ", rec.pago)]);
  }
  function textoPedido(u, rec) {
    return unir(["Nuevo pedido: " + rec.t,
      "Comprador: " + u.nombre,
      "Cantidad: " + rec.q + (rec.total ? " · Total estimado " + rec.total + " (sin envío)" : ""),
      lin("Entrega: ", rec.ent), rec.ent == "Retiro con el vendedor" ? "" : lin("Dirección: ", dir(rec.dom)),
      lin("Contacto: ", tel(rec.dom)), lin("Notas: ", rec.nota), lin("Pago: ", rec.pago)]);
  }

  /* ---- botones del aviso: currículum y WhatsApp ----
     El teléfono no se guarda en el aviso: se lee al dibujarlo, solo para quien recibe el aviso y solo si
     esa persona lo autorizó (ver abajo). Si deja de estar autorizado, el botón desaparece. */
  function soloDigitos(t) { return String(t || "").replace(/\D/g, ""); }
  function numeroAutorizado(kind, rec, usr) {
    var t = "";
    if (kind == "apps") {
      /* mismo criterio del panel: el contacto se habilita al preseleccionar */
      if (REVELA.indexOf(rec.estado) < 0) return "";
      t = soloDigitos((getP(usr) || {}).tel);
    } else {
      /* el cliente escribió este teléfono en el formulario de su solicitud o pedido */
      t = soloDigitos((rec.dom || {}).tel);
    }
    return t.length == 10 ? "1" + t : "";
  }
  function mensajeWa(kind, rec, usr, yoU) {
    var nom = fn1(usr.nombre), de = (yoU && yoU.nombre) || "BEC";
    if (kind == "apps")
      return "Hola " + usr.nombre + ", te escribe " + de + " por tu postulación a “" + rec.t + "” en BEC. ¿Tienes un momento para hablar?";
    if (kind == "sv")
      return "Hola " + nom + ", soy " + de + ". Recibí tu solicitud de “" + rec.t + "” en BEC" +
        (rec.fecha ? " para el " + rec.fecha + (rec.hora ? " (" + rec.hora + ")" : "") : "") + ". ¿Coordinamos los detalles?";
    return "Hola " + nom + ", soy " + de + ". Recibí tu pedido de " + rec.q + " × “" + rec.t + "” en BEC. ¿Coordinamos la entrega y el pago?";
  }
  /* "Rechazado" se agrega a la lista de estados de pedidos y citas que ya usa el panel */
  try { if (typeof PEDS !== "undefined" && PEDS.indexOf("Rechazado") < 0) PEDS.splice(Math.max(PEDS.indexOf("Cancelado"), 0), 0, "Rechazado"); } catch (e) {}
  function estadosDe(kind) { try { return kind == "apps" ? ESTS : PEDS; } catch (e) { return []; } }
  /* usa la misma función del panel (setEst), así se guarda igual y se envía un solo aviso */
  window.becEstado = function (sel) {
    var u = yo(), kind = sel.dataset.k, email = sel.dataset.e, id = sel.dataset.i, l = pub(id);
    if (!u || !l || l.own != u.email) { try { soon2("Solo quien publicó puede cambiar el estado"); } catch (e) {} return; }
    setEst(kind, email, id, sel.value);
    try { drawMsgs(); } catch (e) {}
  };
  window.becAcciones = function (m, u) {
    try {
      if (!m || !m.n || !m.ce || !m.li || m.p != u.email) return "";
      var kind = m.n, usr = U()[m.ce], rec = usr && (usr[kind] || {})[m.li];
      if (!rec) return "";
      var h = "";
      if (kind == "apps")
        h += '<button type="button" class="btn o" style="margin-top:10px;width:auto" data-e="' + esc(m.ce) + '" data-i="' + esc(m.li) +
          '" onclick="closeChat();verCV(this.dataset.e,this.dataset.i)">Ver currículum</button>';
      var l = pub(m.li);
      if (l && l.own == u.email) {
        var rot = { apps: "Estado de la postulación", sv: "Estado de la solicitud", pe: "Estado del pedido" }[kind];
        h += '<label class="fl" style="margin-top:10px;display:block">' + rot + '</label><select class="in" aria-label="' + rot +
          '" data-k="' + kind + '" data-e="' + esc(m.ce) + '" data-i="' + esc(m.li) + '" onchange="becEstado(this)">' +
          estadosDe(kind).map(function (x) { return "<option" + (x == rec.estado ? " selected" : "") + ">" + esc(x) + "</option>"; }).join("") +
          "</select>";
      }
      var num = numeroAutorizado(kind, rec, usr);
      if (num)
        h += ' <a class="btn" style="margin-top:10px;width:auto;display:inline-block" target="_blank" rel="noopener noreferrer" href="https://wa.me/' +
          num + "?text=" + encodeURIComponent(mensajeWa(kind, rec, usr, u)) + '">Contactar por WhatsApp</a>';
      return h;
    } catch (e) { return ""; }
  };

  /* ---- envío de postulación, solicitud o pedido ---- */
  function envolver(nombre, kind, hacer) {
    var o = window[nombre];
    if (typeof o !== "function") return;
    window[nombre] = function (id) {
      var u0 = yo(), antes = u0 ? JSON.stringify((u0[kind] || {})[id]) : "";
      var r = o.apply(this, arguments);
      try {
        var u = yo(), rec = u && (u[kind] || {})[id];
        if (rec && JSON.stringify(rec) !== antes) hacer(id, u, rec);
      } catch (e) { console.warn("BEC avisos", e); }
      return r;
    };
  }
  envolver("sendApp", "apps", function (id, u, rec) {
    avisar(id, u, rec, "apps", textoPostulacion(u, rec),
      unir(["Postulación enviada: " + rec.t + (rec.w ? " · " + rec.w : ""), lin("Currículum: ", rec.cv), "Estado: " + rec.estado]),
      { n: "apps", ce: u.email, li: id });
  });
  envolver("sendBook", "sv", function (id, u, rec) {
    avisar(id, u, rec, "sv", textoSolicitud(u, rec),
      unir(["Solicitud enviada: " + rec.t + (rec.w ? " · " + rec.w : ""),
        lin("Fecha: ", [rec.fecha, rec.hora].filter(Boolean).join(" · ")), "Estado: " + rec.estado]),
      { n: "sv", ce: u.email, li: id });
  });
  envolver("sendBuy", "pe", function (id, u, rec) {
    avisar(id, u, rec, "pe", textoPedido(u, rec),
      unir(["Pedido enviado: " + rec.t + (rec.w ? " · " + rec.w : ""),
        "Cantidad: " + rec.q + (rec.total ? " · Total estimado " + rec.total : ""), "Estado: " + rec.estado]),
      { n: "pe", ce: u.email, li: id });
  });

  /* ---- retiro o cancelación por quien la hizo ---- */
  var retire0 = window.retire;
  if (typeof retire0 === "function") window.retire = function (id) {
    var u = yo(), rec = u && (u.apps || {})[id];
    var r = retire0.apply(this, arguments);
    try {
      if (rec && !((yo() || {}).apps || {})[id])
        avisar(id, u, rec, "apps", "Postulación retirada: " + rec.t + "\nCandidato: " + fn1(u.nombre),
          "Retiraste tu postulación: " + rec.t);
    } catch (e) { console.warn("BEC avisos", e); }
    return r;
  };
  var cancelO0 = window.cancelO;
  if (typeof cancelO0 === "function") window.cancelO = function (kind, id) {
    var u = yo(), rec = u && (u[kind] || {})[id];
    var r = cancelO0.apply(this, arguments);
    try {
      if (rec && !(((yo() || {})[kind] || {})[id])) {
        var sv = kind == "sv";
        avisar(id, u, rec, kind,
          (sv ? "Solicitud de servicio cancelada: " : "Pedido cancelado: ") + rec.t + "\n" + (sv ? "Cliente: " : "Comprador: ") + u.nombre,
          (sv ? "Cancelaste tu solicitud: " : "Cancelaste tu pedido: ") + rec.t);
      }
    } catch (e) { console.warn("BEC avisos", e); }
    return r;
  };

  /* ---- cambio de estado hecho por la empresa, el prestador o el vendedor ---- */
  var setEst0 = window.setEst;
  if (typeof setEst0 === "function") window.setEst = function (kind, email, id, nuevo) {
    var rec0 = ((U()[email] || {})[kind] || {})[id], antes = rec0 && rec0.estado;
    var r = setEst0.apply(this, arguments);
    try {
      var us = U()[email], rec = us && (us[kind] || {})[id];
      if (rec && rec.estado !== antes) {
        var revela = kind == "apps" && REVELA.indexOf(rec.estado) >= 0;
        avisar(id, us, rec, kind, "",
          unir(["Actualización de tu " + NOMBRE[kind] + ": " + rec.t + (rec.w ? " · " + rec.w : ""),
            "Nuevo estado: " + rec.estado,
            revela ? "La empresa ya puede ver tus datos de contacto." : ""]), null, yo());
        if (revela) {
          var all = MS(), c = all.filter(function (x) { return x.id == "c_" + id + "_" + email; })[0];
          if (c && c.an != us.nombre) { c.an = us.nombre; SMS(all); }
        }
      }
    } catch (e) { console.warn("BEC avisos", e); }
    return r;
  };
})();

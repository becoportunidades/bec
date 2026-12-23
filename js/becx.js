/* ===== módulo: becx-js ===== */
/* BECX · Solicitudes en Mensajes + eliminación inmediata de publicaciones
   Se carga al final del documento. No modifica el código anterior: lo envuelve. */
(function () {
  "use strict";
  if (window.BECX) return;
  var X = (window.BECX = {});
  var DK = "bec_dead";
  var FINAL = { Completado: 1, Cancelado: 1, Contratado: 1, Rechazada: 1, Rechazado: 1, Retirada: 1 };
  var REVEAL = { Preseleccionado: 1, Entrevista: 1, Contratado: 1 };

  /* ───────── utilidades ───────── */
  function g(n) { try { return window[n]; } catch (e) { return undefined; } }
  function wrap(name, fn) {
    var o = window[name];
    if (typeof o !== "function") return;
    window[name] = function () { return fn.call(this, o, arguments); };
  }
  function J(k, d) { try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } }
  function W(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  function lc(s) { return String(s || "").toLowerCase(); }
  function money(s) { return s ? String(s) : ""; }
  function clip(s, n) { s = String(s == null ? "" : s); return s.length > n ? s.slice(0, n - 1) + "…" : s; }

  /* ───────── lápidas: lo eliminado no vuelve a aparecer ───────── */
  function dead() { return J(DK, {}); }
  function saveDead(d) {
    var lim = Date.now() - 45 * 864e5;
    Object.keys(d).forEach(function (k) { if (d[k].t < lim && d[k].ok) delete d[k]; });
    W(DK, d);
  }
  var L0 = window.L;
  if (typeof L0 === "function") {
    window.L = function () {
      var r = L0.apply(this, arguments), d = dead();
      return Object.keys(d).length ? r.filter(function (x) { return !d[x.id]; }) : r;
    };
  }
  /* quita de bec_l lo que esté en lápidas (por si una sincronización lo trajo de vuelta) */
  function sweepL() {
    var d = dead(), ids = Object.keys(d);
    if (!ids.length) return false;
    var raw = localStorage.getItem("bec_l") || "";
    if (!ids.some(function (i) { return raw.indexOf('"' + i + '"') >= 0; })) return false;
    var a = J("bec_l", []), n = a.filter(function (x) { return !d[x.id]; });
    if (n.length !== a.length) { W("bec_l", n); return true; }
    return false;
  }
  function stripUsers(id) {
    var us = g("U")(), ch = false;
    Object.keys(us).forEach(function (em) {
      var u = us[em];
      ["apps", "sv", "svh", "pe", "acts", "fav", "cart", "invs"].forEach(function (k) {
        if (u[k] && typeof u[k] === "object" && !Array.isArray(u[k]) && Object.prototype.hasOwnProperty.call(u[k], id)) { delete u[k][id]; ch = true; }
      });
      if (u.ofs && typeof u.ofs === "object") {
        Object.keys(u.ofs).forEach(function (k) {
          if (k.split("|")[1] === id || (u.ofs[k] && String(u.ofs[k].id) === id)) { delete u.ofs[k]; ch = true; }
        });
      }
    });
    if (ch) g("SU")(us);
  }

  /* ───────── mensajes: estructura ───────── */
  function msgs() { return g("MS")(); }
  function save(ms) { g("SMS")(ms); }
  function ensureConv(ms, l, person) {
    var id = "c_" + l.id + "_" + person.email, c = ms.filter(function (x) { return x.id === id; })[0];
    if (!c) {
      c = { id: id, lid: l.id, t: l.t, a: person.email, an: l.k === "j" ? g("fn1")(person.nombre) : person.nombre, b: l.own || "", bn: l.w, k: l.k, msgs: [], r: {} };
      ms.push(c);
    } else { if (!c.k) c.k = l.k; if (!c.b && l.own) c.b = l.own; }
    return c;
  }
  function post(c, from, text, card) {
    var last = c.msgs.length ? c.msgs[c.msgs.length - 1].ts : 0;
    var m = { f: from, x: clip(text, 500), ts: Math.max(Date.now(), last + 1), sys: 1 };
    if (card) m.card = card;
    c.msgs.push(m);
    c.r = c.r || {};
    c.r[from] = c.msgs.length;
    return m;
  }
  function cardsOf(c, t) { return c.msgs.filter(function (m) { return m.card && (!t || m.card.t === t); }); }
  function latestRid(c, tipo) { var a = cardsOf(c, tipo); return a.length ? a[a.length - 1].card.rid : ""; }
  function initial(t) { return t === "app" ? "Enviada" : "Pendiente"; }
  function liveEstado(c, card) {
    var e = initial(card.t);
    c.msgs.forEach(function (m) { if (m.card && m.card.t === "est" && m.card.rid === card.rid) e = m.card.estado; });
    return e;
  }
  function liveOffer(c, card) {
    var e = "Pendiente";
    c.msgs.forEach(function (m) { if (m.card && m.card.t === "ofr" && m.card.lid === card.lid) e = m.card.estado; });
    return e;
  }

  /* ───────── publicar una solicitud en Mensajes ───────── */
  function request(tipo, lid, u, rec) {
    var l = g("jobBy")(lid);
    if (!l || !l.own || lc(l.own) === lc(u.email)) return;
    var ms = msgs(), c = ensureConv(ms, l, u), rid = uid(), card, text;
    if (tipo === "app") {
      card = { t: "app", rid: rid, lid: lid, title: l.t, who: u.nombre, cv: rec.cv, carta: rec.carta || "", fecha: rec.fecha, loc: l.l, co: l.w };
      text = "Nueva postulación para «" + l.t + "»";
    } else if (tipo === "sv") {
      card = { t: "sv", rid: rid, lid: lid, title: l.t, who: u.nombre, fecha: rec.fecha, hora: rec.hora, desc: rec.desc, pago: rec.pago, dom: rec.dom || {}, price: l.p || "" };
      text = "Nueva cita solicitada: «" + l.t + "» · " + rec.fecha;
    } else {
      card = { t: "pe", rid: rid, lid: lid, title: l.t, who: u.nombre, loc: [u.municipio, u.provincia].filter(Boolean).join(", "), q: rec.q, ent: rec.ent, total: rec.total || "", nota: rec.nota || "", pago: rec.pago, dom: rec.ent === "Envío a domicilio" ? (rec.dom || {}) : {}, price: l.p || "" };
      text = "Nuevo pedido: " + rec.q + " × «" + l.t + "»" + (rec.total ? " · " + rec.total : "");
    }
    post(c, u.email, text, card);
    save(ms);
    X.refresh();
  }
  X.request = request;   // lo usa el carrito para crear pedidos
  function estText(tipo, estado, title, byReq) {
    if (byReq) return tipo === "app" ? "Retiró su postulación a «" + title + "»" : tipo === "pe" ? "Canceló su pedido «" + title + "»" : "Canceló su cita «" + title + "»";
    return tipo === "app" ? "Tu postulación a «" + title + "» pasó a: " + estado : tipo === "pe" ? (estado === "Confirmado" ? "El vendedor aceptó tu pedido «" + title + "»" : estado === "Rechazado" ? "El vendedor rechazó tu pedido «" + title + "»" : "Tu pedido «" + title + "» ahora está: " + estado) : "Tu cita «" + title + "» ahora está: " + estado;
  }
  var FORCE_RID = null;
  function postEst(kind, email, lid, estado, prev, byReq) {
    var tipo = kind === "apps" ? "app" : kind, u = g("me")();
    if (!u || estado === prev) return;
    var l = g("jobBy")(lid), us = g("U")(), person = us[email] || { email: email, nombre: "" };
    var ms = msgs(), c;
    if (byReq) { if (!l) return; c = ensureConv(ms, l, u); }
    else { c = ms.filter(function (x) { return x.id === "c_" + lid + "_" + email; })[0]; if (!c) { if (!l) return; c = ensureConv(ms, l, person); } }
    var rid = FORCE_RID || latestRid(c, tipo);
    if (!rid) rid = uid();
    var cur = null;
    cardsOf(c, tipo).forEach(function (m) { if (m.card.rid === rid) cur = m.card; });
    if (cur && liveEstado(c, cur) === estado) return;
    var title = (l && l.t) || c.t;
    post(c, u.email, estText(tipo, estado, title, byReq), { t: "est", kind: tipo, rid: rid, lid: lid, estado: estado, title: title, byReq: byReq ? 1 : 0 });
    if (tipo === "app" && REVEAL[estado] && person.nombre) c.an = person.nombre;
    save(ms);
    X.refresh();
  }

  /* ───────── enganches ───────── */
  wrap("sendApp", function (o, a) {
    var u0 = g("me")(), had = !!(u0 && (u0.apps || {})[a[0]]);
    var r = o.apply(this, a), u = g("me")(), rec = u && (u.apps || {})[a[0]];
    if (rec && !had) try { request("app", a[0], u, rec); } catch (e) { console.warn("BECX app", e); }
    return r;
  });
  wrap("sendBook", function (o, a) {
    var u0 = g("me")(), b = JSON.stringify(((u0 && u0.sv) || {})[a[0]] || null);
    var r = o.apply(this, a), u = g("me")(), rec = u && (u.sv || {})[a[0]];
    if (rec && JSON.stringify(rec) !== b) try { request("sv", a[0], u, rec); } catch (e) { console.warn("BECX sv", e); }
    return r;
  });
  wrap("sendBuy", function (o, a) {
    var u0 = g("me")(), b = JSON.stringify(((u0 && u0.pe) || {})[a[0]] || null);
    var r = o.apply(this, a), u = g("me")(), rec = u && (u.pe || {})[a[0]];
    if (rec && JSON.stringify(rec) !== b) try { request("pe", a[0], u, rec); } catch (e) { console.warn("BECX pe", e); }
    return r;
  });
  wrap("retire", function (o, a) {
    var u = g("me")(), rec = u && (u.apps || {})[a[0]];
    var r = o.apply(this, a);
    if (rec) try { postEst("apps", u.email, a[0], "Retirada", rec.estado, 1); } catch (e) { console.warn("BECX retire", e); }
    return r;
  });
  wrap("cancelO", function (o, a) {
    var u = g("me")(), rec = u && ((u[a[0]] || {})[a[1]]);
    var r = o.apply(this, a);
    if (rec) try { postEst(a[0], u.email, a[1], "Cancelado", rec.estado, 1); } catch (e) { console.warn("BECX cancel", e); }
    return r;
  });
  wrap("setEst", function (o, a) {
    var prev = ((((g("U")()[a[1]] || {})[a[0]]) || {})[a[2]] || {}).estado;
    var r = o.apply(this, a);
    try { postEst(a[0], a[1], a[2], a[3], prev, 0); } catch (e) { console.warn("BECX est", e); }
    return r;
  });
  wrap("sendOfer", function (o, a) {
    var u = g("me")(), before = Object.keys((u && u.ofs) || {}), m = document.getElementById("ofm"), txt = m ? m.value.trim() : "";
    var r = o.apply(this, a), u2 = g("me")();
    try {
      Object.keys((u2 && u2.ofs) || {}).filter(function (k) { return before.indexOf(k) < 0; }).forEach(function (k) {
        var p = k.split("|"), cand = g("U")()[p[0]], l = g("jobBy")(p[1]);
        if (!cand || !l) return;
        var ms = msgs(), c = ensureConv(ms, l, cand);
        post(c, u2.email, "Oferta de empleo: «" + l.t + "»", { t: "ofe", rid: uid(), lid: l.id, title: l.t, co: l.w, pay: l.p || "", loc: l.l || "", msg: txt });
        save(ms); X.refresh();
      });
    } catch (e) { console.warn("BECX oferta", e); }
    return r;
  });
  wrap("invAct", function (o, a) {
    var u = g("me")(), inv = u && (u.invs || {})[a[0]];
    var r = o.apply(this, a);
    try {
      var l = g("jobBy")(a[0]);
      if (inv && l) {
        var ms = msgs(), c = ensureConv(ms, l, u), est = a[1] ? "Aceptada" : "Rechazada";
        post(c, u.email, (a[1] ? "Aceptó" : "Rechazó") + " tu oferta para «" + l.t + "»", { t: "ofr", lid: a[0], estado: est, title: l.t });
        save(ms); X.refresh();
      }
    } catch (e) { console.warn("BECX ofr", e); }
    return r;
  });

  /* ───────── eliminar: de todos lados, de inmediato ───────── */
  function notifyDeleted(id, l) {
    var ms = msgs(), us = g("U")(), ch = false;
    ms.filter(function (c) { return String(c.lid) === id; }).forEach(function (c) {
      var p = us[c.a] || {}, had = ["apps", "sv", "pe"].some(function (k) { return p[k] && p[k][id]; });
      var title = (l && l.t) || c.t;
      if (!c.msgs.length) { ms.splice(ms.indexOf(c), 1); ch = true; return; }
      post(c, c.b || "sistema", "La publicación «" + title + "» fue eliminada" + (had ? ". Tu solicitud asociada quedó cancelada." : "."), { t: "del", title: title, lid: id, had: had ? 1 : 0 });
      c.gone = 1; ch = true;
    });
    if (ch) save(ms);
  }
  function remoteDel(id) {
    var b = window.BECSB;
    if (!b || !b.ok || !b.c || !b.uid) return;
    try {
      b.c.from("listings").delete().eq("id", id).then(function (r) {
        if (r && !r.error) { var d = dead(); if (d[id]) { d[id].ok = 1; saveDead(d); } }
      }, function () {});
    } catch (e) {}
  }
  function purge(id, o) {
    o = o || {}; id = String(id);
    var raw = J("bec_l", []).filter(function (x) { return String(x.id) === id; })[0];
    if (!raw) { try { raw = g("jobBy")(id); } catch (e) {} }
    if (!o.remote) { try { notifyDeleted(id, raw); } catch (e) { console.warn("BECX notify", e); } }
    var d = dead();
    if (!d[id]) d[id] = { t: Date.now(), o: (raw && raw.own) || "" };
    saveDead(d);
    sweepL();
    stripUsers(id);
    if (!o.remote) remoteDel(id);
    X.refresh();
  }
  X.purge = purge;
  ["del", "pDel", "jobDel", "pubDel"].forEach(function (n) {
    wrap(n, function (o, a) { try { purge(a[0]); } catch (e) { console.warn("BECX purge", e); } return o.apply(this, a); });
  });
  wrap("doDel", function (o, a) {
    var u = g("me")(), em = u && u.email, p = o.apply(this, a);
    Promise.resolve(p).then(function () {
      if (!em || g("U")()[em]) return;
      J("bec_l", []).filter(function (x) { return lc(x.own) === lc(em); }).forEach(function (x) { purge(x.id); });
    }, function () {});
    return p;
  });
  /* reintenta borrar en el servidor lo que quedó pendiente y limpia bec_l */
  function sweepRemote() {
    var u = g("me")(), d = dead();
    sweepL();
    if (!u) return;
    Object.keys(d).forEach(function (id) { if (!d[id].ok && lc(d[id].o) === lc(u.email)) remoteDel(id); });
  }

  /* ───────── refresco de pantallas ───────── */
  X.refresh = function () {
    try { g("drawL")(); } catch (e) {}
    try { g("mbadge")(); } catch (e) {}
    try {
      var cv = document.getElementById("cv");
      if (location.hash === "#/mensajes" && cv && cv.hidden) { var mv = document.getElementById("mv"); mv && mv.removeAttribute("data-u"); g("drawInbox")(); }
      if (g("CUR") && cv && !cv.hidden) g("drawMsgs")();
    } catch (e) {}
  };
  window.addEventListener("storage", function (ev) {
    if (ev.key === "bec_l" || ev.key === DK) { sweepL(); X.refresh(); }
  });

  /* ───────── dibujo del chat con tarjetas ───────── */
  function row(k, v) { return v ? "<div><dt>" + g("esc")(k) + "</dt><dd>" + g("esc")(v) + "</dd></div>" : ""; }
  function domTxt(d) { d = d || {}; return [d.calle, d.sec, d.prov].filter(Boolean).join(", "); }
  function chip(estado, extra) { return '<span class="xst' + (FINAL[estado] ? " fin" : "") + (extra || "") + '">' + g("esc")(estado) + "</span>"; }
  function opts(list, cur) { return list.map(function (e) { return "<option" + (e === cur ? " selected" : "") + ">" + g("esc")(e) + "</option>"; }).join(""); }
  function hm(ts) { return new Date(ts).toLocaleTimeString("es-DO", { hour: "numeric", minute: "2-digit" }); }

  function cardHTML(m, c, u) {
    var k = m.card, e = g("esc"), mine = lc(m.f) === lc(u.email), owner = lc(c.b) === lc(u.email), gone = !!dead()[c.lid] || !g("jobBy")(c.lid);
    var t = k.t, head = "", body = "", act = "", time = '<span class="mt">' + hm(m.ts) + "</span>";
    if (t === "app" || t === "sv" || t === "pe") {
      var est = liveEstado(c, k), label = t === "app" ? "Postulación" : t === "sv" ? "Cita" : "Pedido";
      var reveal = REVEAL[est] || !owner, who = t === "app" && !reveal ? g("fn1")(k.who) : k.who;
      head = '<span class="xb xb-' + t + '">' + label + "</span>" + chip(est);
      if (t === "app") body = row("Postulante", who) + row("Vacante", k.title) + row("Currículum", k.cv) + row("Enviada", k.fecha) + (k.carta ? '<div class="xw"><dt>Carta de presentación</dt><dd>' + e(k.carta) + "</dd></div>" : "");
      if (t === "sv") body = row("Cliente", k.who) + row("Servicio", k.title) + row("Fecha", k.fecha) + row("Horario", k.hora) + row("Lugar", domTxt(k.dom)) + row("Contacto", k.dom && k.dom.tel ? (k.dom.n || "") + " · " + k.dom.tel : "") + row("Pago", k.pago) + (k.desc ? '<div class="xw"><dt>Detalle</dt><dd>' + e(k.desc) + "</dd></div>" : "");
      if (t === "pe") body = row("Cliente", k.who) + row("Producto", k.title) + row("Cantidad", String(k.q)) + row("Total estimado", money(k.total)) + row("Entrega", k.ent) + row("Dirección", domTxt(k.dom)) + row("Contacto", k.dom && k.dom.tel ? (k.dom.n || "") + " · " + k.dom.tel : "") + row("Pago", k.pago) + (k.nota ? '<div class="xw"><dt>Notas</dt><dd>' + e(k.nota) + "</dd></div>" : "");
      if (gone) act = '<span class="xgone">Publicación eliminada</span>';
      else if (owner) {
        act = '<label class="xl">Cambiar estado<select class="in" data-c="' + e(c.id) + '" data-r="' + e(k.rid) + '" onchange="BECX.est(this)">' + opts(t === "app" ? g("ESTS") : g("PEDS"), est) + "</select></label>";
        if (t === "app" && (g("U")()[c.a] || {}).apps && (g("U")()[c.a].apps[c.lid])) act += '<button type="button" class="btn o xbtn" onclick="BECX.cv(\'' + e(c.id) + "')\">Ver currículum</button>";
      } else if (!FINAL[est]) {
        act = '<button type="button" class="btn o xbtn" onclick="BECX.cancel(\'' + e(c.id) + "','" + e(k.rid) + "')\">" + (t === "app" ? "Retirar postulación" : t === "pe" ? "Cancelar pedido" : "Cancelar cita") + "</button>";
      }
    } else if (t === "ofe") {
      var oe = liveOffer(c, k);
      head = '<span class="xb xb-ofe">Oferta de puesto</span>' + chip(oe);
      body = row("Empresa", k.co) + row("Vacante", k.title) + row("Pago", k.pay) + row("Ubicación", k.loc) + (k.msg ? '<div class="xw"><dt>Mensaje de la empresa</dt><dd>' + e(k.msg) + "</dd></div>" : "");
      if (gone) act = '<span class="xgone">Vacante eliminada</span>';
      else if (!owner && oe === "Pendiente") act = '<button type="button" class="btn xbtn" onclick="BECX.inv(\'' + e(k.lid) + "',1)\">Postularme</button><button type=\"button\" class=\"btn o xbtn\" onclick=\"BECX.inv('" + e(k.lid) + "',0)\">Rechazar</button>";
    } else if (t === "est" || t === "ofr" || t === "del") {
      var tx = m.x, ic = t === "del" ? "xd-del" : "";
      return '<div class="xn ' + ic + '"><span>' + e(tx) + "</span><i>" + hm(m.ts) + "</i></div>";
    } else return "";
    return '<div class="xc' + (mine ? " mine" : "") + '"><div class="xh">' + head + "</div><b class=\"xt\">" + e(k.title) + '</b><dl class="xd">' + body + "</dl>" + (act ? '<div class="xa">' + act + "</div>" : "") + time + "</div>";
  }

  window.drawMsgs = function () {
    var u = g("me")(), a = msgs().filter(function (r) { return r.id === g("CUR"); })[0], t = document.getElementById("cbx");
    if (!u || !a || !t) return;
    var day = "", h = "";
    a.msgs.forEach(function (r, i) {
      var d = g("fD")(r.ts);
      if (d !== day) { h += '<div class="dsep">' + g("esc")(d) + "</div>"; day = d; }
      if (r.card) { h += cardHTML(r, a, u); return; }
      h += '<div class="mb' + (r.f === u.email ? " me" : "") + '">' + g("esc")(r.x) + '<span class="mt">' + hm(r.ts) + (r.f === u.email ? " " + g("tick")(a, u, i) : "") + "</span></div>";
    });
    t.innerHTML = h || '<p class="em" style="padding:24px 0">Escribe tu primer mensaje.</p>';
    t.scrollTop = t.scrollHeight;
  };

  /* acciones de las tarjetas */
  function convOf(id) { return msgs().filter(function (x) { return x.id === id; })[0]; }
  X.est = function (sel) {
    var c = convOf(sel.dataset.c), u = g("me")();
    if (!c || !u || lc(c.b) !== lc(u.email)) return;
    var card = null; cardsOf(c).forEach(function (m) { if (m.card.rid === sel.dataset.r && m.card.t !== "est") card = m.card; });
    if (!card) return;
    FORCE_RID = card.rid;
    try { g("setEst")(card.t === "app" ? "apps" : card.t, c.a, c.lid, sel.value); } finally { FORCE_RID = null; }
    g("soon2")("Estado: " + sel.value);
  };
  X.cancel = function (cid, rid) {
    var c = convOf(cid), u = g("me")();
    if (!c || !u) return;
    var card = null; cardsOf(c).forEach(function (m) { if (m.card.rid === rid && m.card.t !== "est") card = m.card; });
    if (!card) return;
    if (!confirm(card.t === "app" ? "¿Retirar tu postulación?" : "¿Cancelar esta solicitud?")) return;
    if (card.t === "app") g("retire")(c.lid); else g("cancelO")(card.t, c.lid);
    X.refresh();
  };
  X.cv = function (cid) { var c = convOf(cid); if (c) { try { g("closeChat")(); } catch (e) {} g("verCV")(c.a, c.lid); } };
  X.inv = function (lid, yes) { try { g("closeChat")(); } catch (e) {} g("invAct")(lid, yes); };

  /* ───────── estilos ───────── */
  var css = document.createElement("style");
  css.id = "becx-css";
  css.textContent =
    "html[data-theme] body .cv .xc{align-self:stretch;max-width:100%;margin:6px 0;padding:14px 16px 10px;border-radius:18px;background:var(--surf2,#f5f7fb)!important;color:var(--ink,#0e141e)!important;border:1px solid var(--line,#dbe2ef)!important;box-shadow:none!important;animation:mIn .22s var(--ease,ease) both}" +
    "html[data-theme] body .cv .xc.mine{border-left:3px solid var(--ac,#3c4a62)!important}" +
    ".xc .xh{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px}" +
    ".xc .xb{font-size:12px;font-weight:800;letter-spacing:.04em;text-transform:uppercase;color:var(--ac,#3c4a62)}" +
    ".xc .xst{font-size:12px;font-weight:700;padding:3px 10px;border-radius:99px;border:1px solid var(--line,#dbe2ef);background:var(--bg,#f0f3f8);color:var(--ink,#0e141e)}" +
    ".xc .xst.fin{color:var(--mut,#4e6080)}" +
    ".xc .xt{display:block;font-size:17px;line-height:1.25;margin-bottom:8px}" +
    ".xc .xd{margin:0;display:grid;gap:6px}" +
    ".xc .xd>div{display:flex;gap:10px;justify-content:space-between;font-size:14px}" +
    ".xc .xd dt{color:var(--mut,#4e6080);font-weight:600;flex:0 0 auto}" +
    ".xc .xd dd{margin:0;text-align:right;font-weight:600;overflow-wrap:anywhere}" +
    ".xc .xd>.xw{display:block}.xc .xd>.xw dd{text-align:left;font-weight:500;margin-top:2px;white-space:pre-wrap}" +
    ".xc .xa{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px;align-items:flex-end}" +
    ".xc .xl{display:flex;flex-direction:column;gap:4px;font-size:12px;font-weight:700;color:var(--mut,#4e6080);flex:1 1 180px}" +
    ".xc .xl select{width:100%}" +
    ".xc .xbtn{min-height:42px;padding:0 16px;flex:1 1 140px}" +
    ".xc .xgone{font-size:13px;font-weight:700;color:var(--mut,#4e6080)}" +
    ".xc .mt{display:block;text-align:right;margin-top:8px;font-size:12px;color:var(--mut,#4e6080)}" +
    ".cv .xn{align-self:center;max-width:92%;margin:6px 0;padding:6px 14px;border-radius:99px;font-size:13px;font-weight:600;text-align:center;background:var(--bg,#f0f3f8);color:var(--mut,#4e6080);border:1px solid var(--line,#dbe2ef)}" +
    ".cv .xn i{font-style:normal;margin-left:8px;opacity:.8}" +
    "@media(prefers-reduced-motion:reduce){.xc{animation:none!important}}";
  document.head.appendChild(css);

  /* ───────── nube: mensajes entre dispositivos (solo si existen las tablas) ───────── */
  var CL = { ok: null, uid: null, ch: [], at: 0, busy: false };
  function sb() { var b = window.BECSB; return b && b.ok && b.c && b.uid && b.email ? b : null; }
  function myR(c, em) { var r = c.r || {}, k = Object.keys(r).filter(function (x) { return lc(x) === em; })[0]; return k ? r[k] : 0; }
  function cs() { return J("bec_cloud_m", { pull: 0, sent: {}, rd: {} }); }
  function cps(s) { W("bec_cloud_m", s); }
  function probe(b) {
    if (CL.ok === true) return Promise.resolve(true);
    if (CL.ok === false && Date.now() - CL.at < 3e5) return Promise.resolve(false);
    return b.c.from("bec_conversaciones").select("id").limit(1).then(function (r) { CL.ok = !(r && r.error); CL.at = Date.now(); return CL.ok; }, function () { CL.ok = false; CL.at = Date.now(); return false; });
  }
  function cpush() {
    var b = sb(); if (!b || CL.busy) return;
    var em = lc(b.email);
    CL.busy = true;
    probe(b).then(function (ok) {
      if (!ok) return;
      var st = cs(), jobs = [];
      msgs().forEach(function (c) {
        if (lc(c.a) !== em && lc(c.b) !== em) return;
        var mine = c.msgs.filter(function (m) { return lc(m.f) === em && m.ts > (st.sent[c.id] || 0); });
        var rd = myR(c, em);
        if (!mine.length && st.rd[c.id] === rd && st.sent[c.id] != null) return;
        jobs.push(b.c.from("bec_conversaciones").upsert({ id: c.id, a: lc(c.a), b: lc(c.b), lid: String(c.lid || ""), k: c.k || "", titulo: c.t || "", an: c.an || "", bn: c.bn || "" }, { onConflict: "id", ignoreDuplicates: true }).then(function (r) {
          if (r && r.error) throw r.error;
          if (st.sent[c.id] == null) st.sent[c.id] = 0;
          var tasks = [];
          if (mine.length) tasks.push(b.c.from("bec_mensajes").upsert(mine.map(function (m) { return { conv: c.id, f: lc(m.f), x: m.x, ts: m.ts, card: m.card || null }; }), { onConflict: "conv,f,ts,x", ignoreDuplicates: true }).then(function (r2) { if (r2 && r2.error) throw r2.error; st.sent[c.id] = mine[mine.length - 1].ts; }));
          if (st.rd[c.id] !== rd) tasks.push(b.c.rpc("bec_marcar_leido", { p_conv: c.id, p_n: rd }).then(function (r3) { if (!(r3 && r3.error)) st.rd[c.id] = rd; }));
          return Promise.all(tasks);
        }));
      });
      return Promise.all(jobs).then(function () { cps(st); });
    }).catch(function (e) { console.warn("BECX push", e && e.message || e); }).then(function () { CL.busy = false; });
  }
  function applyIncoming(c, m, em) {
    var k = m.card; if (!k || lc(m.f) === em) return;
    var us = g("U")(), mu = us[em] || us[Object.keys(us).filter(function (x) { return lc(x) === em; })[0]];
    if (!mu) return;
    if (k.t === "est" && !k.byReq && lc(c.a) === em) {
      var kind = k.kind === "app" ? "apps" : k.kind;
      if (mu[kind] && mu[kind][k.lid]) { mu[kind][k.lid].estado = k.estado; g("SU")(us); }
    } else if (k.t === "del") { stripUsers(String(k.lid)); }
    else if (k.t === "ofr" && lc(c.b) === em && mu.ofs) {
      Object.keys(mu.ofs).forEach(function (kk) { if (kk.split("|")[1] === String(k.lid) && lc(kk.split("|")[0]) === lc(c.a)) { mu.ofs[kk].estado = k.estado; g("SU")(us); } });
    }
  }
  function cpull() {
    var b = sb(); if (!b) return;
    var em = lc(b.email);
    probe(b).then(function (ok) {
      if (!ok) return;
      var st = cs();
      return Promise.all([
        b.c.from("bec_conversaciones").select("id,a,b,lid,k,titulo,an,bn,ra,rb").limit(500),
        b.c.from("bec_mensajes").select("conv,f,x,ts,card").gt("ts", Math.max(0, st.pull - 120000)).order("ts", { ascending: true }).limit(1000)
      ]).then(function (res) {
        if (res[0].error || res[1].error) throw (res[0].error || res[1].error);
        var ms = msgs(), ch = false, byId = {};
        ms.forEach(function (c) { byId[c.id] = c; });
        res[0].data.forEach(function (r) {
          var c = byId[r.id];
          if (!c) { c = { id: r.id, lid: r.lid, t: r.titulo, a: r.a, an: r.an, b: r.b, bn: r.bn, k: r.k, msgs: [], r: {} }; ms.push(c); byId[r.id] = c; ch = true; }
          c.r = c.r || {};
          if ((r.ra || 0) > (c.r[c.a] || 0) && lc(c.a) !== em) { c.r[c.a] = r.ra; ch = true; }
          if ((r.rb || 0) > (c.r[c.b] || 0) && lc(c.b) !== em) { c.r[c.b] = r.rb; ch = true; }
        });
        var maxTs = st.pull;
        res[1].data.forEach(function (m) {
          var c = byId[m.conv]; if (!c) return;
          if (m.ts > maxTs) maxTs = m.ts;
          if (c.msgs.some(function (x) { return x.ts === m.ts && lc(x.f) === lc(m.f) && x.x === m.x; })) return;
          var n = { f: m.f, x: m.x, ts: m.ts, sys: 1 }; if (m.card) n.card = m.card;
          c.msgs.push(n); ch = true;
          try { applyIncoming(c, n, em); } catch (e) {}
        });
        ms.forEach(function (c) { c.msgs.sort(function (a, z) { return a.ts - z.ts; }); });
        st.pull = maxTs; cps(st);
        if (ch) { try { localStorage.setItem("bec_m", JSON.stringify(ms)); } catch (e) {} X.refresh(); }
      });
    }).catch(function (e) { console.warn("BECX pull", e && e.message || e); });
  }
  function cstart() {
    var b = sb();
    if (!b) { if (CL.uid) { CL.ch.forEach(function (c) { try { window.BECSB.c.removeChannel(c); } catch (e) {} }); CL.ch = []; CL.uid = null; } return; }
    if (CL.uid === b.uid) return;
    CL.uid = b.uid; CL.ch = [];
    probe(b).then(function (ok) {
      if (!ok) { CL.uid = null; return; }
      cpull(); cpush();
      try {
        CL.ch.push(b.c.channel("becx-msg-" + b.uid).on("postgres_changes", { event: "INSERT", schema: "public", table: "bec_mensajes" }, function () { cpull(); }).subscribe());
      } catch (e) {}
    });
    try {
      CL.ch.push(b.c.channel("becx-listings-" + b.uid).on("postgres_changes", { event: "DELETE", schema: "public", table: "listings" }, function (p) {
        var id = p && p.old && p.old.id; if (id) purge(id, { remote: 1 });
      }).subscribe());
    } catch (e) {}
  }
  wrap("SMS", function (o, a) { var r = o.apply(this, a); try { clearTimeout(X._p); X._p = setTimeout(cpush, 1200); } catch (e) {} return r; });
  X.sync = function () { cpull(); cpush(); sweepRemote(); };
  setInterval(function () { if (document.hidden) return; cstart(); if (sb()) { cpull(); } sweepRemote(); }, 15000);
  document.addEventListener("visibilitychange", function () { if (!document.hidden) { cstart(); X.sync(); } });
  setTimeout(function () { cstart(); sweepRemote(); }, 1500);
  setTimeout(sweepRemote, 300);
  X.state = function () { return { cloud: CL.ok, dead: dead() }; };
})();
;

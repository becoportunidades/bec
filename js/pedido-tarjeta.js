/* ===== Tarjeta de pedido =====
   Cuando alguien hace un pedido, al vendedor le llega una notificación normal en la campana.
   Al tocarla se abre esta tarjeta: foto del producto, precio, datos de quien compra, y los botones
   Aceptar pedido / Rechazar pedido. Usa las mismas conversaciones y estados que ya existen
   (Pendiente → Confirmado / Rechazado), así que el comprador recibe el aviso de la respuesta. */
(function () {
  "use strict";
  var d = document;
  function E(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function lc(s) { return String(s || "").toLowerCase(); }
  function yo() { try { return me(); } catch (e) { return null; } }
  function conv(id) { try { return MS().filter(function (x) { return x.id === id; })[0] || null; } catch (e) { return null; } }
  function buscar(c, rid) {
    var r = null;
    c.msgs.forEach(function (m) { if (m.card && m.card.t === "pe" && m.card.rid === rid) r = m; });
    return r;
  }
  function estado(c, rid) {
    var e = "Pendiente";
    c.msgs.forEach(function (m) { if (m.card && m.card.t === "est" && m.card.rid === rid) e = m.card.estado; });
    return e;
  }
  function dir(dm) { dm = dm || {}; return [dm.calle, dm.sec, dm.prov].filter(Boolean).join(", "); }
  function tel10(dm) { var t = String((dm || {}).tel || "").replace(/\D/g, ""); return t.length === 10 ? t : ""; }
  function telFmt(t) { return t ? t.slice(0, 3) + "-" + t.slice(3, 6) + "-" + t.slice(6) : ""; }
  function fecha(ts) {
    try { return new Date(ts).toLocaleString("es-DO", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" }); } catch (e) { return ""; }
  }
  var ROT = { Pendiente: "Pendiente", Confirmado: "Aceptado", "En proceso": "En proceso", Completado: "Completado", Rechazado: "Rechazado", Cancelado: "Cancelado" };

  function fila(k, v) { return v ? '<div class="pt-r"><dt>' + E(k) + "</dt><dd>" + E(v) + "</dd></div>" : ""; }

  function tarjeta(c, m, u) {
    var k = m.card, est = estado(c, k.rid), dueno = lc(c.b) === lc(u.email), dm = k.dom || {}, t = tel10(dm);
    var l = null, img = "";
    try { l = jobBy(c.lid); img = l ? (imgOf(l) || "") : ""; } catch (e) {}
    var ent = k.ent || "", dom = ent === "Retiro con el vendedor" ? "" : dir(dm);
    var h = '<div class="pt-card" data-c="' + E(c.id) + '" data-r="' + E(k.rid) + '">';
    h += img ? '<img class="pt-img" alt="" src="' + E(img) + '">' : '<div class="pt-img pt-none" aria-hidden="true"></div>';
    h += '<div class="pt-in"><div class="pt-top"><span class="pt-lbl">Pedido</span><span class="pt-st pt-' + E(est.replace(/\s/g, "").toLowerCase()) + '">' + E(ROT[est] || est) + "</span></div>";
    h += '<h4 class="pt-t">' + E(k.title) + "</h4>";
    h += '<div class="pt-pr"><span>' + E(k.price || "Precio a convenir") + " × " + E(k.q) + '</span><b>' + E(k.total || "A convenir") + "</b></div>";
    h += '<p class="pt-sub">Total estimado, sin envío · ' + E(fecha(m.ts)) + "</p>";
    h += '<h5 class="pt-h">Datos de quien compra</h5><dl class="pt-d">' +
      fila("Cliente", k.who) + fila("Ubicación", k.loc) + fila("Recibe", dm.n) + fila("Teléfono", telFmt(t)) + "</dl>";
    h += '<h5 class="pt-h">Entrega y pago</h5><dl class="pt-d">' +
      fila("Entrega", ent) + fila("Dirección", dom) + fila("Referencia", ent === "Retiro con el vendedor" ? "" : dm.ref) + fila("Pago", k.pago) + fila("Notas", k.nota) + "</dl>";
    if (dueno && est === "Pendiente") {
      h += '<div class="pt-a"><button type="button" class="pt-b" onclick="becPedidoAcc(\'' + E(c.id) + "','" + E(k.rid) + "','Confirmado')\">Aceptar pedido</button>" +
        '<button type="button" class="pt-b pt-o" onclick="becPedidoAcc(\'' + E(c.id) + "','" + E(k.rid) + "','Rechazado')\">Rechazar pedido</button></div>";
    } else if (dueno && (est === "Confirmado" || est === "En proceso")) {
      var sig = ["Confirmado", "En proceso", "Completado", "Cancelado"];
      h += '<label class="pt-l">Estado del pedido<select class="in" onchange="becPedidoAcc(\'' + E(c.id) + "','" + E(k.rid) + "',this.value)\">" +
        sig.map(function (x) { return "<option value=\"" + x + '"' + (x === est ? " selected" : "") + ">" + E(ROT[x]) + "</option>"; }).join("") + "</select></label>";
    } else if (est === "Rechazado" || est === "Cancelado") {
      h += '<p class="pt-sub" style="margin-top:12px">Este pedido ya está cerrado.</p>';
    }
    h += '<div class="pt-a">';
    if (dueno && t) {
      var nom = (typeof fn1 === "function" ? fn1(k.who) : String(k.who || "").split(" ")[0]);
      var msg = "Hola " + nom + ", soy " + (u.nombre || "el vendedor") + ". Recibí tu pedido de " + k.q + " × «" + k.title + "» en BEC. ¿Coordinamos la entrega y el pago?";
      h += '<a class="pt-b pt-wa" target="_blank" rel="noopener" href="https://wa.me/1' + t + "?text=" + encodeURIComponent(msg) + '">Contactar por WhatsApp</a>';
    }
    h += '<button type="button" class="pt-b pt-o" onclick="cl();setTimeout(function(){chat(\'' + E(c.id) + "')},120)\">Abrir conversación</button></div>";
    return h + "</div></div>";
  }

  window.becPedidoCard = function (cid, rid) {
    var u = yo(), c = conv(cid), m = c && buscar(c, rid);
    if (!u) return openAuth("login");
    if (!c || !m) { try { return chat(cid); } catch (e) { return; } }
    open_("<h3>Pedido</h3>" + tarjeta(c, m, u));
  };

  window.becPedidoAcc = function (cid, rid, nuevo) {
    var u = yo(), c = conv(cid); if (!u || !c) return;
    if (lc(c.b) !== lc(u.email)) return;
    if (nuevo === "Rechazado" && !confirm("¿Rechazar este pedido? Se le avisará al comprador.")) { return; }
    if (nuevo === "Cancelado" && !confirm("¿Cancelar este pedido? Se le avisará al comprador.")) { return; }
    if (estado(c, rid) === nuevo) return;
    try { window.BECX.est({ dataset: { c: cid, r: rid }, value: nuevo }); } catch (e) { console.warn("BEC pedido", e); return; }
    var c2 = conv(cid), m = c2 && buscar(c2, rid), z = d.querySelector("#sht .pt-card");
    if (z && m) z.outerHTML = tarjeta(c2, m, u);
    try { soon2(nuevo === "Confirmado" ? "Pedido aceptado. Se le avisó al comprador." : nuevo === "Rechazado" ? "Pedido rechazado. Se le avisó al comprador." : "Estado: " + (ROT[nuevo] || nuevo)); } catch (e) {}
  };

  var st = d.createElement("style");
  st.textContent =
    "html body #sht .pt-card{background:var(--rf-box,#fff);border:1px solid var(--rf-line,#e3e3e6);border-radius:24px;overflow:hidden;color:var(--rf-ink,#111)}" +
    "html body #sht .pt-img{display:block;width:100%;aspect-ratio:16/10;object-fit:cover;background:var(--rf-ph,#e3e8f0)}" +
    "html body #sht .pt-in{padding:16px 18px 18px;display:flex;flex-direction:column;gap:6px}" +
    "html body #sht .pt-top{display:flex;justify-content:space-between;align-items:center;gap:8px}" +
    "html body #sht .pt-lbl{font-size:12px;font-weight:800;letter-spacing:.06em;text-transform:uppercase;color:var(--rf-mu,#6b6f76)}" +
    "html body #sht .pt-st{font-size:12.5px;font-weight:700;border-radius:999px;padding:5px 12px;background:var(--rf-chip2,#e7e9ed)}" +
    "html body #sht .pt-confirmado,html body #sht .pt-completado{background:#d9f2e3;color:#14663a}" +
    "html body #sht .pt-rechazado,html body #sht .pt-cancelado{background:#fde2e2;color:#a31d1d}" +
    "html body #sht .pt-pendiente{background:#fff1cf;color:#7a5200}" +
    "html body #sht .pt-t{margin:4px 0 0;font-size:20px;line-height:1.25}" +
    "html body #sht .pt-pr{display:flex;justify-content:space-between;align-items:baseline;gap:12px;font-size:15px}" +
    "html body #sht .pt-pr b{font-size:22px}" +
    "html body #sht .pt-sub{margin:0;font-size:12.5px;color:var(--rf-mu,#6b6f76)}" +
    "html body #sht .pt-h{margin:14px 0 2px;font-size:13px;font-weight:800;color:var(--rf-mu,#6b6f76);text-transform:uppercase;letter-spacing:.05em}" +
    "html body #sht .pt-d{margin:0;display:flex;flex-direction:column}" +
    "html body #sht .pt-r{display:grid;grid-template-columns:104px 1fr;gap:10px;padding:9px 0;border-top:1px solid var(--rf-line,#e3e3e6);font-size:14.5px}" +
    "html body #sht .pt-r:first-child{border-top:0}" +
    "html body #sht .pt-r dt{color:var(--rf-mu,#6b6f76)}" +
    "html body #sht .pt-r dd{margin:0;font-weight:600;overflow-wrap:anywhere}" +
    "html body #sht .pt-a{display:flex;flex-direction:column;gap:10px;margin-top:14px}" +
    "html body #sht .pt-b{display:flex;align-items:center;justify-content:center;height:52px;border:0;border-radius:999px;background:var(--rf-btn,#111);color:var(--rf-btnt,#fff);font:inherit;font-size:16px;font-weight:700;text-decoration:none;cursor:pointer}" +
    "html body #sht .pt-b.pt-o{background:transparent;color:inherit;border:1.5px solid var(--rf-line,#cfd2d8)}" +
    "html body #sht .pt-b.pt-wa{background:#1f8f4e;color:#fff}" +
    "html body #sht .pt-l{display:flex;flex-direction:column;gap:6px;margin-top:14px;font-size:13px;font-weight:700}" +
    "html body #sht .pt-card button:focus-visible,html body #sht .pt-card a:focus-visible{outline:3px solid #3b82f6;outline-offset:2px}";
  d.head.appendChild(st);
})();

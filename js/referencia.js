/* ===== BEC · Diseño de referencia =====
   Aplica el diseño de las capturas a:
   - Tarjetas de Inicio, Tienda y Servicios (etiqueta de tipo, corazón, foto, precio, calificación)
   - Filas de Empleos y de Candidatos
   - Pantallas de información: producto, servicio, empleo y candidato
   - Carrusel «Lo más reciente»
   No cambia datos ni funciones: los botones siguen llamando a las mismas acciones
   (act, fav, share, msgTo, ofrecer, verCandCV…). Si algo no se puede dibujar,
   se deja la pantalla de siempre. */
(function () {
  "use strict";
  if (window.__becRef) return; window.__becRef = 1;
  var d = document;

  /* ---------- utilidades ---------- */
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function qid(id) { return esc(String(id).replace(/\\/g, "\\\\").replace(/'/g, "\\'")); }
  function num(p) { return /^\d+$/.test(p) ? Number(p).toLocaleString("en-US") : p; }
  function money(p) {
    p = String(p == null ? "" : p).trim();
    if (!p) return "";
    var m = /^(?:rd\s*\$?|\$)\s*(\d.*)$/i.exec(p);
    if (m) return "RD$ " + num(m[1].trim());
    if (/^\d/.test(p)) return "RD$ " + num(p);
    return p;
  }
  var PAL = ["#1f4e79", "#1f5e45", "#7a3e1d", "#3d4a5c", "#5b3a4f", "#2f5b57", "#4a3f7a", "#6b4423"];
  function color(s) { var h = 0; s = String(s || ""); for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return PAL[h % PAL.length]; }
  function iniciales(n) { try { return ini2(n); } catch (e) { return String(n || "?").trim().slice(0, 2).toUpperCase(); } }
  function conCal() { return window.BEC_CALIFICACIONES === true; }
  var STAR = '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.2 6.5 20.2l1-6.2L3 9.6l6.2-.9z"/></svg>';
  function corazon(on) { return '<svg class="i" aria-hidden="true"><use href="#' + (on ? "bkmf" : "bkm") + '"/></svg>'; }
  function enLista() { var v = d.getElementById("vw"); return !!(v && !v.hidden && d.getElementById("vl")); }
  function publicado(a) {
    var t = "";
    try { t = agoH(a); } catch (e) { return ""; }
    if (/ahora/i.test(t)) return "Publicado ahora";
    var m = /Hace (\d+) (min|h|d)/.exec(t);
    if (!m) return "Publicado " + t.toLowerCase();
    var n = +m[1];
    if (m[2] !== "d") return "Publicado hoy";
    return "Publicado hace " + n + (n === 1 ? " día" : " días");
  }
  function salario(p) {
    var t = money(p) || (typeof PF !== "undefined" ? PF.j : "Salario a convenir");
    var m = /^(RD\$\s*[\d.,]+)\s*(.*)$/.exec(t);
    return m ? "<b>" + esc(m[1]) + "</b>" + (m[2] ? " <small>" + esc(m[2]) + "</small>" : "") : "<b>" + esc(t) + "</b>";
  }

  /* ---------- Calificar ---------- */
  window.becCalificar = function (id) {
    var m = null;
    try { m = me(); } catch (e) {}
    if (!m) return openAuth("login");
    var k = m.sv && m.sv[id] ? "sv" : (m.pe && m.pe[id] ? "pe" : ""), o = k ? m[k][id] : null;
    if (o && o.estado === "Completado") {
      if (o.op) return soon2("Ya enviaste tu opinión");
      return opinar(k, id);
    }
    soon2("Podrás calificar cuando completes la compra o el servicio.");
  };

  /* ---------- tarjetas ---------- */
  function starsRow(e) {
    var on = conCal() && e.r ? Math.round(e.r) : 0, h = "";
    for (var i = 0; i < 5; i++) h += STAR.replace('<svg class="i"', '<svg class="i' + (i < on ? " f" : "") + '"');
    var txt = conCal() ? (e.r ? e.r.toFixed(1).replace(".", ",") : "Nuevo") : "Sin calificar";
    return '<div class="rf-rt">' + h + "<span>" + txt + "</span></div>";
  }
  function heart(id, on) {
    return '<button type="button" class="rf-hb' + (on ? " on" : "") + '" aria-label="' + (on ? "Quitar de favoritos" : "Guardar en favoritos") + "\" onclick=\"fav('" + id + "',event)\">" + corazon(on) + "</button>";
  }

  function filaEmpleo(a, c) {
    var o = c.o, id = c.id;
    var chips = "<span>" + esc(a.l) + "</span><span>" + esc(a.c) + "</span>" +
      (a.disp && a.disp !== "Disponible" ? "<span>" + esc(a.disp) + "</span>" : "") +
      (a.promo ? '<span class="ok">Promocionado</span>' : "") +
      (c.mine ? '<span class="ok">TUYA</span>' : "");
    var btn;
    if (c.mine || c.act) btn = '<button type="button" class="rf-go o" onclick="event.stopPropagation();det(\'' + id + "')\">" + esc(c.act ? (o.dn || "Ver detalles") : "Ver detalles") + "</button>";
    else btn = '<button type="button" class="rf-go" onclick="event.stopPropagation();act(\'' + id + "')\">" + esc(o.bt || "Postularme") + "</button>";
    return '<article class="rf-card rf-job" role="button" tabindex="0" data-id="' + esc(a.id) + '" onclick="det(\'' + id + "')\" onkeydown=\"if(event.key=='Enter')det('" + id + "')\">" +
      '<div class="rf-jh"><span class="rf-av" style="background:' + color(a.w) + '" aria-hidden="true">' + esc(iniciales(a.w)) + "</span>" +
      '<div class="rf-id"><b>' + esc(a.t) + '</b><span class="rf-l2">' + esc(a.w) + (c.ver ? " ✓" : "") + "</span></div>" + heart(id, c.on) + "</div>" +
      '<div class="rf-chips">' + chips + "</div>" +
      '<div class="rf-jf"><div class="rf-sal"><div class="rf-p">' + salario(a.p) + "</div><small>" + esc(publicado(a)) + "</small></div>" + btn + "</div></article>";
  }

  function carro(k, id) {
    if (k !== "p") return "";
    return '<button type="button" class="rf-cart" aria-label="Añadir al carrito" onclick="event.stopPropagation();becCarrito(\'' + id + '\')">' +
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 4h2.2l2.1 10.2a1.5 1.5 0 0 0 1.5 1.2h8a1.5 1.5 0 0 0 1.5-1.1L20 8H6.2"/><circle cx="9.5" cy="19" r="1.3"/><circle cx="17" cy="19" r="1.3"/></svg></button>';
  }

  function tarjeta(a) {
    var k = a.k, o = META[k] || {}, e = DM[a.id] || {}, s = me(), id = qid(a.id);
    var c = {
      o: o, id: id, e: e,
      on: !!(s && (s.fav || {})[a.id]),
      act: !!(s && (s.acts || {})[a.id]),
      mine: !!(s && a.own && a.own == s.email),
      ver: !!(e.v || a.ver)
    };
    if (k === "j" && (enLista() || window.becFilaEmpleo)) return filaEmpleo(a, c);

    var tags = '<span class="rf-ty">' + esc(TYL(a)) + "</span>" +
      (a.promo ? '<span class="rf-sm">Promocionado</span>' : "") +
      (a.disp && a.disp !== "Disponible" ? '<span class="rf-sm">' + esc(a.disp) + "</span>" : "") +
      (c.act ? '<span class="rf-sm">' + esc(o.dn || "") + "</span>" : "") +
      (c.mine ? '<span class="rf-sm">TUYA</span>' : "");
    var im = "";
    try { im = imgOf(a); } catch (x) {}
    var foto = im ? '<img decoding="async" src="' + esc(im) + '" alt="" loading="lazy" draggable="false">'
      : (k === "j" ? '<span class="rf-ini" aria-hidden="true">' + esc(iniciales(a.w)) + "</span>" : '<svg class="i" aria-hidden="true"><use href="#' + (o.ic || "bag") + '"/></svg>');
    var precio = money(a.p) || (typeof PF !== "undefined" ? PF[k] : "");
    var desc = String(a.d || e.d || "").replace(/\s+/g, " ").trim() || (k !== "p" ? a.w + " · " + a.l : a.c);
    return '<article class="rf-card rf-pc" role="button" tabindex="0" data-id="' + esc(a.id) + '" onclick="det(\'' + id + "')\" onkeydown=\"if(event.key=='Enter')det('" + id + "')\">" +
      '<div class="rf-ph">' + foto + '<div class="rf-tl">' + tags + "</div>" + heart(id, c.on) +
      '<div class="rf-ov"><div class="rf-n">' + esc(a.t) + (c.ver ? '<span class="rf-vf" aria-label="Verificado">✓</span>' : "") + '</div>' +
      '<div class="rf-d">' + esc(desc) + "</div>" + (k !== "j" ? starsRow(c.e) : "") +
      '<div class="rf-p">' + esc(precio) + "</div></div>" + carro(k, id) + "</div></article>";
  }

  var pcardAnt = window.pcard;
  if (typeof pcardAnt === "function") {
    window.pcard = function (a) {
      try { return tarjeta(a); } catch (e) { console.warn("referencia:pcard", e); return pcardAnt.apply(this, arguments); }
    };
  }

  /* ---------- candidatos (lista) ---------- */
  function perfilDe(email) {
    try {
      var us = JSON.parse(localStorage.getItem("bec_u") || "{}"), u = us[email];
      return u ? getP(u) : null;
    } catch (e) { return null; }
  }
  function aniosExp(p) {
    if (!p) return "";
    if (p.sinExp) return "Sin experiencia";
    var ex = (p.exp || []).filter(function (r) { return r && r.cargo; });
    if (!ex.length) return "";
    var ya = new Date().getFullYear(), t = 0, ok = false;
    ex.forEach(function (r) {
      var a = /(\d{4})/.exec(r.desde || ""), b = r.actual ? ya : (/(\d{4})/.exec(r.hasta || "") || [0, 0])[1];
      if (a && +b) { t += Math.max(0, +b - +a[1]); ok = true; }
    });
    if (!ok) return ex.length + (ex.length === 1 ? " experiencia laboral" : " experiencias laborales");
    if (t < 1) return "Menos de 1 año de experiencia";
    return t + (t === 1 ? " año" : " años") + " de experiencia";
  }
  function filaCandidato(old) {
    var on = old.getAttribute("onclick") || "", m = /verCand\((\d+)\)/.exec(on);
    if (!m) return null;
    var n = m[1], ne = old.querySelector(".pcd-n"), demo = false, nombre = "";
    if (ne) { var cl = ne.cloneNode(true); [].forEach.call(cl.querySelectorAll(".mine"), function (x) { demo = true; x.remove(); }); nombre = cl.textContent.trim(); }
    var ss = old.querySelectorAll(".pcd-s"), puesto = ss[0] ? ss[0].textContent.trim() : "", ciudad = ss[1] ? ss[1].textContent.trim() : "";
    var dom = [].map.call(old.querySelectorAll(".cdc2 span"), function (x) { return x.textContent.trim(); }).filter(Boolean);
    var disp = "", otros = [];
    dom.forEach(function (t) { if (/^disponib/i.test(t)) disp = t; else otros.push(t); });
    var ht = old.querySelector(".pcd-ht"), email = ht ? ht.getAttribute("data-ce") || "" : "", fav = !!(ht && ht.classList.contains("on"));
    var im = old.querySelector(".pcd-i img"), src = im ? im.getAttribute("src") : "";
    var p = email ? perfilDe(email) : null;
    var hab = p && p.hab ? String(p.hab).split(/[,;\n]+/).map(function (x) { return x.trim(); }).filter(Boolean).slice(0, 3) : [];
    var chips = (hab.length ? hab : otros).map(function (t) { return "<span>" + esc(t) + "</span>"; }).join("");
    var exp = aniosExp(p);
    var cv = false;
    try { cv = !!(email && typeof CV === "function" && CV(email).length); } catch (e) {}
    var btn = cv ? '<button type="button" class="rf-go rf-wide" onclick="event.stopPropagation();verCandCV(' + n + ')">Ver currículum</button>'
      : '<button type="button" class="rf-go rf-wide" onclick="event.stopPropagation();verCand(' + n + ')">Ver perfil</button>';
    var a = d.createElement("div");
    a.innerHTML = '<article class="rf-card rf-cand" role="button" tabindex="0" onclick="verCand(' + n + ')" onkeydown="if(event.key==\'Enter\')verCand(' + n + ')">' +
      '<div class="rf-ch"><span class="rf-av" style="background:' + color(nombre) + '" aria-hidden="true">' + (src ? '<img src="' + esc(src) + '" alt="" loading="lazy">' : esc(iniciales(nombre))) + "</span>" +
      '<div class="rf-id"><b>' + esc(nombre) + (demo ? ' <span class="rf-sm">EJEMPLO</span>' : "") + "</b>" + (puesto ? '<span class="rf-l2">' + esc(puesto) + "</span>" : "") + (ciudad ? '<span class="rf-l3">' + esc(ciudad) + "</span>" : "") + "</div>" +
      '<button type="button" class="rf-hb pcd-ht' + (fav ? " on" : "") + '" data-ce="' + esc(email) + '" aria-label="' + (fav ? "Quitar de favoritos" : "Guardar en favoritos") + '" onclick="favCand(' + n + ',event)">' + corazon(fav) + "</button></div>" +
      (chips ? '<div class="rf-chips">' + chips + "</div>" : "") +
      '<div class="rf-meta">' + (disp ? '<span class="rf-okp">' + esc(/inmediata/i.test(disp) ? "Disponible ya" : disp) + "</span>" : "<span></span>") + (exp ? '<span class="rf-ex">' + esc(exp) + "</span>" : "") + "</div>" +
      btn + "</article>";
    return a.firstChild;
  }
  function pasadaCand() {
    var l = d.getElementById("cdl");
    if (!l) return;
    var xs = l.querySelectorAll(".pcd:not(.rf-cand)");
    for (var i = 0; i < xs.length; i++) {
      try { var nu = filaCandidato(xs[i]); if (nu) xs[i].replaceWith(nu); } catch (e) { console.warn("referencia:cand", e); }
    }
  }

  /* ---------- títulos de Inicio ---------- */
  function pasadaCarrusel() {
    var r = d.querySelector("#hom .rcn");
    var hs = d.querySelectorAll("#hom .rf-sec");
    for (var i = 0; i < hs.length; i++) if (!r || hs[i].nextElementSibling !== r) hs[i].remove();
    if (r && !(r.previousElementSibling && r.previousElementSibling.classList.contains("rf-sec"))) {
      var h = d.createElement("h2"); h.className = "rf-sec"; h.textContent = "Destacados";
      r.parentNode.insertBefore(h, r);
    }
    var t = d.querySelector("#hom .sec h2");
    if (t && t.textContent.trim() !== "Recientes") t.textContent = "Recientes";
  }

  /* ---------- pantallas de información ---------- */
  function caja(titulo, html, nodos) {
    var b = d.createElement("section");
    b.className = "rf-box";
    b.innerHTML = "<h4>" + esc(titulo) + "</h4>" + (html || "");
    (nodos || []).forEach(function (n) { b.appendChild(n); });
    return b;
  }
  function barraRF(sh, titulo, onHeart) {
    var pb = sh.querySelector(":scope > .pgbar");
    if (!pb) return;
    pb.classList.add("rf-bar");
    if (titulo != null) { var b = pb.querySelector("b"); if (b) b.textContent = titulo; }
    if (onHeart !== undefined && !pb.querySelector(".rf-bh")) {
      pb.insertAdjacentHTML("beforeend", '<button type="button" class="rf-bh' + (onHeart ? " on" : "") + '" aria-label="' + (onHeart ? "Quitar de favoritos" : "Guardar en favoritos") + '" onclick="becRefHeart(this)">' + corazon(onHeart) + "</button>");
    }
  }
  window.becRefHeart = function (b) {
    var s = d.querySelector("#sht .rf-save");
    if (!s) return;
    s.click();
    if (s.id === "cfb") {
      var on = /^Quitar/i.test(s.textContent);
      b.classList.toggle("on", on);
      var u = b.querySelector("use"); if (u) u.setAttribute("href", on ? "#bkmf" : "#bkm");
      b.setAttribute("aria-label", on ? "Quitar de favoritos" : "Guardar en favoritos");
    }
  };

  function marcarBotones(nodos) {
    nodos.forEach(function (n) {
      var tabla = n.tagName === "DIV" ? [].slice.call(n.children) : [n];
      tabla.forEach(function (b) {
        if (b.tagName !== "BUTTON") return;
        var oc = b.getAttribute("onclick") || "";
        if (/\bfav\('/.test(oc) || b.id === "cfb") b.classList.add("rf-off", "rf-save");
        else if (/^cl\(\)$/.test(oc.trim())) b.classList.add("rf-off");
      });
      if (n.tagName === "P" && (n.classList.contains("note") || n.classList.contains("nxt"))) n.classList.add("rf-hint");
    });
  }

  /* Guarda el WhatsApp del dueño en sus publicaciones para que otros puedan escribirle */
  function ponerMiNumero() {
    try {
      var u = me();
      var t = u && ((u.empData || {}).tel || (u.coData || {}).tel || (u.pcm || {}).tel);
      if (!t) return;
      var lista = JSON.parse(localStorage.getItem("bec_l") || "[]"), cambio = false;
      lista.forEach(function (x) { if (x.own === u.email && !x.tel) { x.tel = t; cambio = true; } });
      if (cambio) localStorage.setItem("bec_l", JSON.stringify(lista));
    } catch (e) {}
  }
  setTimeout(ponerMiNumero, 8000);

  function pantallaDetalle(sh) {
    var sb = sh.querySelector('button[onclick*="share(\'"]');
    var m = sb && /share\('([^']+)'\)/.exec(sb.getAttribute("onclick") || "");
    if (!m) return false;
    var id = m[1], a = jobBy(id);
    if (!a || !sh.querySelector(":scope > h3")) return false;
    var kids = [].slice.call(sh.children).filter(function (c) { return !c.classList.contains("pgbar") && !c.classList.contains("x"); });
    var nota = kids.filter(function (c) { return c.tagName === "P" && c.classList.contains("note") && /^(Salario|Precio):/.test(c.textContent.trim()); })[0];
    if (!nota) return false;

    var conocidos = [];
    kids.forEach(function (c) {
      if (c.tagName === "IMG" || c.tagName === "H3" || c === nota || (c.tagName === "P" && c.classList.contains("sub")) ||
        (c.classList && c.classList.contains("rt")) ||
        (c.tagName === "P" && /font-weight:\s*500/.test(c.getAttribute("style") || ""))) conocidos.push(c);
    });
    var resto = kids.filter(function (c) { return conocidos.indexOf(c) < 0; });

    var k = a.k, o = META[k] || {}, e = DM[a.id] || {}, s = me();
    var on = !!(s && (s.fav || {})[a.id]), ver = !!(e.v || a.ver);
    var im = ""; try { im = imgOf(a); } catch (x) {}
    var desc = a.d || e.d || (a.c + " en " + a.l);
    var rol = k === "p" ? "Vendedor" : k === "s" ? "Prestador" : "Empresa";
    var precio = money(a.p) || (typeof PF !== "undefined" ? PF[k] : "");

    var w = d.createElement("div");
    w.className = "rf-dt";
    var h = "";
    if (k === "j") {
      h += '<div class="rf-hd"><span class="rf-av" style="background:' + color(a.w) + '" aria-hidden="true">' + esc(iniciales(a.w)) + "</span>" +
        '<div class="rf-id"><b>' + esc(a.t) + '</b><span class="rf-l2">' + esc(a.w) + (ver ? " ✓" : "") + '</span><span class="rf-l3">' + esc(a.l) + "</span></div></div>" +
        '<div class="rf-chips"><span>' + esc(a.c) + "</span>" + (a.disp && a.disp !== "Disponible" ? "<span>" + esc(a.disp) + "</span>" : "") + "</div>" +
        '<p class="rf-price" style="margin-top:14px">' + esc(precio) + "</p>";
    } else {
      h += '<div class="rf-photo">' + (im ? '<img decoding="async" src="' + esc(im) + '" alt="" draggable="false">' : '<svg class="i" aria-hidden="true"><use href="#' + (o.ic || "bag") + '"/></svg>') + "</div>" +
        '<h2 class="rf-title">' + esc(a.t) + '</h2><p class="rf-price">' + esc(precio) + "</p>" +
        '<div class="rf-rate"><span class="rf-st">' + (conCal() ? (e.r ? "<b>★</b> " + e.r.toFixed(1) + " (" + e.n + " opiniones)" : "<b>★</b> Nuevo") : "<b>★</b> Sin calificar") + "</span>" +
        "<button type=\"button\" class=\"rf-lk\" onclick=\"becCalificar('" + qid(a.id) + "')\">Calificar</button></div>";
    }
    w.innerHTML = h;
    w.appendChild(caja(k === "j" ? "Descripción del empleo" : "Descripción", "<p>" + esc(desc) + "</p>"));
    w.appendChild(caja(rol, '<div class="rf-sel"><span class="rf-av" style="background:' + color(a.w) + '" aria-hidden="true">' + esc(iniciales(a.w)) + '</span><div class="rf-id"><b>' + esc(a.w) + (ver ? " ✓" : "") + '</b><span class="rf-l3">' + esc(a.l) + " · " + esc(a.c) + "</span></div></div>"));
    marcarBotones(resto);
    var ac = d.createElement("div");
    ac.className = "rf-act";
    resto.forEach(function (n) { ac.appendChild(n); });
    w.appendChild(ac);

    /* Sin botón de mensajes ni texto de ayuda; Compartir queda como botón de icono */
    [].slice.call(ac.querySelectorAll("button,a")).forEach(function (b) {
      if (/mensaje|chatear/i.test(b.textContent)) b.remove();
    });
    [].slice.call(ac.querySelectorAll("p,small")).forEach(function (n) {
      if (/al tocar/i.test(n.textContent)) n.remove();
    });
    var comp = ac.querySelector('button[onclick*="share(\'"]:not(.bwa)');
    var principal = ac.querySelector("button.btn:not(.o):not(.rf-sec):not(.bshare):not(.rf-off)");
    if (comp) {
      comp.classList.add("rf-icono");
      comp.setAttribute("aria-label", "Compartir");
      comp.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4"/></svg>';
      if (principal) {
        var fila = d.createElement("div");
        fila.className = "rf-fila";
        ac.insertBefore(fila, ac.firstChild);
        fila.appendChild(principal);
        fila.appendChild(comp);
      }
    }

    /* Contactar por WhatsApp (sustituye a "Compartir por WhatsApp") */
    ac.querySelectorAll(".bwa").forEach(function (b) { b.remove(); });
    ponerMiNumero();
    var actual = jobBy(id) || a;
    var wa = d.createElement("button");
    wa.type = "button";
    wa.className = "btn rf-wa";
    wa.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15L2 22l5.2-1.4A10 10 0 1 0 12 2z"/><path d="M9 8c0 3.5 3.5 7 7 7l1-2-2.5-1-1 1c-1-.5-2-1.5-2.5-2.5l1-1L10 7z" fill="currentColor" stroke="none"/></svg>Contactar por WhatsApp';
    wa.onclick = function () {
      var n = String(actual.tel || "").replace(/\D/g, "");
      if (n.length === 10) n = "1" + n;
      if (n.length < 11) { soon2("Este anunciante todavía no ha registrado su WhatsApp."); return; }
      var tipo = k === "p" ? "el producto" : k === "s" ? "el servicio" : "el empleo";
      window.open("https://wa.me/" + n + "?text=" + encodeURIComponent("Hola, vi en BEC " + tipo + " \"" + a.t + "\" y quiero más información."), "_blank", "noopener");
    };
    ac.insertBefore(wa, ac.querySelector(".rf-fila") ? ac.querySelector(".rf-fila").nextSibling : ac.firstChild);

    /* Compartir: menú del teléfono con todas las aplicaciones */
    if (comp) comp.onclick = function () {
      var url = location.origin + location.pathname.replace(/index\.html$/, "") + "?p=" + encodeURIComponent(id);
      if (navigator.share) navigator.share({ title: a.t, text: a.t + " en BEC", url: url }).catch(function () {});
      else if (navigator.clipboard) navigator.clipboard.writeText(url).then(function () { soon2("Enlace copiado"); });
    };

    conocidos.forEach(function (n) { n.remove(); });
    sh.appendChild(w);
    sh.classList.remove("det-sheet", "det-noimg");
    sh.classList.add("rf-sheet");
    barraRF(sh, null, ac.querySelector(".rf-save") ? on : undefined);
    return true;
  }

  function pantallaCandidato(sh) {
    var cvh = sh.querySelector(":scope > .cvh");
    if (!cvh || !sh.querySelector('button[onclick*="ofrecer("]')) return false;
    var av = cvh.querySelector(".cvav"), h3 = cvh.querySelector("h3"), sub = cvh.querySelector(".sub");
    if (!h3) return false;
    var kids = [].slice.call(sh.children), rest = kids.slice(kids.indexOf(cvh) + 1);
    var pre = [], sec = {}, cur = null, cola = [], enCola = false, titulos = [];
    rest.forEach(function (n) {
      if (n.classList && n.classList.contains("x")) return;
      if (!enCola && n.tagName === "P" && n.classList.contains("mt2")) { cur = n.textContent.trim(); sec[cur] = []; titulos.push(n); return; }
      if ((n.tagName === "P" && n.classList.contains("note")) || n.tagName === "BUTTON") enCola = true;
      if (enCola) cola.push(n); else if (cur) sec[cur].push(n); else pre.push(n);
    });

    var nombre = h3.textContent.trim(), partes = (sub ? sub.textContent : "").split(" · ").map(function (x) { return x.trim(); }).filter(Boolean);
    var puesto = partes[0] || "", ciudad = partes.slice(1).join(" · ");
    var txtPre = pre.map(function (n) { return n.textContent; }).join(" ");
    var dm = /Disponibilidad:\s*([^·]+)/.exec(txtPre), disp = "";
    if (dm) disp = /inmediata/i.test(dm[1]) ? "Disponible ya" : "Disponible " + dm[1].trim().toLowerCase();
    var c2 = [ciudad, disp].filter(Boolean).join(" · ");

    var w = d.createElement("div");
    w.className = "rf-dt";
    w.innerHTML = '<div class="rf-hd rf-cand"><span class="rf-av" style="background:' + color(nombre) + '" aria-hidden="true">' + (av && av.querySelector("img") ? av.innerHTML : esc(iniciales(nombre))) + "</span>" +
      '<div class="rf-id"><b>' + esc(nombre) + "</b>" + (puesto ? '<span class="rf-l2">' + esc(puesto) + "</span>" : "") + (c2 ? '<span class="rf-l3">' + esc(c2) + "</span>" : "") + "</div></div>";
    function sec_(t, ns) { return ns && ns.length ? caja(t, "", ns) : null; }
    var hi = (sec["Habilidades"] || []).concat(sec["Idiomas"] || []);
    [sec_("Resumen", sec["Resumen"]), sec_("Experiencia", sec["Experiencia"]), sec_("Educación", sec["Formación"]), sec_("Habilidades e idiomas", hi), sec_("Disponibilidad", pre)]
      .forEach(function (b) { if (b) w.appendChild(b); });
    marcarBotones(cola);
    var ac = d.createElement("div");
    ac.className = "rf-act";
    cola.forEach(function (n) { ac.appendChild(n); });
    w.appendChild(ac);

    cvh.remove();
    titulos.forEach(function (n) { n.remove(); });
    sh.appendChild(w);
    sh.classList.add("rf-sheet");
    var cfb = ac.querySelector("#cfb");
    barraRF(sh, "Candidato", cfb ? /^Quitar/i.test(cfb.textContent) : undefined);
    return true;
  }

  function pasadaPantalla() {
    var sh = d.getElementById("sht");
    if (!sh) return;
    var hecha = !!sh.querySelector(":scope > .rf-dt");
    sh.classList.toggle("rf-sheet", hecha);
    if (hecha || !sh.querySelector(":scope > .pgbar")) return;
    try { if (!pantallaDetalle(sh)) pantallaCandidato(sh); }
    catch (e) { console.warn("referencia:pantalla", e); }
  }

  /* ---------- observadores ---------- */
  var raf = 0;
  function pronto() {
    if (raf) return;
    raf = requestAnimationFrame(function () { raf = 0; pasadaCand(); pasadaCarrusel(); });
  }
  new MutationObserver(pronto).observe(d.body, { childList: true, subtree: true });
  var sht = d.getElementById("sht");
  if (sht) new MutationObserver(pasadaPantalla).observe(sht, { childList: true });

  /* ---------- Inicio: solo servicios y productos (sin empleos ni candidatos) ---------- */
  function armarInicio() {
    var hf = d.getElementById("hf");
    if (!hf || typeof HI === "undefined") return;
    var todo = SEED.concat(L()).filter(function (x) { return x && x.k !== "j"; })
      .sort(function (x, y) { return (y.promo ? 1 : 0) - (x.promo ? 1 : 0); });
    var s = todo.filter(function (x) { return x.k === "s"; }), p = todo.filter(function (x) { return x.k === "p"; }), out = [];
    for (var i = 0; out.length < 8 && (i < s.length || i < p.length); i++) {
      if (s[i]) out.push(s[i]);
      if (p[i] && out.length < 8) out.push(p[i]);
    }
    hf.className = out.length ? "feat pg" : "feat";
    hf.innerHTML = out.length ? out.map(function (x) { return window.pcard(x); }).join("") : '<p class="em">Aún no hay publicaciones destacadas.</p>';
  }
  var drawHomeAnt = window.drawHome;
  if (typeof drawHomeAnt === "function") {
    window.drawHome = function () {
      var r = drawHomeAnt.apply(this, arguments);
      try { armarInicio(); pasadaCarrusel(); } catch (e) { console.warn("referencia:inicio", e); }
      return r;
    };
  }

  /* ---------- Cuenta en la barra de abajo, con la foto de perfil (o un avatar) ---------- */
  var SILUETA = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8.5" r="4"/><path d="M4 21c0-4.2 3.6-6.5 8-6.5s8 2.3 8 6.5z"/></svg>';
  function avatarBarra() {
    var r = d.getElementById("barAcc");
    if (!r) return;
    var m = null;
    try { m = me(); } catch (e) {}
    var a = r.querySelector(".rf-avt");
    if (!a) { a = d.createElement("b"); a.className = "rf-avt"; r.insertBefore(a, r.firstChild); }
    r.classList.toggle("rf-conf", !!r.querySelector(".fbav"));
    var key = m ? "u|" + (m.nombre || "") : "out";
    if (a.getAttribute("data-k") === key) return;
    a.setAttribute("data-k", key);
    if (m) {
      a.classList.remove("out");
      a.textContent = ((m.nombre || "?").trim().charAt(0) || "?").toUpperCase();
      a.style.background = color(m.nombre);
    } else {
      a.classList.add("out");
      a.style.background = "";
      a.innerHTML = SILUETA;
    }
  }
  window.addEventListener("hashchange", function () { setTimeout(avatarBarra, 0); });
  window.addEventListener("storage", avatarBarra);
  setInterval(function () { if (!d.hidden) avatarBarra(); }, 1500);
  avatarBarra();
  var barA = d.getElementById("barAcc");
  if (barA) new MutationObserver(avatarBarra).observe(barA, { childList: true });

  /* ---------- redibujar lo que ya estaba en pantalla ---------- */
  try {
    if (typeof drawHome === "function") drawHome();
    if (d.getElementById("vl") && typeof drawL === "function") drawL();
  } catch (e) { console.warn("referencia:redibujar", e); }
  pasadaCand(); pasadaCarrusel(); pasadaPantalla();
})();

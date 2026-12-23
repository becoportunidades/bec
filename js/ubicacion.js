/* ===== Ubicación: provincia y municipio =====
   - Muestra la ubicación de la persona junto a "Destacados" en el inicio (solo se muestra).
   - Se cambia desde Mi cuenta o desde el menú lateral.
   - En "Crear cuenta" obliga a elegir provincia y municipio (el registro lo valida app.js).
   - Se guarda en la cuenta (provincia, municipio) y en el dispositivo (bec_ubi) para quien aún no tiene cuenta. */
(function () {
  "use strict";
  var d = document, LK = "bec_ubi", TMP = { p: "", m: "" };
  var DATA = {
    "Azua": ["Azua", "Estebanía", "Guayabal", "Las Charcas", "Las Yayas de Viajama", "Padre Las Casas", "Peralta", "Pueblo Viejo", "Sabana Yegua", "Tábara Arriba"],
    "Bahoruco": ["Neiba", "Galván", "Los Ríos", "Tamayo", "Villa Jaragua"],
    "Barahona": ["Barahona", "Cabral", "El Peñón", "Enriquillo", "Fundación", "Jaquimeyes", "La Ciénaga", "Las Salinas", "Paraíso", "Polo", "Vicente Noble"],
    "Dajabón": ["Dajabón", "El Pino", "Loma de Cabrera", "Partido", "Restauración"],
    "Distrito Nacional": ["Santo Domingo de Guzmán"],
    "Duarte": ["San Francisco de Macorís", "Arenoso", "Castillo", "Eugenio María de Hostos", "Las Guáranas", "Pimentel", "Villa Riva"],
    "El Seibo": ["El Seibo", "Miches"],
    "Elías Piña": ["Comendador", "Bánica", "El Llano", "Hondo Valle", "Juan Santiago", "Pedro Santana"],
    "Espaillat": ["Moca", "Cayetano Germosén", "Gaspar Hernández", "Jamao al Norte"],
    "Hato Mayor": ["Hato Mayor del Rey", "El Valle", "Sabana de la Mar"],
    "Hermanas Mirabal": ["Salcedo", "Tenares", "Villa Tapia"],
    "Independencia": ["Jimaní", "Cristóbal", "Duvergé", "La Descubierta", "Mella", "Postrer Río"],
    "La Altagracia": ["Higüey", "San Rafael del Yuma"],
    "La Romana": ["La Romana", "Guaymate", "Villa Hermosa"],
    "La Vega": ["La Vega", "Constanza", "Jarabacoa", "Jima Abajo"],
    "María Trinidad Sánchez": ["Nagua", "Cabrera", "El Factor", "Río San Juan"],
    "Monseñor Nouel": ["Bonao", "Maimón", "Piedra Blanca"],
    "Monte Cristi": ["Monte Cristi", "Castañuelas", "Guayubín", "Las Matas de Santa Cruz", "Pepillo Salcedo", "Villa Vásquez"],
    "Monte Plata": ["Monte Plata", "Bayaguana", "Peralvillo", "Sabana Grande de Boyá", "Yamasá"],
    "Pedernales": ["Pedernales", "Oviedo"],
    "Peravia": ["Baní", "Nizao"],
    "Puerto Plata": ["Puerto Plata", "Altamira", "Guananico", "Imbert", "Los Hidalgos", "Luperón", "Sosúa", "Villa Isabela", "Villa Montellano"],
    "Samaná": ["Samaná", "Las Terrenas", "Sánchez"],
    "San Cristóbal": ["San Cristóbal", "Bajos de Haina", "Cambita Garabito", "Los Cacaos", "Sabana Grande de Palenque", "San Gregorio de Nigua", "Villa Altagracia", "Yaguate"],
    "San José de Ocoa": ["San José de Ocoa", "Rancho Arriba", "Sabana Larga"],
    "San Juan": ["San Juan de la Maguana", "Bohechío", "El Cercado", "Juan de Herrera", "Las Matas de Farfán", "Vallejuelo"],
    "San Pedro de Macorís": ["San Pedro de Macorís", "Consuelo", "Guayacanes", "Quisqueya", "Ramón Santana", "San José de Los Llanos"],
    "Sánchez Ramírez": ["Cotuí", "Cevicos", "Fantino", "La Mata"],
    "Santiago": ["Santiago", "Baitoa", "Bisonó (Navarrete)", "Jánico", "Licey al Medio", "Puñal", "Sabana Iglesia", "San José de las Matas", "Tamboril", "Villa González"],
    "Santiago Rodríguez": ["San Ignacio de Sabaneta", "Los Almácigos", "Monción"],
    "Santo Domingo": ["Santo Domingo Este", "Santo Domingo Norte", "Santo Domingo Oeste", "Boca Chica", "Los Alcarrizos", "Pedro Brand", "San Antonio de Guerra"],
    "Valverde": ["Mao", "Esperanza", "Laguna Salada"]
  };
  window.BEC_UBICACIONES = DATA;
  var PROVS = Object.keys(DATA).sort(function (a, b) { return a.localeCompare(b, "es"); });

  function E(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function yo() {
    try { return me(); } catch (e) {}
    /* la app aún está cargando: se lee la cuenta guardada */
    try { return JSON.parse(localStorage.getItem("bec_u") || "{}")[localStorage.getItem("bec_s")] || null; } catch (e) { return null; }
  }
  function valida(p, m) { return !!(p && DATA[p] && m && DATA[p].indexOf(m) >= 0); }

  /* ---- guardar y leer ---- */
  function leerLocal() { try { var o = JSON.parse(localStorage.getItem(LK) || "null"); return o && valida(o.p, o.m) ? o : null; } catch (e) { return null; } }
  function actual() {
    var u = yo();
    if (u && valida(u.provincia, u.municipio)) return { p: u.provincia, m: u.municipio };
    return leerLocal();
  }
  function guardar(p, m) {
    try { localStorage.setItem(LK, JSON.stringify({ p: p, m: m })); } catch (e) {}
    var u = yo();
    if (u) { try { mod(function (x) { x.provincia = p; x.municipio = m; }); } catch (e) { console.warn("BEC ubicación", e); } }
    pintar();
    try { if (typeof drawL === "function") drawL(); } catch (e) {}
  }
  window.becUbicacion = actual;

  /* ---- selectores ---- */
  function opcionesProv(sel) {
    return '<option value="">Selecciona tu provincia…</option>' + PROVS.map(function (p) { return "<option" + (p === sel ? " selected" : "") + ">" + E(p) + "</option>"; }).join("");
  }
  function opcionesMun(p, sel) {
    var l = DATA[p] || [];
    return '<option value="">' + (p ? "Selecciona tu municipio…" : "Primero elige la provincia") + "</option>" +
      l.map(function (m) { return "<option" + (m === sel ? " selected" : "") + ">" + E(m) + "</option>"; }).join("");
  }
  /* campos de "Crear cuenta" */
  window.becUbiHTML = function () {
    return '<p class="tph" style="margin-top:14px">¿De dónde eres?</p>' +
      '<label class="fl" for="up">Provincia *</label><select class="in" id="up" required onchange="becUbiProv(this)">' + opcionesProv(TMP.p) + "</select>" +
      '<label class="fl" for="um">Municipio *</label><select class="in" id="um" required onchange="becUbiMun(this)">' + opcionesMun(TMP.p, TMP.m) + "</select>";
  };
  window.becUbiProv = function (sel) {
    TMP.p = sel.value; TMP.m = "";
    var m = d.getElementById(sel.id === "up" ? "um" : "ubm");
    if (m) m.innerHTML = opcionesMun(TMP.p, "");
  };
  window.becUbiMun = function (sel) { TMP.m = sel.value; };

  /* ventana para cambiar la ubicación */
  window.becElegirUbicacion = function () {
    var a = actual() || { p: "", m: "" };
    TMP.p = a.p; TMP.m = a.m;
    open_('<h3>Tu ubicación</h3><p class="sub">Elige dónde estás. Se guarda en tu cuenta y puedes cambiarla cuando quieras.</p>' +
      '<label class="fl" for="ubp">Provincia</label><select class="in" id="ubp" onchange="becUbiProv(this)">' + opcionesProv(a.p) + "</select>" +
      '<label class="fl" for="ubm">Municipio</label><select class="in" id="ubm" onchange="becUbiMun(this)">' + opcionesMun(a.p, a.m) + "</select>" +
      '<p class="er" id="er" role="alert"></p><button class="btn" type="button" onclick="becGuardarUbicacion()">Guardar</button>');
  };
  window.becGuardarUbicacion = function () {
    var p = (d.getElementById("ubp") || {}).value, m = (d.getElementById("ubm") || {}).value, er = d.getElementById("er");
    if (!valida(p, m)) { if (er) er.textContent = !p ? "Selecciona tu provincia." : "Selecciona tu municipio."; return; }
    guardar(p, m);
    try { cl(); } catch (e) {}
    try { soon2("Ubicación: " + m + ", " + p); } catch (e) {}
  };

  /* ---- inicio: "Destacados" centrado y la ubicación junto a la palabra (solo informativa) ---- */
  var PIN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11Z"/><circle cx="12" cy="10" r="2.4"/></svg>';
  function texto() { var a = actual(); return a ? a.m + ", " + a.p : ""; }
  function poner(el, html) { if (el.getAttribute("data-h") !== html) { el.innerHTML = html; el.setAttribute("data-h", html); } }

  /* Encabezado propio: otros estilos de la app no lo tocan, así no se corre a un lado */
  function pintarInicio() {
    var hom = d.getElementById("hom"); if (!hom) return;
    var cab = d.getElementById("bec-cab");
    if (!cab) {
      cab = d.createElement("div"); cab.id = "bec-cab";
      cab.innerHTML = '<div class="bec-tit" role="heading" aria-level="2">Destacados</div><div class="bec-ubi" id="bec-ubi"></div>';
    }
    /* se oculta el título original y el encabezado ocupa su lugar */
    var viejo = [].filter.call(hom.querySelectorAll("h1,h2,h3,h4"), function (x) { return /^\s*destacados\s*$/i.test(x.textContent); })[0];
    if (viejo) {
      var caja = viejo.parentNode !== hom && viejo.parentNode.children.length === 1 ? viejo.parentNode : viejo;
      if (cab.nextSibling !== caja) caja.parentNode.insertBefore(cab, caja);
      caja.style.setProperty("display", "none", "important");
    } else if (!cab.parentNode) hom.insertBefore(cab, hom.firstChild);
    var u = d.getElementById("bec-ubi"), t = texto();
    u.style.display = t ? "" : "none";
    if (t) poner(u, PIN + "<span>" + E(t) + "</span>");
  }

  /* ---- Mi cuenta: opción para cambiar provincia y municipio ---- */
  function pintarCuenta() {
    var b = d.getElementById("bec-ubi-cta");
    var caja = [d.getElementById("vw"), d.getElementById("mv")].filter(function (x) { return x && !x.hidden && x.children.length; })[0];
    if (!/^#\/cuenta/.test(location.hash) || !yo() || !caja) { if (b) b.remove(); return; }
    if (!b || !caja.contains(b)) {
      if (b) b.remove();
      b = d.createElement("button"); b.type = "button"; b.id = "bec-ubi-cta"; b.className = "bec-ubi-cta";
      b.onclick = function () { window.becElegirUbicacion(); };
      /* antes de las opciones de seguridad o de salida; si no aparecen, al final */
      var ref = [].filter.call(caja.querySelectorAll("button,a"), function (x) { return /cambiar contraseña|cerrar sesión|eliminar (mi )?cuenta/i.test(x.textContent); })[0];
      if (ref) ref.parentNode.insertBefore(b, ref); else caja.appendChild(b);
    }
    poner(b, PIN + "<span>Provincia y municipio<small>" + E(texto() || "Sin elegir") + "</small></span><b>Cambiar</b>");
  }

  /* ---- solo se muestra lo publicado en la ubicación elegida ---- */
  function nz(x) { return String(x || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ").trim(); }
  function deAqui(lugar) {
    var a = actual(); if (!a) return true;                       /* sin ubicación elegida se muestra todo */
    var l = nz(lugar), m = nz(a.m), p = nz(a.p);
    var par = PROVS.some(function (pr) { return DATA[pr].some(function (mu) { return l === nz(mu + ", " + pr); }); });
    if (par) return l === m + ", " + p;
    if (PROVS.some(function (pr) { return l === nz(pr); })) return l === p;   /* publicaciones antiguas: solo provincia */
    return (" " + l.replace(/[.,;()-]/g, " ") + " ").indexOf(" " + m + " ") >= 0;   /* lugar escrito a mano */
  }
  window.becEsDeAqui = function (x) { return deAqui(x && x.l); };
  window.becPersonaAqui = function (u) {
    if (!u) return false;
    if (valida(u.provincia, u.municipio)) return deAqui(u.municipio + ", " + u.provincia);
    return deAqui((u.perfil || {}).ciudad);
  };

  var TABS = /^#\/(empleos|servicios|tienda)$/, visto = null;
  function redibujar() {
    try { if (TABS.test(location.hash) && typeof drawV === "function") drawV(); else if (typeof drawL === "function" && location.hash === "#/buscar") drawL(); } catch (e) { console.warn("BEC ubicación", e); }
    try { if (typeof drawHome === "function") drawHome(); } catch (e) {}
  }
  function filtrar() {
    var enTab = TABS.test(location.hash);
    d.documentElement.classList.toggle("bec-solo-ubi", enTab);
    if (enTab) { try { vf.c = vf.l = vf.o = vf.r = ""; vf.v = false; } catch (e) {} }
    var clave = texto();
    if (clave !== visto) { visto = clave; redibujar(); }          /* cambió la ubicación */
    /* por si otra parte de la app dibuja tarjetas por su cuenta */
    if (/^#\/?(inicio)?$|^$|^#\/(empleos|servicios|tienda|buscar)$/.test(location.hash)) {
      [].forEach.call(d.querySelectorAll('#hom [onclick^="det("],#vw [onclick^="det("]'), function (c) {
        var id = (/det\('([^']+)'/.exec(c.getAttribute("onclick")) || [])[1], x = null;
        try { x = jobBy(id); } catch (e) {}
        if (x && !deAqui(x.l)) c.style.setProperty("display", "none", "important");
      });
    }
  }

  /* al publicar, la localidad se elige por municipio y sale puesta la de la persona */
  function selectorPublicar() {
    var s = d.getElementById("pl"); if (!s || s.getAttribute("data-mun")) return;
    var a = actual();
    s.setAttribute("data-mun", "1");
    s.innerHTML = PROVS.map(function (p) {
      return '<optgroup label="' + E(p) + '">' + DATA[p].map(function (m) {
        return '<option value="' + E(m + ", " + p) + '"' + (a && a.p === p && a.m === m ? " selected" : "") + ">" + E(m + ", " + p) + "</option>";
      }).join("") + "</optgroup>";
    }).join("");
  }
  var hoja = d.getElementById("sht");
  if (hoja) new MutationObserver(selectorPublicar).observe(hoja, { childList: true, subtree: true });

  function pintar() { pintarInicio(); pintarCuenta(); filtrar(); }

  /* tarjetas nuevas: se filtran antes de que lleguen a verse */
  ["hom", "vw"].forEach(function (id) {
    var n = d.getElementById(id);
    if (n) new MutationObserver(filtrar).observe(n, { childList: true, subtree: true });
  });

  /* al cambiar de pestaña, el pie de página espera a que la pantalla esté lista (así no parpadea) */
  var espera = 0;
  window.addEventListener("hashchange", function () {
    d.documentElement.classList.add("bec-cambiando");
    clearTimeout(espera);
    espera = setTimeout(function () { d.documentElement.classList.remove("bec-cambiando"); }, 500);
  });

  var st = d.createElement("style");
  st.textContent =
    "html.bec-cambiando body footer{visibility:hidden!important}" +
    "#hf:empty:after{content:'Aún no hay publicaciones en tu ubicación.';grid-column:1/-1;display:block;width:100%;text-align:center;opacity:.65;padding:30px 12px}" +
    "#bec-cab{display:block;width:100%;grid-column:1/-1;text-align:center;margin:14px 0 16px}" +
    ".bec-tit{font-size:22px;font-weight:800;text-align:center}" +
    "html.bec-solo-ubi #vw .chips,html.bec-solo-ubi #vw .rf-chips,html.bec-solo-ubi #vw .fr,html.bec-solo-ubi #bec-filtro-talla{display:none!important}" +
    ".bec-ubi{display:flex;align-items:center;justify-content:center;gap:5px;width:100%;margin:4px 0 0;font-size:13.5px;font-weight:600;opacity:.7}" +
    ".bec-ubi svg,.bec-ubi-cta svg{width:16px;height:16px;flex:none;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}" +
    ".bec-ubi-cta{display:flex;align-items:center;gap:12px;width:100%;box-sizing:border-box;margin:10px 0;padding:12px 16px;border:1px solid rgba(127,127,127,.3);border-radius:16px;background:transparent;color:inherit;font:inherit;font-weight:700;text-align:left;cursor:pointer}" +
    ".bec-ubi-cta span{flex:1;min-width:0}.bec-ubi-cta small{display:block;font-size:13px;font-weight:500;opacity:.65}.bec-ubi-cta b{font-size:13px}" +
    ".bec-ubi-cta:focus-visible{outline:3px solid #3b82f6;outline-offset:2px}";
  d.head.appendChild(st);
  setInterval(pintar, 1000);
  window.addEventListener("storage", pintar);
  window.addEventListener("hashchange", function () { setTimeout(pintar, 50); });
  if (d.readyState !== "loading") pintar(); else d.addEventListener("DOMContentLoaded", pintar);
})();

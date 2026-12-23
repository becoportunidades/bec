/* ===== Ubicación: provincia y municipio =====
   - Muestra la ubicación de la persona debajo de "Destacados" en el inicio (se puede cambiar tocándola).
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
  function yo() { try { return me(); } catch (e) { return null; } }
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

  /* ---- etiqueta en el inicio, debajo de "Destacados" ---- */
  var PIN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11Z"/><circle cx="12" cy="10" r="2.4"/></svg>';
  var FLE = '<svg class="bu-f" viewBox="0 0 24 24" aria-hidden="true"><path d="m7 10 5 5 5-5"/></svg>';
  function pintar() {
    var h2 = d.querySelector("#hom .sec h2"); if (!h2) return;
    var sec = h2.parentNode, b = sec.querySelector(".bec-ubi"), a = actual();
    var txt = a ? E(a.m) + ", " + E(a.p) : "Elige tu ubicación";
    if (!b) {
      b = d.createElement("button"); b.type = "button"; b.className = "bec-ubi";
      b.setAttribute("aria-label", "Cambiar ubicación"); b.onclick = function () { window.becElegirUbicacion(); };
      sec.appendChild(b);
    }
    var html = PIN + "<span>" + txt + "</span>" + FLE;
    if (b.getAttribute("data-h") !== html) { b.innerHTML = html; b.setAttribute("data-h", html); }
  }
  var st = d.createElement("style");
  st.textContent =
    "html body #hom .sec{flex-direction:column;align-items:center;justify-content:center;gap:10px;text-align:center;margin:14px 0 16px}" +
    "html body #hom .sec h2{justify-content:center;width:100%;text-align:center}" +
    "html body #hom .sec h2:before{display:none}" +
    ".bec-ubi{display:inline-flex;align-items:center;gap:6px;max-width:100%;padding:8px 14px;border-radius:999px;border:1px solid var(--line,rgba(127,127,127,.3));background:var(--card,rgba(127,127,127,.08));color:var(--ink,inherit);font:600 13.5px/1.2 inherit;font-family:inherit;cursor:pointer}" +
    ".bec-ubi svg{width:16px;height:16px;flex:none;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}" +
    ".bec-ubi span{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}" +
    ".bec-ubi .bu-f{width:14px;height:14px;opacity:.6}" +
    ".bec-ubi:focus-visible{outline:3px solid #3b82f6;outline-offset:2px}";
  d.head.appendChild(st);
  setInterval(pintar, 1000);
  window.addEventListener("storage", pintar);
  if (d.readyState !== "loading") pintar(); else d.addEventListener("DOMContentLoaded", pintar);
})();

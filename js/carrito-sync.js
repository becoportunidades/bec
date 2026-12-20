/* ===== Carrito guardado en Supabase =====
   Guarda el carrito de cada cuenta en la tabla "carritos" para que no se pierda al cambiar
   de celular o borrar los datos del navegador. El carrito sigue funcionando igual en el
   dispositivo; esto solo lo respalda y lo sincroniza. Si la tabla aún no existe, no pasa nada:
   el carrito sigue guardándose en el dispositivo. (Crear la tabla: supabase-carritos.sql) */
(function () {
  "use strict";
  var LS = localStorage, PRE = "bec_carro:", PD = "bec_carro_d:", PS = "bec_carro_s:";
  var prev = Storage.prototype.setItem;       // ya incluye lo de supabase-sync.js
  var aplicando = false, ocupado = false, sinTabla = false, timer = 0, version = 0, ultimo = "", avisado = false;

  function sb() { var b = window.BECSB; return b && b.ok && b.c && b.uid && b.email ? b : null; }
  function leer(k) { try { var o = JSON.parse(LS.getItem(k) || "{}"); return o && typeof o === "object" && !Array.isArray(o) ? o : {}; } catch (e) { return {}; } }
  function limpio(o) {
    var r = {}, n = 0;
    Object.keys(o || {}).forEach(function (id) {
      var q = parseInt(o[id], 10);
      if (q > 0 && id && id.length <= 80 && n < 200) { r[id] = Math.min(q, 99); n++; }
    });
    return r;
  }
  function igual(a, b) { var x = Object.keys(a).sort(), y = Object.keys(b).sort(); return x.length === y.length && x.every(function (k, i) { return k === y[i] && a[k] === b[k]; }); }
  function unir(a, b) { var r = {}; [a, b].forEach(function (o) { Object.keys(o).forEach(function (k) { r[k] = Math.max(r[k] || 0, o[k]); }); }); return r; }
  function poner(k, v) { aplicando = true; try { prev.call(LS, k, typeof v === "string" ? v : JSON.stringify(v)); } catch (e) {} aplicando = false; }
  function quitarMarca(k) { aplicando = true; try { LS.removeItem(k); } catch (e) {} aplicando = false; }

  function programar(ms) { clearTimeout(timer); timer = setTimeout(function () { sync(); }, ms); }

  // Cada vez que la app guarda el carrito en el dispositivo, se marca como pendiente de subir
  Storage.prototype.setItem = function (k, v) {
    var r = prev.apply(this, arguments);
    try {
      if (this === LS && !aplicando && typeof k === "string" && k.indexOf(PRE) === 0) {
        version++; poner(PD + k.slice(PRE.length), "1");
        if (sb()) programar(1500);
      }
    } catch (e) {}
    return r;
  };

  async function sync() {
    var b = sb(); if (!b || sinTabla || ocupado) return;
    var email = String(b.email).toLowerCase(), kc = PRE + email, kd = PD + email, ks = PS + email, v0 = version;
    ocupado = true;
    try {
      var local = limpio(leer(kc)), sucio = LS.getItem(kd) === "1", sello = LS.getItem(ks) || "";
      var r = await b.c.from("carritos").select("items,updated_at").eq("user_id", b.uid).maybeSingle();
      if (r.error) throw r.error;
      var remoto = r.data ? limpio(r.data.items) : null, rs = r.data ? r.data.updated_at : "";
      var final = local, subir = false, bajar = false;
      if (!r.data) { subir = Object.keys(local).length > 0; }
      else if (!sello) { final = unir(local, remoto); subir = !igual(final, remoto); bajar = !igual(final, local); }   // primera vez en este dispositivo: se unen
      else if (sucio) { subir = !igual(local, remoto); }                                                                 // hubo cambios aquí: ganan los de este dispositivo
      else if (rs !== sello) { final = remoto; bajar = true; }                                                           // cambió en otro dispositivo
      if (bajar) poner(kc, final);
      if (subir) {
        var u = await b.c.from("carritos").upsert({ user_id: b.uid, items: final }, { onConflict: "user_id" }).select("updated_at").single();
        if (u.error) throw u.error;
        rs = u.data.updated_at;
      }
      if (rs) poner(ks, rs);
      if (version === v0) quitarMarca(kd);
      if (bajar && window.becRefrescarCarro) { try { window.becRefrescarCarro(); } catch (e) {} }
    } catch (e) {
      var msg = String((e && (e.message || e.code)) || e);
      if (/42P01|does not exist|schema cache|PGRST205/i.test(msg)) {
        sinTabla = true;
        if (!avisado) { avisado = true; console.warn("BEC carrito: falta crear la tabla 'carritos' en Supabase (archivo supabase-carritos.sql). Por ahora el carrito se guarda solo en este dispositivo."); }
      } else {
        console.warn("BEC carrito: no se pudo sincronizar", e);
        programar(30000);                 // reintento más tarde
      }
    } finally {
      ocupado = false;
      if (version !== v0 && !sinTabla) programar(800);   // cambió mientras se sincronizaba
    }
  }

  // Detecta cuándo se inicia o se cierra sesión, y trae cambios de otros dispositivos
  setInterval(function () {
    var b = sb(), email = b ? String(b.email).toLowerCase() : "";
    if (email !== ultimo) { ultimo = email; if (email) sync(); }
  }, 2500);
  function traer() { if (!d_oculto()) sync(); }
  function d_oculto() { return document.visibilityState === "hidden"; }
  document.addEventListener("visibilitychange", traer);
  window.addEventListener("online", traer);
  window.addEventListener("focus", traer);
  setInterval(traer, 120000);
  window.becSyncCarrito = sync;
})();

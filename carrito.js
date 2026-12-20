/*!
 * BEC · Carrito (módulo autocontenido)
 * Incluye lógica, estilos y pantalla. No depende de ninguna librería.
 *
 * USO MÍNIMO
 *   <script src="carrito.js"></script>
 *   BECCart.init({
 *     getUser: () => miSesion?.user || null,        // { id, nombre }
 *     onLoginRequired: () => abrirLogin(),          // se llama si no hay sesión
 *     storage: miAdaptadorSupabase,                 // opcional (ver carrito-supabase.example.js)
 *   });
 *   BECCart.add({ id, nombre, precio, imagen, vendedor, whatsapp, tallas, stock });
 *   BECCart.open();
 *
 * Después de iniciar o cerrar sesión llama a BECCart.setUser().
 * Para subir el botón flotante por encima de tu menú inferior (móvil), define
 * en tu CSS:  :root { --bec-menu-h: 64px; }
 */
(function (global) {
  'use strict';

  /* ───────────── utilidades ───────────── */
  var DOP = new Intl.NumberFormat('es-DO', { style: 'currency', currency: 'DOP', maximumFractionDigits: 0 });
  var money = function (n) { return DOP.format(Number(n) || 0); };
  var esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };
  var clamp = function (n, a, b) { return Math.min(Math.max(n, a), b); };
  var plural = function (n, one, many) { return n + ' ' + (n === 1 ? one : many); };

  function waNumber(raw) {
    var d = String(raw || '').replace(/\D/g, '');
    if (d.length === 10) d = '1' + d; // números dominicanos: 809/829/849 + 7 dígitos
    return d;
  }

  /* ───────────── estado ───────────── */
  var cfg = {
    getUser: function () { return null; },
    onLoginRequired: function () {},
    onCheckout: function () {},
    storage: null,        // { load(userId), save(userId, items), refresh(ids) }
    maxPorProducto: 99,
    moneda: 'DOP'
  };
  var state = { items: [], open: false, loading: false, lastRemoved: null, avisos: {} };
  var els = {};
  var listeners = [];
  var saveTimer = null;
  var toastTimer = null;
  var openerEl = null;
  var started = false;

  function userId() {
    var u = cfg.getUser && cfg.getUser();
    return u && u.id ? String(u.id) : null;
  }
  function lsKey() { return 'bec_carrito_' + (userId() || 'anon'); }
  function keyOf(id, talla) { return String(id) + '|' + (talla || ''); }

  function count() { return state.items.reduce(function (a, i) { return a + i.cant; }, 0); }
  function disponibles() { return state.items.filter(function (i) { return i.estado !== 'no_disponible'; }); }
  function total(list) { return (list || disponibles()).reduce(function (a, i) { return a + i.precio * i.cant; }, 0); }

  function emit() {
    listeners.forEach(function (fn) { try { fn(api.getState()); } catch (e) { console.error(e); } });
  }

  /* ───────────── persistencia ───────────── */
  function sanitize(list) {
    if (!Array.isArray(list)) return [];
    return list.filter(function (i) { return i && i.id != null && i.nombre; }).map(function (i) {
      return {
        key: keyOf(i.id, i.talla),
        id: i.id,
        nombre: String(i.nombre),
        precio: Number(i.precio) || 0,
        imagen: i.imagen || '',
        talla: i.talla || '',
        cant: clamp(parseInt(i.cant, 10) || 1, 1, cfg.maxPorProducto),
        stock: i.stock != null ? Number(i.stock) : null,
        vendedor: i.vendedor || 'Tienda',
        whatsapp: i.whatsapp || '',
        estado: i.estado === 'no_disponible' ? 'no_disponible' : 'ok',
        precioAnterior: i.precioAnterior != null ? Number(i.precioAnterior) : null
      };
    });
  }

  function saveLocal() {
    try { localStorage.setItem(lsKey(), JSON.stringify(state.items)); } catch (e) { /* almacenamiento lleno o bloqueado */ }
  }
  function loadLocal() {
    try { return sanitize(JSON.parse(localStorage.getItem(lsKey()) || '[]')); } catch (e) { return []; }
  }

  function persist() {
    saveLocal();
    var uid = userId();
    if (!uid || !cfg.storage || !cfg.storage.save) return;
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function () {
      Promise.resolve(cfg.storage.save(uid, state.items)).catch(function (e) {
        console.error('[BECCart] no se pudo guardar', e);
        toast('No se pudo guardar el carrito. Se reintentará al próximo cambio.');
      });
    }, 300);
  }

  function load() {
    var uid = userId();
    state.items = loadLocal();
    state.loading = !!(uid && cfg.storage && cfg.storage.load);
    render();
    if (!state.loading) { revalidate(); return Promise.resolve(); }
    return Promise.resolve(cfg.storage.load(uid)).then(function (remote) {
      if (userId() !== uid) return; // la sesión cambió mientras cargaba
      state.items = sanitize(remote);
      saveLocal();
    }).catch(function (e) {
      console.error('[BECCart] no se pudo cargar', e);
      toast('No se pudo cargar tu carrito guardado. Mostrando la última copia.');
    }).then(function () {
      state.loading = false;
      render(); emit(); revalidate();
    });
  }

  /* Comprueba precios y disponibilidad contra tu base de datos (opcional) */
  function revalidate() {
    if (!cfg.storage || !cfg.storage.refresh || !state.items.length) return Promise.resolve();
    var ids = state.items.map(function (i) { return i.id; });
    return Promise.resolve(cfg.storage.refresh(ids)).then(function (map) {
      if (!map) return;
      var cambios = 0;
      state.items.forEach(function (i) {
        var f = map[i.id];
        if (!f || f.disponible === false) {
          if (i.estado !== 'no_disponible') { i.estado = 'no_disponible'; cambios++; }
          return;
        }
        i.estado = 'ok';
        if (f.stock != null) {
          i.stock = Number(f.stock);
          if (i.stock > 0 && i.cant > i.stock) { i.cant = i.stock; cambios++; }
          if (i.stock === 0) { i.estado = 'no_disponible'; cambios++; }
        }
        if (f.precio != null && Number(f.precio) !== i.precio) {
          i.precioAnterior = i.precio; i.precio = Number(f.precio); cambios++;
        }
      });
      if (cambios) { persist(); render(); emit(); toast('Actualizamos tu carrito: hubo cambios en algunos productos.'); }
    }).catch(function (e) { console.error('[BECCart] revalidación', e); });
  }

  /* ───────────── operaciones ───────────── */
  function find(key) { for (var i = 0; i < state.items.length; i++) if (state.items[i].key === key) return state.items[i]; return null; }

  function add(product, opts) {
    opts = opts || {};
    if (!userId()) { cfg.onLoginRequired(); return false; }
    if (!product || product.id == null || !product.nombre) { console.error('[BECCart] producto inválido', product); return false; }
    var tallas = Array.isArray(product.tallas) ? product.tallas : [];
    if (tallas.length && !opts.talla) { pickSize(product, tallas); return false; }

    var key = keyOf(product.id, opts.talla);
    var max = product.stock != null && product.stock > 0 ? Math.min(product.stock, cfg.maxPorProducto) : cfg.maxPorProducto;
    if (product.stock === 0) { toast('Este producto está agotado.'); return false; }
    var ex = find(key);
    if (ex) {
      if (ex.cant >= max) { toast('Ya tienes la cantidad máxima disponible.'); return false; }
      ex.cant += 1;
    } else {
      state.items.push(sanitize([{
        id: product.id, nombre: product.nombre, precio: product.precio, imagen: product.imagen,
        talla: opts.talla || '', cant: 1, stock: product.stock, vendedor: product.vendedor, whatsapp: product.whatsapp
      }])[0]);
    }
    persist(); render(); emit();
    toast('Añadido al carrito', { label: 'Ver carrito', run: function () { open(); } });
    return true;
  }

  function setQty(key, q) {
    var it = find(key); if (!it || it.estado === 'no_disponible') return;
    var max = it.stock != null && it.stock > 0 ? Math.min(it.stock, cfg.maxPorProducto) : cfg.maxPorProducto;
    if (q < 1) return remove(key);
    if (q > max) { toast('No hay más unidades disponibles.'); q = max; }
    it.cant = q; persist(); render(); emit();
  }

  function remove(key) {
    var idx = state.items.findIndex(function (i) { return i.key === key; });
    if (idx < 0) return;
    var gone = state.items.splice(idx, 1)[0];
    state.lastRemoved = { item: gone, index: idx };
    persist(); render(); emit();
    toast('Quitaste «' + gone.nombre + '»', { label: 'Deshacer', run: undo });
  }

  function undo() {
    var r = state.lastRemoved; if (!r) return;
    state.items.splice(Math.min(r.index, state.items.length), 0, r.item);
    state.lastRemoved = null; persist(); render(); emit(); hideToast();
  }

  function clear() {
    if (!state.items.length) return;
    var backup = state.items.slice();
    state.items = []; persist(); render(); emit();
    toast('Carrito vaciado', { label: 'Deshacer', run: function () { state.items = backup; persist(); render(); emit(); hideToast(); } });
  }

  /* ───────────── pedido por WhatsApp ───────────── */
  function groups() {
    var map = {}, order = [];
    state.items.forEach(function (i) {
      var k = i.vendedor + '||' + i.whatsapp;
      if (!map[k]) { map[k] = { vendedor: i.vendedor, whatsapp: i.whatsapp, items: [] }; order.push(k); }
      map[k].items.push(i);
    });
    return order.map(function (k) { return map[k]; });
  }

  function buildMessage(g) {
    var u = cfg.getUser() || {};
    var lines = g.items.filter(function (i) { return i.estado !== 'no_disponible'; }).map(function (i) {
      return '• ' + i.cant + ' × ' + i.nombre + (i.talla ? ' (talla ' + i.talla + ')' : '') + ' — ' + money(i.precio * i.cant);
    });
    return ['Hola, quiero hacer este pedido que vi en BEC:', ''].concat(lines, ['', 'Total: ' + money(total(g.items))],
      u.nombre ? ['', 'Mi nombre: ' + u.nombre] : []).join('\n');
  }

  function checkout(idx) {
    var g = groups()[idx]; if (!g) return;
    var libres = g.items.filter(function (i) { return i.estado !== 'no_disponible'; });
    if (!libres.length) { toast('No hay productos disponibles para pedir.'); return; }
    var num = waNumber(g.whatsapp);
    if (num.length < 10) { toast('Este vendedor no tiene un WhatsApp válido.'); return; }
    var url = 'https://wa.me/' + num + '?text=' + encodeURIComponent(buildMessage(g));
    var w = window.open(url, '_blank', 'noopener');
    if (!w) { window.location.href = url; }
    try { cfg.onCheckout({ vendedor: g.vendedor, items: libres.slice(), total: total(libres) }); } catch (e) { console.error(e); }
    toast('Pedido abierto en WhatsApp', {
      label: 'Quitar del carrito',
      run: function () {
        state.items = state.items.filter(function (i) { return libres.indexOf(i) < 0; });
        persist(); render(); emit(); hideToast();
      }
    });
  }

  /* ───────────── interfaz ───────────── */
  var CSS = [
    ':root{--bc-bg:#F5F5F3;--bc-card:#FFFFFF;--bc-ink:#141414;--bc-mute:#6B6B66;--bc-line:#E6E5E0;--bc-chip:#EFEEEA;--bc-err:#C62828;--bc-warn:#8A5A00;--bc-warn-bg:#FFF4DB;--bc-r:24px}',
    '.bc-fab,.bc-panel,.bc-toast,.bc-sheet{font-family:ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:var(--bc-ink);-webkit-font-smoothing:antialiased}',
    '.bc-panel *,.bc-sheet *,.bc-fab *{box-sizing:border-box}',
    '.bc-fab{position:fixed;right:16px;bottom:calc(var(--bec-menu-h,64px) + 16px + env(safe-area-inset-bottom,0px));z-index:900;width:56px;height:56px;border:0;border-radius:50%;background:var(--bc-ink);color:#fff;display:grid;place-items:center;box-shadow:0 8px 24px rgba(0,0,0,.22);cursor:pointer;transition:transform .18s ease,opacity .18s ease}',
    '.bc-fab[hidden]{display:none}',
    '.bc-fab:active{transform:scale(.94)}',
    '.bc-fab svg{width:24px;height:24px}',
    '.bc-badge{position:absolute;top:-4px;right:-4px;min-width:22px;height:22px;padding:0 6px;border-radius:11px;background:#fff;color:var(--bc-ink);border:2px solid var(--bc-ink);font-size:12px;font-weight:700;display:grid;place-items:center}',
    '@media(min-width:900px){.bc-fab{top:76px;bottom:auto;right:24px;width:48px;height:48px}}',
    '.bc-panel{position:fixed;inset:0;z-index:1000;background:var(--bc-bg);display:flex;flex-direction:column;transform:translateY(100%);visibility:hidden;transition:transform .26s cubic-bezier(.2,.8,.2,1),visibility 0s .26s}',
    '.bc-panel.is-open{transform:none;visibility:visible;transition:transform .26s cubic-bezier(.2,.8,.2,1)}',
    '.bc-head{display:flex;align-items:center;gap:8px;padding:calc(12px + env(safe-area-inset-top,0px)) 16px 12px;max-width:720px;width:100%;margin:0 auto}',
    '.bc-head h2{flex:1;margin:0;font-size:20px;font-weight:700;letter-spacing:-.01em}',
    '.bc-ib{width:44px;height:44px;border-radius:50%;border:0;background:var(--bc-card);color:var(--bc-ink);display:grid;place-items:center;cursor:pointer;box-shadow:0 1px 0 var(--bc-line)}',
    '.bc-ib svg{width:20px;height:20px}',
    '.bc-link{border:0;background:none;color:var(--bc-mute);font:inherit;font-size:14px;font-weight:600;padding:10px 8px;cursor:pointer;border-radius:12px}',
    '.bc-link:hover{color:var(--bc-ink)}',
    '.bc-body{flex:1;overflow-y:auto;overscroll-behavior:contain;padding:4px 16px 24px}',
    '.bc-wrap{max-width:720px;margin:0 auto;display:flex;flex-direction:column;gap:20px}',
    '.bc-group{background:var(--bc-card);border-radius:var(--bc-r);padding:6px 16px 16px;border:1px solid var(--bc-line)}',
    '.bc-ghead{display:flex;align-items:baseline;justify-content:space-between;gap:8px;padding:12px 0 4px}',
    '.bc-ghead strong{font-size:15px}',
    '.bc-ghead span{font-size:13px;color:var(--bc-mute)}',
    '.bc-item{display:grid;grid-template-columns:84px 1fr;gap:14px;padding:14px 0;border-bottom:1px solid var(--bc-line);animation:bc-in .22s ease both}',
    '.bc-item:last-of-type{border-bottom:0}',
    '.bc-item.is-off .bc-img,.bc-item.is-off .bc-info{opacity:.45}',
    '.bc-img{width:84px;height:84px;border-radius:18px;background:var(--bc-chip) center/cover no-repeat}',
    '.bc-info{min-width:0;display:flex;flex-direction:column;gap:4px}',
    '.bc-name{font-size:15px;font-weight:600;line-height:1.3;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}',
    '.bc-chip{align-self:flex-start;font-size:12px;font-weight:600;background:var(--bc-chip);border-radius:999px;padding:3px 10px}',
    '.bc-price{font-size:15px;font-weight:700}',
    '.bc-old{font-size:12px;color:var(--bc-mute);text-decoration:line-through;font-weight:500;margin-left:6px}',
    '.bc-row{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:4px}',
    '.bc-step{display:inline-flex;align-items:center;background:var(--bc-chip);border-radius:999px}',
    '.bc-step button{width:36px;height:36px;border:0;background:none;border-radius:50%;font-size:18px;font-weight:600;color:var(--bc-ink);cursor:pointer}',
    '.bc-step button:disabled{opacity:.3;cursor:default}',
    '.bc-step output{min-width:24px;text-align:center;font-weight:700;font-size:14px}',
    '.bc-del{border:0;background:none;color:var(--bc-mute);font:inherit;font-size:13px;font-weight:600;padding:8px;cursor:pointer;border-radius:10px}',
    '.bc-del:hover{color:var(--bc-err)}',
    '.bc-note{font-size:12px;border-radius:10px;padding:6px 10px;background:var(--bc-warn-bg);color:var(--bc-warn)}',
    '.bc-note.is-err{background:#FDECEC;color:var(--bc-err)}',
    '.bc-gbtn{margin-top:10px;width:100%}',
    '.bc-btn{height:54px;border:0;border-radius:999px;background:var(--bc-ink);color:#fff;font:inherit;font-size:16px;font-weight:700;cursor:pointer;padding:0 24px;display:inline-flex;align-items:center;justify-content:center;gap:8px;transition:transform .12s ease,opacity .12s ease}',
    '.bc-btn:active{transform:scale(.98)}',
    '.bc-btn[disabled]{opacity:.35;cursor:default}',
    '.bc-btn.is-light{background:var(--bc-chip);color:var(--bc-ink)}',
    '.bc-foot{background:var(--bc-card);border-top:1px solid var(--bc-line);padding:14px 16px calc(14px + env(safe-area-inset-bottom,0px));border-radius:28px 28px 0 0}',
    '.bc-foot-in{max-width:720px;margin:0 auto;display:flex;flex-direction:column;gap:12px}',
    '.bc-sum{display:flex;flex-direction:column;gap:6px;font-size:14px;color:var(--bc-mute)}',
    '.bc-sum div{display:flex;justify-content:space-between}',
    '.bc-sum .bc-tot{color:var(--bc-ink);font-size:18px;font-weight:800}',
    '.bc-hint{font-size:13px;color:var(--bc-mute);text-align:center;margin:0}',
    '.bc-empty{margin:12vh auto 0;max-width:320px;text-align:center;display:flex;flex-direction:column;gap:12px;align-items:center}',
    '.bc-empty .bc-circle{width:96px;height:96px;border-radius:50%;background:var(--bc-card);border:1px solid var(--bc-line);display:grid;place-items:center}',
    '.bc-empty svg{width:40px;height:40px}',
    '.bc-empty h3{margin:4px 0 0;font-size:20px}',
    '.bc-empty p{margin:0;color:var(--bc-mute);font-size:15px;line-height:1.45}',
    '.bc-skel{height:112px;border-radius:var(--bc-r);background:linear-gradient(90deg,#ECEBE7 25%,#F4F3F0 50%,#ECEBE7 75%);background-size:200% 100%;animation:bc-sh 1.2s linear infinite}',
    '.bc-toast{position:fixed;left:50%;bottom:calc(var(--bec-menu-h,64px) + 24px + env(safe-area-inset-bottom,0px));z-index:1200;transform:translate(-50%,16px);opacity:0;pointer-events:none;background:var(--bc-ink);color:#fff;border-radius:999px;padding:12px 12px 12px 20px;display:flex;align-items:center;gap:12px;font-size:14px;max-width:min(92vw,460px);transition:opacity .2s ease,transform .2s ease}',
    '.bc-toast.is-on{opacity:1;transform:translate(-50%,0);pointer-events:auto}',
    '.bc-toast button{border:0;background:rgba(255,255,255,.16);color:#fff;font:inherit;font-weight:700;font-size:13px;border-radius:999px;padding:8px 14px;cursor:pointer;white-space:nowrap}',
    '.bc-sheet-bg{position:fixed;inset:0;z-index:1100;background:rgba(0,0,0,.4);display:flex;align-items:flex-end;justify-content:center;animation:bc-fade .2s ease both}',
    '.bc-sheet{width:100%;max-width:520px;background:var(--bc-card);border-radius:28px 28px 0 0;padding:22px 20px calc(22px + env(safe-area-inset-bottom,0px));display:flex;flex-direction:column;gap:16px;animation:bc-up .24s cubic-bezier(.2,.8,.2,1) both}',
    '.bc-sheet h3{margin:0;font-size:18px}',
    '.bc-sizes{display:flex;flex-wrap:wrap;gap:10px}',
    '.bc-size{min-width:56px;height:48px;padding:0 16px;border-radius:999px;border:1.5px solid var(--bc-line);background:var(--bc-card);font:inherit;font-weight:700;cursor:pointer;color:var(--bc-ink)}',
    '.bc-size:hover{border-color:var(--bc-ink)}',
    '.bc-fab:focus-visible,.bc-btn:focus-visible,.bc-ib:focus-visible,.bc-link:focus-visible,.bc-del:focus-visible,.bc-step button:focus-visible,.bc-size:focus-visible,.bc-toast button:focus-visible{outline:3px solid #3B82F6;outline-offset:2px}',
    '@keyframes bc-in{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}',
    '@keyframes bc-fade{from{opacity:0}to{opacity:1}}',
    '@keyframes bc-up{from{transform:translateY(40px);opacity:0}to{transform:none;opacity:1}}',
    '@keyframes bc-sh{to{background-position:-200% 0}}',
    '@media(prefers-reduced-motion:reduce){.bc-panel,.bc-panel.is-open,.bc-toast,.bc-fab,.bc-btn{transition:none}.bc-item,.bc-sheet,.bc-sheet-bg,.bc-skel{animation:none}}'
  ].join('');

  var ICON = {
    bag: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 7h12l-1 13H7L6 7Z"/><path d="M9 7a3 3 0 0 1 6 0"/></svg>',
    back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>',
    wa: '<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm5.2 14.2c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .2-3.3-.7-2.8-1.2-4.6-4-4.7-4.2-.1-.2-1.1-1.5-1.1-2.8s.7-2 1-2.3c.2-.3.5-.3.7-.3h.5c.2 0 .4 0 .6.5l.8 2c.1.2.1.3 0 .5l-.3.5-.4.4c-.1.2-.3.3-.1.6.2.3.8 1.3 1.7 2.1 1.2 1 2.1 1.3 2.4 1.5.3.1.5.1.6-.1l.9-1.1c.2-.3.4-.2.6-.1l1.9.9c.3.1.5.2.5.3.1.2.1.8-.1 1.4Z"/></svg>'
  };

  function injectCSS() {
    if (document.getElementById('bc-css')) return;
    var s = document.createElement('style'); s.id = 'bc-css'; s.textContent = CSS; document.head.appendChild(s);
  }

  function build() {
    els.fab = document.createElement('button');
    els.fab.className = 'bc-fab'; els.fab.type = 'button'; els.fab.hidden = true;
    els.fab.innerHTML = ICON.bag + '<span class="bc-badge" aria-hidden="true">0</span>';
    els.fab.addEventListener('click', function () { openerEl = els.fab; open(); });

    els.panel = document.createElement('section');
    els.panel.className = 'bc-panel'; els.panel.setAttribute('role', 'dialog');
    els.panel.setAttribute('aria-modal', 'true'); els.panel.setAttribute('aria-label', 'Carrito de compras');
    els.panel.addEventListener('click', onPanelClick);

    els.toast = document.createElement('div');
    els.toast.className = 'bc-toast'; els.toast.setAttribute('role', 'status'); els.toast.setAttribute('aria-live', 'polite');

    document.body.appendChild(els.fab);
    document.body.appendChild(els.panel);
    document.body.appendChild(els.toast);

    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape') return;
      var sheet = document.querySelector('.bc-sheet-bg');
      if (sheet) { sheet.remove(); return; }
      if (state.open) close();
    });
    window.addEventListener('storage', function (e) {
      if (e.key === lsKey()) { state.items = loadLocal(); render(); emit(); }
    });
  }

  function itemHTML(i) {
    var off = i.estado === 'no_disponible';
    var max = i.stock != null && i.stock > 0 ? Math.min(i.stock, cfg.maxPorProducto) : cfg.maxPorProducto;
    var notes = '';
    if (off) notes += '<div class="bc-note is-err">Este producto ya no está disponible. No se incluye en el total.</div>';
    else if (i.precioAnterior != null && i.precioAnterior !== i.precio)
      notes += '<div class="bc-note">El precio cambió de ' + money(i.precioAnterior) + ' a ' + money(i.precio) + '.</div>';
    var bg = i.imagen ? ' style="background-image:url(\'' + esc(i.imagen).replace(/'/g, '%27') + '\')"' : '';
    return '<div class="bc-item' + (off ? ' is-off' : '') + '" data-key="' + esc(i.key) + '">' +
      '<div class="bc-img" role="img" aria-label="' + esc(i.nombre) + '"' + bg + '></div>' +
      '<div class="bc-info">' +
        '<div class="bc-name">' + esc(i.nombre) + '</div>' +
        (i.talla ? '<span class="bc-chip">Talla ' + esc(i.talla) + '</span>' : '') +
        '<div class="bc-price">' + money(i.precio) + (i.precioAnterior != null && i.precioAnterior !== i.precio ? '<span class="bc-old">' + money(i.precioAnterior) + '</span>' : '') + '</div>' +
        notes +
        '<div class="bc-row">' +
          '<div class="bc-step" role="group" aria-label="Cantidad">' +
            '<button type="button" data-act="dec" aria-label="Quitar una unidad"' + (off ? ' disabled' : '') + '>−</button>' +
            '<output aria-live="polite">' + i.cant + '</output>' +
            '<button type="button" data-act="inc" aria-label="Añadir una unidad"' + (off || i.cant >= max ? ' disabled' : '') + '>+</button>' +
          '</div>' +
          '<button type="button" class="bc-del" data-act="del">Quitar</button>' +
        '</div>' +
      '</div></div>';
  }

  function render() {
    if (!els.panel) return;
    var n = count();
    els.fab.hidden = n === 0 || state.open;
    els.fab.querySelector('.bc-badge').textContent = n > 99 ? '99+' : n;
    els.fab.setAttribute('aria-label', 'Abrir carrito, ' + plural(n, 'producto', 'productos'));
    if (!state.open) return;

    var head = '<div class="bc-head">' +
      '<button type="button" class="bc-ib" data-act="close" aria-label="Cerrar carrito">' + ICON.back + '</button>' +
      '<h2>Carrito' + (n ? ' (' + n + ')' : '') + '</h2>' +
      (n ? '<button type="button" class="bc-link" data-act="clear">Vaciar</button>' : '') + '</div>';

    var body, foot = '';
    if (state.loading) {
      body = '<div class="bc-wrap"><div class="bc-skel"></div><div class="bc-skel"></div></div>';
    } else if (!n) {
      body = '<div class="bc-empty"><div class="bc-circle">' + ICON.bag + '</div>' +
        '<h3>Tu carrito está vacío</h3><p>Cuando añadas productos de la tienda, aparecerán aquí para que hagas tu pedido.</p>' +
        '<button type="button" class="bc-btn" data-act="close">Ver la tienda</button></div>';
    } else {
      var gs = groups();
      body = '<div class="bc-wrap">' + gs.map(function (g, gi) {
        var libres = g.items.filter(function (i) { return i.estado !== 'no_disponible'; });
        return '<div class="bc-group"><div class="bc-ghead"><strong>' + esc(g.vendedor) + '</strong><span>' + plural(libres.length, 'producto', 'productos') + ' · ' + money(total(g.items)) + '</span></div>' +
          g.items.map(itemHTML).join('') +
          (gs.length > 1 ? '<button type="button" class="bc-btn bc-gbtn" data-act="order" data-g="' + gi + '"' + (libres.length ? '' : ' disabled') + '>' + ICON.wa + ' Pedir a ' + esc(g.vendedor) + '</button>' : '') +
          '</div>';
      }).join('') + '</div>';

      var libresAll = disponibles();
      foot = '<div class="bc-foot"><div class="bc-foot-in"><div class="bc-sum">' +
        '<div><span>' + plural(libresAll.reduce(function (a, i) { return a + i.cant; }, 0), 'unidad', 'unidades') + '</span><span>' + money(total()) + '</span></div>' +
        '<div class="bc-tot"><span>Total</span><span>' + money(total()) + '</span></div></div>' +
        (gs.length === 1
          ? '<button type="button" class="bc-btn" data-act="order" data-g="0"' + (libresAll.length ? '' : ' disabled') + '>' + ICON.wa + ' Pedir por WhatsApp</button>'
          : '<p class="bc-hint">Tienes productos de ' + gs.length + ' vendedores. Haz un pedido a cada uno.</p>') +
        '<p class="bc-hint">El pago y la entrega se acuerdan directamente con el vendedor.</p></div></div>';
    }

    var scroll = els.panel.querySelector('.bc-body');
    var top = scroll ? scroll.scrollTop : 0;
    els.panel.innerHTML = head + '<div class="bc-body">' + body + '</div>' + foot;
    var nb = els.panel.querySelector('.bc-body'); if (nb) nb.scrollTop = top;
  }

  function onPanelClick(e) {
    var t = e.target.closest('[data-act]'); if (!t) return;
    var act = t.getAttribute('data-act');
    var itemEl = t.closest('.bc-item');
    var key = itemEl && itemEl.getAttribute('data-key');
    var it = key ? find(key) : null;
    if (act === 'close') close();
    else if (act === 'clear') clear();
    else if (act === 'inc' && it) setQty(key, it.cant + 1);
    else if (act === 'dec' && it) setQty(key, it.cant - 1);
    else if (act === 'del' && it) remove(key);
    else if (act === 'order') checkout(parseInt(t.getAttribute('data-g'), 10));
  }

  function pickSize(product, tallas) {
    var bg = document.createElement('div'); bg.className = 'bc-sheet-bg';
    bg.innerHTML = '<div class="bc-sheet" role="dialog" aria-modal="true" aria-label="Elige tu talla">' +
      '<h3>Elige tu talla</h3><div class="bc-sizes">' +
      tallas.map(function (t) { return '<button type="button" class="bc-size" data-t="' + esc(t) + '">' + esc(t) + '</button>'; }).join('') +
      '</div><button type="button" class="bc-btn is-light" data-cancel>Cancelar</button></div>';
    bg.addEventListener('click', function (e) {
      var s = e.target.closest('.bc-size');
      if (s) { bg.remove(); add(product, { talla: s.getAttribute('data-t') }); return; }
      if (e.target === bg || e.target.hasAttribute('data-cancel')) bg.remove();
    });
    document.body.appendChild(bg);
    var first = bg.querySelector('.bc-size'); if (first) first.focus();
  }

  function toast(msg, action) {
    if (!els.toast) return;
    clearTimeout(toastTimer);
    els.toast.innerHTML = '<span>' + esc(msg) + '</span>' + (action ? '<button type="button">' + esc(action.label) + '</button>' : '');
    var b = els.toast.querySelector('button');
    if (b) b.onclick = function () { hideToast(); action.run(); };
    els.toast.classList.add('is-on');
    toastTimer = setTimeout(hideToast, action ? 5500 : 3000);
  }
  function hideToast() { if (els.toast) els.toast.classList.remove('is-on'); }

  function open() {
    if (!userId()) { cfg.onLoginRequired(); return; }
    state.open = true;
    document.documentElement.style.overflow = 'hidden';
    render();
    requestAnimationFrame(function () {
      els.panel.classList.add('is-open');
      var c = els.panel.querySelector('[data-act="close"]'); if (c) c.focus();
    });
    revalidate();
    emit();
  }

  function close() {
    state.open = false;
    els.panel.classList.remove('is-open');
    document.documentElement.style.overflow = '';
    render(); emit();
    if (openerEl && openerEl.focus) { try { openerEl.focus(); } catch (e) { /* elemento ya no existe */ } }
    openerEl = null;
  }

  /* ───────────── API pública ───────────── */
  var api = {
    init: function (options) {
      Object.keys(options || {}).forEach(function (k) { cfg[k] = options[k]; });
      if (started) return api;
      started = true;
      var go = function () { injectCSS(); build(); load(); };
      if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
      return api;
    },
    add: add,
    remove: remove,
    setQty: setQty,
    clear: clear,
    open: function () { openerEl = document.activeElement; open(); },
    close: close,
    setUser: function () { if (state.open) close(); state.lastRemoved = null; return load(); },
    count: count,
    total: function () { return total(); },
    subscribe: function (fn) { listeners.push(fn); return function () { listeners = listeners.filter(function (f) { return f !== fn; }); }; },
    getState: function () { return { items: state.items.map(function (i) { return Object.assign({}, i); }), count: count(), total: total(), open: state.open }; }
  };

  global.BECCart = api;
})(window);

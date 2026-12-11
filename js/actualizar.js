/* ===== Actualización automática (puente) =====
   La actualización real vive ahora en index.html (un solo actualizador, silencioso).
   Este archivo solo conserva window.becActualizar.revisar() por si otra parte de la app lo llama. */
(function () {
  "use strict";
  window.becActualizar = {
    revisar: function () {
      try { return window.__becUpd ? window.__becUpd.check() : Promise.resolve(); } catch (e) { return Promise.resolve(); }
    }
  };
})();

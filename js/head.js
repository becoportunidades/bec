/* ===== módulo: lite-detect ===== */
(function(){try{var c=document.documentElement,e=navigator,n=e.deviceMemory,o=e.hardwareConcurrency,a=e.connection&&e.connection.saveData,t=window.matchMedia&&matchMedia("(prefers-reduced-motion:reduce)").matches;(a||t)&&c.classList.add("lite")}catch(d){}})();
;
/* ===== módulo: red-adaptativa-js ===== */
(function(){"use strict";var d=document,H=d.documentElement,N=navigator,C=N.connection||N.mozConnection||N.webkitConnection,lvl="fast",est=null,samples=[],liteBy=!1,ready=!1,lastMsg=0,raf=0,L={fast:0,med:1,slow:2,off:3};
/* 1) Clasificar la conexion: API de red del navegador, o medicion propia si el navegador no la tiene (Safari/Firefox) */
function classify(){if(N.onLine===!1)return"off";var t=0;if(C){if(C.saveData)return"slow";var e=C.effectiveType;if(e==="slow-2g"||e==="2g")return"slow";if(e==="3g")t=1;if(typeof C.downlink=="number"&&C.downlink>0){if(C.downlink<.8)return"slow";if(C.downlink<2)t=Math.max(t,1)}if(typeof C.rtt=="number"&&C.rtt>0){if(C.rtt>=1200)return"slow";if(C.rtt>=500)t=Math.max(t,1)}return t?"med":"fast"}if(est!==null)return est<.8?"slow":est<2?"med":"fast";return"fast"}
function sample(b,ms){if(C||!(b>=4e4)||!(ms>=30))return;samples.push(b*8/ms/1e3);samples.length>8&&samples.shift();var a=samples.slice().sort(function(x,y){return x-y});est=a[a.length>>1];apply()}
try{if(window.PerformanceObserver){var po=new PerformanceObserver(function(l){l.getEntries().forEach(function(r){sample(r.transferSize,r.responseEnd-r.responseStart)})});po.observe({type:"resource",buffered:!0});try{var nv=performance.getEntriesByType("navigation")[0];nv&&sample(nv.transferSize,nv.responseEnd-nv.responseStart)}catch(e){}}}catch(e){}
/* 2) Aplicar: clases en <html> y modo ligero cuando la red es lenta */
function apply(){var n=classify(),p=lvl;lvl=n;H.setAttribute("data-net",n);H.classList.toggle("net-slow",n==="slow");H.classList.toggle("net-med",n==="med");H.classList.toggle("net-off",n==="off");var w=n==="slow"||n==="off";if(w&&!H.classList.contains("lite")){H.classList.add("lite");liteBy=!0}else if(!w&&liteBy){H.classList.remove("lite");liteBy=!1}window.becNet={level:n,effectiveType:C&&C.effectiveType||null,downlink:C&&C.downlink||est};if(p!==n){try{d.dispatchEvent(new CustomEvent("becnet",{detail:n}))}catch(e){}notify(p,n)}tune()}
function say(m){var t=Date.now();if(t-lastMsg<15e3)return;lastMsg=t;try{typeof soon2=="function"&&soon2(m)}catch(e){}}
function notify(p,n){if(!ready||n==="off"||p==="off")return;if(L[n]>L[p]&&n==="slow")say("Conexión lenta: modo ligero activado");else if(n==="fast"&&L[p]>=2)say("Conexión recuperada: carga normal")}
/* 3) Imagenes y videos acordes a la red */
function tune(){raf||(raf=requestAnimationFrame(function(){raf=0;var a=d.querySelectorAll("img:not([data-nt]),video:not([data-nt])"),i,e;for(i=0;i<a.length;i++){e=a[i];e.setAttribute("data-nt","1");if(e.tagName==="IMG"){e.getAttribute("decoding")||(e.decoding="async");lvl!=="fast"&&(e.getAttribute("loading")||(e.loading="lazy"),e.getAttribute("fetchpriority")||e.setAttribute("fetchpriority","low"))}else lvl!=="fast"&&(e.preload="none",e.removeAttribute("autoplay"))}}))}
try{new MutationObserver(function(m){for(var i=0;i<m.length;i++)if(m[i].addedNodes.length){tune();return}}).observe(H,{childList:!0,subtree:!0})}catch(e){}
/* 4) Consultas periodicas (chat, sesion): mas espaciadas con red lenta, en pausa sin conexion */
var si=window.setInterval;window.setInterval=function(f,ms){var a=Array.prototype.slice.call(arguments);if(typeof f==="function"&&ms>=1e4){var k=0;a[0]=function(){if(lvl==="off")return;var e=lvl==="slow"?3:lvl==="med"?2:1;if(++k%e)return;return f.apply(this,arguments)}}return si.apply(window,a)};
/* 5) Reaccionar cuando la conexion cambie */
C&&C.addEventListener&&C.addEventListener("change",apply);window.addEventListener("online",apply);window.addEventListener("offline",apply);apply();window.addEventListener("load",function(){setTimeout(function(){ready=!0;apply();lvl==="slow"&&say("Conexión lenta: modo ligero activado")},1200)})})();
;

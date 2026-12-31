// Primero la red, para no quedarse con una versión vieja; sin conexión, lo guardado.
const C = "faen-21";
const BASE = ["./", "app.js", "estilo.css", "manifest.webmanifest", "base/almacen.js", "base/modelo.js", "base/fotos.js", "base/docs.js", "base/doc_nuevo.js", "base/apuntes.js", "base/copia.js", "base/remoto_claude.js", "base/remoto_drive.js", "sitio/google.js", "iconos/192.png", "cuaderno/cuaderno.js", "cuaderno/cuaderno.css", "cuaderno/hojas.js", "cuaderno/preguntas.js", "cuaderno/borrador.js", "cuaderno/seguir.js", "cuaderno/outline.js", "cuaderno/outline_vista.js", "cuaderno/outline.css", "cuaderno/pasar.js", "cuaderno/punteo.js", "constelacion/constelacion.js", "constelacion/constelacion.css", "constelacion/cruces.js"];
self.addEventListener("install", e => { self.skipWaiting(); e.waitUntil(caches.open(C).then(c => c.addAll(BASE.map(u => new Request(u, { cache: "reload" }))))); });
self.addEventListener("activate", e => e.waitUntil(caches.keys().then(L => Promise.all(L.filter(k => k !== C).map(k => caches.delete(k)))).then(() => clients.claim())));
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin) return;
  // Lo compartido desde otra app llega en la dirección: la página se pide sin eso, para que el texto no salga del celular.
  const pedido = e.request.mode === "navigate" && u.search ? new Request(u.pathname) : e.request;
  // El servidor deja guardar los archivos 10 minutos: se pregunta siempre, para no mezclar una versión vieja con una nueva.
  e.respondWith(fetch(pedido, { cache: "no-cache" }).then(r => { if (r.ok && !u.search) { const k = r.clone(); caches.open(C).then(c => c.put(e.request, k)); } return r; })
    .catch(async () => await caches.match(e.request, { ignoreSearch: true }) || (e.request.mode === "navigate" ? caches.match("./") : Response.error())));
});

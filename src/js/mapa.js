// Mapa de viajes de FAEN (Leaflet + mapas de OpenStreetMap o CARTO)
(function () {
  var el = document.getElementById("mapa"), datos = document.getElementById("mapa-datos");
  if (!el || !datos || !window.L) return;
  var puntos = JSON.parse(datos.textContent);
  var d = document.documentElement;
  function oscuro() {
    var t = d.getAttribute("data-tema");
    return t ? t === "oscuro" : matchMedia("(prefers-color-scheme: dark)").matches;
  }
  // En el celular se mueve con dos dedos, para que un dedo siga bajando la página
  var mapa = L.map(el, { scrollWheelZoom: false, zoomSnap: 0.25, dragging: !L.Browser.mobile, tap: !L.Browser.mobile });
  // Con clave de CARTO (site.json → claveCarto) usa su mapa sobrio; sin clave, el de OpenStreetMap.
  var clave = el.dataset.carto;
  if (!clave) el.classList.add("mapa-osm");
  function capa() {
    var osm = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>';
    if (!clave) return L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 18, attribution: osm });
    return L.tileLayer("https://basemaps.cartocdn.com/" + (oscuro() ? "dark_all" : "light_all") + "/{z}/{x}/{y}{r}.png?key=" + encodeURIComponent(clave), {
      maxZoom: 18, attribution: osm + ' &copy; <a href="https://carto.com/attributions">CARTO</a>',
    });
  }
  var base = capa().addTo(mapa);
  // Si cambia el modo claro/oscuro, cambia el mapa
  new MutationObserver(function () { mapa.removeLayer(base); base = capa().addTo(mapa); })
    .observe(d, { attributes: true, attributeFilter: ["data-tema"] });

  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }

  // Recorrido del diario de Erasmus, en orden
  var ruta = [];
  puntos.forEach(function (p) {
    p.t.forEach(function (t) { if (/erasmus/i.test(t.s)) ruta.push({ f: t, ll: [p.la, p.lo] }); });
  });
  // en el orden de la serie (o por fecha)
  ruta.sort(function (a, b) { return a.f.o - b.f.o || a.f.d - b.f.d; });
  if (ruta.length > 1)
    L.polyline(ruta.map(function (r) { return r.ll; }), { className: "ruta", color: "#960018", weight: 2, opacity: .75, dashArray: "4 7" }).addTo(mapa);

  var marcadores = [];
  puntos.forEach(function (p, k) {
    var icono = L.divIcon({
      className: "", iconSize: [30, 30], iconAnchor: [15, 15], popupAnchor: [0, -14],
      html: '<span class="punto" style="--d:' + (k * 0.06).toFixed(2) + 's">' + p.t.length + "</span>",
    });
    var html = '<p class="popup-lugar">' + esc(p.n) + '</p><ul class="popup-lista">' +
      p.t.map(function (t) { return '<li><a href="' + t.u + '">' + esc(t.t) + "</a><small>" + esc(t.f) + "</small></li>"; }).join("") + "</ul>";
    var m = L.marker([p.la, p.lo], { icon: icono, title: p.n, alt: p.n, keyboard: true }).bindPopup(html, { maxWidth: 280 }).addTo(mapa);
    m.region = p.r;
    marcadores.push(m);
  });

  function encuadrar(region) {
    var ms = marcadores.filter(function (m) { return !region || m.region === region; });
    if (!ms.length) ms = marcadores;
    mapa.flyToBounds(L.latLngBounds(ms.map(function (m) { return m.getLatLng(); })).pad(0.18), { duration: 1.1, maxZoom: 8 });
  }
  var botones = document.querySelectorAll(".mapa-regiones .chip");
  botones.forEach(function (b) {
    b.addEventListener("click", function () {
      botones.forEach(function (x) { x.setAttribute("aria-pressed", x === b ? "true" : "false"); });
      encuadrar(b.dataset.region);
    });
  });
  // Si no hay puntos en Argentina, oculta ese botón
  ["Argentina", "Europa"].forEach(function (r) {
    if (!marcadores.some(function (m) { return m.region === r; }))
      botones.forEach(function (b) { if (b.dataset.region === r) b.hidden = true; });
  });
  var inicial = marcadores.some(function (m) { return m.region === "Europa"; }) ? "Europa" : "";
  var ms0 = marcadores.filter(function (m) { return !inicial || m.region === inicial; });
  mapa.fitBounds(L.latLngBounds(ms0.map(function (m) { return m.getLatLng(); })).pad(0.18), { maxZoom: 8 });
  // En la compu, la rueda del mouse hace zoom solo después de tocar el mapa
  mapa.on("focus click", function () { mapa.scrollWheelZoom.enable(); });
  mapa.on("blur mouseout", function () { mapa.scrollWheelZoom.disable(); });
})();

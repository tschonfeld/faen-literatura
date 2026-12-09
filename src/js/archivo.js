// Archivo de FAEN: filtros combinables (sección + etiquetas) sobre la línea de tiempo.
// El estado queda en la dirección (?seccion=…&etiqueta=…), así se puede compartir.
(function () {
  var secs = document.querySelectorAll("[data-seccion]");
  var ets = document.querySelectorAll("[data-etiqueta]");
  var hitos = document.querySelectorAll(".hito");
  var estado = document.getElementById("filtro-estado");
  var vacio = document.getElementById("sin-resultados");
  var sel = { seccion: null, etiquetas: [] };

  var q = new URLSearchParams(location.search);
  sel.seccion = q.get("seccion");
  sel.etiquetas = q.getAll("etiqueta");

  function aplicar(guardar) {
    secs.forEach(function (b) { b.setAttribute("aria-pressed", b.dataset.seccion === sel.seccion ? "true" : "false"); });
    ets.forEach(function (b) { b.setAttribute("aria-pressed", sel.etiquetas.indexOf(b.dataset.etiqueta) >= 0 ? "true" : "false"); });
    var n = 0;
    hitos.forEach(function (h) {
      var s = h.dataset.secciones.split("|"), e = h.dataset.etiquetas.split("|");
      var ok = (!sel.seccion || s.indexOf(sel.seccion) >= 0) &&
        sel.etiquetas.every(function (x) { return e.indexOf(x) >= 0; });
      h.hidden = !ok;
      if (ok) { n++; h.classList.add("visto"); }
    });
    // Oculta meses y años vacíos
    document.querySelectorAll(".mes, .anio").forEach(function (g) {
      g.hidden = !g.querySelector(".hito:not([hidden])");
    });
    document.querySelectorAll(".anios a").forEach(function (a) {
      var g = document.querySelector(a.getAttribute("href"));
      a.hidden = !!(g && g.hidden);
    });
    var hay = sel.seccion || sel.etiquetas.length;
    estado.hidden = !hay;
    if (hay) estado.querySelector("span").textContent = n + (n === 1 ? " texto" : " textos") + " con " +
      [sel.seccion].concat(sel.etiquetas).filter(Boolean).map(function (x) { return "«" + x + "»"; }).join(" + ") + ".";
    vacio.hidden = n > 0;
    if (guardar) {
      var u = new URLSearchParams();
      if (sel.seccion) u.set("seccion", sel.seccion);
      sel.etiquetas.forEach(function (x) { u.append("etiqueta", x); });
      history.replaceState(null, "", location.pathname + (u.toString() ? "?" + u : ""));
    }
  }

  secs.forEach(function (b) {
    b.addEventListener("click", function () {
      sel.seccion = sel.seccion === b.dataset.seccion ? null : b.dataset.seccion; aplicar(true);
    });
  });
  ets.forEach(function (b) {
    b.addEventListener("click", function () {
      var e = b.dataset.etiqueta, k = sel.etiquetas.indexOf(e);
      if (k >= 0) sel.etiquetas.splice(k, 1); else sel.etiquetas.push(e);
      aplicar(true);
    });
  });
  document.getElementById("limpiar").addEventListener("click", function () {
    sel = { seccion: null, etiquetas: [] }; aplicar(true);
  });
  aplicar(false);

  // Marca el año que se está viendo
  var links = document.querySelectorAll(".anios a");
  if ("IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting) return;
        links.forEach(function (a) { a.classList.toggle("activo", a.getAttribute("href") === "#" + e.target.id); });
      });
    }, { rootMargin: "-30% 0px -60% 0px" });
    document.querySelectorAll(".anio").forEach(function (a) { io.observe(a); });
  }
})();

// Buscador de FAEN: busca en títulos, secciones, etiquetas y texto de los posts.
(function () {
  var input = document.getElementById("q");
  var lista = document.getElementById("resultados");
  var estado = document.getElementById("estado");
  var sug = document.getElementById("sugerencias");
  var posts = null;

  // Sin tildes ni mayúsculas: "schweblín" encuentra "Schweblin"
  function norm(s) {
    return (s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
  }
  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
    });
  }
  // Marca las palabras buscadas dentro de un texto (respetando tildes del original)
  function marcar(txt, palabras) {
    var n = norm(txt), out = "", i = 0;
    var rangos = [];
    palabras.forEach(function (p) {
      var j = n.indexOf(p);
      while (j !== -1) { rangos.push([j, j + p.length]); j = n.indexOf(p, j + p.length); }
    });
    rangos.sort(function (a, b) { return a[0] - b[0]; });
    rangos.forEach(function (r) {
      if (r[0] < i) return;
      out += esc(txt.slice(i, r[0])) + "<mark>" + esc(txt.slice(r[0], r[1])) + "</mark>";
      i = r[1];
    });
    return out + esc(txt.slice(i));
  }
  // Fragmento del texto alrededor de la primera coincidencia
  function fragmento(txt, palabras) {
    var n = norm(txt), pos = -1;
    palabras.forEach(function (p) { var j = n.indexOf(p); if (j !== -1 && (pos === -1 || j < pos)) pos = j; });
    if (pos === -1) return txt.slice(0, 180) + (txt.length > 180 ? "…" : "");
    var ini = Math.max(0, pos - 80), fin = Math.min(txt.length, pos + 140);
    while (ini > 0 && txt[ini] !== " ") ini--;
    while (fin < txt.length && txt[fin] !== " ") fin++;
    return (ini > 0 ? "…" : "") + txt.slice(ini, fin).trim() + (fin < txt.length ? "…" : "");
  }

  function buscar() {
    var q = input.value.trim();
    var url = new URL(location.href);
    if (q) url.searchParams.set("q", q); else url.searchParams.delete("q");
    history.replaceState(null, "", url);
    if (!posts) return;
    var palabras = norm(q).split(/\s+/).filter(function (w) { return w.length > 1; });
    if (!palabras.length) {
      lista.innerHTML = ""; estado.textContent = ""; sug.hidden = false; return;
    }
    sug.hidden = true;
    var res = [];
    posts.forEach(function (p) {
      var t = norm(p.t), meta = norm(p.s.concat(p.e).join(" ")), x = norm(p.x);
      var puntos = 0;
      for (var k = 0; k < palabras.length; k++) {
        var w = palabras[k], pp = 0;
        if (t.indexOf(w) !== -1) pp += 10;
        if (meta.indexOf(w) !== -1) pp += 5;
        if (x.indexOf(w) !== -1) pp += 1 + Math.min(4, x.split(w).length - 2);
        if (!pp) return; // todas las palabras tienen que aparecer
        puntos += pp;
      }
      res.push({ p: p, puntos: puntos });
    });
    res.sort(function (a, b) { return b.puntos - a.puntos; });
    estado.textContent = res.length
      ? res.length + (res.length === 1 ? " texto encontrado" : " textos encontrados")
      : "No encontramos textos con «" + q + "». Probá con otra palabra.";
    lista.innerHTML = res.map(function (r) {
      var p = r.p;
      return '<li><a class="item" href="' + esc(p.u) + '">' +
        '<span class="item-fecha">' + esc(p.f) + "</span>" +
        '<span class="item-tit">' + marcar(p.t, palabras) + "</span>" +
        '<span class="item-ext">' + marcar(fragmento(p.x, palabras), palabras) + "</span></a>" +
        (p.s.length ? '<p class="etiquetas">' + p.s.map(function (s) { return esc(s); }).join(" · ") + "</p>" : "") +
        "</li>";
    }).join("");
  }

  var espera;
  input.addEventListener("input", function () { clearTimeout(espera); espera = setTimeout(buscar, 120); });
  input.form.addEventListener("submit", function (e) { e.preventDefault(); buscar(); });

  var inicial = new URLSearchParams(location.search).get("q");
  if (inicial) input.value = inicial;
  estado.textContent = inicial ? "Buscando…" : "";

  fetch("/buscar.json")
    .then(function (r) { return r.json(); })
    .then(function (d) { posts = d; buscar(); })
    .catch(function () { estado.textContent = "No se pudo cargar el buscador. Probá recargar la página."; });
})();

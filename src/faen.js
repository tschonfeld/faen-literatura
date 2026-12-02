// FAEN: modo oscuro, tamaño de letra, barra de progreso y compartir.
(function () {
  var d = document.documentElement;
  function guardar(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }

  // Modo claro / oscuro
  var tema = document.getElementById("tema");
  var oscuroSistema = window.matchMedia && matchMedia("(prefers-color-scheme: dark)");
  function esOscuro() {
    var t = d.getAttribute("data-tema");
    return t ? t === "oscuro" : !!(oscuroSistema && oscuroSistema.matches);
  }
  function rotular() {
    if (tema) tema.setAttribute("aria-label", esOscuro() ? "Cambiar a modo claro" : "Cambiar a modo oscuro");
  }
  if (tema) tema.addEventListener("click", function () {
    var nuevo = esOscuro() ? "claro" : "oscuro";
    d.setAttribute("data-tema", nuevo); guardar("faen-tema", nuevo); rotular();
  });
  rotular();

  // Tamaño de letra (de -2 a +4 pasos)
  var letra = 0;
  try { letra = +localStorage.getItem("faen-letra") || 0; } catch (e) {}
  document.querySelectorAll("[data-letra]").forEach(function (b) {
    b.addEventListener("click", function () {
      letra = Math.max(-2, Math.min(4, letra + +b.getAttribute("data-letra")));
      d.style.setProperty("--letra-extra", letra * 2 + "px"); guardar("faen-letra", letra);
    });
  });

  // Barra de progreso de lectura
  var barra = document.getElementById("progreso");
  var texto = document.querySelector(".nota .texto");
  if (barra && texto) {
    var pend = false;
    var medir = function () {
      pend = false;
      var r = texto.getBoundingClientRect();
      var total = r.height - innerHeight * 0.6;
      var p = total > 0 ? Math.min(1, Math.max(0, -r.top / total)) : 1;
      barra.style.transform = "scaleX(" + p + ")";
    };
    addEventListener("scroll", function () { if (!pend) { pend = true; requestAnimationFrame(medir); } }, { passive: true });
    addEventListener("resize", medir); medir();
  }

  // Copiar enlace
  document.querySelectorAll(".copiar").forEach(function (b) {
    b.addEventListener("click", function () {
      var ok = function () { var t = b.textContent; b.textContent = "¡Copiado!"; setTimeout(function () { b.textContent = t; }, 1800); };
      if (navigator.clipboard) navigator.clipboard.writeText(b.dataset.url).then(ok, function () { prompt("Copiá el enlace:", b.dataset.url); });
      else prompt("Copiá el enlace:", b.dataset.url);
    });
  });
  // Compartir del sistema (celulares)
  if (navigator.share) document.querySelectorAll(".nativo").forEach(function (b) {
    b.hidden = false;
    b.addEventListener("click", function () {
      navigator.share({ title: b.dataset.titulo, url: b.dataset.url }).catch(function () {});
    });
  });
})();

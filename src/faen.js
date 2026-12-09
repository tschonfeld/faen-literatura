// FAEN: modo oscuro, menú, animaciones, letra, progreso, compartir,
// carrusel de portada, reacciones, notas al pie y visor de fotos.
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

  var anima = d.classList.contains("anima");

  // ---------- Menú ----------
  var menu = document.querySelector(".menu");
  var abrir = document.getElementById("menu-abrir");
  function cerrarMenu() { if (menu) { menu.classList.remove("abierto"); abrir && abrir.setAttribute("aria-expanded", "false"); } }
  if (abrir) {
    abrir.addEventListener("click", function () {
      var a = menu.classList.toggle("abierto");
      abrir.setAttribute("aria-expanded", a ? "true" : "false");
    });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") cerrarMenu(); });
    document.addEventListener("click", function (e) { if (!menu.contains(e.target)) cerrarMenu(); });
  }
  // Marca la sección actual
  document.querySelectorAll(".menu a").forEach(function (a) {
    var h = a.getAttribute("href");
    if (h && h !== "/" && location.pathname.indexOf(h) === 0) a.setAttribute("aria-current", "page");
  });
  // Al bajar, aparece "FAEN" chiquito en el menú
  var cab = document.getElementById("cabecera");
  if (cab && menu && "IntersectionObserver" in window) {
    new IntersectionObserver(function (es) {
      menu.classList.toggle("fijo", !es[0].isIntersecting);
    }).observe(cab);
  }

  // ---------- Aparecer al hacer scroll ----------
  var revelar = document.querySelectorAll(".revelar");
  if (anima && "IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (es) {
      var n = 0;
      es.forEach(function (e) {
        if (!e.isIntersecting) return;
        e.target.style.setProperty("--retardo", Math.min(n++ * 0.07, 0.35) + "s");
        e.target.classList.add("visto");
        io.unobserve(e.target);
      });
    }, { rootMargin: "0px 0px -8% 0px" });
    revelar.forEach(function (el) { io.observe(el); });
  } else revelar.forEach(function (el) { el.classList.add("visto"); });

  // ---------- Carrusel "Del archivo" ----------
  var rota = document.querySelector(".rota");
  if (rota) {
    var items = rota.querySelectorAll(".rota-item");
    var barraR = rota.querySelector(".rota-barra span");
    var dur = 8000, i = 0, pasado = 0, pausa = false;
    function mostrar(k, animar) {
      items[i].hidden = true; items[i].classList.remove("activo", "entra");
      i = (k + items.length) % items.length;
      items[i].hidden = false; items[i].classList.add("activo");
      if (animar) { void items[i].offsetWidth; items[i].classList.add("entra"); }
      pasado = 0;
    }
    // Empieza en uno distinto cada día
    if (items.length) mostrar(Math.floor(Date.now() / 864e5) % items.length, false);
    rota.querySelectorAll("[data-rota]").forEach(function (b) {
      b.addEventListener("click", function () { mostrar(i + +b.dataset.rota, true); });
    });
    ["mouseenter", "focusin"].forEach(function (ev) { rota.addEventListener(ev, function () { pausa = true; }); });
    ["mouseleave", "focusout"].forEach(function (ev) { rota.addEventListener(ev, function () { pausa = false; }); });
    if (anima && items.length > 1) {
      var antes = performance.now();
      (function paso(t) {
        var dt = t - antes; antes = t;
        if (!pausa && !document.hidden) {
          pasado += Math.min(dt, 100);
          if (pasado >= dur) mostrar(i + 1, true);
          if (barraR) barraR.style.transform = "scaleX(" + pasado / dur + ")";
        }
        requestAnimationFrame(paso);
      })(antes);
    }
  }

  // ---------- Reacciones (contador gratuito abacus.jasoncameron.dev) ----------
  var reac = document.querySelector(".reacciones");
  if (reac) {
    var API = "https://abacus.jasoncameron.dev";
    var esp = reac.dataset.espacio, clave = reac.dataset.clave;
    reac.querySelectorAll(".reac").forEach(function (b) {
      var tipo = b.dataset.tipo, k = clave + "-" + tipo, local = "faen-reac-" + k;
      var n = b.querySelector(".reac-n");
      var ya = false;
      try { ya = !!localStorage.getItem(local); } catch (e) {}
      if (ya) b.setAttribute("aria-pressed", "true");
      fetch(API + "/get/" + esp + "/" + k).then(function (r) { return r.ok ? r.json() : { value: 0 }; })
        .then(function (j) { if (j.value) n.textContent = j.value; }).catch(function () {});
      b.addEventListener("click", function () {
        if (b.getAttribute("aria-pressed") === "true") return;
        b.setAttribute("aria-pressed", "true");
        try { localStorage.setItem(local, "1"); } catch (e) {}
        n.textContent = (+n.textContent || 0) + 1;
        b.classList.remove("pop"); void b.offsetWidth; b.classList.add("pop");
        if (anima) chispas(b);
        fetch(API + "/hit/" + esp + "/" + k).then(function (r) { return r.json(); })
          .then(function (j) { if (j.value) n.textContent = j.value; }).catch(function () {});
      });
    });
  }
  function chispas(b) {
    var emoji = b.querySelector(".reac-emoji").textContent;
    for (var c = 0; c < 6; c++) {
      var s = document.createElement("span");
      s.className = "chispa"; s.textContent = emoji; s.setAttribute("aria-hidden", "true");
      var ang = -Math.PI / 2 + (c - 2.5) * 0.45;
      s.style.setProperty("--dx", Math.cos(ang) * (34 + Math.random() * 18) + "px");
      s.style.setProperty("--dy", Math.sin(ang) * (34 + Math.random() * 18) + "px");
      b.appendChild(s);
      setTimeout(function (x) { x.remove(); }, 950, s);
    }
  }

  // ---------- Notas al pie emergentes ----------
  var globo = null, refActiva = null;
  function cerrarGlobo() {
    if (!globo) return;
    globo.classList.remove("visible");
    if (refActiva) refActiva.setAttribute("aria-expanded", "false");
    var g = globo; globo = null; refActiva = null;
    setTimeout(function () { g.remove(); }, 250);
  }
  document.querySelectorAll(".footnote-ref a").forEach(function (a) {
    var id = decodeURIComponent(a.getAttribute("href").slice(1));
    var li = document.getElementById(id);
    if (!li) return;
    a.setAttribute("aria-expanded", "false");
    a.setAttribute("aria-label", "Nota " + a.textContent);
    a.addEventListener("click", function (e) {
      e.preventDefault();
      if (refActiva === a) { cerrarGlobo(); return; }
      cerrarGlobo();
      var g = document.createElement("div");
      g.className = "globo"; g.setAttribute("role", "note");
      var copia = li.cloneNode(true);
      copia.querySelectorAll(".nota-volver").forEach(function (x) { x.remove(); });
      g.innerHTML = '<span class="globo-num">Nota ' + a.textContent + "</span>" + copia.innerHTML;
      document.body.appendChild(g);
      var r = a.getBoundingClientRect(), w = g.offsetWidth, h = g.offsetHeight;
      var x = Math.max(12, Math.min(innerWidth - w - 12, r.left + r.width / 2 - w / 2));
      var arriba = r.top > h + 70;
      g.style.left = x + scrollX + "px";
      g.style.top = (arriba ? r.top - h - 12 : r.bottom + 12) + scrollY + "px";
      g.style.setProperty("--flecha", Math.max(10, Math.min(w - 20, r.left + r.width / 2 - x - 5)) + "px");
      if (!arriba) g.classList.add("abajo");
      requestAnimationFrame(function () { g.classList.add("visible"); });
      globo = g; refActiva = a; a.setAttribute("aria-expanded", "true");
    });
  });
  document.addEventListener("click", function (e) {
    if (globo && !globo.contains(e.target) && !(refActiva && refActiva.contains(e.target))) cerrarGlobo();
  });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") cerrarGlobo(); });
  addEventListener("resize", cerrarGlobo);

  // ---------- Visor de fotos (galería y Sobre FAEN) ----------
  var fotos = document.querySelectorAll(".foto-abrir");
  if (fotos.length && window.HTMLDialogElement) {
    var visor = document.createElement("dialog");
    visor.className = "modal visor";
    visor.innerHTML = '<button type="button" class="modal-cerrar" aria-label="Cerrar">×</button><img alt=""><p></p>';
    document.body.appendChild(visor);
    visor.querySelector(".modal-cerrar").addEventListener("click", function () { visor.close(); });
    visor.addEventListener("click", function (e) { if (e.target === visor) visor.close(); });
    fotos.forEach(function (b) {
      b.addEventListener("click", function () {
        var img = visor.querySelector("img");
        img.src = b.dataset.src; img.alt = b.dataset.epigrafe || "";
        visor.querySelector("p").textContent = b.dataset.epigrafe || "";
        visor.showModal();
      });
    });
  }
  // Filtro de la galería por lugar
  document.querySelectorAll(".galeria-filtro .chip").forEach(function (c, _, todos) {
    c.addEventListener("click", function () {
      todos.forEach(function (x) { x.setAttribute("aria-pressed", x === c ? "true" : "false"); });
      var l = c.dataset.lugar;
      document.querySelectorAll(".galeria-grid figure").forEach(function (f) {
        f.hidden = !!l && f.dataset.lugar !== l;
      });
    });
  });
})();

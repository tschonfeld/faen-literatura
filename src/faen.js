// FAEN: menú, opciones de lectura, filtros de la portada, guardados,
// índice, volver arriba, retomar la lectura, barra de progreso, compartir,
// animaciones, carrusel de portada, reacciones, notas al pie y visor de fotos.
(function () {
  var d = document.documentElement;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  function leer(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function guardar(k, v) { try { v === "" || v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) {} }
  function leerJSON(k, def) { try { return JSON.parse(leer(k)) || def; } catch (e) { return def; } }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
    });
  }

  /* ---------- Menú: sombra al bajar ---------- */
  var menu = $(".menu");
  var cabecera = $(".cabecera");
  function alBajar() {
    if (!menu || !cabecera) return;
    menu.classList.toggle("pegado", cabecera.getBoundingClientRect().bottom <= 0 || getComputedStyle(cabecera).display === "none");
  }

  /* ---------- Cajón (menú del celular) ---------- */
  var cajon = $("#cajon"), abrir = $(".menu-abrir");
  function cerrarCajon() {
    if (!cajon || cajon.hidden) return;
    cajon.hidden = true; document.body.classList.remove("trabado");
    abrir.setAttribute("aria-expanded", "false"); abrir.focus();
  }
  if (cajon && abrir) {
    // marca la página actual
    $$(".cajon-lista a", cajon).forEach(function (a) {
      if (a.getAttribute("href") === location.pathname) a.setAttribute("aria-current", "page");
    });
    abrir.addEventListener("click", function () {
      cajon.hidden = false; document.body.classList.add("trabado");
      abrir.setAttribute("aria-expanded", "true");
      $(".cajon-cerrar", cajon).focus();
    });
    $$("[data-cerrar]", cajon).forEach(function (b) { b.addEventListener("click", cerrarCajon); });
    // el foco no se escapa del cajón mientras está abierto
    cajon.addEventListener("keydown", function (e) {
      if (e.key !== "Tab") return;
      var f = $$("a,button,input", $(".cajon-panel", cajon));
      if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
    });
  }

  /* ---------- Menú «Explorar» (computadora) ---------- */
  var explorar = $("#explorar"), botonEx = $(".menu-explorar");
  if (explorar && botonEx) {
    var abrirExplorar = function (abre) { explorar.hidden = !abre; botonEx.setAttribute("aria-expanded", String(abre)); };
    botonEx.addEventListener("click", function () { abrirExplorar(explorar.hidden); });
    document.addEventListener("click", function (e) { if (!e.target.closest(".menu-mas")) abrirExplorar(false); });
    botonEx.parentNode.addEventListener("focusout", function (e) {
      if (e.relatedTarget && !this.contains(e.relatedTarget)) abrirExplorar(false);
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && !explorar.hidden) { abrirExplorar(false); botonEx.focus(); }
    });
  }

  /* ---------- Cita del día: cambia una vez por día ---------- */
  var citas = $$(".cita-dia blockquote");
  if (citas.length > 1) {
    var hoy = new Date(), dia = Math.floor(Date.UTC(hoy.getFullYear(), hoy.getMonth(), hoy.getDate()) / 864e5);
    citas.forEach(function (c, i) { c.hidden = i !== dia % citas.length; });
  }

  /* ---------- Opciones de lectura ---------- */
  var panel = $("#opciones"), botonOp = $(".menu-opciones");
  var oscuroSistema = window.matchMedia && matchMedia("(prefers-color-scheme: dark)");
  var color = $('meta[name="theme-color"]');
  var letra = +leer("faen-letra") || 0;

  function aplicar(pref, valor) {
    var attr = "data-" + pref;
    if (valor) d.setAttribute(attr, valor); else d.removeAttribute(attr);
    guardar("faen-" + pref, valor);
    marcarOpciones();
  }
  function marcarOpciones() {
    $$(".op-grupo[data-pref]").forEach(function (g) {
      var actual = d.getAttribute("data-" + g.getAttribute("data-pref")) || "";
      $$("button", g).forEach(function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-valor") === actual)); });
    });
    var out = $("#letra-valor");
    if (out) out.textContent = Math.round((18 + letra * 2) / 18 * 100) + "%";
    if (color) {
      var t = d.getAttribute("data-tema");
      var oscuro = t ? t === "oscuro" : !!(oscuroSistema && oscuroSistema.matches);
      color.setAttribute("content", oscuro ? "#191412" : "#960018");
    }
  }
  function abrirOpciones(abre) {
    if (!panel) return;
    panel.hidden = !abre;
    botonOp.setAttribute("aria-expanded", String(abre));
    if (abre) { marcarOpciones(); var p = $("button[aria-pressed=true]", panel) || $("button", panel); p.focus(); }
  }
  if (panel && botonOp) {
    botonOp.addEventListener("click", function (e) { e.stopPropagation(); abrirOpciones(panel.hidden); });
    $$(".op-grupo[data-pref] button", panel).forEach(function (b) {
      b.addEventListener("click", function () {
        aplicar(b.parentNode.getAttribute("data-pref"), b.getAttribute("data-valor"));
      });
    });
    $$("[data-letra]", panel).forEach(function (b) {
      b.addEventListener("click", function () {
        letra = Math.max(-2, Math.min(5, letra + +b.getAttribute("data-letra")));
        d.style.setProperty("--letra-extra", letra * 2 + "px");
        guardar("faen-letra", letra || "");
        marcarOpciones();
      });
    });
    $(".op-reset", panel).addEventListener("click", function () {
      ["tema", "interlineado", "fuente"].forEach(function (p) { aplicar(p, ""); });
      letra = 0; d.style.removeProperty("--letra-extra"); guardar("faen-letra", ""); marcarOpciones();
    });
    document.addEventListener("click", function (e) {
      if (!panel.hidden && !panel.contains(e.target) && e.target !== botonOp) abrirOpciones(false);
    });
    $$(".abrir-opciones").forEach(function (b) {
      b.addEventListener("click", function (e) {
        e.stopPropagation();
        scrollTo({ top: Math.min(scrollY, menu.offsetTop), behavior: "smooth" });
        abrirOpciones(true);
      });
    });
    if (oscuroSistema && oscuroSistema.addEventListener) oscuroSistema.addEventListener("change", marcarOpciones);
    marcarOpciones();
  }

  document.addEventListener("keydown", function (e) {
    if (e.key !== "Escape") return;
    if (cajon && !cajon.hidden) cerrarCajon();
    if (panel && !panel.hidden) { abrirOpciones(false); botonOp.focus(); }
    if (indice && !indice.hidden) mostrarIndice(false);
  });

  /* ---------- Filtros y «Cargar más» ---------- */
  $$(".tarjetas[data-paginar]").forEach(function (lista) {
    var paso = +lista.getAttribute("data-paginar") || 12;
    var tarjetas = $$(".tarjeta", lista);
    var bloque = lista.closest(".bloque") || document;
    var mas = $("[data-mas]", bloque);
    var filtros = $(".filtros", bloque);
    var estado = $("#filtro-estado");
    var filtro = "", visibles = paso;

    function pintar() {
      var coinciden = tarjetas.filter(function (t) {
        return !filtro || (" " + t.getAttribute("data-secciones") + " ").indexOf(" " + filtro + " ") !== -1;
      });
      tarjetas.forEach(function (t) { t.hidden = true; });
      coinciden.slice(0, visibles).forEach(function (t) { t.hidden = false; });
      if (mas) mas.hidden = coinciden.length <= visibles;
      if (estado) estado.textContent = filtro ? coinciden.length + (coinciden.length === 1 ? " texto" : " textos") : "";
    }
    if (mas) mas.addEventListener("click", function () {
      var primeraNueva = visibles;
      visibles += paso; pintar();
      // lleva el foco a la primera tarjeta nueva
      var nuevas = tarjetas.filter(function (t) { return !t.hidden; });
      if (nuevas[primeraNueva]) $("a", nuevas[primeraNueva]).focus({ preventScroll: true });
    });
    if (filtros) {
      filtros.hidden = false;
      var botones = $$("button", filtros);
      var elegir = function (valor, actualizarURL) {
        filtro = valor; visibles = paso;
        botones.forEach(function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-filtro") === valor)); });
        pintar();
        if (actualizarURL) {
          var url = new URL(location.href);
          if (valor) url.searchParams.set("seccion", valor); else url.searchParams.delete("seccion");
          history.replaceState(null, "", url);
        }
      };
      botones.forEach(function (b) {
        b.addEventListener("click", function () {
          elegir(b.getAttribute("data-filtro"), true);
          b.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "smooth" });
        });
      });
      var inicial = new URLSearchParams(location.search).get("seccion") || "";
      if (inicial && botones.some(function (b) { return b.getAttribute("data-filtro") === inicial; })) return elegir(inicial, false);
    }
    pintar();
  });

  /* ---------- Guardados ---------- */
  var CLAVE = "faen-guardados";
  function guardados() { return leerJSON(CLAVE, []); }
  function contar() {
    var n = guardados().length;
    $$(".menu-guardados .contador").forEach(function (c) { c.hidden = !n; c.textContent = n; });
  }
  $$(".guardar").forEach(function (b) {
    var url = b.getAttribute("data-url");
    var marcar = function () {
      var si = guardados().some(function (g) { return g.u === url; });
      b.setAttribute("aria-pressed", String(si));
      $("span", b).textContent = si ? "Guardado" : "Guardar";
    };
    b.hidden = false; marcar();
    b.addEventListener("click", function () {
      var lista = guardados(), i = -1;
      lista.forEach(function (g, j) { if (g.u === url) i = j; });
      if (i === -1) lista.unshift({ u: url, t: b.getAttribute("data-titulo"), f: b.getAttribute("data-fecha"), s: b.getAttribute("data-secciones") });
      else lista.splice(i, 1);
      guardar(CLAVE, JSON.stringify(lista)); marcar(); contar();
    });
  });
  var listaG = $("#guardados-lista");
  if (listaG) {
    var pintarG = function () {
      var lista = guardados();
      $("#guardados-vacio").hidden = !!lista.length;
      listaG.innerHTML = lista.map(function (g) {
        return '<li class="tarjeta"><a class="tarjeta-link" href="' + esc(g.u) + '">' +
          (g.s ? '<span class="tarjeta-sec">' + esc(g.s) + "</span>" : "") +
          '<span class="tarjeta-tit">' + esc(g.t) + "</span>" +
          '<span class="tarjeta-meta">' + esc(g.f) + "</span></a>" +
          '<button type="button" class="quitar" data-u="' + esc(g.u) + '">Quitar de guardados</button></li>';
      }).join("");
    };
    listaG.addEventListener("click", function (e) {
      var u = e.target.getAttribute && e.target.getAttribute("data-u");
      if (!u) return;
      guardar(CLAVE, JSON.stringify(guardados().filter(function (g) { return g.u !== u; })));
      pintarG(); contar();
    });
    pintarG();
  }
  contar();

  /* ---------- Post: progreso, índice, arriba y retomar ---------- */
  var texto = $(".nota .texto");
  var barra = $("#progreso");
  var arriba = $(".f-arriba");
  var botonIndice = $(".f-indice");
  var indice = $("#indice");
  var titulos = texto ? $$("h2, h3", texto) : [];
  var enlacesIndice = [];

  function mostrarIndice(abre) {
    indice.hidden = !abre;
    botonIndice.setAttribute("aria-expanded", String(abre));
  }
  // Índice: solo si el texto tiene al menos 3 subtítulos
  if (indice && titulos.length >= 3) {
    var ol = $("ol", indice);
    titulos.forEach(function (h, i) {
      if (!h.id) h.id = "parte-" + (i + 1);
      var li = document.createElement("li");
      if (h.tagName === "H3") li.className = "sub-h";
      var a = document.createElement("a");
      a.href = "#" + h.id; a.textContent = h.textContent;
      a.addEventListener("click", function () { mostrarIndice(false); });
      li.appendChild(a); ol.appendChild(li); enlacesIndice.push(a);
    });
    botonIndice.hidden = false;
    botonIndice.addEventListener("click", function (e) { e.stopPropagation(); mostrarIndice(indice.hidden); });
    document.addEventListener("click", function (e) { if (!indice.hidden && !indice.contains(e.target)) mostrarIndice(false); });
  }
  if (arriba) arriba.addEventListener("click", function () {
    scrollTo({ top: 0, behavior: "smooth" });
    var h1 = $(".nota h1"); if (h1) { h1.setAttribute("tabindex", "-1"); h1.focus({ preventScroll: true }); }
  });

  var claveRetomar = "faen-pos:" + location.pathname;
  var progreso = 0, pendiente = false;
  function medir() {
    pendiente = false;
    alBajar();
    if (!texto) return;
    var r = texto.getBoundingClientRect();
    var total = r.height - innerHeight * 0.6;
    progreso = total > 0 ? Math.min(1, Math.max(0, -r.top / total)) : 1;
    if (barra) barra.style.transform = "scaleX(" + progreso + ")";
    if (arriba) arriba.hidden = scrollY < innerHeight * 1.2;
    if (enlacesIndice.length) {
      var activo = 0;
      titulos.forEach(function (h, i) { if (h.getBoundingClientRect().top < 120) activo = i; });
      enlacesIndice.forEach(function (a, i) { a.classList.toggle("activo", i === activo); });
    }
  }
  addEventListener("scroll", function () { if (!pendiente) { pendiente = true; requestAnimationFrame(medir); } }, { passive: true });
  addEventListener("resize", medir);
  medir();

  // Retomar: recuerda hasta dónde leíste cada texto (en este dispositivo)
  if (texto && texto.textContent.length > 2500) {
    var guardarPos = function () {
      if (progreso > 0.08 && progreso < 0.95) guardar(claveRetomar, String(Math.round(scrollY)));
      else if (progreso >= 0.95) guardar(claveRetomar, "");
    };
    addEventListener("pagehide", guardarPos);
    document.addEventListener("visibilitychange", function () { if (document.visibilityState === "hidden") guardarPos(); });
    var pos = +leer(claveRetomar);
    var aviso = $(".retomar");
    if (pos && aviso && !location.hash && scrollY < 50) {
      aviso.hidden = false;
      var quitar = function () { aviso.hidden = true; };
      $("[data-retomar]", aviso).addEventListener("click", function () { scrollTo({ top: pos, behavior: "smooth" }); quitar(); });
      $(".retomar-no", aviso).addEventListener("click", function () { guardar(claveRetomar, ""); quitar(); });
      setTimeout(quitar, 12000);
      addEventListener("scroll", function f() { if (scrollY > 400) { quitar(); removeEventListener("scroll", f); } }, { passive: true });
    }
  }

  /* ---------- Compartir ---------- */
  $$(".copiar").forEach(function (b) {
    b.addEventListener("click", function () {
      var ok = function () { var t = b.textContent; b.textContent = "¡Copiado!"; setTimeout(function () { b.textContent = t; }, 1800); };
      if (navigator.clipboard) navigator.clipboard.writeText(b.dataset.url).then(ok, function () { prompt("Copiá el enlace:", b.dataset.url); });
      else prompt("Copiá el enlace:", b.dataset.url);
    });
  });
  if (navigator.share) $$(".nativo").forEach(function (b) {
    b.hidden = false;
    b.addEventListener("click", function () {
      navigator.share({ title: b.dataset.titulo, url: b.dataset.url }).catch(function () {});
    });
  });

  var anima = d.classList.contains("anima");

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
    var esp = reac.dataset.espacio, clave = reac.dataset.clave.slice(0, 54);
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

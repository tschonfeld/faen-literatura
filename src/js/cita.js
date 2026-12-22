// Citas de FAEN: seleccioná una frase de un texto y compartila como imagen
// (con el estilo de las citas de @faen.lit) o como texto con enlace.
(function () {
  var nota = document.querySelector(".nota");
  var texto = nota && nota.querySelector(".texto");
  var pasajes = document.querySelectorAll(".pasaje"); // en /pasajes/, cada cita trae su botón
  if ((!texto && !pasajes.length) || !window.HTMLCanvasElement) return;
  var titulo = texto ? nota.dataset.titulo : "", url = texto ? nota.dataset.url : "";
  pasajes.forEach(function (p) {
    var b = p.querySelector(".pasaje-compartir");
    b.hidden = false;
    b.addEventListener("click", function () {
      titulo = p.dataset.titulo; url = p.dataset.url;
      abrir(p.querySelector("blockquote").textContent.replace(/\s+/g, " ").trim());
    });
  });

  var COL = { fondo: "#f8efe6", tinta: "#15110f", carmin: "#960018", gris: "#5b524b" };
  var FORMATOS = {
    post: { w: 1080, h: 1350, nombre: "Post 4:5" },
    cuadrado: { w: 1080, h: 1080, nombre: "Cuadrado" },
    historia: { w: 1080, h: 1920, nombre: "Historia" },
  };

  // ---------- Botón flotante al seleccionar ----------
  var boton = document.createElement("div");
  boton.className = "cita-boton"; boton.hidden = true;
  boton.innerHTML = '<button type="button" data-a="imagen">❝ Compartir como imagen</button><button type="button" data-a="copiar">Copiar</button>';
  document.body.appendChild(boton);
  var actual = "";

  function seleccion() {
    var s = getSelection();
    if (!s || s.isCollapsed || !s.rangeCount) return null;
    var r = s.getRangeAt(0).cloneRange();
    if (!texto || !texto.contains(r.commonAncestorContainer)) return null;
    // Completa palabras cortadas al principio o al final
    var letra = /[\wÀ-ÿ]/;
    if (r.startContainer.nodeType === 3)
      while (r.startOffset > 0 && letra.test(r.startContainer.data[r.startOffset - 1])) r.setStart(r.startContainer, r.startOffset - 1);
    if (r.endContainer.nodeType === 3)
      while (r.endOffset < r.endContainer.length && letra.test(r.endContainer.data[r.endOffset])) r.setEnd(r.endContainer, r.endOffset + 1);
    var t = r.toString().replace(/\s+/g, " ").trim();
    if (t.length < 8) return null;
    return { t: t, r: r };
  }
  function ubicar() {
    var s = seleccion();
    if (!s) { ocultar(); return; }
    actual = s.t;
    var rects = s.r.getClientRects(), r = rects[0] || s.r.getBoundingClientRect();
    var tactil = matchMedia("(hover: none)").matches;
    if (tactil) r = rects[rects.length - 1] || r; // en el celular, abajo (arriba está el menú del sistema)
    boton.hidden = false;
    var w = boton.offsetWidth, h = boton.offsetHeight;
    var x = Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2));
    var y = tactil || r.top < h + 70 ? r.bottom + 14 : r.top - h - 12;
    boton.classList.toggle("abajo", tactil || r.top < h + 70);
    boton.style.left = x + scrollX + "px"; boton.style.top = y + scrollY + "px";
    requestAnimationFrame(function () { boton.classList.add("visible"); });
  }
  function ocultar() { boton.classList.remove("visible"); boton.hidden = true; }
  var esperar;
  document.addEventListener("selectionchange", function () {
    clearTimeout(esperar); esperar = setTimeout(ubicar, 220);
  });
  boton.addEventListener("mousedown", function (e) { e.preventDefault(); });
  boton.addEventListener("click", function (e) {
    var a = e.target.closest("button"); if (!a) return;
    if (a.dataset.a === "imagen") abrir(actual);
    else copiar(actual, a);
  });

  function enlaceACita(t) {
    if (!texto) return url;
    var palabras = t.split(" ");
    var frag = palabras.length > 8
      ? encodeURIComponent(palabras.slice(0, 4).join(" ")) + "," + encodeURIComponent(palabras.slice(-4).join(" "))
      : encodeURIComponent(t);
    return url + "#:~:text=" + frag.replace(/-/g, "%2D");
  }
  function textoParaCopiar(t) { return "«" + t + "»\n— " + titulo + ", FAEN\n" + enlaceACita(t); }
  function copiar(t, el) {
    var hecho = function () { var o = el.textContent; el.textContent = "¡Copiada!"; setTimeout(function () { el.textContent = o; ocultar(); }, 1300); };
    if (navigator.clipboard) navigator.clipboard.writeText(textoParaCopiar(t)).then(hecho, function () {});
  }

  // ---------- Dibujo de la imagen ----------
  function lineas(ctx, t, ancho) {
    var out = [], ws = t.split(" "), l = "";
    ws.forEach(function (w) {
      var p = l ? l + " " + w : w;
      if (ctx.measureText(p).width > ancho && l) { out.push(l); l = w; } else l = p;
    });
    if (l) out.push(l);
    return out;
  }
  function dibujar(canvas, t, f) {
    var F = FORMATOS[f], W = F.w, H = F.h, m = 96;
    canvas.width = W; canvas.height = H;
    var c = canvas.getContext("2d");
    c.fillStyle = COL.fondo; c.fillRect(0, 0, W, H);
    // Comillas
    var topZona = f === "historia" ? 360 : 230, finZona = H - (f === "historia" ? 560 : f === "cuadrado" ? 330 : 400);
    c.fillStyle = COL.carmin; c.font = "220px 'DM Serif Display', Georgia, serif"; c.textBaseline = "alphabetic";
    // Texto: la letra más grande que entre
    var ancho = W - m * 2, tam = f === "historia" ? 76 : 70, ls, alto;
    for (; tam >= 28; tam -= 2) {
      c.font = tam + "px Literata, Georgia, serif";
      ls = lineas(c, t, ancho); alto = ls.length * tam * 1.42;
      if (alto <= finZona - topZona) break;
    }
    if (alto > finZona - topZona) { // muy larga: se corta con "…"
      var max = Math.floor((finZona - topZona) / (tam * 1.42));
      ls = ls.slice(0, max); ls[max - 1] = ls[max - 1].replace(/\s*\S+$/, "") + " […]"; alto = max * tam * 1.42;
    }
    var y0 = topZona + (finZona - topZona - alto) / 2;
    c.fillStyle = COL.carmin; c.font = "200px 'DM Serif Display', Georgia, serif";
    c.fillText("“", m - 12, y0 + 70);
    c.fillStyle = COL.tinta; c.font = tam + "px Literata, Georgia, serif"; c.textBaseline = "top";
    ls.forEach(function (l, k) { c.fillText(l, m, y0 + 60 + k * tam * 1.42); });
    // Filete carmín
    var yl = finZona + 120;
    c.fillStyle = COL.carmin; c.fillRect(m + 60, yl, W - (m + 60) * 2, 5);
    // Título y FAEN
    c.textAlign = "center"; c.fillStyle = COL.tinta;
    c.font = "600 38px Literata, Georgia, serif";
    var lt = lineas(c, titulo, W - m * 2).slice(0, 2);
    lt.forEach(function (l, k) { c.fillText(l, W / 2, yl + 44 + k * 48); });
    c.font = "italic 34px Literata, Georgia, serif"; c.fillStyle = COL.gris;
    c.fillText("FAEN — Literatura · faen.ar", W / 2, yl + 50 + lt.length * 48);
    // Firma
    c.textAlign = "left"; c.fillStyle = COL.tinta; c.font = "32px Literata, Georgia, serif";
    c.fillText("@faen.lit", 30, H - 64);
  }

  // ---------- Ventana ----------
  var modal = null, formato = "post", citaActual = "";
  function crearModal() {
    modal = document.createElement("dialog");
    modal.className = "modal cita-modal";
    modal.innerHTML =
      '<button type="button" class="modal-cerrar" aria-label="Cerrar">×</button>' +
      '<div class="modal-in"><div class="cita-previa"><canvas aria-label="Vista previa de la cita"></canvas></div>' +
      '<div class="cita-panel"><h2>Compartir la cita</h2>' +
      '<p class="rotulo">Formato</p><div class="chips" role="group" aria-label="Formato">' +
      Object.keys(FORMATOS).map(function (k) { return '<button type="button" class="chip" data-f="' + k + '" aria-pressed="false">' + FORMATOS[k].nombre + "</button>"; }).join("") +
      '</div><div class="cita-acciones">' +
      '<button type="button" class="boton" data-a="compartir" hidden>Compartir…</button>' +
      '<button type="button" class="boton" data-a="bajar">Descargar imagen</button>' +
      '<button type="button" class="boton boton-claro" data-a="copiar">Copiar la cita con el enlace</button>' +
      '</div><p class="cita-aviso" aria-live="polite"></p></div></div>';
    document.body.appendChild(modal);
    modal.querySelector(".modal-cerrar").addEventListener("click", function () { modal.close(); });
    modal.addEventListener("click", function (e) { if (e.target === modal) modal.close(); });
    modal.querySelectorAll("[data-f]").forEach(function (b) {
      b.addEventListener("click", function () { formato = b.dataset.f; pintar(); });
    });
    modal.querySelector('[data-a="bajar"]').addEventListener("click", function () {
      archivo(function (file) {
        var a = document.createElement("a");
        a.href = URL.createObjectURL(file); a.download = file.name;
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
        aviso("Listo: la imagen se descargó.");
      });
    });
    modal.querySelector('[data-a="copiar"]').addEventListener("click", function (e) {
      if (navigator.clipboard) navigator.clipboard.writeText(textoParaCopiar(citaActual)).then(function () { aviso("Cita copiada con el enlace al texto."); });
    });
    var comp = modal.querySelector('[data-a="compartir"]');
    try {
      if (navigator.canShare && navigator.canShare({ files: [new File([""], "x.png", { type: "image/png" })] })) comp.hidden = false;
    } catch (e) {}
    comp.addEventListener("click", function () {
      archivo(function (file) {
        navigator.share({ files: [file], title: titulo, text: titulo + " — FAEN " + url }).catch(function () {});
      });
    });
  }
  function aviso(t) { modal.querySelector(".cita-aviso").textContent = t; }
  function archivo(cb) {
    modal.querySelector("canvas").toBlob(function (b) {
      var nombre = "faen-cita-" + (titulo || "texto").toLowerCase().normalize("NFD").replace(/[^\w]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) + ".png";
      cb(new File([b], nombre, { type: "image/png" }));
    }, "image/png");
  }
  function pintar() {
    modal.querySelectorAll("[data-f]").forEach(function (b) { b.setAttribute("aria-pressed", b.dataset.f === formato ? "true" : "false"); });
    dibujar(modal.querySelector("canvas"), citaActual, formato);
  }
  function abrir(t) {
    if (!t) return;
    citaActual = t.replace(/^[«"“]+|[»"”]+$/g, "");
    if (!modal) crearModal();
    ocultar();
    aviso("");
    var listo = document.fonts && document.fonts.load
      ? Promise.all(["400 60px Literata", "600 38px Literata", "italic 34px Literata", "200px 'DM Serif Display'"].map(function (f) { return document.fonts.load(f); }))
      : Promise.resolve();
    listo.catch(function () {}).then(function () { pintar(); });
    pintar();
    modal.showModal();
  }
})();

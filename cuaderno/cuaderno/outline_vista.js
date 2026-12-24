// Pantalla del outline (#outline-<id>) y la lista que acompaña mientras se escribe.
import { puntear, faltaPuntear, conSugerencias } from "./punteo.js";
import { nombre } from "../base/modelo.js";
import { hojas, dibujo, cabecera } from "./hojas.js";
import { masCercano } from "./preguntas.js";
import { TIPOS, crearOutline, cambiarParte, quitarParte, moverParte, sumarParte, conApuntes, otraPregunta, aCuerpo, resumenDe, resumenViejo, resumirConIa } from "./outline.js";

const esc = s => String(s ?? "").replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const segura = u => /^https:\/\//.test(u || "");

export function montarOutline(raiz, almacen, { abrir, avisar, ia, id, apuntes, conIa }) {
  const t0 = almacen.obtener(id), vistas = {};
  let forma = null, eligiendo = !t0.outline, vivo = true, aMano = false, abierta = null;
  raiz.innerHTML = `<div class="cua-desarrollar cua-outline"><div class="cua-top"><a class="cua-ic" href="#texto-${esc(id)}" aria-label="Volver al texto">${dibujo("volver")}</a><h1>Outline</h1><button class="cua-ic" data-abre="menu" aria-label="Más sobre el outline">${dibujo("mas")}</button></div><p class="cua-nota"></p><div class="out-tipos"></div><div class="out-cuerpo"></div><div class="cua-velo" hidden></div><section class="cua-bloque" data-hoja="menu">${cabecera("Outline")}<div class="out-menu"></div></section></div>`;
  const $ = s => raiz.querySelector(s), menu = hojas($(".cua-outline")), leer = () => almacen.obtener(id)?.outline;
  const guardar = outline => almacen.cambiar(id, { outline });
  // La estructura se vuelve a dibujar solo si cambió; escribir no la toca, así no se pierde el cursor.
  const estructura = (t, o) => JSON.stringify([eligiendo, sinModo(o), abierta, o?.tipo, o?.partes.map(p => p.id), t.apuntes, apuntes?.tieneDoc(t)]);

  function pintar(foco) {
    const t = almacen.obtener(id); if (!t) return;
    const o = t.outline; if (!o) eligiendo = true;
    $(".cua-nota").textContent = t.nota || nombre(t);
    // Una parte abierta por vez: al entrar, la primera que falta llenar.
    if (o && abierta !== "central" && !o.partes.some(p => p.id === abierta)) abierta = (o.partes.find(p => !p.apunte.trim()) || o.partes[0])?.id || "central";
    const f = estructura(t, o);
    if (f !== forma) { forma = f; dibujar(t, o); }
    if (!o) return;
    if (!$(".out-partes")) { if (foco) $(foco)?.focus(); return; }
    const ar = $("[data-o=armar]"); ar.hidden = !faltaPuntear(o); ar.textContent = conSugerencias(o) ? "Probar otro punteo" : "Completar lo vacío con un punteo";
    if ($("#out-central")) poner($("#out-central"), o.central); else $('[data-parte=central] small').textContent = o.central.trim() || TIPOS[o.tipo].central;
    for (const p of o.partes) { const c = $(`[data-parte="${p.id}"]`); c.classList.toggle("out-sugerido", !!p.sugerido);
      if (p.id !== abierta) { c.querySelector("b").textContent = p.titulo.trim() || "Sin título"; c.querySelector("small").textContent = p.apunte.trim() || p.pregunta; continue; }
      poner(c.querySelector("input"), p.titulo); poner(c.querySelector("textarea"), p.apunte); if (c.dataset.pensando !== "1") c.querySelector(".out-pregunta").textContent = p.pregunta; }
    const r = $(".out-resumen"), s = resumenDe(o), P = r.querySelector("p"), b = r.querySelector("button");
    P.textContent = s || "Respondé al menos dos partes y acá se arma solo."; P.classList.toggle("cua-chico", !s);
    if (b && !b.disabled) { b.hidden = !s || !!o.resumen && !resumenViejo(o); b.textContent = o.resumen ? "Cambiaste respuestas: rehacer con IA" : "Resumir con IA"; }
    const ap = $("[data-o=apuntes]"); if (ap && !ap.dataset.ocupado) { const ya = apuntes.alDia(t); ap.disabled = !conApuntes(o); ap.textContent = ya ? "Ya está en Apuntes. Volver a pasarlo" : "Pasar el outline a Apuntes"; }
    if (foco) $(foco)?.focus();
  }
  // Recién elegido el tipo, falta decir quién lo arma.
  const sinModo = o => !!o && !aMano && !conApuntes(o);
  const poner = (el, v) => { if (el.value !== v) el.value = v; };

  function dibujar(t, o) {
    const listo = o && !sinModo(o) && !(eligiendo && !conApuntes(o));
    $("h1").textContent = o && !eligiendo ? `Outline: ${TIPOS[o.tipo].nombre.toLowerCase()}` : "Outline";
    $("[data-abre=menu]").hidden = !listo;
    $(".out-tipos").innerHTML = eligiendo ? `<p class="cua-pregunta">¿Qué vas a escribir?</p>${Object.entries(TIPOS).map(([k, x]) => `<button data-o="tipo" data-tipo="${k}"${o?.tipo === k ? ' aria-pressed="true"' : ""}>${x.nombre}<small>${x.para}</small></button>`).join("")}` : "";
    if (!listo) {
      $(".out-menu").innerHTML = "";
      $(".out-cuerpo").innerHTML = o && !eligiendo ? '<div class="out-modo"><p class="cua-pregunta">¿Quién lo arma?</p><button class="p" data-o="armar">Armame un punteo</button><p class="cua-chico">Una línea por parte, a partir de tu idea. Después la cambiás.</p><button data-o="amano">Lo lleno yo</button><p class="cua-chico">Con una pregunta en cada parte.</p></div>' : "";
      return;
    }
    const fila = '<button class="out-fila" data-o="abrir" aria-expanded="false"><b>En una frase</b><small></small></button>', n = o.partes.length;
    $(".out-cuerpo").innerHTML = `<ol class="out-partes"><li data-parte="central">${abierta === "central" ? `<label class="out-central"><span>${TIPOS[o.tipo].central}</span><textarea id="out-central" rows="2" placeholder="Puede quedar para el final."></textarea></label>` : fila}</li>${o.partes.map((p, i) => `<li data-parte="${p.id}">${p.id !== abierta ? fila : `<input aria-label="Nombre de la parte ${i + 1}" placeholder="Nombre de esta parte"><p class="out-pregunta" aria-live="polite"></p><textarea rows="2" aria-label="Qué va en la parte ${i + 1}" placeholder="Una línea alcanza."></textarea>
        <div class="cua-suaves"><button data-o="otra">Otra pregunta</button><button data-o="subir" aria-label="Subir la parte ${i + 1}"${i ? "" : " disabled"}>Subir</button><button data-o="bajar" aria-label="Bajar la parte ${i + 1}"${i < n - 1 ? "" : " disabled"}>Bajar</button><button data-o="quitar" aria-label="Quitar la parte ${i + 1}">Quitar</button></div>`}</li>`).join("")}</ol>
      <div class="cua-suaves"><button data-o="sumar">Agregar una parte</button></div><div class="out-fin"><button class="p" data-o="escribir">Escribir con este outline</button></div>`;
    $(".out-menu").innerHTML = `<button data-o="armar"></button><button data-o="elegir">Cambiar tipo</button>${apuntes?.tieneDoc(t) ? '<button data-o="apuntes">Pasar el outline a Apuntes</button>' : '<p class="cua-chico">Para pasarlo a tu Doc de Apuntes, primero hay que elegir ese Doc en este dispositivo.</p>'}${segura(t.apuntes) ? `<a class="boton" href="${esc(t.apuntes)}" target="_blank" rel="noopener">Ver en Apuntes</a>` : ""}
      <section class="out-resumen"><h3>Resumen</h3><p></p>${conIa ? '<button data-o="resumir">Resumir con IA</button>' : ""}</section>`;
  }

  const deshacer = previo => ({ texto: "Deshacer", hacer: () => { if (almacen.obtener(id)) almacen.cambiar(id, previo); } });
  const hacer = {
    abrir(b, p) { abierta = p; pintar(`[data-parte="${p}"] textarea`); $(`[data-parte="${p}"]`).scrollIntoView({ block: "nearest" }); },
    elegir() { menu.cerrar(); eligiendo = true; pintar(".out-tipos button"); },
    tipo(b) {
      const t = almacen.obtener(id), tipo = b.dataset.tipo, antes = t.outline;
      eligiendo = false;
      if (antes?.tipo === tipo) return pintar();
      const parche = { outline: crearOutline(tipo, antes) }, S = TIPOS[tipo].seccion;
      // La sección del blog acompaña al tipo mientras no se haya elegido otra a mano.
      if (S && (!t.seccion || t.seccion === TIPOS[antes?.tipo]?.seccion)) parche.seccion = S;
      almacen.cambiar(id, parche);
      if (conApuntes(antes)) avisar("Cambió el tipo. Tus apuntes siguen.", deshacer({ outline: antes, seccion: t.seccion }));
      if (antes && conSugerencias(antes)) hacer.armar();
      pintar(sinModo(leer()) ? "[data-o=armar]" : ".out-partes input, #out-central");
    },
    armar() { const t = almacen.obtener(id); guardar(puntear(t.outline, t, { cerca: masCercano(t, almacen.listar()) })); menu.cerrar(); pintar(); },
    amano() { aMano = true; pintar(".out-partes textarea"); },
    sumar() { const o = sumarParte(leer()); abierta = o.partes.at(-1).id; guardar(o); pintar(".out-partes li:last-child input"); },
    subir: (b, p) => mover(p, -1), bajar: (b, p) => mover(p, 1),
    quitar(b, p) { const antes = leer(); guardar(quitarParte(antes, p)); pintar("[data-o=sumar]"); avisar("Parte quitada.", deshacer({ outline: antes })); },
    async otra(b, p) {
      const t = almacen.obtener(id), o = t.outline, x = o.partes.find(y => y.id === p), caja = b.closest("[data-parte]");
      const evitar = vistas[p] = [...new Set([...(vistas[p] || []), x.pregunta])].slice(-6);
      b.disabled = true; caja.dataset.pensando = "1"; caja.querySelector(".out-pregunta").textContent = "Pensando una pregunta…";
      const q = await otraPregunta(ia, o, x, t, { evitar, cerca: masCercano(t, almacen.listar()) });
      delete caja.dataset.pensando; b.disabled = false;
      // Mientras tanto se pudo haber salido, o quitado la parte.
      if (vivo && leer()?.partes.some(y => y.id === p)) guardar(cambiarParte(leer(), p, { pregunta: q }));
    },
    escribir() { abrir(id); },
    async apuntes(b) {
      b.disabled = true; b.dataset.ocupado = "1"; b.textContent = "Pasando…";
      await apuntes.pegar(id);
      delete b.dataset.ocupado; menu.cerrar(); if (vivo) pintar();
    },
    async resumir(b) {
      const t = almacen.obtener(id); b.disabled = true; b.textContent = "Resumiendo…";
      try { const resumen = await resumirConIa(ia, t.outline, t); if (vivo && leer()) guardar({ ...leer(), resumen }); }
      catch (e) { console.warn(e); avisar("No se pudo resumir con IA. " + (e?.message || "")); }
      b.disabled = false; if (vivo) pintar();
    },
  };
  function mover(p, d) { guardar(moverParte(leer(), p, d)); const s = `[data-parte="${p}"] [data-o=${d < 0 ? "subir" : "bajar"}]`; pintar($(s)?.disabled ? `[data-parte="${p}"] input` : s); $(`[data-parte="${p}"]`)?.scrollIntoView({ block: "nearest" }); }

  raiz.onclick = e => { const b = e.target.closest("[data-o]"); if (b) hacer[b.dataset.o](b, b.closest("[data-parte]")?.dataset.parte); };
  raiz.oninput = e => {
    const o = leer(), p = e.target.closest("[data-parte]")?.dataset.parte; if (!o) return;
    if (e.target.id === "out-central") guardar({ ...o, central: e.target.value });
    else if (p) guardar(cambiarParte(o, p, { ...(e.target.matches("input") ? { titulo: e.target.value } : { apunte: e.target.value, sugerido: false }) }));
  };
  pintar();
  const baja = almacen.suscribir(() => pintar());
  return () => { vivo = false; menu.cerrar(); baja(); };
}

// Dentro de la pantalla de escritura: las partes a la vista, para tildar a medida que se escriben.
export function acompanar(caja, almacen, { id, avisar }) {
  let clave = null;
  caja.onclick = e => {
    const b = e.target.closest("[data-pasar]"); if (!b) return;
    const t = almacen.obtener(id), previo = { cuerpo: t.cuerpo, estado: t.estado }, cuerpo = aCuerpo(t.outline);
    almacen.cambiar(id, { cuerpo, estado: t.estado === "idea" ? "borrador" : t.estado });
    avisar("Tus apuntes ya están en el texto.", { texto: "Deshacer", hacer: () => { if (almacen.obtener(id)?.cuerpo === cuerpo) almacen.cambiar(id, previo); else avisar("Ya cambiaste el texto. Sacalo a mano para no perder lo nuevo."); } });
  };
  caja.onchange = e => { const p = e.target.dataset.hecha; if (!p) return; e.stopPropagation(); almacen.cambiar(id, { outline: cambiarParte(almacen.obtener(id).outline, p, { hecha: e.target.checked }) }); };
  return function pintar(t) {
    const o = t.outline, pasar = o && !t.cuerpo.trim() && !!aCuerpo(o), k = JSON.stringify([o || null, pasar]);
    if (k === clave) return; clave = k;
    const foco = document.activeElement?.dataset?.hecha;
    caja.innerHTML = `${o ? `${o.central.trim() ? `<p class="out-idea">${esc(o.central)}</p>` : ""}<ul class="out-guia">${o.partes.map(p => `<li><label><input type="checkbox" data-hecha="${esc(p.id)}"${p.hecha ? " checked" : ""}><span>${esc(p.titulo.trim() || "Sin título")}<small>${esc(p.apunte.trim() || p.pregunta)}</small></span></label></li>`).join("")}</ul>${pasar ? '<button data-pasar>Pasar mis apuntes al texto</button>' : ""}` : '<p class="cua-chico">Las partes de tu ensayo, nota o reseña, con una pregunta en cada una.</p>'}<a class="boton" href="#outline-${esc(id)}">${o ? "Cambiar el outline" : "Armar un outline"}</a>`;
    if (foco) caja.querySelector(`[data-hecha="${foco}"]`)?.focus();
  };
}

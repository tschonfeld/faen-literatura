import { nombre, contarPalabras, minutos, coincide, ESTADOS, SECCIONES } from "../base/modelo.js";
import { achicar } from "../base/fotos.js";
import { DIA, preguntar, masCercano } from "./preguntas.js";
import { paraSeguir } from "./seguir.js";
import { sugerencias } from "../constelacion/cruces.js";
import { armar, sumar } from "./borrador.js";
import { montarOutline, acompanar } from "./outline_vista.js";
import { pasarADoc, puedeCompartir, enviarANotas } from "./pasar.js";
import { hojas, dibujo, cabecera } from "./hojas.js";

const esc = s => String(s ?? "").replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const ESTADO = { idea: "Idea", borrador: "Borrador", listo: "Listo para subir", publicado: "Publicado" };
const dia = () => { const d = new Date(); return Math.floor((d - d.getTimezoneOffset() * 6e4) / 864e5); };
const recordar = (k, v) => { try { if (v === undefined) return localStorage.getItem(k) || ""; localStorage.setItem(k, v); } catch { return ""; } };
const hace = f => { const d = Math.max(1, Math.round((Date.now() - Date.parse(f)) / 864e5)), r = new Intl.RelativeTimeFormat("es", { numeric: "auto" }); return d < 14 ? r.format(-d, "day") : d < 60 ? r.format(-Math.round(d / 7), "week") : r.format(-Math.round(d / 30), "month"); };
const segura = u => /^https:\/\//.test(u || "");
// Si lo guardado está dañado, la lista tiene que abrir igual.
const fotosGuardadas = () => { try { const f = JSON.parse(recordar("faen.fotos") || "[]"); return Array.isArray(f) ? f : []; } catch { return []; } };
const EN_CURSO = { antes: null, traba: null };

// Palabras a partir de las que se ofrece ayuda para cerrar.
const LARGO = 120;

// Muestra las fotos de un texto dentro de `caja`. Devuelve cómo liberar la memoria.
function verFotos(caja, almacen, fotos, quitar) {
  const urls = [];
  caja.innerHTML = fotos.map((f, i) => `<figure><img alt="Foto ${i + 1}">${quitar ? `<button data-h="sacar-foto" data-id="${esc(f.id)}" aria-label="Quitar la foto ${i + 1}">Quitar</button>` : ""}</figure>`).join("");
  fotos.forEach(async (f, i) => { try { const u = await almacen.urlFoto(f); if (u) { urls.push(u); const img = caja.querySelectorAll("img")[i]; if (img) img.src = u; } } catch (e) { console.warn("Foto sin cargar", e); } });
  return () => urls.forEach(u => u.startsWith("blob:") && URL.revokeObjectURL(u));
}

async function leerFotos(archivos, almacen, avisar) {
  const L = []; let malas = 0;
  for (const a of archivos) try { L.push(await almacen.guardarFoto(await achicar(a))); } catch (e) { console.warn(e); malas++; }
  if (malas) avisar(malas === 1 ? "No se pudo leer una foto. Probá con JPG o PNG." : `No se pudieron leer ${malas} fotos. Probá con JPG o PNG.`);
  return L;
}

export function montar(raiz, almacen, { abrir, avisar, ia, ruta, aDocs, apuntes, conIa }) {
  const [vista, id] = ruta;
  if (vista === "texto") return montarTexto(raiz, almacen, { avisar, ia, id, aDocs, apuntes });
  if (vista === "desarrollar") return montarDesarrollo(raiz, almacen, { abrir, avisar, ia, id });
  if (vista === "outline") return almacen.obtener(id) ? montarOutline(raiz, almacen, { abrir, avisar, ia, id, apuntes, conIa }) : noEsta(raiz, almacen, id);
  return montarLista(raiz, almacen, { avisar, apuntes });
}

function montarLista(raiz, almacen, { avisar, apuntes }) {
  let q = dia() % DIA.length, fotos = fotosGuardadas(), ver = "todo", busca = "", soltarFotos = () => {}, ocupado = false;
  raiz.innerHTML = `<div class="cuaderno"><section class="cua-cosas"><button class="cua-retomar" hidden></button>
    <div class="cua-filtros" hidden><div role="group" aria-label="Qué mostrar">${[["todo", "Todo"], ["idea", "Ideas"], ["borrador", "Borradores"], ["listo", "Listos"], ["publicado", "Publicados"]].map(([k, n]) => `<button data-h="ver" data-ver="${k}">${n}</button>`).join("")}</div><button class="cua-ic" data-h="buscar" aria-label="Buscar">${dibujo("buscar")}</button></div>
    <div class="cua-buscar" hidden><input type="search" aria-label="Buscar" placeholder="Buscar"><button data-h="nobuscar">Cerrar</button></div><ul class="cua-lista"></ul></section>
    <form class="cua-captura"><button type="button" class="cua-dia" data-h="otra" aria-describedby="cua-dia-ayuda"></button><span id="cua-dia-ayuda" hidden>Tocá para cambiar la pregunta</span><div class="cua-fotos" hidden></div>
    <div class="cua-anotar"><span class="cua-archivo cua-ic">${dibujo("foto")}<input type="file" accept="image/*" multiple aria-label="Agregar fotos"></span><textarea id="cua-nota" rows="1" aria-label="Anotar una idea" placeholder="Anotá una idea…"></textarea><button class="p cua-ic" aria-label="Guardar">${dibujo("guardar")}</button></div></form></div>`;
  const $ = s => raiz.querySelector(s), nota = $("#cua-nota");
  nota.value = recordar("faen.nota");
  const pintarDia = () => { $(".cua-dia").textContent = DIA[q]; };
  function pintar() {
    const todos = almacen.listar();
    const L = todos.filter(t => (ver === "todo" || t.estado === ver) && coincide(t, busca));
    $(".cua-filtros").hidden = todos.length < 2 || !$(".cua-buscar").hidden;
    for (const x of raiz.querySelectorAll("[data-ver]")) x.setAttribute("aria-pressed", x.dataset.ver === ver);
    $(".cua-lista").innerHTML = L.map(t => { const p = contarPalabras(t.cuerpo), f = t.fotos.length;
      return `<li><a href="#texto-${esc(t.id)}"><span>${esc(nombre(t))}</span><small>${[t.enCurso?.antes ? "Idea a medio desarrollar" : ESTADO[t.estado], p && `${p} ${p === 1 ? "palabra" : "palabras"}`, f && `${f} ${f === 1 ? "foto" : "fotos"}`, t.outline && "con outline", segura(t.apuntes) && "en Apuntes"].filter(Boolean).join(", ")}</small></a></li>`; }).join("")
      || `<li class="cua-vacio">${todos.length ? "Nada coincide con lo que buscás." : "Todavía no hay nada anotado. Alcanza con una línea: después, cuatro preguntas la convierten en un primer borrador."}</li>`;
    const r = paraSeguir(todos, dia())[0], c = $(".cua-retomar"); c.hidden = !r;
    if (r) { const t = r.texto, desarrollo = r.tipo === "idea" || r.tipo === "medias" && t.enCurso?.antes && !t.enCurso?.traba?.respuesta?.trim();
      c.dataset.h = desarrollo ? "desarrollar" : "abrir"; c.dataset.id = t.id;
      c.innerHTML = `<small>Para seguir hoy: ${{ medias: "quedó a medias", borrador: "un borrador sin terminar", listo: "listo para subir", idea: `la anotaste ${hace(t.creado)}` }[r.tipo]}</small><span>${esc(nombre(t))}</span>`; }
  }
  const pintarFotos = () => { recordar("faen.fotos", JSON.stringify(fotos)); soltarFotos(); const c = $(".cua-captura .cua-fotos"); c.hidden = !fotos.length; soltarFotos = verFotos(c, almacen, fotos, true); };
  raiz.onclick = e => { const b = e.target.closest("[data-h]"); if (!b) return;
    if (b.dataset.h === "otra") { q = (q + 1) % DIA.length; pintarDia(); }
    if (b.dataset.h === "desarrollar") location.hash = "desarrollar-" + b.dataset.id;
    if (b.dataset.h === "abrir") location.hash = "texto-" + b.dataset.id;
    if (b.dataset.h === "ver") { ver = b.dataset.ver; pintar(); }
    if (b.dataset.h === "buscar") { $(".cua-buscar").hidden = false; pintar(); $("[type=search]").focus(); }
    if (b.dataset.h === "nobuscar") { $(".cua-buscar").hidden = true; $("[type=search]").value = busca = ""; pintar(); $("[data-h=buscar]").focus(); }
    if (b.dataset.h === "sacar-foto") { fotos = fotos.filter(f => f.id !== b.dataset.id); pintarFotos(); } };
  raiz.oninput = e => { if (e.target === nota) recordar("faen.nota", nota.value); if (e.target.type === "search") { busca = e.target.value; pintar(); } };
  raiz.onchange = async e => {
    if (e.target.type === "file") { const a = [...e.target.files]; e.target.value = ""; ocupado = true; $(".cua-captura .p").disabled = true; fotos.push(...await leerFotos(a, almacen, avisar)); recordar("faen.fotos", JSON.stringify(fotos)); ocupado = false; if (!raiz.contains(nota)) return; $(".cua-captura .p").disabled = false; pintarFotos(); } };
  function guardarIdea() { const v = nota.value.trim();
    if (ocupado) return; if (!v && !fotos.length) return nota.focus();
    const t = almacen.crear({ nota: v, fotos }); apuntes?.guardada(t); nota.value = ""; recordar("faen.nota", ""); fotos = []; pintarFotos(); return t; }
  $("form").onsubmit = e => { e.preventDefault(); const t = guardarIdea(); if (!t) return; raiz.scrollTop = 0;
    avisar("Idea guardada.", { texto: "Desarrollar", hacer: () => { location.hash = "desarrollar-" + t.id; } }); };
  nota.addEventListener("keydown", e => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); $("form").requestSubmit(); } });
  pintarDia(); pintar(); if (fotos.length) pintarFotos();
  const baja = almacen.suscribir(pintar);
  return () => { baja(); soltarFotos(); };
}

function montarDesarrollo(raiz, almacen, { abrir, avisar, ia, id }) {
  const t0 = almacen.obtener(id); if (!t0) return noEsta(raiz, almacen, id);
  let c = structuredClone(t0.enCurso?.antes) || { k: 0, pasos: [{}, {}, {}, {}] }, turno = 0;
  const guardar = () => { const t = almacen.obtener(id); if (t) almacen.cambiar(id, { enCurso: { ...EN_CURSO, ...t.enCurso, antes: structuredClone(c) } }); };
  raiz.innerHTML = `<div class="cua-desarrollar"><div class="cua-top"><a class="cua-ic" href="#cuaderno" aria-label="Volver al cuaderno">${dibujo("volver")}</a><p class="cua-chico"></p></div><p class="cua-nota">${esc(t0.nota || nombre(t0))}</p><div class="cua-fotos"></div>
    <div class="cua-avance" aria-hidden="true"></div><h1 class="cua-pregunta" aria-live="polite"></h1>
    <textarea id="cua-resp" aria-label="Tu respuesta" placeholder="Escribí sin corregir."></textarea><button class="p" data-h="seguir"></button><div class="cua-suaves"><button data-h="atras">Anterior</button><button data-h="otra">Otra pregunta</button><button data-h="saltear">Saltear</button></div><button class="cua-ya" data-h="ya" hidden>Ya puedo escribir</button></div>`;
  const $ = s => raiz.querySelector(s), resp = $("textarea"), soltar = verFotos($(".cua-fotos"), almacen, t0.fotos);
  // Con una respuesta alcanza para armar el borrador: no hace falta pasar por las cuatro.
  const pintarYa = () => { $("[data-h=ya]").hidden = c.k === 3 || !c.pasos.some(x => x.respuesta?.trim()); };
  async function pintar(nueva) {
    const p = c.pasos[c.k], mio = ++turno, ultimo = c.k === 3;
    pintarYa();
    $(".cua-avance").innerHTML = c.pasos.map((_, i) => `<i class="${i <= c.k ? "ya" : ""}"></i>`).join("");
    $(".cua-chico").textContent = `Pregunta ${c.k + 1} de 4`;
    resp.value = p.respuesta || ""; $("[data-h=atras]").disabled = !c.k; $("[data-h=seguir]").textContent = ultimo ? "Ver el borrador" : "Siguiente";
    if (!p.pregunta || nueva) {
      const evitar = [...(p.vistas || []), ...c.pasos.map(x => x.pregunta).filter(Boolean)];
      $(".cua-pregunta").textContent = "Pensando una pregunta…"; $("[data-h=otra]").disabled = true;
      // La primera sale de la lista: aparece al instante, justo cuando cuesta arrancar.
      const nuevaP = await preguntar(c.k || nueva ? ia : null, { texto: almacen.obtener(id) || t0, momento: "antes", paso: c.k, previas: c.pasos, evitar, cerca: masCercano(almacen.obtener(id) || t0, almacen.listar()) });
      if (mio !== turno) return;
      p.pregunta = nuevaP; p.vistas = [...(p.vistas || []), nuevaP].slice(-6); $("[data-h=otra]").disabled = false; if (c.k || nueva) guardar();
    }
    $(".cua-pregunta").textContent = p.pregunta;
  }
  const mover = d => {
    if (c.k + d > 3) return terminar();
    c.k += d; guardar(); pintar(); resp.focus(); raiz.scrollTop = 0;
  };
  function terminar() {
    const t = almacen.obtener(id), hecho = t && armar(t, c.pasos), enCurso = { ...EN_CURSO, ...t?.enCurso, antes: null };
    if (!t) return;
    turno++;
    almacen.cambiar(id, { ...hecho, enCurso });
    if (hecho) abrir(id); else { location.hash = "cuaderno"; avisar("No respondiste ninguna, así que la idea quedó como estaba."); }
  }
  resp.oninput = () => { c.pasos[c.k].respuesta = resp.value; guardar(); pintarYa(); };
  raiz.onclick = e => { const h = e.target.closest("[data-h]")?.dataset.h;
    if (h === "seguir") { if (!c.pasos[c.k].pregunta) c.pasos[c.k].pregunta = ""; mover(1); }
    if (h === "ya") terminar();
    if (h === "atras") mover(-1);
    if (h === "otra") pintar(true);
    if (h === "saltear") { c.pasos[c.k].respuesta = ""; mover(1); } };
  pintar(); resp.focus({ preventScroll: true });
  return () => { turno++; soltar(); };
}

// Al abrir un enlace directo, el texto puede llegar recién cuando termina de sincronizar.
function noEsta(raiz, almacen, id) {
  raiz.innerHTML = '<div class="cuaderno"><p class="cua-vacio">Este texto no está en este dispositivo. Si lo escribiste en otro, va a aparecer cuando termine de sincronizar. <a href="#cuaderno">Volver al cuaderno</a></p></div>';
  return almacen.suscribir(() => { if (almacen.obtener(id)) dispatchEvent(new Event("hashchange")); });
}

function montarTexto(raiz, almacen, { avisar, ia, id, aDocs, apuntes }) {
  const t0 = almacen.obtener(id); if (!t0) return noEsta(raiz, almacen, id);
  let cursor = t0.cuerpo.length, soltarFotos = () => {}, clavesFotos = null, turno = 0, traba = structuredClone(t0.enCurso?.traba) || null, sugeridas = "", vistas = { traba: [], cierre: [] };
  raiz.innerHTML = `<div class="cua-texto"><div class="cua-top"><a class="cua-ic" href="#cuaderno" aria-label="Volver al cuaderno">${dibujo("volver")}</a><p class="cua-chico" id="cua-palabras"></p><button class="cua-ic cua-angosto" data-abre="datos" aria-label="Más sobre este texto">${dibujo("mas")}</button></div>
    <div class="cua-hoja"><input id="cua-titulo" aria-label="Título" placeholder="Título"><p class="cua-nota" id="cua-origen"></p><p class="cua-endoc" id="cua-endoc" hidden></p>
    <textarea class="cua-cuerpo" id="cua-cuerpo" aria-label="Texto" placeholder="Escribí acá."></textarea><div class="cua-fotos"></div></div>
    <div class="cua-velo" hidden></div><div class="cua-lado"><section class="cua-bloque" data-hoja="traba">${cabecera("Una pregunta")}<div class="cua-traba"></div></section>
    <section class="cua-bloque" data-hoja="guia">${cabecera("Outline")}<div class="cua-guia"></div></section>
    <section class="cua-bloque" data-hoja="enviar">${cabecera("Enviar")}<div id="cua-apuntes" class="cua-unidos"></div><div id="cua-docs" class="cua-unidos"></div><button data-h="notas">${puedeCompartir() ? "Enviar a Pegboard" : "Copiar para Pegboard"}</button></section>
    <section class="cua-bloque" data-hoja="datos">${cabecera("Este texto")}<label class="cua-dato">Estado<select id="cua-estado">${ESTADOS.map(e => `<option value="${e}">${ESTADO[e]}</option>`).join("")}</select></label><label class="cua-dato">Sección del blog<select id="cua-seccion"><option value="">Sin elegir</option>${SECCIONES.map(s => `<option>${esc(s)}</option>`).join("")}</select></label>
    <span class="cua-archivo">Agregar fotos<input type="file" accept="image/*" multiple aria-label="Agregar fotos"></span>
    <h3>Se conecta con</h3><div class="cua-unidos" id="cua-unidos"></div><div id="cua-sugeridas" class="cua-unidos"></div><label>Conectar con otro texto<select id="cua-conectar"></select></label>
    <button data-h="borrar">Borrar este texto</button></section></div>
    <div class="cua-barra cua-angosto"><button data-h="trabar">${dibujo("pregunta")}<span></span></button><button data-h="guia">${dibujo("outline")}Outline</button><button data-abre="enviar">${dibujo("enviar")}Enviar</button></div></div>`;
  const $ = s => raiz.querySelector(s), titulo = $("#cua-titulo"), cuerpo = $("#cua-cuerpo");
  const poner = (el, v) => { if (el.value !== v) { const { selectionStart: a, selectionEnd: b } = el, foco = document.activeElement === el; el.value = v; if (foco) el.setSelectionRange(a, b); } };
  const guardarTraba = () => { const t = almacen.obtener(id); if (t) almacen.cambiar(id, { enCurso: { ...EN_CURSO, ...t.enCurso, traba: traba && structuredClone(traba) } }); };
  const menu = hojas($(".cua-texto")), guia = acompanar($(".cua-guia"), almacen, { id, avisar });
  function pintar() {
    const t = almacen.obtener(id); if (!t) return;
    guia(t); poner(titulo, t.titulo); poner(cuerpo, t.cuerpo); titulo.placeholder = t.cuerpo || t.nota ? nombre({ ...t, titulo: "" }) : "Título";
    const o = [t.pregunta, t.cuerpo.includes(t.nota) ? "" : t.nota].filter(Boolean).join("\n"); $("#cua-origen").textContent = o; $("#cua-origen").hidden = !o;
    const p = contarPalabras(t.cuerpo), min = minutos(p); $("#cua-palabras").textContent = `${p} ${p === 1 ? "palabra" : "palabras"}${min ? ` · ${min} min de lectura` : ""}`;
    $("[data-h=trabar] span").textContent = t.cuerpo.trim() ? "Me trabé" : "Desarrollar";
    $("#cua-estado").value = t.estado;
    const s = $("#cua-seccion"); if (t.seccion && ![...s.options].some(x => x.value === t.seccion)) s.add(new Option(t.seccion)); s.value = t.seccion;
    const k = JSON.stringify(t.fotos); if (k !== clavesFotos) { clavesFotos = k; soltarFotos(); soltarFotos = verFotos($(".cua-fotos"), almacen, t.fotos, true); }
    const C = almacen.conexiones().filter(c => c.a === id || c.b === id).map(c => [c, almacen.obtener(c.a === id ? c.b : c.a)]);
    $("#cua-unidos").innerHTML = C.map(([c, x]) => `<div class="cua-unido"><a href="#texto-${esc(x.id)}">${esc(nombre(x))}</a><button data-h="desunir" data-id="${esc(c.id)}" aria-label="Quitar la conexión con ${esc(nombre(x))}">Quitar</button></div>`).join("") || '<p class="cua-chico">Todavía con ninguno.</p>';
    const ya = new Set([id, ...C.map(([, x]) => x.id)]);
    if (document.activeElement !== $("#cua-conectar")) $("#cua-conectar").innerHTML = '<option value="">Elegir…</option>' + almacen.listar().filter(x => !ya.has(x.id)).map(x => `<option value="${esc(x.id)}">${esc(nombre(x))}</option>`).join("");
    // Las palabras en común se recalculan cada tanto, no con cada letra.
    const s2 = [p >> 4, t.titulo, [...ya].join()].join("|"); if (s2 !== sugeridas) { sugeridas = s2;
      const S = sugerencias(t, almacen.listar(), almacen.conexiones(), 2);
      $("#cua-sugeridas").innerHTML = S.length ? `<p class="cua-chico">Podría conectarse con</p>${S.map(({ texto: x, palabras: w }) => `<div class="cua-unido"><a href="#texto-${esc(x.id)}">${esc(nombre(x))}<small>Comparten: ${esc(w.slice(0, 3).join(", "))}</small></a><button data-h="unir" data-id="${esc(x.id)}" aria-label="Conectar con ${esc(nombre(x))}">Conectar</button></div>`).join("")}` : ""; }
    const cierra = $("[data-h=cerrarlo]"); if (cierra) cierra.hidden = p < LARGO;
    const ed = $("#cua-endoc"), enDoc = segura(t.doc) ? t.doc : ""; if (ed.dataset.v !== enDoc) { ed.dataset.v = enDoc; ed.hidden = !enDoc; ed.innerHTML = enDoc ? `Este texto ya está en Google Docs. Seguilo ahí: lo que cambies acá no pasa al Doc. <a href="${esc(enDoc)}" target="_blank" rel="noopener">Abrir el Doc</a>` : ""; }
    const d = $("#cua-docs"), clave = t.doc + (t.cuerpo.trim() ? 1 : 0); if (d.dataset.v !== clave) { d.dataset.v = clave; d.innerHTML = segura(t.doc) ? `<a href="${esc(t.doc)}" target="_blank" rel="noopener">Abrir el Google Doc</a>` : `<button data-h="docs"${t.cuerpo.trim() ? "" : " disabled"}>${aDocs.directo() ? "Crear un Doc aparte, para publicar" : "Copiar para Google Docs"}</button>`; }
    $("[data-h=notas]").disabled = !(t.titulo + t.cuerpo + t.nota).trim();
    const ap = $("#cua-apuntes"), k2 = segura(t.apuntes) ? t.apuntes : apuntes?.puede(t) ? "pegar" : ""; if (ap.dataset.v !== k2) { ap.dataset.v = k2; ap.innerHTML = segura(k2) ? `<a href="${esc(k2)}" target="_blank" rel="noopener">Ver en Apuntes</a>` : k2 ? '<button data-h="apuntes">Pegar en Apuntes</button>' : ""; }
  }
  function pintarTraba(pensando) {
    const t = almacen.obtener(id), c = $(".cua-traba");
    if (pensando) { c.innerHTML = '<p class="cua-pregunta" role="status">Pensando una pregunta…</p>'; return; }
    c.innerHTML = traba ? `<p class="cua-pregunta" aria-live="polite">${esc(traba.pregunta)}</p><textarea id="cua-traba" rows="4" aria-label="Tu respuesta" placeholder="Respondé sin corregir.">${esc(traba.respuesta)}</textarea><button class="p" data-h="sumar">${traba.momento === "cierre" ? "Sumar al final" : "Sumar al texto"}</button><div class="cua-suaves"><button data-h="otra">Otra pregunta</button>${traba.momento === "cierre" ? "" : `<button data-h="cerrarlo"${contarPalabras(t.cuerpo) < LARGO ? " hidden" : ""}>Ayudame a cerrarlo</button>`}<button class="cua-ancho" data-h="cerrar">Cerrar</button></div>`
      : `<div class="fila"><button class="p" data-h="trabe">Me trabé</button><button data-h="cerrarlo"${contarPalabras(t.cuerpo) < LARGO ? " hidden" : ""}>Ayudame a cerrarlo</button></div>${t.estado === "idea" || !t.cuerpo.trim() ? '<button data-h="desarrollar">Desarrollar con preguntas</button>' : ""}<p class="cua-chico">Te hago una pregunta sobre lo que estás escribiendo.</p>`;
  }
  const hacer = {
    // La barra de abajo: una pregunta si ya hay texto; si no, las cuatro para arrancar.
    trabar() { if (!almacen.obtener(id).cuerpo.trim()) return hacer.desarrollar(); menu.abrir("traba"); if (!traba) hacer.trabe(); },
    guia() { if (almacen.obtener(id).outline) menu.abrir("guia"); else location.hash = "outline-" + id; },
    trabe: () => hacer.preguntar("traba"),
    cerrarlo: () => hacer.preguntar("cierre"),
    otra: () => hacer.preguntar(traba?.momento || "traba"),
    async preguntar(momento) { const mio = ++turno, t = almacen.obtener(id), antes = traba?.respuesta || "", hechas = [...new Set([...t.respuestas.filter(r => r.momento === momento).map(r => r.pregunta), ...((traba?.momento || "traba") === momento && traba?.vistas || []), ...vistas[momento]])].slice(-12);
      const i = t.cuerpo.lastIndexOf("\n\n", Math.max(0, cursor - 1)), f = t.cuerpo.indexOf("\n\n", cursor), parrafo = t.cuerpo.slice(i < 0 ? 0 : i, f < 0 ? undefined : f);
      pintarTraba(true); const p = await preguntar(ia, { texto: t, momento, parrafo, previas: t.respuestas.slice(-4), evitar: hechas, cerca: masCercano(t, almacen.listar()) });
      if (mio !== turno) return; vistas[momento] = [...hechas, p].slice(-12); traba = { pregunta: p, respuesta: antes, vistas: vistas[momento], momento }; guardarTraba(); pintarTraba(); $("#cua-traba").focus(); },
    sumar() { const r = traba.respuesta.trim(); if (!r) return $("#cua-traba").focus(); const t = almacen.obtener(id), previo = { cuerpo: t.cuerpo, respuestas: t.respuestas, estado: t.estado };
      const momento = traba.momento || "traba", nuevo = sumar(t.cuerpo, r, momento === "cierre" ? undefined : cursor), pregunta = traba.pregunta; traba = null;
      almacen.cambiar(id, { cuerpo: nuevo, estado: t.estado === "idea" ? "borrador" : t.estado, respuestas: [...t.respuestas, { pregunta, respuesta: r, momento }], enCurso: { ...EN_CURSO, ...t.enCurso, traba: null } }); pintarTraba(); menu.cerrar();
      avisar("Sumado al texto.", { texto: "Deshacer", hacer: () => { if (almacen.obtener(id)?.cuerpo === nuevo) almacen.cambiar(id, previo); else avisar("Ya cambiaste el texto. Sacalo a mano para no perder lo nuevo."); } }); },
    cerrar() { turno++; traba = null; guardarTraba(); pintarTraba(); },
    desarrollar() { location.hash = "desarrollar-" + id; },
    "sacar-foto"(b) { const t = almacen.obtener(id), f = t.fotos; almacen.cambiar(id, { fotos: f.filter(x => x.id !== b.dataset.id) }); avisar("Foto quitada.", { texto: "Deshacer", hacer: () => almacen.cambiar(id, { fotos: f }) }); },
    desunir(b) { const c = almacen.conexiones().find(x => x.id === b.dataset.id); if (!c) return; almacen.desconectar(c.id); avisar("Conexión quitada.", { texto: "Deshacer", hacer: () => almacen.conectar(c.a, c.b, c.motivo) }); },
    unir(b) { const c = almacen.conectar(id, b.dataset.id, ""); avisar("Conectados.", { texto: "Deshacer", hacer: () => almacen.desconectar(c.id) }); },
    borrar() { const volver = almacen.borrar(id); location.hash = "cuaderno"; avisar("Texto borrado.", { texto: "Deshacer", hacer: volver }); },
    async apuntes(b) { b.disabled = true; await apuntes.pegar(id); b.disabled = false; menu.cerrar(); },
    async docs(b) { b.disabled = true; await pasarADoc({ almacen, aDocs, avisar, id }); b.disabled = false; menu.cerrar(); },
    async notas() { await enviarANotas(almacen.obtener(id), avisar); menu.cerrar(); },
  };
  raiz.onclick = e => { const b = e.target.closest("[data-h]"); if (b) hacer[b.dataset.h](b); };
  raiz.oninput = e => {
    if (e.target === titulo) almacen.cambiar(id, { titulo: titulo.value });
    if (e.target === cuerpo) { const t = almacen.obtener(id); almacen.cambiar(id, { cuerpo: cuerpo.value, ...(t.estado === "idea" && cuerpo.value.trim() && { estado: "borrador" }) }); }
    if (e.target.id === "cua-traba") { traba.respuesta = e.target.value; guardarTraba(); } };
  for (const ev of ["keyup", "click", "input", "blur"]) cuerpo.addEventListener(ev, () => { cursor = cuerpo.selectionStart; });
  raiz.onchange = async e => { const v = e.target.value;
    if (e.target.id === "cua-estado") { const t = almacen.cambiar(id, { estado: v });
      if (v === "listo" && !segura(t.doc) && t.cuerpo.trim()) avisar("Para publicarlo, pasalo a Google Docs y usá Margen en la compu.", { texto: $("[data-h=docs]").textContent, hacer: () => $("[data-h=docs]")?.click() }); } if (e.target.id === "cua-seccion") almacen.cambiar(id, { seccion: v });
    if (e.target.id === "cua-conectar" && v) { e.target.blur(); almacen.conectar(id, v, ""); }
    if (e.target.type === "file") { const a = [...e.target.files]; e.target.value = ""; const F = await leerFotos(a, almacen, avisar), t = almacen.obtener(id); if (F.length && t) almacen.cambiar(id, { fotos: [...t.fotos, ...F] }); } };
  pintar(); pintarTraba(); if (traba?.respuesta?.trim()) menu.abrir("traba");
  const baja = almacen.suscribir(pintar);
  return () => { turno++; menu.cerrar(); baja(); soltarFotos(); };
}

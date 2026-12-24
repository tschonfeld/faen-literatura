// Pega una idea en el Doc de Apuntes de su año, en la pestaña del mes en que se anotó. Sin DOM.
// `pedir(url, opciones)` agrega el permiso de Google y devuelve el JSON; si falla, tira un error con `status`.
import { resumenDe } from "../cuaderno/outline.js";
const API = "https://docs.googleapis.com/v1/documents/";
const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const NUMEROS = ["uno", "dos", "tres", "cuatro", "cinco", "seis", "siete", "ocho", "nueve", "diez", "once", "doce"];
const CAMPOS = "revisionId,tabs(tabProperties(tabId,title),documentTab(namedRanges,body(content(startIndex,endIndex,paragraph(bullet,paragraphStyle(namedStyleType,borderBottom),elements(horizontalRule,inlineObjectElement,textRun(content,textStyle(bold,italic,strikethrough,backgroundColor))))))))";

// Los Docs no van en el código del sitio, que es público: llegan en un enlace #apuntes=2026:<id>,2027:<id>.
export function desdeEnlace(hash) {
  const m = String(hash).match(/^#?apuntes=(20\d\d:[\w-]{20,}(?:,20\d\d:[\w-]{20,})*)$/);
  return m && Object.fromEntries(m[1].split(",").map(x => x.split(":")));
}
export const direccion = id => `https://docs.google.com/document/d/${id}/edit`;

// Google descarta estos caracteres, que llegan al copiar de un PDF, y los lugares del Doc dejarían de coincidir.
const limpiar = s => (s || "").replace(/\r\n?|\f/g, "\n").replace(/[\u0000-\u0008\u000e-\u001f\ue000-\uf8ff]/g, "").trim();
// Si `s` está en `todo` como renglones enteros: una palabra suelta que se repite no cuenta.
const tiene = (todo, s) => `\n${todo}\n`.includes(`\n${s}\n`);
// Separa las partes del outline. Es texto y no un borde: un borde marca el final de la nota (ver pedidosActualizar).
const CORTE = "—".repeat(12);
// Lo que se pega: título, idea, texto y outline con su resumen, sin repetir lo que ya está en otra parte.
// sinPunteo: sin las frases que puso la herramienta.
export function textoDe(t, { sinPunteo = false } = {}) {
  let todo = "";
  const sumar = (s, nombre = "", corte = "") => { s = limpiar(s); if (s && !tiene(todo, s)) todo += (todo && "\n" + corte) + (nombre && nombre + ": ") + s; };
  const o = t.outline, parte = CORTE + "\n", resumen = o ? limpiar(resumenDe(o)) : "", cuerpo = limpiar(t.cuerpo);
  sumar(t.titulo); if (!tiene(cuerpo, limpiar(t.nota))) sumar(t.nota); sumar(cuerpo);
  sumar(resumen, "Resumen", parte); if (!resumen.includes(limpiar(o?.central))) sumar(o?.central, "", parte);
  for (const p of o?.partes || []) if (!sinPunteo || !p.sugerido) sumar(p.apunte, p.titulo.trim(), parte);
  return todo;
}
// Lo que se pegaba antes de que existiera `apuntesTexto`.
const pegadoDe = t => t.apuntesTexto ?? (t.nota || t.cuerpo || t.titulo || "").trim();
// Thomas cerró el cuaderno de 2026 el 24/12/2026: ahí no se escribe más. Lo que se anotó antes y todavía no se pegó, o se sigue
// escribiendo después, va entero a enero de 2027. Lo que ya estaba pegado y no cambia, queda como está.
const CICLO = new Date(2027, 0, 1), CIERRE = "2026-12-24T20:58:00.000Z";
const lugarDe = t => String(t.apuntes || "").match(/\/d\/([\w-]+)\/edit\?tab=([\w.-]+)/)?.slice(1) || [];
const fechaDe = t => { const f = new Date(t.creado); return f < CICLO ? CICLO : f; };
export const docDe = (t, docs) => docs[fechaDe(t).getFullYear()] || "";
const cerrada = (t, docs) => !!lugarDe(t)[0] && Object.entries(docs).some(([a, id]) => a < CICLO.getFullYear() && id === lugarDe(t)[0]);

// Las pestañas se llaman a veces por el mes («ABRIL») y a veces por el número («DIEZ»).
export function pestanaDelMes(doc, fecha) {
  const m = new Date(fecha).getMonth(), plano = s => String(s).normalize("NFD").replace(/\p{M}/gu, "").trim().toLowerCase();
  const nombres = [MESES[m], NUMEROS[m], ...(m === 8 ? ["setiembre"] : [])];
  return doc.tabs?.find(t => nombres.includes(plano(t.tabProperties.title))) || null;
}

const marca = id => "faen-" + id;
export const yaPegada = (tab, id) => !!tab.documentTab.namedRanges?.[marca(id)];

const RAYA = { color: { color: { rgbColor: { red: .63, green: .63, blue: .63 } } }, width: { magnitude: 1, unit: "PT" }, padding: { magnitude: 1, unit: "PT" }, dashStyle: "SOLID" };

const objeto = (p, k) => p.paragraph.elements.some(e => e[k]);
const esRaya = p => objeto(p, "horizontalRule") || !!p.paragraph.paragraphStyle?.borderBottom?.width?.magnitude;
const contenido = p => p.paragraph.elements.map(e => e.textRun?.content || "").join("");
// Una imagen, una negrita o un resaltado los puso la persona.
const aMano = p => p.paragraph.elements.some(e => !e.textRun || ["bold", "italic", "strikethrough", "backgroundColor"].some(k => e.textRun.textStyle?.[k]));
const SIN_FORMATO = "bold,italic,underline,strikethrough,link,foregroundColor,backgroundColor";

// Los enlaces quedan para tocar.
const conEnlaces = (texto, desde, tabId) => [...texto.matchAll(/https?:\/\/\S+/g)].map(m => ({ updateTextStyle: { range: { startIndex: desde + m.index, endIndex: desde + m.index + m[0].length, tabId }, textStyle: { link: { url: m[0] } }, fields: "link" } }));

// Al final de la pestaña: el texto y una raya, como están separadas las notas del Doc. La API no deja insertar la línea horizontal
// de Docs, así que la raya es el borde de un párrafo vacío.
export function pedidosPegar(tab, id, texto) {
  const tabId = tab.tabProperties.tabId, P = tab.documentTab.body.content.filter(x => x.paragraph);
  const vacio = p => !contenido(p).trim() && !objeto(p, "inlineObjectElement") && !esRaya(p);
  const ultimo = P.at(-1), conAlgo = P.filter(p => !vacio(p)).at(-1);
  // Una nota escrita a mano puede no tener raya abajo. El primer párrafo es el título de la pestaña.
  const falta = !!conAlgo && conAlgo !== P[0] && !esRaya(conAlgo);
  const limpio = texto.replace(/\r\n?/g, "\n").trim(), salto = vacio(ultimo) ? "" : "\n", antes = falta ? "\n" : "";
  const desde = ultimo.endIndex - 1, a = desde + salto.length, cuerpo = a + antes.length, raya = cuerpo + limpio.length + 1;
  const rango = (startIndex, endIndex) => ({ startIndex, endIndex, tabId });
  // Volver a poner «Texto normal» borra la tipografía propia de la pestaña: solo se hace si el último párrafo es otra cosa.
  const estilo = (ultimo.paragraph.paragraphStyle?.namedStyleType || "NORMAL_TEXT") === "NORMAL_TEXT" ? null : "NORMAL_TEXT";
  const conRaya = i => ({ updateParagraphStyle: { range: rango(i, i + 1), paragraphStyle: { borderBottom: RAYA }, fields: "borderBottom" } });
  return [
    { insertText: { location: { index: desde, tabId }, text: salto + antes + limpio + "\n\n" } },
    { updateParagraphStyle: { range: rango(a, raya + 2), paragraphStyle: estilo ? { namedStyleType: estilo } : {}, fields: (estilo ? "namedStyleType," : "") + "alignment,indentFirstLine,indentStart,borderBottom" } },
    ...(ultimo.paragraph.bullet ? [{ deleteParagraphBullets: { range: rango(a, raya + 2) } }] : []),
    { updateTextStyle: { range: rango(a, raya + 1), textStyle: {}, fields: SIN_FORMATO } },
    ...conEnlaces(limpio, cuerpo, tabId),
    ...(falta ? [conRaya(a)] : []),
    conRaya(raya),
    // La marca viaja con el pegado: si se corta la conexión y se reintenta, no se pega dos veces.
    { createNamedRange: { name: marca(id), range: rango(cuerpo, cuerpo + limpio.length) } },
  ];
}

// Reemplaza una nota ya pegada por su versión nueva. Devuelve null si no se puede sin pisar algo escrito a mano en el Doc:
// solo se reemplaza lo que pegó la herramienta y sigue igual, o una nota cuyos renglones están todos en el texto nuevo.
export function pedidosActualizar(tab, id, viejo, nuevo) {
  const tabId = tab.tabProperties.tabId, r = tab.documentTab.namedRanges?.[marca(id)]?.namedRanges?.[0]?.ranges?.[0]; if (!r) return null;
  const P = tab.documentTab.body.content.filter(x => x.paragraph), i = P.findIndex(p => p.endIndex > r.startIndex), f = P.findIndex((p, k) => k >= i && esRaya(p));
  const tramo = (a, b) => {
    const L = P.filter(p => p.endIndex > a && p.startIndex < b);
    if (!L.length || L.some(aMano)) return null;
    return { a, b, texto: L.map(contenido).join("").slice(a - L[0].startIndex, b - L[0].startIndex) };
  };
  let nota = null;
  if (f > i) { let u = f - 1; while (u > i && !contenido(P[u]).trim()) u--; nota = tramo(P[i].startIndex, P[u].endIndex - 1); }
  if (!nota || !nota.texto.split(/[\n\v]/).every(s => !s.trim() || tiene(nuevo, s.trim()))) { nota = tramo(r.startIndex, r.endIndex); if (![].concat(viejo).includes(nota?.texto)) nota = null; }
  if (!nota || nota.texto === nuevo) return nota && [];
  const range = { startIndex: nota.a, endIndex: nota.a + nuevo.length, tabId };
  return [
    { deleteNamedRange: { name: marca(id), tabsCriteria: { tabIds: [tabId] } } },
    { deleteContentRange: { range: { startIndex: nota.a, endIndex: nota.b, tabId } } },
    { insertText: { location: { index: nota.a, tabId }, text: nuevo } },
    { updateTextStyle: { range, textStyle: {}, fields: SIN_FORMATO } },
    ...conEnlaces(nuevo, nota.a, tabId),
    { createNamedRange: { name: marca(id), range } },
  ];
}

// Para una nota que la persona cambió a mano: suma al final lo que falta y no toca lo demás. Devuelve null si la nota ya no está.
export function pedidosSumar(tab, id, nuevo, viejo = "", completo = nuevo) {
  const tabId = tab.tabProperties.tabId, r = tab.documentTab.namedRanges?.[marca(id)]?.namedRanges?.[0]?.ranges?.[0]; if (!r) return null;
  const P = tab.documentTab.body.content.filter(x => x.paragraph), i = P.findIndex(p => p.endIndex > r.startIndex), f = P.findIndex((p, k) => k >= i && esRaya(p));
  // Hasta la raya que cierra la nota; si la sacaron, hasta donde llegaba lo pegado.
  let u = f > i ? f - 1 : P.findIndex(p => p.endIndex >= r.endIndex); if (i < 0 || u < i) return null;
  while (u > i && !contenido(P[u]).trim()) u--;
  const hay = P.slice(i, u + 1).map(contenido).join("").replace(/\v/g, "\n");
  const falta = nuevo.split(`\n${CORTE}\n`).map(b => b.split("\n").filter(s => s.trim() && !tiene(hay, s) && !tiene(viejo, s)).join("\n")).filter(Boolean).join(`\n${CORTE}\n`);
  // Un renglón que pegó la herramienta, sigue igual y ya no va, como el punteo de una parte que se respondió. De abajo hacia arriba, para no correr los lugares.
  const linea = k => contenido(P[k]).replace(/\n$/, ""), sobra = k => linea(k).trim() && linea(k) !== CORTE && tiene(viejo, linea(k)) && !tiene(completo, linea(k)) && !aMano(P[k]);
  const sacar = P.map((_, k) => k).filter(k => k >= i && k <= u && P[k + 1] && sobra(k)).reverse().map(k => {
    const conCorte = k > i && linea(k - 1) === CORTE && (k === u || linea(k + 1) === CORTE);
    return { deleteContentRange: { range: { startIndex: P[conCorte ? k - 1 : k].startIndex, endIndex: P[k].endIndex, tabId } } };
  });
  if (!falta) return sacar;
  const a = P[u].endIndex - 1, texto = `\n${CORTE}\n${falta}`;
  return [
    { insertText: { location: { index: a, tabId }, text: texto } },
    { updateTextStyle: { range: { startIndex: a + 1, endIndex: a + texto.length, tabId }, textStyle: {}, fields: SIN_FORMATO } },
    ...conEnlaces(texto, a, tabId),
    ...sacar,
  ];
}

// Pega la idea o, si `viejo` dice qué se había pegado, la actualiza. Devuelve la dirección de su pestaña, o null si no se tocó.
// Si `viejo` es una lista, son los textos que se mandaron sin saber si llegaron: se busca la marca antes de pegar.
// Con `insistir`, porque la persona lo pidió, una nota cambiada a mano recibe lo que falta, y una borrada se vuelve a pegar.
export async function pegar(t, docId, pedir, viejo, insistir = false) {
  for (let intento = 0; ; intento++) {
    const doc = await pedir(`${API}${docId}?includeTabsContent=true&fields=${encodeURIComponent(CAMPOS)}`), tab = pestanaDelMes(doc, fechaDe(t));
    if (!tab) throw Object.assign(new Error("Sin pestaña del mes"), { mostrar: `No encontré la pestaña de ${MESES[fechaDe(t).getMonth()]} en tu Doc de Apuntes.` });
    const enlace = `${direccion(docId)}?tab=${tab.tabProperties.tabId}`;
    const nuevo = textoDe(t), primera = viejo === undefined || Array.isArray(viejo), ya = primera && yaPegada(tab, t.id);
    const sumar = () => pedidosSumar(tab, t.id, textoDe(t, { sinPunteo: true }), [].concat(viejo || []).join("\n"), nuevo);
    const requests = ya ? pedidosActualizar(tab, t.id, viejo || [], nuevo) || sumar() || [] : primera ? pedidosPegar(tab, t.id, nuevo) : pedidosActualizar(tab, t.id, viejo, nuevo) || insistir && (sumar() || pedidosPegar(tab, t.id, nuevo)) || null;
    if (!requests?.length) return requests && enlace;
    try {
      await pedir(`${API}${docId}:batchUpdate`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ requests, writeControl: { requiredRevisionId: doc.revisionId } }) });
      return enlace;
    } catch (e) {
      // 400: el Doc cambió entre la lectura y el pegado. Se relee y se prueba de nuevo.
      if (e.status !== 400 || intento >= 2) throw e;
    }
  }
}

// Lo que usa Cuaderno. auto: cada idea se pega al guardarla y se actualiza cuando se la desarrolla; si es false, se pega solo al tocar el botón.
// docs(): { año: id }. listo(): si ya hay permiso para escribir en Docs. conectar(): lo pide.
// Un solo lugar para elegir: true pega al guardar; false, con el botón «Pegar en Apuntes».
const SOLA = true;
const COLA = "faen.apuntes.cola", AVISADAS = "faen.apuntes.avisadas", ENVIADAS = "faen.apuntes.enviadas";
export function crearApuntes({ almacen, docs, pedir, listo, conectar, avisar, auto = SOLA, ls = globalThis.localStorage, espera = 15000 }) {
  const cola = () => { try { return JSON.parse(ls.getItem(COLA)) || []; } catch { return []; } };
  const sacar = id => ls.setItem(COLA, JSON.stringify(cola().filter(x => x !== id)));
  const encolar = id => ls.setItem(COLA, JSON.stringify([...new Set([...cola(), id])]));
  const una = async t => { const enlace = await pegar(t, docDe(t, docs()), pedir, t.apuntes && !cerrada(t, docs()) ? pegadoDe(t) : enviada(t), true); almacen.anotar(t.id, { apuntes: enlace, apuntesTexto: textoDe(t) }); guardarEnviadas({ ...enviadas(), [t.id]: undefined }); return enlace; };
  // Si la conexión se corta justo después de escribir, no se sabe si llegó: queda anotado qué se mandó.
  const enviadas = () => { try { return JSON.parse(ls.getItem(ENVIADAS)) || {}; } catch { return {}; } }, guardarEnviadas = e => ls.setItem(ENVIADAS, JSON.stringify(e));
  const enviada = t => { const antes = enviadas()[t.id] || []; guardarEnviadas({ ...enviadas(), [t.id]: [...new Set([...antes, textoDe(t)])] }); return antes; };
  let enCurso = false, reloj;
  // Las que siguieron creciendo después de pegarse. Un texto listo o publicado ya no cambia en Apuntes.
  const dejadas = new Map();
  // El aviso de una nota que no se actualiza sale una sola vez, no en cada apertura.
  const avisarUna = (t, texto) => { let L = []; try { L = JSON.parse(ls.getItem(AVISADAS)) || []; } catch { /* ninguna */ } if (!L.includes(t.id)) { ls.setItem(AVISADAS, JSON.stringify([...L, t.id])); avisar(texto); } dejadas.set(t.id, textoDe(t)); };
  // Una idea que Google rechaza queda para después y no frena a las demás; sin red o sin permiso, se corta.
  const seguir = e => { if (![400, 404].includes(e.status)) throw e; console.warn(e); };
  // La actualiza solo el dispositivo que la editó: si lo hicieran dos a la vez, el texto quedaría duplicado.
  const cambiadas = () => !auto ? [] : almacen.listar().filter(t => t.apuntes && almacen.propio(t.id) && ["idea", "borrador"].includes(t.estado) && docDe(t, docs()) && textoDe(t) && textoDe(t) !== pegadoDe(t) && dejadas.get(t.id) !== textoDe(t)
    && (!cerrada(t, docs()) || Object.values(t.v || {}).some(m => m > CIERRE)));

  // La cola es de este dispositivo: lo que se anota sin conexión se pega cuando vuelve, y solo desde acá.
  async function vaciar() {
    if (enCurso || !cola().length && !cambiadas().length) return;
    enCurso = true;
    try {
      if (!await listo()) return;
      for (const id of cola()) {
        const t = almacen.obtener(id);
        // Una foto sin nota espera a que tenga texto.
        if (t && !t.apuntes && !textoDe(t)) continue;
        if (t && !t.apuntes && docDe(t, docs())) try { await una(t); } catch (e) { if (e.mostrar) avisar(e.mostrar); else { seguir(e); continue; } }
        sacar(id);
      }
      // Otro dispositivo pudo haber actualizado la nota: primero se trae lo que anotó.
      if (cambiadas().length) await almacen.sincronizar?.();
      for (const t of cambiadas()) {
        const texto = textoDe(t);
        try {
          if (cerrada(t, docs())) { await una(t); continue; }
          if (await pegar(t, docDe(t, docs()), pedir, pegadoDe(t))) almacen.anotar(t.id, { apuntesTexto: texto });
          else avisarUna(t, "Esa nota cambió en el Doc de Apuntes. No la actualicé para no pisarla.");
        } catch (e) { if (e.mostrar) avisarUna(t, e.mostrar); else seguir(e); }
      }
    } catch (e) { console.warn("Queda para pegar después", e); } finally { enCurso = false; }
  }
  // Mientras se escribe no se manda nada: se espera una pausa.
  if (auto) almacen.suscribir?.(() => { clearTimeout(reloj); reloj = setTimeout(vaciar, espera); reloj?.unref?.(); });
  return {
    auto,
    tieneDoc: t => !!docDe(t, docs()),
    alDia: t => !!t.apuntes && textoDe(t) === pegadoDe(t),
    puede: t => !!docDe(t, docs()) && !!textoDe(t),
    // Al guardar una idea nueva.
    guardada(t) { if (!auto || !docDe(t, docs())) return; encolar(t.id); return vaciar(); },
    vaciar,
    async pegar(id) {
      // Pedir el permiso puede salir de la página: la idea queda en la cola y se pega a la vuelta.
      if (!await listo()) { encolar(id); await conectar(); return vaciar(); }
      try { const enlace = await una(almacen.obtener(id)); avisar("Listo: está en Apuntes.", { texto: "Abrir", hacer: () => open(enlace, "_blank", "noopener") }); }
      catch (e) { console.warn(e); if (!e.mostrar) encolar(id); avisar(e.mostrar || "No se pudo pegar en Apuntes. La idea sigue acá y se va a pegar cuando vuelva la conexión."); }
    },
  };
}

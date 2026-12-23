// Pega una idea en el Doc de Apuntes de su año, en la pestaña del mes en que se anotó. Sin DOM.
// `pedir(url, opciones)` agrega el permiso de Google y devuelve el JSON; si falla, tira un error con `status`.
const API = "https://docs.googleapis.com/v1/documents/";
const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const NUMEROS = ["uno", "dos", "tres", "cuatro", "cinco", "seis", "siete", "ocho", "nueve", "diez", "once", "doce"];
const CAMPOS = "revisionId,tabs(tabProperties(tabId,title),documentTab(namedRanges,body(content(startIndex,endIndex,paragraph(bullet,paragraphStyle(namedStyleType,borderBottom),elements(horizontalRule,inlineObjectElement,textRun(content)))))))";

// Los Docs no van en el código del sitio, que es público: llegan en un enlace #apuntes=2026:<id>,2027:<id>.
export function desdeEnlace(hash) {
  const m = String(hash).match(/^#?apuntes=(20\d\d:[\w-]{20,}(?:,20\d\d:[\w-]{20,})*)$/);
  return m && Object.fromEntries(m[1].split(",").map(x => x.split(":")));
}
export const direccion = id => `https://docs.google.com/document/d/${id}/edit`;

export const textoDe = t => (t.nota || t.cuerpo || t.titulo || "").trim();
export const docDe = (t, docs) => docs[new Date(t.creado).getFullYear()] || "";

// Las pestañas se llaman a veces por el mes («ABRIL») y a veces por el número («DIEZ»).
export function pestanaDelMes(doc, fecha) {
  const m = new Date(fecha).getMonth(), plano = s => String(s).normalize("NFD").replace(/\p{M}/gu, "").trim().toLowerCase();
  const nombres = [MESES[m], NUMEROS[m], ...(m === 8 ? ["setiembre"] : [])];
  return doc.tabs?.find(t => nombres.includes(plano(t.tabProperties.title))) || null;
}

const marca = id => "faen-" + id;
export const yaPegada = (tab, id) => !!tab.documentTab.namedRanges?.[marca(id)];

const RAYA = { color: { color: { rgbColor: { red: .63, green: .63, blue: .63 } } }, width: { magnitude: 1, unit: "PT" }, padding: { magnitude: 1, unit: "PT" }, dashStyle: "SOLID" };

// Al final de la pestaña: el texto y una raya, como están separadas las notas del Doc. La API no deja insertar la línea horizontal
// de Docs, así que la raya es el borde de un párrafo vacío.
export function pedidosPegar(tab, id, texto) {
  const tabId = tab.tabProperties.tabId, P = tab.documentTab.body.content.filter(x => x.paragraph);
  const letras = p => p.paragraph.elements.map(e => e.textRun?.content || "").join("").trim();
  const objeto = (p, k) => p.paragraph.elements.some(e => e[k]);
  const esRaya = p => objeto(p, "horizontalRule") || !!p.paragraph.paragraphStyle?.borderBottom?.width?.magnitude;
  const vacio = p => !letras(p) && !objeto(p, "inlineObjectElement") && !esRaya(p);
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
    { updateTextStyle: { range: rango(a, raya + 1), textStyle: {}, fields: "bold,italic,underline,strikethrough,link,foregroundColor,backgroundColor" } },
    ...(falta ? [conRaya(a)] : []),
    conRaya(raya),
    // La marca viaja con el pegado: si se corta la conexión y se reintenta, no se pega dos veces.
    { createNamedRange: { name: marca(id), range: rango(cuerpo, cuerpo + limpio.length) } },
  ];
}

// Devuelve la dirección de la pestaña donde quedó la idea.
export async function pegar(t, docId, pedir) {
  for (let intento = 0; ; intento++) {
    const doc = await pedir(`${API}${docId}?includeTabsContent=true&fields=${encodeURIComponent(CAMPOS)}`), tab = pestanaDelMes(doc, t.creado);
    if (!tab) throw Object.assign(new Error("Sin pestaña del mes"), { mostrar: `No encontré la pestaña de ${MESES[new Date(t.creado).getMonth()]} en tu Doc de Apuntes.` });
    const enlace = `${direccion(docId)}?tab=${tab.tabProperties.tabId}`;
    if (yaPegada(tab, t.id)) return enlace;
    try {
      await pedir(`${API}${docId}:batchUpdate`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ requests: pedidosPegar(tab, t.id, textoDe(t)), writeControl: { requiredRevisionId: doc.revisionId } }) });
      return enlace;
    } catch (e) {
      // 400: el Doc cambió entre la lectura y el pegado. Se relee y se prueba de nuevo.
      if (e.status !== 400 || intento >= 2) throw e;
    }
  }
}

// Lo que usa Cuaderno. auto: cada idea se pega al guardarla; si es false, se pega solo al tocar el botón.
// docs(): { año: id }. listo(): si ya hay permiso para escribir en Docs. conectar(): lo pide.
// Un solo lugar para elegir: true pega al guardar; false, con el botón «Pegar en Apuntes».
const SOLA = true;
const COLA = "faen.apuntes.cola";
export function crearApuntes({ almacen, docs, pedir, listo, conectar, avisar, auto = SOLA, ls = globalThis.localStorage }) {
  const cola = () => { try { return JSON.parse(ls.getItem(COLA)) || []; } catch { return []; } };
  const sacar = id => ls.setItem(COLA, JSON.stringify(cola().filter(x => x !== id)));
  const encolar = id => ls.setItem(COLA, JSON.stringify([...new Set([...cola(), id])]));
  const una = async t => { const enlace = await pegar(t, docDe(t, docs()), pedir); almacen.cambiar(t.id, { apuntes: enlace }); return enlace; };
  let enCurso = false;

  // La cola es de este dispositivo: lo que se anota sin conexión se pega cuando vuelve, y solo desde acá.
  async function vaciar() {
    if (enCurso || !cola().length) return;
    enCurso = true;
    try {
      if (!await listo()) return;
      for (const id of cola()) {
        const t = almacen.obtener(id);
        if (t && !t.apuntes && docDe(t, docs())) try { await una(t); } catch (e) { if (!e.mostrar) throw e; avisar(e.mostrar); }
        sacar(id);
      }
    } catch (e) { console.warn("Queda para pegar después", e); } finally { enCurso = false; }
  }
  return {
    auto,
    puede: t => !!docDe(t, docs()) && !!textoDe(t),
    // Al guardar una idea nueva.
    guardada(t) { if (!auto || !textoDe(t) || !docDe(t, docs())) return; encolar(t.id); return vaciar(); },
    vaciar,
    async pegar(id) {
      // Pedir el permiso puede salir de la página: la idea queda en la cola y se pega a la vuelta.
      if (!await listo()) { encolar(id); await conectar(); return vaciar(); }
      try { const enlace = await una(almacen.obtener(id)); avisar("Pegada en Apuntes.", { texto: "Abrir", hacer: () => open(enlace, "_blank", "noopener") }); }
      catch (e) { console.warn(e); avisar(e.mostrar || "No se pudo pegar en Apuntes. La idea sigue acá."); }
    },
  };
}

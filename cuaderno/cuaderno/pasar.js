// Pasar un texto, o su outline, a un Google Doc. Si no se puede, ofrece copiarlo.
import { aHtml } from "./borrador.js";
import { aBloques, bloquesAHtml, bloquesATexto } from "./outline.js";

export async function copiar(t) {
  await navigator.clipboard.write([new ClipboardItem({ "text/html": new Blob([t.bloques ? bloquesAHtml(t.bloques) : aHtml(t)], { type: "text/html" }), "text/plain": new Blob([t.cuerpo], { type: "text/plain" }) })]);
}

export async function pasarADoc({ almacen, aDocs, avisar, id, outline = false }) {
  const t = almacen.obtener(id); if (!t) return;
  const bloques = outline && t.outline && aBloques(t.outline, t.cuerpo), listo = bloques ? { ...t, bloques, cuerpo: bloquesATexto(bloques) } : t;
  try {
    const r = await aDocs.pasar(listo);
    if (r.enlace) almacen.cambiar(id, { doc: r.enlace });
    avisar(r.aviso, r.ofrecer && { texto: "Abrir", hacer: () => open(r.enlace, "_blank", "noopener") });
  } catch (e) {
    console.warn(e);
    avisar(e.mostrar || "No se pudo crear el Google Doc. Todo sigue acá.", { texto: "Copiar", hacer: () => copiar(listo).then(() => avisar("Copiado. Pegalo en un Google Doc."), () => avisar("Tampoco se pudo copiar. Todo sigue acá.")) });
  }
}

// En Windows también existe Compartir, pero Pegboard no aparece ahí: se copia.
export const puedeCompartir = (n = navigator) => !!n.share && !/Windows/.test(n.userAgent);

// Pegboard (app de notas, Android) recibe el título aparte y descarta lo que llega sin texto.
export async function enviarANotas(t, avisar, n = navigator) {
  const title = t.titulo.trim(), base = t.cuerpo.trim() || t.nota.trim() || title;
  // Con «faen.ar» en el texto, Pegboard lo guarda en la carpeta de escritura; el enlace además vuelve a la idea.
  const enlace = `https://faen.ar/cuaderno/#texto-${t.id}`, text = !base || base.includes(enlace) ? base : `${base}\n\n${enlace}`;
  if (puedeCompartir(n)) {
    try { return await n.share({ title, text }); }
    catch (e) { if (e.name === "AbortError") return; console.warn(e); }
  }
  try { await n.clipboard.writeText(title && title !== base ? `${title}\n\n${text}` : text); avisar("Copiado. Pegalo en una nota de Pegboard."); }
  catch { avisar("No se pudo enviar ni copiar. Todo sigue acá."); }
}

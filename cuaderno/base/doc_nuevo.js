// Crea un Google Doc nuevo. Lo usan el sitio y la extensión; cada uno pasa su `pedir(url, opciones)`, que agrega el permiso y devuelve el JSON.
const API = "https://docs.googleapis.com/v1/documents";

const RAYA = { color: { color: { rgbColor: { red: .63, green: .63, blue: .63 } } }, width: { magnitude: 1, unit: "PT" }, padding: { magnitude: 8, unit: "PT" }, dashStyle: "SOLID" };

// Un outline: cada parte con su subtítulo y una raya que la separa de la anterior; en las vacías, la pregunta en cursiva.
// bloques: [{ titulo, texto } o { titulo, guia }], como los arma cuaderno/outline.js.
export function pedidosBloques(bloques) {
  const estilos = [];
  let texto = "", pos = 1;
  const sumar = (s, hacer) => { const l = s + "\n"; if (s) estilos.push(hacer({ startIndex: pos, endIndex: pos + l.length })); texto += l; pos += l.length; };
  bloques.forEach((b, i) => {
    sumar(b.titulo, range => ({ updateParagraphStyle: { range, paragraphStyle: { namedStyleType: "HEADING_2", ...(i && { borderTop: RAYA }) }, fields: i ? "namedStyleType,borderTop" : "namedStyleType" } }));
    for (const l of (b.texto || b.guia).split(/\n+/))
      sumar(l, range => ({ updateTextStyle: { range, textStyle: { italic: !b.texto }, fields: "italic" } }));
  });
  // El Doc nuevo ya trae un salto al final: el último sobra, y ningún estilo puede pasarse de él.
  return [{ insertText: { location: { index: 1 }, text: texto.slice(0, -1) } }, ...estilos];
}

// Queda en Mi unidad. Devuelve la dirección.
export async function crearDoc(titulo, texto, bloques, pedir) {
  const mandar = (url, datos) => pedir(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(datos) });
  const { documentId } = await mandar(API, { title: titulo });
  const requests = bloques?.length ? pedidosBloques(bloques) : texto ? [{ insertText: { location: { index: 1 }, text: texto.replace(/\n{2,}/g, "\n") } }] : null;
  if (requests) await mandar(`${API}/${documentId}:batchUpdate`, { requests });
  return `https://docs.google.com/document/d/${documentId}/edit`;
}

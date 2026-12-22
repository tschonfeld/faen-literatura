// Arma y modifica el cuerpo con lo que escribió la persona, sin agregar ni cambiar palabras.
const juntar = partes => partes.map(s => (s || "").trim()).filter(Boolean).join("\n\n");

export function armar(texto, respuestas) {
  const dadas = respuestas.filter(r => r.respuesta?.trim());
  if (!dadas.length) return null;
  return {
    cuerpo: juntar([texto.cuerpo || texto.nota, ...dadas.map(r => r.respuesta)]),
    estado: texto.estado === "idea" ? "borrador" : texto.estado,
    respuestas: [...texto.respuestas, ...dadas.map(r => ({ pregunta: r.pregunta, respuesta: r.respuesta.trim(), momento: "antes" }))],
  };
}

// Suma la respuesta después del párrafo donde estaba el cursor.
export function sumar(cuerpo, respuesta, cursor = cuerpo.length) {
  const corte = cuerpo.indexOf("\n\n", cursor), i = corte < 0 ? cuerpo.length : corte;
  return juntar([cuerpo.slice(0, i), respuesta, cuerpo.slice(i)]);
}

const esc = s => String(s).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
export const aHtml = t => `<!DOCTYPE html><html><head><meta charset="utf-8"></head><body>${t.cuerpo.trim().split(/\n{2,}/).filter(Boolean).map(p => `<p>${esc(p).replace(/\n/g, "<br>")}</p>`).join("")}</body></html>`;

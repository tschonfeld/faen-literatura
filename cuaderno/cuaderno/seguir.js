// Qué ofrecer al abrir Cuaderno: primero lo que quedó a medias, después el último borrador y una idea vieja por día.
const DIA = 864e5;

export function aMedias(t) {
  const e = t.enCurso;
  return !!(t.outline && !t.cuerpo.trim() || e?.traba?.respuesta?.trim() || e?.antes?.pasos?.some(p => p.respuesta?.trim()));
}

// textos: de más nuevo a más viejo por fecha de cambio. dia: número de día, para rotar las ideas.
export function paraSeguir(textos, dia, ahora = Date.now()) {
  const medias = textos.filter(aMedias), resto = textos.filter(t => !aMedias(t));
  const borradores = resto.filter(t => t.estado === "borrador"), listos = resto.filter(t => t.estado === "listo");
  const ideas = resto.filter(t => t.estado === "idea" && ahora - Date.parse(t.creado) > DIA).sort((a, b) => a.creado.localeCompare(b.creado));
  const k = ideas.length ? dia % ideas.length : 0, rotadas = [...ideas.slice(k), ...ideas.slice(0, k)];
  const con = (tipo, L) => L.map(texto => ({ tipo, texto }));
  return [...con("medias", medias), ...con("borrador", borradores.slice(0, 1)), ...con("idea", rotadas.slice(0, 1)), ...con("listo", listos), ...con("borrador", borradores.slice(1)), ...con("idea", rotadas.slice(1))];
}

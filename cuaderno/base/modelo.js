// Modelo de datos común a Cuaderno, Margen y Constelación. Sin DOM ni red.
// Todo es un «ítem» con id, tipo, creado y modificado (fechas ISO). Ver BASE.md.

export const ESTADOS = ["idea", "borrador", "listo", "publicado"];
export const SECCIONES = ["Ensayo", "Crónica", "Ficción", "Horror & Weird", "Argentina XXI", "#LOA"];

export const ahora = () => new Date().toISOString();
const nuevoId = letra => letra + "-" + crypto.randomUUID();

export function crearTexto(datos = {}) {
  const t = ahora();
  return {
    titulo: "", cuerpo: "", estado: "idea", tema: "", seccion: "", doc: "", url: "", post: "", pregunta: "",
    nota: "",          // la idea tal como se anotó; no se pisa al desarrollar
    respuestas: [],    // [{ pregunta, respuesta, momento: "antes" | "traba" }]
    fotos: [],         // [{ id, remoto?, alt }]
    ...datos, id: nuevoId("t"), tipo: "texto", creado: t, modificado: t,
  };
}

export function crearConexion(a, b, motivo = "") {
  if (!a || !b || a === b) throw new Error("Una conexión une dos textos distintos.");
  const t = ahora();
  return { id: nuevoId("c"), tipo: "conexion", a, b, motivo, creado: t, modificado: t };
}

// La fecha siempre avanza, aunque el reloj de este dispositivo esté atrasado.
export function cambiarItem(item, parche) {
  const t = ahora();
  const modificado = t > item.modificado ? t : new Date(Date.parse(item.modificado) + 1).toISOString();
  return { ...item, ...parche, id: item.id, tipo: item.tipo, creado: item.creado, modificado };
}

// Un borrado queda como marca: si el ítem se quitara sin más, el otro dispositivo lo reviviría.
export const borrarItem = item => cambiarItem({ id: item.id, tipo: item.tipo, creado: item.creado, modificado: item.modificado }, { borrado: true });

const valido = x => x && typeof x.id === "string" && typeof x.modificado === "string" && (x.tipo === "texto" || x.tipo === "conexion");

// Une dos listas: por cada id queda la versión modificada más tarde.
export function unir(propios, ajenos) {
  const m = new Map();
  for (const x of [...propios, ...ajenos]) {
    if (!valido(x)) continue;
    const y = m.get(x.id);
    if (!y || x.modificado > y.modificado) m.set(x.id, x);
  }
  return [...m.values()];
}

// Título visible, también para ideas que todavía no tienen uno.
export function nombre(texto) {
  const s = (texto.titulo || texto.nota || texto.cuerpo || "").trim().split("\n")[0];
  return s.length > 70 ? s.slice(0, 69).trimEnd() + "…" : s || (texto.fotos?.length ? "Foto sin nota" : "Sin título");
}

export const contarPalabras = s => (String(s).match(/[\p{L}\p{N}]+/gu) || []).length;

// Lectura en pantalla, a 220 palabras por minuto; con menos de un minuto no se dice nada.
export const minutos = palabras => palabras < 220 ? 0 : Math.ceil(palabras / 220);

const plano = s => String(s || "").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

// Buscador: tienen que estar todas las palabras, en cualquier orden y sin importar tildes.
export function coincide(texto, busca) {
  const o = texto.outline, partes = (o?.partes || []).filter(p => !p.sugerido); // lo sugerido y los títulos de las plantillas los puso la herramienta
  const todo = plano([texto.titulo, texto.nota, texto.cuerpo, texto.tema, o?.central, ...partes.flatMap(p => [!p.clave && p.titulo, p.apunte])].filter(Boolean).join(" "));
  return plano(busca).split(/\s+/).every(w => todo.includes(w));
}

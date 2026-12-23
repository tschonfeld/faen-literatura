// Un punteo corto armado por la herramienta, sin IA: frases fijas según el tipo, con lo que ya está en la idea.
// Solo completa lo vacío o lo que ella misma había puesto (`sugerido`); lo que escribió la persona no se toca.
import { palabraClave } from "./preguntas.js";
import { nombre } from "../base/modelo.js";

// {T} es el tema entre comillas, o «esta idea» si solo hay un enlace.
const GUIAS = {
  ensayo: {
    entrada: ["Abrir con una imagen concreta de {T}, sin explicar nada.", "Contar cuándo apareció {T} y qué estaba haciendo.", "Empezar por lo que se suele decir de {T}."],
    pregunta: ["Pasar de la imagen a una pregunta sobre {T}.", "Decir qué me hace ruido de {T}.", "Definir en una línea qué entiendo por {T}."],
    caso: ["Elegir una cita o una escena que muestre {T}.", "Mirar un ejemplo de cerca: qué dice y qué calla.", "Comparar dos casos de {T}."],
    giro: ["Sumar algo que contradiga lo anterior.", "Dar lugar a quien no estaría de acuerdo.", "Mostrar dónde la idea no alcanza."],
    cierre: ["Volver a la imagen del comienzo, vista de otra manera.", "Terminar con la pregunta que queda abierta.", "Cerrar con una frase breve, sin resumir."] },
  nota: {
    entrada: ["Contar en dos líneas de dónde salió {T}.", "Copiar la frase o el dato exacto que dio origen a la nota.", "Empezar directo por {T}, sin introducción."],
    caso: ["Señalar un solo detalle de {T}.", "Decir qué deja ver y que no se nota al principio.", "Explicar {T} como en un mensaje a un amigo."],
    cruce: ["Ponerlo al lado de otra lectura.", "Buscar algo de otra época que se le parezca.", "Nombrar a alguien que ya lo pensó."],
    cierre: ["Dejar una pregunta.", "Terminar con lo próximo que quiero leer o mirar.", "Cerrar con el detalle del comienzo."] },
  resena: {
    entrada: ["Contar cómo llegué a la obra.", "Empezar por una escena o una frase que la resuma.", "Decir qué esperaba antes de empezarla."],
    trama: ["Presentar el argumento en tres líneas, sin contar el final.", "Decir quién habla, dónde y qué le pasa.", "Nombrar el tema que vuelve una y otra vez."],
    forma: ["Describir el tono y el punto de vista.", "Señalar un procedimiento que se repita.", "Decir en qué se distingue de obras parecidas."],
    caso: ["Detenerse en un pasaje y citarlo.", "Elegir la mejor parte y decir por qué.", "Contar qué parte no terminó de funcionar."],
    cierre: ["Decir qué me dejó, en una frase.", "Aclarar a quién se la recomendaría.", "Volver a lo que esperaba y comparar."],
    ficha: ["Título, autor, editorial, año y traducción."] },
  cronica: {
    entrada: ["Llegar: la hora, el clima y el primer ruido.", "Abrir con la primera imagen de {T}.", "Contar qué esperaba y qué encontré."],
    escena: ["Contar un solo momento, con todos los detalles.", "Poner a alguien a hablar: qué dijo y cómo.", "Contar algo que no estaba en los planes."],
    caso: ["Describir un objeto, una comida o un cartel.", "Mostrar algo de {T} que no sale en las guías.", "Partir de una foto y contar lo que quedó afuera."],
    cruce: ["Sumar una lectura o un recuerdo que se cruzó ahí.", "Comparar con mi propia ciudad.", "Decir qué me incomodó."],
    cierre: ["Irse con una imagen, sin moraleja.", "Nombrar lo que quedó pendiente.", "Terminar en el viaje de vuelta."] },
  ficcion: {
    entrada: ["Presentar a alguien cerca de {T} y decir qué quiere.", "Empezar en medio de una acción, con {T} a la vista.", "Elegir quién cuenta y cuánto sabe de {T}."],
    escena: ["Mostrar un día común antes de que algo cambie.", "Darle al personaje una costumbre que después importe.", "Dejar a la vista un detalle que parece normal."],
    giro: ["Algo falta, aparece o se rompe.", "El personaje decide, y le cuesta algo.", "{T} deja de ser lo que parecía."],
    silencio: ["Elegir qué va a saber quien lee y no el personaje.", "Que dos personajes eviten hablar de {T}.", "Dejar una pista sin explicarla."],
    cierre: ["Volver a un detalle del comienzo, ya cambiado.", "Terminar en una imagen, sin explicar qué pasó.", "Cortar un momento antes del final."] },
};

const sinEnlaces = s => String(s || "").replace(/https?:\/\/\S+|www\.\S+/g, " ").replace(/[«»]/g, "'");
const oraciones = s => (sinEnlaces(s).match(/[^.!?…\n]+/g) || []).map(x => x.replace(/\s+/g, " ").trim()).filter(x => (x.match(/\p{L}+/gu) || []).length >= 3);
const corta = (s, m = 90) => s.length > m ? s.slice(0, m).replace(/\s+\S*$/, "") + "…" : s;

// De qué se trata: la idea entera si es corta; si no, la palabra con más peso.
export function temaDe(texto) {
  const idea = [texto.titulo, texto.nota, texto.cuerpo].map(s => sinEnlaces(s).replace(/\s+/g, " ").trim()).find(Boolean) || "";
  return idea.split(" ").length <= 6 ? idea.replace(/[.,;:]+$/, "") : palabraClave(idea, [texto.nota, texto.cuerpo].join("\n"));
}

const libre = p => p.sugerido || !p.apunte.trim();
export const faltaPuntear = o => o.partes.some(p => libre(p) && GUIAS[o.tipo][p.clave]);
export const conSugerencias = o => o.partes.some(p => p.sugerido);

// `cerca` es otro texto suyo con palabras en común ({ texto, palabras }). Cada vez que se llama cambia las frases.
export function puntear(o, texto, { cerca = null, azar = Math.random } = {}) {
  const tema = temaDe(texto), T = tema ? `«${tema}»` : "esta idea";
  // Lo que ya anotó, en orden, sin lo que ya usó en el outline. La primera frase ya es el tema.
  const usado = [o.central, ...o.partes.filter(p => !p.sugerido).map(p => p.apunte)].join("\n");
  const suyas = [...new Set([...oraciones(texto.nota), ...oraciones(texto.cuerpo), ...(texto.respuestas || []).flatMap(r => oraciones(r.respuesta))])].slice(1).filter(s => !usado.includes(s));
  const partes = o.partes.map(p => {
    const G = GUIAS[o.tipo][p.clave]; if (!libre(p) || !G) return p;
    const otras = G.filter(g => !p.apunte.startsWith(g.replaceAll("{T}", T))), L = otras.length ? otras : G;
    let s = L[Math.floor(azar() * L.length)].replaceAll("{T}", T); s = s[0].toUpperCase() + s.slice(1);
    if (cerca && (p.clave === "cruce" || o.tipo === "ensayo" && p.clave === "caso")) s += ` Puede ser «${corta(nombre(cerca.texto), 60)}», que también habla de «${cerca.palabras[0]}».`;
    else if (!["entrada", "cierre", "ficha"].includes(p.clave) && suyas.length) s += ` Retomar «${corta(suyas.shift())}».`;
    return { ...p, apunte: s, sugerido: true };
  });
  return { ...o, partes };
}

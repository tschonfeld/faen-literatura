// Lógica de Constelación, sin pantalla: palabras en común, sugerencias y preguntas.
// Un texto es { id, titulo, nota, cuerpo, tema, estado }; una conexión, { id, a, b, motivo }.

const VACIAS = new Set(`ademas ahora algo alguien alguna alguno algunos algunas alla ante antes aquel aquella aqui asi aunque
bajo bien borrador cada casi como con contra cosa cosas cual cuales cuando cuanto debe decir del desde despues dice donde dos durante
ella ellas ellos entre era eran eres esa esas ese eso esos esta estaba estado estan estar estas este esto estos estoy fue
fueron gran grande habia hace hacer hacia han hasta hay haber hizo incluso introduccion aproximacion idea jamas junto lado las les los luego
manera mas menos mientras mio mis misma mismo modo momento mucha mucho muchos muy nada nadie notas nos nosotros nuestra nuestro nunca
otra otras otro otros para parece parte pero poco poder porque por primera primero propia propio pudo puede pueden pues que quien quiere
quizas sea segun ser sera siempre sido siendo sin sino sobre solo son soy sus suya suyo tal tambien tampoco tan tanto tener tengo
texto tiene tienen toda todas todavia todo todos tras tres una unas uno unos usted vamos van varias varios veces vez voy
cronica cronicas version titulo parte algun sola solos`.split(/\s+/));

export const plano = s => String(s || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** Palabras con peso de un texto: raíz aproximada → palabra tal como aparece. */
export function palabras(texto) {
  const salida = new Map();
  for (const p of `${texto.titulo || ''} ${texto.nota || ''} ${texto.tema || ''} ${texto.cuerpo || ''}`.replace(/https?:\/\/\S+|www\.\S+/g, ' ').match(/\p{L}+/gu) || []) {
    const n = plano(p);
    if (n.length < 4 || VACIAS.has(n)) continue;
    const raiz = n.replace(/(es|s)$/, '').replace(/[aoe]$/, '');
    if (!salida.has(raiz)) salida.set(raiz, p.toLowerCase());
  }
  return salida;
}

export const clave = (a, b) => [String(a), String(b)].sort().join('|');

export const conexionesDe = (id, conexiones) => conexiones.filter(c => c.a === id || c.b === id);

function comparar(pa, pb, todas) {
  return [...pa.keys()].filter(r => pb.has(r))
    .map(r => ({ palabra: pa.get(r), veces: todas.filter(m => m.has(r)).length || 1 }))
    .sort((x, y) => x.veces - y.veces || y.palabra.length - x.palabra.length);
}

/** Palabras que comparten dos textos, primero las menos frecuentes en el resto. */
export const enComun = (a, b, textos) => comparar(palabras(a), palabras(b), textos.map(palabras));

/** Textos todavía no conectados que comparten palabras con este. */
export function sugerencias(texto, textos, conexiones, max = 3) {
  const deTexto = palabras(texto), todas = textos.map(palabras);
  const yaUnidos = new Set(conexionesDe(texto.id, conexiones).map(c => (c.a === texto.id ? c.b : c.a)));
  return textos
    .map((t, i) => [t, todas[i]])
    .filter(([t]) => t.id !== texto.id && !yaUnidos.has(t.id))
    .map(([t, suyas]) => {
      const comunes = comparar(deTexto, suyas, todas);
      return { texto: t, palabras: comunes.map(c => c.palabra), puntos: comunes.reduce((s, c) => s + 1 / c.veces, 0) };
    })
    .filter(s => s.puntos > 0)
    .sort((x, y) => y.puntos - x.puntos)
    .slice(0, max);
}

/** Dos textos sin conectar, de los que al menos uno sigue sin publicar. */
export function parAlAzar(textos, conexiones, evitar = '', azar = Math.random) {
  const unidos = new Set(conexiones.map(c => clave(c.a, c.b)));
  const pares = [];
  textos.forEach((a, i) => textos.slice(i + 1).forEach(b => {
    if (a.estado === 'publicado' && b.estado === 'publicado') return;
    if (!unidos.has(clave(a.id, b.id))) pares.push([a, b]);
  }));
  const nuevos = pares.filter(([a, b]) => clave(a.id, b.id) !== evitar);
  const lista = nuevos.length ? nuevos : pares;
  return lista.length ? lista[Math.floor(azar() * lista.length)] : null;
}

/** Título visible. Las ideas suelen no tener título: se usa la nota. */
export const nombre = (t, max = 70) => {
  const s = (t.titulo || t.nota || t.cuerpo || '').trim().split('\n')[0];
  return s.length > max ? `${s.slice(0, max - 1).trimEnd()}…` : s || (t.fotos?.length ? 'Foto sin nota' : 'Sin título');
};

/** Preguntas para un cruce. Las que parten de palabras compartidas van primero. */
export function preguntas(a, b, textos) {
  const A = `«${nombre(a)}»`, B = `«${nombre(b)}»`;
  const lista = enComun(a, b, textos).slice(0, 2)
    .map(c => `En los dos aparece «${c.palabra}». ¿Significa lo mismo en ${A} que en ${B}?`);
  if (a.tema && b.tema) lista.push(`¿En qué escena tuya se juntan ${a.tema} y ${b.tema}?`);
  lista.push(
    `¿Qué sabe ${A} que a ${B} le falta?`,
    `Si ${A} fuera el principio y ${B} el final, ¿qué pasó en el medio?`,
    `¿Qué lugar, persona u objeto podría estar en ${A} y también en ${B}?`,
    `¿En qué se contradicen ${A} y ${B}? ¿De qué lado estás hoy?`,
    `¿Qué te preocupaba cuando pensaste ${A} que volvió en ${B}?`,
  );
  return lista;
}

// Guarda primero en el dispositivo y después sincroniza con un remoto (Claude o Drive).
// Un remoto es { traer(): ítems[], enviar(ítems), subirFoto?(blob): id, urlFoto?(id): url, escuchar?(fn) }.
import { crearTexto, crearConexion, cambiarItem, borrarItem, unir, nombre } from "./modelo.js";

const CONTENIDO = ["titulo", "cuerpo", "nota", "respuestas", "outline"];
// Cada texto lleva en `v` la última edición que incluye de cada dispositivo. Una versión que no incluye a la otra es un cambio cruzado.
const incluye = (a, b) => Object.entries(b.v).every(([d, m]) => (a.v[d] || "") >= m);
// Chrome devuelve las claves ordenadas por nombre y el navegador no: el orden no cuenta como diferencia.
const enOrden = v => JSON.stringify(v, (_, x) => x && typeof x === "object" && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => a < b ? -1 : 1)) : x);
const mismoContenido = (a, b) => CONTENIDO.every(k => enOrden(a[k]) === enOrden(b[k]));

const CLAVE = "faen.items", CLAVE_PEND = "faen.pendientes", CLAVE_BASE = "faen.base";

export function localNavegador(ls = globalThis.localStorage) {
  return {
    leer: () => { try { return { items: JSON.parse(ls.getItem(CLAVE)) || [], pendientes: JSON.parse(ls.getItem(CLAVE_PEND)) || [], base: JSON.parse(ls.getItem(CLAVE_BASE)) || {} }; } catch { return { items: [], pendientes: [], base: {} }; } },
    escribir: (items, pendientes, base) => { ls.setItem(CLAVE, JSON.stringify(items)); ls.setItem(CLAVE_PEND, JSON.stringify(pendientes)); ls.setItem(CLAVE_BASE, JSON.stringify(base)); },
    // Otra pestaña del mismo navegador guardó algo.
    escuchar: f => globalThis.addEventListener?.("storage", e => { if (e.key?.startsWith("faen.")) f(); }),
  };
}

export function crearAlmacen({ local, fotos, espera = 1500 }) {
  const ini = local.leer();
  let items = new Map(ini.items.map(x => [x.id, x]));
  const pendientes = new Set(ini.pendientes), oyentes = new Set();
  // Última versión de cada ítem que se sabe en el remoto: sirve para notar cambios cruzados.
  const base = new Map(Object.entries(ini.base || {})), enVuelo = new Map();
  // El nombre de este dispositivo viaja con la base, que cada lugar ya sabe guardar.
  const DISP = "@dispositivo";
  if (!base.has(DISP)) base.set(DISP, crypto.randomUUID().slice(0, 8));
  const firmar = item => ({ ...item, v: { ...items.get(item.id)?.v, [base.get(DISP)]: item.modificado } });
  let remoto = null, reloj = null, enCurso = null, otraVez = false, traido = false;
  // "local": solo en este dispositivo · "guardando" · "al-dia" · "sin-conexion" · "sin-espacio"
  let estado = "local";

  const avisar = () => { for (const f of oyentes) f(); };
  const ponerEstado = e => { if (e !== estado) { estado = e; avisar(); } };
  // Otra pestaña puede haber guardado desde la última lectura: se une antes de escribir, para no pisarla.
  const releer = () => {
    const g = local.leer();
    items = new Map(unir([...items.values()], g.items).map(x => [x.id, x]));
    for (const [id, m] of Object.entries(g.base || {})) if (m > (base.get(id) || "")) base.set(id, m);
    pendientes.clear();
    for (const x of items.values()) if (x.modificado > (base.get(x.id) || "")) pendientes.add(x.id);
  };
  const persistir = () => { try { releer(); local.escribir([...items.values()], [...pendientes], Object.fromEntries(base)); return true; } catch { return false; } };
  const guardar = (nuevo, item = firmar(nuevo)) => {
    items.set(item.id, item); pendientes.add(item.id);
    const ok = persistir();
    if (remoto) { estado = "guardando"; clearTimeout(reloj); reloj = setTimeout(sincronizar, espera); }
    else if (!ok) estado = "sin-espacio";
    avisar();
    return item;
  };
  const vivos = tipo => [...items.values()].filter(x => x.tipo === tipo && !x.borrado);
  const recibir = ajenos => {
    const antes = items, copias = [], fusiones = [];
    // Si se escribió lo mismo en dos dispositivos, gana lo último y lo otro queda como texto aparte.
    for (const y of ajenos) {
      const x = items.get(y?.id);
      if (!x || x.tipo !== "texto" || x.modificado === y.modificado) continue;
      if (x.v && y.v && !x.borrado && !y.borrado) {
        // Una anotación (ver `anotar`) no es una edición: gana el contenido más completo y se conserva el vínculo con Apuntes.
        const [nuevo, viejo] = x.modificado > y.modificado ? [x, y] : [y, x], ambos = incluye(nuevo, viejo), contenido = ambos || !incluye(viejo, nuevo) ? nuevo : viejo;
        // De lo pegado vale lo último que se anotó, gane el texto que gane.
        const con = (viejo.apuntesFecha || "") > (nuevo.apuntesFecha || "") || !nuevo.apuntes ? viejo : nuevo;
        if (contenido !== nuevo || con !== nuevo && con.apuntes) fusiones.push({ ...contenido, apuntes: con.apuntes, apuntesTexto: con.apuntesTexto, apuntesFecha: con.apuntesFecha, modificado: new Date(Date.parse(nuevo.modificado) + 1).toISOString() });
      }
      if (x.v && y.v) { if (incluye(x, y) || incluye(y, x)) continue; }
      // Textos de antes de que existiera `v`.
      else if (!pendientes.has(x.id) || y.modificado <= (base.get(y.id) || "") || enVuelo.get(y.id) === y.modificado) continue;
      const pierde = x.modificado > y.modificado ? y : x;
      if (pierde.borrado || mismoContenido(x, y)) continue;
      const { id, tipo, creado, modificado, doc, post, url, apuntes, apuntesTexto, apuntesFecha, ...resto } = pierde;
      // Los dos dispositivos pueden notar el cruce: con el mismo id y la misma fecha, queda una sola copia.
      copias.push({ ...crearTexto(resto), titulo: nombre(pierde) + " (otra versión)", id: `${id}-${Date.parse(modificado)}`, creado, modificado });
    }
    items = new Map(unir([...items.values()], ajenos).map(x => [x.id, x]));
    let cambio = copias.length + fusiones.length > 0;
    const nuevas = copias.filter(c => !items.has(c.id));
    for (const y of ajenos) if (y?.id && y.modificado > (base.get(y.id) || "")) base.set(y.id, y.modificado);
    for (const [id, x] of items) if (antes.get(id) !== x) { cambio = true; pendientes.delete(id); }
    for (const c of [...nuevas, ...fusiones]) { items.set(c.id, c); pendientes.add(c.id); }
    if (cambio) { persistir(); avisar(); }
    if (copias.length + fusiones.length && !enCurso) { clearTimeout(reloj); reloj = setTimeout(sincronizar, espera); }
  };

  async function pasada() {
    releer();
    // Con avisos en vivo alcanza con traer todo una vez por conexión.
    const faltan = [];
    if (!remoto.escuchar || !traido) {
      const alla = await remoto.traer();
      recibir(alla); traido = true;
      // Si dos dispositivos escribieron a la vez, uno pudo pisar al otro: lo que no quedó en el remoto se vuelve a mandar.
      const fechas = new Map(alla.map(y => [y?.id, y?.modificado]));
      for (const x of items.values()) if (x.modificado > (fechas.get(x.id) || "")) faltan.push(x.id);
    }
    if (remoto.subirFoto && fotos) for (const t of vivos("texto")) for (const f of t.fotos || []) {
      if (f.remoto) continue;
      const blob = await fotos.leer(f.id);
      if (!blob) continue;
      const id = await remoto.subirFoto(blob);
      // Se relee el texto: pudo cambiar mientras subía la foto.
      const actual = items.get(t.id);
      if (!actual || actual.borrado) continue;
      const nuevo = firmar(cambiarItem(actual, { fotos: actual.fotos.map(g => g.id === f.id ? { ...g, remoto: id } : g) }));
      items.set(t.id, nuevo); pendientes.add(t.id); persistir();
    }
    const lote = [...new Set([...pendientes, ...faltan])].map(id => items.get(id)).filter(Boolean);
    for (const x of lote) enVuelo.set(x.id, x.modificado);
    if (lote.length) await remoto.enviar(lote);
    for (const x of lote) if (x.modificado > (base.get(x.id) || "")) base.set(x.id, x.modificado);
    // Lo que cambió durante el envío sigue pendiente.
    for (const x of lote) if (items.get(x.id) === x) pendientes.delete(x.id);
    persistir();
  }
  function sincronizar() {
    if (!remoto) return Promise.resolve();
    if (enCurso) { otraVez = true; return enCurso; }
    clearTimeout(reloj);
    ponerEstado("guardando");
    enCurso = (async () => {
      try {
        do { otraVez = false; await pasada(); } while (otraVez);
        ponerEstado(pendientes.size ? "guardando" : "al-dia");
        if (pendientes.size) reloj = setTimeout(sincronizar, espera);
      } catch (e) { console.warn("No se pudo sincronizar", e); traido = false; ponerEstado("sin-conexion"); }
      finally { enCurso = null; }
    })();
    return enCurso;
  }

  local.escuchar?.(() => { releer(); avisar(); });

  return {
    listar: () => vivos("texto").sort((a, b) => b.modificado.localeCompare(a.modificado)),
    obtener: id => { const x = items.get(id); return x && !x.borrado ? x : null; },
    // Si la última edición se hizo en este dispositivo.
    propio: id => { const x = items.get(id); return !!x?.v && Object.values(x.v).every(m => m <= (x.v[base.get(DISP)] || "")); },
    // Lo que apunta la herramienta (dónde se pegó, qué se pegó) viaja a los otros dispositivos sin contar como una edición.
    anotar: (id, parche) => { const x = items.get(id); return x && !x.borrado ? guardar(null, cambiarItem(x, { ...parche, apuntesFecha: new Date().toISOString() })) : null; },
    crear: datos => guardar(crearTexto(datos)),
    cambiar: (id, parche) => { const x = items.get(id); return x && !x.borrado ? guardar(cambiarItem(x, parche)) : null; },
    // Borra el texto y sus conexiones. Devuelve una función para deshacer.
    borrar(id) {
      const quitados = [items.get(id), ...vivos("conexion").filter(c => c.a === id || c.b === id)].filter(x => x && !x.borrado);
      for (const x of quitados) guardar(borrarItem(x));
      return () => { for (const x of quitados) guardar(cambiarItem({ ...x, modificado: items.get(x.id).modificado }, {})); };
    },
    conexiones: () => vivos("conexion").filter(c => [c.a, c.b].every(i => items.get(i) && !items.get(i).borrado)),
    conectar: (a, b, motivo) => guardar(crearConexion(a, b, motivo)),
    desconectar: id => { const x = items.get(id); if (x && !x.borrado) guardar(borrarItem(x)); },
    suscribir: f => { oyentes.add(f); return () => oyentes.delete(f); },
    estado: () => estado,
    async usarRemoto(r) {
      remoto = r; traido = false;
      r.escuchar?.(recibir);
      // Lo escrito antes de conectar también tiene que subir.
      await sincronizar();
    },
    sincronizar,
    async guardarFoto(blob) { const id = "f-" + crypto.randomUUID(); await fotos.guardar(id, blob); return { id, alt: "" }; },
    async urlFoto(f) {
      const blob = fotos && await fotos.leer(f.id);
      if (blob) return URL.createObjectURL(blob);
      return f.remoto && remoto?.urlFoto ? remoto.urlFoto(f.remoto) : null;
    },
    exportar: () => JSON.stringify({ version: 1, items: [...items.values()] }, null, 2),
    importar(texto) { const d = JSON.parse(texto); if (d.version !== 1 || !Array.isArray(d.items)) throw new Error("El archivo no es una copia de FAEN."); items = new Map(unir([...items.values()], d.items).map(x => [x.id, x])); persistir(); avisar(); sincronizar(); },
  };
}

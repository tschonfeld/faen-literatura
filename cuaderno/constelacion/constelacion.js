import { plano, clave, conexionesDe, sugerencias, parAlAzar, preguntas, nombre } from './cruces.js';

const ESTADOS = [
  ['idea', 'Ideas', 'Idea'],
  ['borrador', 'Borradores', 'Borrador'],
  ['listo', 'Listos para subir', 'Listo para subir'],
  ['publicado', 'Publicados', 'Publicado'],
];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const ASTRO = '<svg class="astro" viewBox="-12 -12 24 24" aria-hidden="true"><path d="M0-11Q1.6-1.6 11 0 1.6 1.6 0 11-1.6 1.6-11 0-1.6-1.6 0-11Z"/></svg>';

/**
 * Muestra Constelación dentro de `raiz`.
 * almacen: el de base/almacen.js (listar, conexiones, crear, cambiar, conectar, desconectar, suscribir).
 * abrir(id): lleva a la sección donde se escribe ese texto.
 * Devuelve una función que la desmonta.
 */
export function montar(raiz, almacen, { abrir = () => {} } = {}) {
  let sel = [], nPreg = 0, respuesta = '', busca = '', ver = 'todo', aviso = null;
  let cola = Promise.resolve(), enCola = 0, cruzando = false, montada = true, apretado = false, falta = false, dibujado = '', hecha = '';

  raiz.innerHTML = `<div class="constelacion"><div class="con-marco">
    <div class="con-mapa"><div class="con-filtros">
      <input type="search" class="con-busca" aria-label="Buscar en el mapa" placeholder="Buscar un texto">
      <select class="con-ver" aria-label="Qué mostrar"></select></div>
      <div class="con-cielo"><svg class="con-lineas" aria-hidden="true"></svg><div class="con-grupos"></div></div></div>
    <aside class="con-panel" aria-label="Texto elegido" tabindex="-1"><div class="con-nota"></div><div class="con-cuerpo"></div></aside><p class="con-voz" role="status"></p></div></div>`;
  const $ = s => raiz.querySelector(s);
  const cielo = $('.con-cielo'), panel = $('.con-panel'), cuerpoPanel = $('.con-cuerpo'), svg = $('.con-lineas');
  // Por fecha de creación: así un texto no salta de lugar cuando se lo edita.
  const textos = () => almacen.listar().sort((a, b) => String(b.creado).localeCompare(String(a.creado)));
  const texto = id => textos().find(t => t.id === id);
  // Si se borró un texto, sus conexiones no se dibujan ni se cuentan.
  const conexiones = () => {
    const ids = new Set(textos().map(t => t.id));
    return almacen.conexiones().filter(c => ids.has(c.a) && ids.has(c.b));
  };

  function visibles() {
    const q = plano(busca.trim()), unidos = new Set(conexiones().flatMap(c => [c.a, c.b]));
    return textos().filter(t =>
      (!q || plano(`${t.titulo || ''} ${t.nota || ''} ${t.tema || ''} ${t.cuerpo || ''}`).includes(q)) &&
      (ver === 'todo' || (ver === 'sueltos' ? !unidos.has(t.id) : t.estado === ver)));
  }

  function pintarMapa() {
    const todos = textos(), con = conexiones(), lista = visibles();
    const sueltos = todos.filter(t => !conexionesDe(t.id, con).length).length;
    $('.con-ver').innerHTML = [['todo', `Todo (${todos.length})`],
      ...ESTADOS.map(([e, n]) => [e, `${n} (${todos.filter(t => t.estado === e).length})`]),
      ['sueltos', `Sin conectar (${sueltos})`]]
      .map(([v, n]) => `<option value="${v}"${v === ver ? ' selected' : ''}>${n}</option>`).join('');
    const cerca = new Set(sel.flatMap(id => [id, ...conexionesDe(id, con).flatMap(c => [c.a, c.b])]));
    const foco = document.activeElement?.closest?.('.con-nodo')?.dataset.id;
    $('.con-grupos').innerHTML = lista.length ? ESTADOS.map(([e, n]) => {
      const L = lista.filter(t => t.estado === e);
      return L.length ? `<section class="con-grupo" data-estado="${e}"><h3>${n}</h3><ul>${L.map(t => {
        const k = conexionesDe(t.id, con).length;
        return `<li><button class="con-nodo${sel.length && !cerca.has(t.id) ? ' lejos' : ''}" data-id="${esc(t.id)}" aria-pressed="${sel.includes(t.id)}">${ASTRO}<span>${esc(nombre(t))}${k ? `<small>${k} ${k === 1 ? 'conexión' : 'conexiones'}</small>` : ''}</span></button></li>`;
      }).join('')}</ul></section>` : '';
    }).join('') : `<p class="con-vacio">${todos.length ? 'Ningún texto coincide con lo que buscás.' : 'Todavía no hay textos. Anotá una idea en Cuaderno y va a aparecer acá.'}</p>`;
    if (foco) [...raiz.querySelectorAll('.con-nodo')].find(b => b.dataset.id === foco)?.focus({ preventScroll: true });
    trazar();
  }

  function trazar() {
    const base = cielo.getBoundingClientRect(), punto = {};
    raiz.querySelectorAll('.con-nodo').forEach(b => {
      const r = b.querySelector('.astro').getBoundingClientRect();
      punto[b.dataset.id] = [r.left + r.width / 2 - base.left, r.top + r.height / 2 - base.top];
    });
    const linea = (a, b, clase) => {
      const p = punto[a], q = punto[b];
      if (!p || !q) return '';
      // Curva: en una misma columna, una recta pasaría por encima de textos que no tienen relación.
      const [de, hasta] = p[1] <= q[1] ? [p, q] : [q, p];
      const dx = hasta[0] - de[0], dy = hasta[1] - de[1], comba = Math.min(0.28, 90 / (Math.hypot(dx, dy) || 1));
      return `<path class="${clase}" d="M${de} Q${(de[0] + hasta[0]) / 2 + dy * comba} ${(de[1] + hasta[1]) / 2 - dx * comba} ${hasta}"/>`;
    };
    svg.innerHTML = conexiones().map(c =>
      linea(c.a, c.b, sel.includes(c.a) || sel.includes(c.b) ? 'cerca' : sel.length ? 'lejos' : '')).join('') +
      (sel.length === 2 ? linea(sel[0], sel[1], 'cruce') : '');
  }

  const pregunta = () => {
    const P = preguntas(texto(sel[0]), texto(sel[1]), textos());
    return (hecha = P[nPreg % P.length]);
  };

  function pintarPanel(cuidar = false) {
    const [a, b] = sel.map(texto), con = conexiones(), total = textos().length;
    $('.con-nota').innerHTML = aviso ? `<div class="con-aviso" role="status"><span>${esc(aviso.texto)}</span>${aviso.deshacer ? '<button data-h="deshacer">Deshacer</button>' : ''}</div>` : '';
    // Mientras se escribe en el panel solo se actualizan el mapa y el aviso.
    if (cuidar && dibujado === sel.join() && cuerpoPanel.contains(document.activeElement) && document.activeElement.matches('input,textarea')) return;
    dibujado = sel.join();
    let h;
    if (b) {
      const union = con.find(c => clave(c.a, c.b) === clave(a.id, b.id));
      h = `<div class="con-cab"><p class="con-par">${esc(nombre(a))} <i>y</i> ${esc(nombre(b))}</p><button data-h="cerrar">Cerrar</button></div>
        <p class="con-pregunta" aria-live="polite">${esc(pregunta())}</p>
        <textarea class="con-resp" rows="3"${cruzando ? ' readonly' : ''} aria-label="Tu respuesta" placeholder="Escribí una primera frase, sin corregir.">${esc(respuesta)}</textarea>
        <button class="con-p" data-h="empezar">${cruzando ? 'Guardando…' : 'Empezar un texto con esto'}</button>
        <div class="con-fila"><button data-h="otra">Otra pregunta</button><button data-h="azar">Otro cruce</button>${union ? '' : '<button data-h="unir">Solo conectarlos</button>'}</div>`;
    } else if (a) {
      const C = conexionesDe(a.id, con), S = sugerencias(a, textos(), con);
      h = `<div class="con-cab"><h3>${esc(nombre(a))}</h3><button data-h="cerrar">Cerrar</button></div>
        <button class="con-p" data-h="abrir">Abrir este texto</button>
        <p class="con-ayuda">Para cruzarlo, tocá otro en el mapa.</p>
        ${S.length ? `<div class="con-lista"><h4>Podría cruzarse con</h4>${S.map(s => `<button data-h="con" data-id="${esc(s.texto.id)}">${esc(nombre(s.texto))}<small>Comparten: ${esc(s.palabras.slice(0, 3).join(', '))}</small></button>`).join('')}</div>` : ''}
        ${C.length ? `<div class="con-lista"><h4>Conectado con</h4>${C.map(c => { const o = texto(c.a === a.id ? c.b : c.a); return o ? `<div class="con-union"><button data-h="ir" data-id="${esc(o.id)}">${esc(nombre(o))}${c.motivo ? `<small>${esc(c.motivo)}</small>` : ''}</button><button data-h="quitar" data-id="${esc(c.id)}" aria-label="Quitar la conexión con ${esc(nombre(o))}">Quitar</button></div>` : ''; }).join('')}</div>` : ''}
        <label>Estado<select class="con-estado">${ESTADOS.map(([e, , n]) => `<option value="${e}"${e === a.estado ? ' selected' : ''}>${n}</option>`).join('')}</select></label>
        <label>De qué trata, en pocas palabras<input class="con-tema" value="${esc(a.tema)}" placeholder="la espera, un viaje, la montaña"></label>`;
    } else {
      h = total < 2 ? '<p class="con-ayuda">Para cruzar hacen falta al menos dos textos.</p>'
        : '<p class="con-ayuda">Tocá un texto para ordenarlo, o dos para cruzarlos.</p><button class="con-p" data-h="azar">Cruzar al azar</button>';
    }
    panel.dataset.modo = b ? 'cruce' : a ? 'texto' : 'nada';
    const teniaFoco = panel.contains(document.activeElement);
    cuerpoPanel.innerHTML = h;
    // Al redibujar, quien usa teclado sigue dentro del panel.
    if (teniaFoco) panel.focus({ preventScroll: true });
  }

  function pintar(cuidar = false) {
    if (!montada) return; // abrir() pudo llevar a otra sección
    // Redibujar entre que se aprieta y se suelta el botón haría perder el clic.
    if (apretado) { falta = true; return; }
    falta = false;
    if (!cruzando && sel.some(id => !texto(id))) {
      const cuerpo = respuesta.trim();
      sel = sel.filter(texto); nPreg = 0; respuesta = '';
      if (cuerpo) rescatar(cuerpo, hecha);
    }
    pintarMapa();
    pintarPanel(cuidar);
  }
  // Se borró un texto del cruce (acá o en otro dispositivo): la respuesta se guarda aparte.
  function rescatar(cuerpo, preg) {
    guardar(async () => {
      try {
        const t = await almacen.crear({ cuerpo, estado: 'borrador', pregunta: preg });
        sel = [t.id];
        aviso = { texto: 'Se borró uno de los textos que cruzabas. Tu respuesta quedó en este texto nuevo.' };
      } catch (e) {
        console.error(e);
        aviso = { texto: `Se borró uno de los textos y no se pudo guardar tu respuesta. Copiala: ${cuerpo}` };
      }
    });
  }
  function elegir(ids) {
    sel = ids; nPreg = 0; respuesta = ''; aviso = null;
    pintar();
    panel.scrollTop = 0;
    $('.con-voz').textContent = sel.length === 2 ? `Cruce de ${sel.map(i => nombre(texto(i))).join(' y ')}. ${pregunta()}`
      : sel.length ? `Elegiste ${nombre(texto(sel[0]))}. Elegí otro para cruzarlos.` : '';
  }
  // Los guardados van en fila: ninguno se pierde aunque el anterior tarde.
  // Un error se muestra y no borra lo que Thomas escribió.
  function guardar(fn) {
    enCola++;
    cola = cola.then(fn).catch(e => {
      console.error(e);
      aviso = { texto: 'No se pudo guardar. Probá de nuevo.' };
    }).then(() => { if (!--enCola) pintar(true); });
    return cola;
  }
  // Mientras se guarda un cruce no se puede cambiar ni repetir.
  function guardarCruce(fn) {
    cruzando = true;
    guardar(async () => { try { await fn(); } finally { cruzando = false; dibujado = ''; } });
    pintarPanel();
  }

  // Con una respuesta a medio escribir, nada la descarta sin avisar.
  function pendiente() {
    if (sel.length < 2 || !respuesta.trim()) return false;
    aviso = { texto: 'Tenés una respuesta sin guardar. Empezá el texto o cerrá este cruce.' };
    pintarPanel();
    return true;
  }

  const hacer = {
    cerrar: () => {
      const antes = [sel, nPreg, respuesta];
      elegir([]);
      if (!antes[2].trim()) return;
      aviso = { texto: 'Descartaste tu respuesta.', deshacer: () => { [sel, nPreg, respuesta] = antes; } };
      pintarPanel();
    },
    abrir: () => abrir(sel[0]),
    ir: b => elegir([b.dataset.id]),
    con: b => elegir([sel[0], b.dataset.id]),
    otra: () => { nPreg++; pintarPanel(); },
    azar: () => {
      if (pendiente()) return;
      const par = parAlAzar(textos(), almacen.conexiones(), sel.length === 2 ? clave(...sel) : '');
      if (par) elegir(par.map(t => t.id));
      else { aviso = { texto: 'Ya cruzaste todos los textos sin publicar.' }; pintarPanel(); }
    },
    unir: () => {
      if (pendiente()) return;
      const [a, b] = sel, q = pregunta();
      guardarCruce(async () => {
        const c = await almacen.conectar(a, b, q);
        sel = [a]; respuesta = '';
        aviso = { texto: 'Conectados.', deshacer: () => almacen.desconectar(c.id) };
      });
    },
    quitar: b => guardar(async () => {
      const c = almacen.conexiones().find(x => x.id === b.dataset.id);
      if (!c) return;
      await almacen.desconectar(c.id);
      aviso = { texto: 'Conexión quitada.', deshacer: () => almacen.conectar(c.a, c.b, c.motivo) };
    }),
    empezar: () => {
      const [a, b] = sel.map(texto), q = pregunta(), cuerpo = respuesta.trim();
      guardarCruce(async () => {
        const t = await almacen.crear({
          titulo: `${nombre(a)} / ${nombre(b)}`, cuerpo, estado: cuerpo ? 'borrador' : 'idea', pregunta: q,
        });
        sel = [t.id]; respuesta = '';
        try {
          await almacen.conectar(t.id, a.id, q);
          await almacen.conectar(t.id, b.id, q);
        } catch (e) {
          console.error(e);
          aviso = { texto: 'El texto se guardó, pero falta conectarlo. Podés hacerlo desde el mapa.' };
          return;
        }
        abrir(t.id);
      });
    },
    deshacer: () => { const f = aviso.deshacer; aviso = null; guardar(f); },
  };

  const alTocar = e => {
    if (cruzando) return;
    if (sel.some(id => !texto(id))) return pintar();
    const nodo = e.target.closest('.con-nodo'), b = e.target.closest('[data-h]');
    if (nodo) {
      const id = nodo.dataset.id;
      if (pendiente()) return;
      elegir(sel.includes(id) ? sel.filter(x => x !== id) : sel.length === 1 ? [sel[0], id] : [id]);
      if (e.detail === 0 && sel.length === 2) $('.con-resp').focus(); // elegido con teclado
    } else if (b) hacer[b.dataset.h](b);
  };
  const alTeclear = e => { if (e.key === 'Escape' && sel.length && !cruzando && !e.target.matches('.con-tema,.con-busca')) hacer.cerrar(); };
  const alEscribir = e => {
    if (e.target.matches('.con-resp')) respuesta = e.target.value;
    if (e.target.matches('.con-busca')) { busca = e.target.value; pintarMapa(); }
  };
  const alElegir = e => {
    const v = e.target.value;
    if (e.target.matches('.con-ver')) { ver = v; pintarMapa(); }
    const id = sel[0];
    if (e.target.matches('.con-estado')) guardar(() => almacen.cambiar(id, { estado: v }));
    if (e.target.matches('.con-tema')) guardar(() => almacen.cambiar(id, { tema: v.trim() }));
  };
  raiz.addEventListener('click', alTocar);
  raiz.addEventListener('keydown', alTeclear);
  raiz.addEventListener('input', alEscribir);
  raiz.addEventListener('change', alElegir);
  const alApretar = () => { apretado = true; };
  const alSoltar = () => {
    apretado = false;
    setTimeout(() => { if (falta && !apretado) pintar(true); }); // después del clic
  };
  // En táctil el campo pierde el foco con el mousedown simulado, que llega después del pointerup.
  for (const e of ['pointerdown', 'mousedown']) raiz.addEventListener(e, alApretar, true);
  for (const e of ['pointerup', 'mouseup']) addEventListener(e, alSoltar);
  addEventListener('pointercancel', alSoltar);
  const soltar = almacen.suscribir(() => { if (!enCola) pintar(true); });
  const medida = new ResizeObserver(trazar);
  medida.observe(cielo);
  document.fonts?.ready.then(trazar);
  pintar();

  return () => {
    montada = false;
    soltar(); medida.disconnect();
    for (const e of ['pointerdown', 'mousedown']) raiz.removeEventListener(e, alApretar, true);
    for (const e of ['pointerup', 'mouseup']) removeEventListener(e, alSoltar);
    removeEventListener('pointercancel', alSoltar);
    raiz.removeEventListener('click', alTocar);
    raiz.removeEventListener('keydown', alTeclear);
    raiz.removeEventListener('input', alEscribir);
    raiz.removeEventListener('change', alElegir);
    raiz.replaceChildren();
  };
}

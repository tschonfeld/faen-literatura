import { crearAlmacen, localNavegador } from "./base/almacen.js";
import { fotosNavegador } from "./base/fotos.js";
import { remotoClaude } from "./base/remoto_claude.js";
import { crearADocs } from "./base/docs.js";
import { crearApuntes, desdeEnlace, direccion } from "./base/apuntes.js";
import { crearGoogle } from "./sitio/google.js";
import { nombre } from "./base/modelo.js";
import { nombreCopia, descargar } from "./base/copia.js";
import * as cuaderno from "./cuaderno/cuaderno.js";
import { pasarADoc } from "./cuaderno/pasar.js";
import { dibujo } from "./cuaderno/hojas.js";
import * as constelacion from "./constelacion/constelacion.js";

const $ = s => document.querySelector(s);
const almacen = crearAlmacen({ local: localNavegador(), fotos: fotosNavegador }), aDocs = crearADocs();
const DOCS = "faen.apuntes.docs", leerDocs = () => { try { return JSON.parse(localStorage.getItem(DOCS)) || {}; } catch { return {}; } };
let apuntes = null;
let ia = null, desmontar = () => {}, relojAviso, horaAviso = 0;

const SECCIONES = [["cuaderno", "Cuaderno"], ["constelacion", "Constelación"]];

function avisar(texto, accion) {
  const a = $("#aviso"); clearTimeout(relojAviso); horaAviso = Date.now(); a.replaceChildren(Object.assign(document.createElement("span"), { textContent: texto })); a.hidden = false;
  if (accion) { const b = Object.assign(document.createElement("button"), { textContent: accion.texto }); b.addEventListener("click", () => { a.hidden = true; accion.hacer(); }); a.append(b); }
  relojAviso = setTimeout(() => { a.hidden = true; }, accion ? 9000 : 5000);
}
const abrir = id => { location.hash = "texto-" + id; };

function mostrar() {
  // Un aviso de la pantalla anterior taparía los botones; uno recién puesto, junto con el cambio, se queda.
  if (Date.now() - horaAviso > 300) $("#aviso").hidden = true;
  // El atajo «Anotar una idea» es la lista con el cursor puesto; la dirección queda en #cuaderno para que Atrás no lo repita.
  const anotar = location.hash === "#anotar"; if (anotar) { history.replaceState(null, "", "#cuaderno"); sessionStorage.setItem("faen.anotar", "1"); $("#copia").close(); }
  const h = location.hash.slice(1), m = h.match(/^(texto|desarrollar|outline)-(.+)$/), sec = h === "constelacion" ? h : "cuaderno", v = $("#vista");
  desmontar(); v.onclick = v.oninput = v.onchange = null; v.replaceChildren(); v.scrollTop = 0;
  $("#secciones").innerHTML = SECCIONES.map(([k, n]) => `<a href="#${k}"${k === sec ? ' aria-current="page"' : ""}>${k === sec ? "" : dibujo(k === "cuaderno" ? "volver" : "mapa")}<span>${n}</span></a>`).join("");
  desmontar = sec === "constelacion" ? constelacion.montar(v, almacen, { abrir }) : cuaderno.montar(v, almacen, { abrir, avisar, ia: p => ia ? ia(p) : Promise.reject(new Error("sin IA")), ruta: m ? [m[1], m[2]] : ["lista"], aDocs, apuntes, conIa: !!ia });
  const t = m && almacen.obtener(m[2]);
  document.title = [t ? nombre(t) : sec === "constelacion" && "Constelación", "Cuaderno FAEN"].filter(Boolean).join(" · ");
  if (anotar) $("#cua-nota").focus();
}

const ESTADO = { local: ["Solo acá", "Lo que escribís queda guardado en este dispositivo, sin copia en otro lado."], guardando: ["Guardando…", "Está guardado acá y se está copiando para tus otros dispositivos."], "al-dia": ["Guardado", "Todo está guardado y disponible en tus otros dispositivos."], "sin-conexion": ["Sin conexión", "Está guardado acá. Se copia a tus otros dispositivos cuando vuelva la conexión."], "sin-espacio": ["No se guardó", "Este navegador no deja guardar. Copiá todo antes de cerrar."] };
// En el sitio instalado, la copia va al Drive de la persona. Dentro de Claude, `google` queda en null.
let google = null, pedirInstalar = null;
const pintarEstado = () => {
  const e = almacen.estado(); let [c, l] = ESTADO[e];
  const suelto = google?.disponible() && !google.vigente() && e !== "sin-espacio", antes = google?.conectado();
  if (google && e === "al-dia") l = `Todo está guardado acá y en una copia privada en tu Drive${google.correo() ? ` (${google.correo()})` : ""}, que solo lee esta herramienta.`;
  if (suelto) [c, l] = antes ? ["Falta copiar", "Está guardado en este dispositivo. Para copiarlo a tu Drive, volvé a conectarlo."] : ["Solo acá", "Lo que escribís queda guardado en este dispositivo. Si lo conectás con tu Drive, también aparece en la compu."];
  document.body.dataset.estado = suelto ? "suelto" : e;
  $("#estado").innerHTML = `<span></span>${dibujo("mas")}`; $("#estado span").textContent = c === "Guardado" ? "" : c; $("#estado").setAttribute("aria-label", "Copia y Drive: " + c); $("#copia-estado").textContent = l;
  $("#drive").hidden = !suelto; $("#drive").textContent = antes ? "Volver a conectar con mi Drive" : "Conectar con mi Drive";
  $("#instalar").hidden = !pedirInstalar;
};
almacen.suscribir(pintarEstado); pintarEstado();
$("#estado").onclick = () => { $("#copia-msj").textContent = ""; $("#copia").showModal(); };
$("#copia-cerrar").onclick = () => $("#copia").close();
$("#copia-copiar").onclick = async () => { try { await navigator.clipboard.writeText(almacen.exportar()); $("#copia-msj").textContent = "Copiado."; } catch { $("#copia-pegar").value = almacen.exportar(); $("#copia-pegar").select(); $("#copia-msj").textContent = "No se pudo copiar solo. El texto quedó en el cuadro: copialo desde ahí."; } };
$("#copia-descargar").onclick = () => { descargar(almacen.exportar(), nombreCopia()); $("#copia-msj").textContent = "Copia descargada."; };
const recuperar = texto => { try { almacen.importar(texto); $("#copia-msj").textContent = "Copia recuperada."; return true; } catch { $("#copia-msj").textContent = "Eso no parece una copia de Cuaderno."; return false; } };
$("#copia-usar").onclick = () => { if (recuperar($("#copia-pegar").value)) $("#copia-pegar").value = ""; };
$("#copia-archivo").onchange = async e => { const a = e.target.files[0]; e.target.value = ""; if (a) recuperar(await a.text().catch(() => "")); };

// Lo compartido desde otra app del celular llega en la dirección.
const q = new URLSearchParams(location.search), compartido = [q.get("title"), q.get("text"), q.get("url")].filter(Boolean).join("\n");
if (compartido) { history.replaceState(null, "", location.pathname); const t = almacen.crear({ nota: compartido }); setTimeout(() => apuntes?.guardada(t)); avisar("Guardado en Cuaderno."); }

// La vuelta de Google también llega en la dirección: se lee antes de elegir la pantalla.
const deGoogle = globalThis.claude?.use ? null : (g => ({ google: g, vuelta: g.recibir() }))(crearGoogle());
if (deGoogle) apuntes = crearApuntes({ almacen, avisar, docs: leerDocs, listo: () => deGoogle.google.conDocs(), conectar: () => deGoogle.google.conectarDocs(), pedir: deGoogle.google.pedirDocs });
// El enlace que elige los Docs de Apuntes no alcanza: se confirma a mano, para que nadie desvíe las ideas a otro Doc.
function ofrecerApuntes() {
  const docs = deGoogle && desdeEnlace(location.hash); if (!docs) return;
  history.replaceState(null, "", location.pathname);
  $("#apuntes-docs").replaceChildren(...Object.entries(docs).map(([a, id]) => { const li = document.createElement("li"); li.append(Object.assign(document.createElement("a"), { href: direccion(id), target: "_blank", rel: "noopener", textContent: "Apuntes " + a })); return li; }));
  $("#apuntes-si").onclick = () => { localStorage.setItem(DOCS, JSON.stringify({ ...leerDocs(), ...docs })); $("#apuntes").close(); if (deGoogle.google.conDocs()) { avisar("Listo."); mostrar(); } else deGoogle.google.conectarDocs(); };
  $("#apuntes").showModal();
}
if (deGoogle) aDocs.usarGoogle(deGoogle.google);
$("#apuntes-no").onclick = () => $("#apuntes").close();
ofrecerApuntes();
addEventListener("hashchange", () => { ofrecerApuntes(); mostrar(); }); mostrar();
for (const ev of ["online", "focus"]) addEventListener(ev, () => { if (almacen.estado() === "sin-conexion") almacen.sincronizar(); });
document.addEventListener("visibilitychange", () => almacen.sincronizar());

if (globalThis.claude?.use) {
  claude.use("sample").then(s => { if (s) ia = async p => (await s(p)).text; });
  claude.use("mcp").then(m => { if (m) { aDocs.usarClaude(m); if (/^#texto-/.test(location.hash)) { const b = $("[data-h=docs]"); if (b) b.textContent = "Crear Google Doc"; } } });
  remotoClaude().then(r => r && almacen.usarRemoto(r)).catch(e => console.warn("Sin sincronización", e));
} else {
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(e => console.warn(e));
  const instalar = async () => { const p = pedirInstalar; pedirInstalar = null; pintarEstado(); await p?.prompt(); };
  addEventListener("beforeinstallprompt", e => { e.preventDefault(); pedirInstalar = e; pintarEstado(); if (!compartido) avisar("Podés tenerla como app.", { texto: "Instalar", hacer: instalar }); });
  $("#instalar").onclick = () => { $("#copia").close(); instalar(); };
  $("#drive").onclick = () => google.conectar();
  // Nunca se va a Google mientras se está escribiendo. El campo de anotar vacío no cuenta: el atajo del ícono lo deja elegido al abrir.
  const libre = () => (!/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName) || document.activeElement.id === "cua-nota" && !document.activeElement.value) && !document.querySelector("dialog[open]");
  const renovar = () => google.renovar(libre);
  google = deGoogle.google;
  // Si el atajo pasó por Google para renovar el permiso, a la vuelta el cursor sigue en el campo.
  if (deGoogle.vuelta) { if (sessionStorage.getItem("faen.anotar")) $("#cua-nota")?.focus(); sessionStorage.removeItem("faen.anotar"); }
  // El navegador puede borrar lo guardado si le falta lugar: cuando ya hay algo que perder, se le pide que lo conserve.
  const conservar = () => { if (!almacen.listar().length) return; dejar(); navigator.storage?.persist?.()?.catch(e => console.warn(e)); };
  const dejar = almacen.suscribir(conservar); conservar();
  if (deGoogle.vuelta === "error") avisar("Google no dio el permiso. Tus textos siguen guardados acá.");
  if (deGoogle.vuelta === "ok") avisar("Conectado con tu Drive.");
  const porCrear = deGoogle.vuelta && aDocs.retomar();
  if (porCrear) { avisar("Creando el Google Doc…"); pasarADoc({ almacen, aDocs, avisar, ...porCrear }); }
  if (google.conectado() && google.vigente()) almacen.usarRemoto(google.remoto()).then(() => apuntes.vaciar()).then(() => google.averiguarCorreo()).then(pintarEstado);
  else setTimeout(renovar, compartido ? 3000 : 0);
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") renovar(); apuntes.vaciar(); });
  addEventListener("online", () => apuntes.vaciar());
  pintarEstado();
}

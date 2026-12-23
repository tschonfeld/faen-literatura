// Conexión del sitio instalado con el Drive de la persona. Pide leer y escribir los datos de esta app (drive.appdata)
// y, solo si la persona elige pegar sus ideas en Apuntes, también sus Docs (documents).
// Va por redirección y no por ventana emergente: al abrir, el permiso vencido se renueva solo y sin mostrar nada.
// El cliente tiene que ser del mismo proyecto de Google Cloud que la extensión: la carpeta de datos es una por proyecto.
import { remotoDrive } from "../base/remoto_drive.js";

export const CLIENTE = "425167387834-aalrapertsfj4fg1fle06svro0sf6o0e.apps.googleusercontent.com";
const PERMISO = "https://www.googleapis.com/auth/drive.appdata", DOCS = "https://www.googleapis.com/auth/documents", CLAVE = "faen.google";

export function crearGoogle({ cliente = CLIENTE, ls = globalThis.localStorage, lugar = globalThis.location, historia = globalThis.history, pedir = (...a) => fetch(...a) } = {}) {
  const leer = () => { try { return JSON.parse(ls.getItem(CLAVE)) || {}; } catch { return {}; } };
  const anotar = parche => ls.setItem(CLAVE, JSON.stringify({ ...leer(), ...parche }));
  const vigente = () => { const g = leer(); return g.token && g.vence > Date.now() ? g.token : null; };

  // La dirección a la que vuelve Google tiene que ser igual a la autorizada: sin búsqueda ni hash.
  const ir = (callado, docs = !!leer().docs) => {
    const vuelta = crypto.randomUUID();
    anotar({ vuelta, hash: lugar.hash, callado });
    const { correo } = leer();
    lugar.assign("https://accounts.google.com/o/oauth2/v2/auth?" + new URLSearchParams({ client_id: cliente, redirect_uri: lugar.origin + lugar.pathname, response_type: "token", scope: docs ? `${PERMISO} ${DOCS}` : PERMISO, state: vuelta, ...(callado && { prompt: "none" }), ...(correo && { login_hint: correo }) }));
  };

  return {
    disponible: () => !!cliente,
    conectado: () => !!leer().conectado,
    vigente: () => !!vigente(),
    correo: () => leer().correo || "",
    // Devuelve null si la página no viene de Google; si viene, "ok", "error" o "callado" (no se pudo renovar sin preguntar).
    recibir() {
      const p = new URLSearchParams(lugar.hash.slice(1)), g = leer();
      if (!p.has("state") || !(p.has("access_token") || p.has("error"))) return null;
      const propio = !!g.vuelta && p.get("state") === g.vuelta;
      historia.replaceState(null, "", lugar.pathname + (propio ? g.hash || "" : ""));
      if (!propio) return "error";
      const dados = (p.get("scope") || "").split(" "), bien = p.has("access_token") && dados.includes(PERMISO);
      anotar({ vuelta: null, hash: null, ...(bien ? { conectado: true, docs: dados.includes(DOCS), preguntar: false, token: p.get("access_token"), vence: Date.now() + (Number(p.get("expires_in")) - 60) * 1000 } : { preguntar: true }) });
      return bien ? "ok" : g.callado ? "callado" : "error";
    },
    conectar: () => ir(false),
    conectarDocs: () => ir(false, true),
    conDocs: () => !!vigente() && !!leer().docs,
    async pedirDocs(url, op = {}) {
      const r = await pedir(url, { ...op, headers: { ...op.headers, Authorization: "Bearer " + vigente() } });
      if (r.status === 401) anotar({ token: null });
      if (!r.ok) throw Object.assign(new Error("Docs respondió " + r.status), { status: r.status });
      return r.json();
    },
    // Solo si no hace falta preguntar nada y hay internet de verdad: si no, el celular quedaría en una página de error.
    async renovar(libre = () => true) {
      const g = leer();
      if (!cliente || !g.conectado || g.preguntar || vigente()) return false;
      try { await pedir("https://www.google.com/generate_204", { mode: "no-cors", cache: "no-store", signal: AbortSignal.timeout(3000) }); } catch { return false; }
      if (!libre()) return false;
      ir(true);
      return true;
    },
    remoto() {
      const token = async () => vigente() || Promise.reject(new Error("El permiso de Google venció"));
      return remotoDrive(token, async (url, op) => { const r = await pedir(url, op); if (r.status === 401) anotar({ token: null }); return r; });
    },
    // Para no preguntar la cuenta cada vez, y para mostrar en cuál se guarda.
    async averiguarCorreo() {
      if (leer().correo || !vigente()) return;
      try { const r = await pedir("https://www.googleapis.com/drive/v3/about?fields=user(emailAddress)", { headers: { Authorization: "Bearer " + vigente() } }); if (r.ok) anotar({ correo: (await r.json()).user?.emailAddress || "" }); } catch (e) { console.warn(e); }
    },
  };
}

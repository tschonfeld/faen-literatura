// Pasa un texto a Google Docs. Dentro de Claude lo crea en «01 · Borradores»; en el sitio, en el Drive de la persona; si no hay cómo, lo copia con formato.
import { nombre } from "./modelo.js";
import { crearDoc } from "./doc_nuevo.js";
import { aHtml } from "../cuaderno/borrador.js";
import { bloquesAHtml } from "../cuaderno/outline.js";
import { copiar } from "../cuaderno/pasar.js";
const DRIVE = "Google Drive", PENDIENTE = "faen.doc.pendiente";

export function crearADocs({ ls = globalThis.localStorage } = {}) {
  let mcp = null, google = null;
  // Pedir el permiso sale de la página: se anota qué se iba a crear, y se crea a la vuelta.
  const pedirPermiso = t => { ls.setItem(PENDIENTE, JSON.stringify({ id: t.id, outline: !!t.bloques })); google.conectarDocs(); return { aviso: "Falta el permiso de Google. A la vuelta, el Doc se crea solo." }; };
  return {
    usarClaude: m => { mcp = m; },
    usarGoogle: g => { google = g; },
    directo: () => !!(mcp || google),
    // Al volver de Google: lo que quedó por crear, si dio el permiso. Se olvida siempre, para no crear nada a destiempo.
    retomar() { let p = null; try { p = JSON.parse(ls.getItem(PENDIENTE)); } catch { /* nada pendiente */ } ls.removeItem(PENDIENTE); return p && google?.conDocs() ? p : null; },
    async pasar(t) {
      const fotos = t.fotos.length ? " Las fotos siguen en Cuaderno." : "";
      if (!mcp && google) {
        if (globalThis.navigator?.onLine === false) throw Object.assign(new Error("Sin conexión"), { mostrar: "Sin conexión no se puede crear el Doc. Todo sigue acá." });
        if (!google.conDocs()) return pedirPermiso(t);
        try { return { enlace: await crearDoc(nombre(t), t.cuerpo.trim(), t.bloques, google.pedirDocs), aviso: "Doc creado en tu Drive." + fotos, ofrecer: true }; }
        catch (e) { if (e.status === 401) return pedirPermiso(t); throw e; }
      }
      if (!mcp) { await copiar(t); return { aviso: "Copiado. Pegalo en un Google Doc." + fotos }; }
      const html = t.bloques ? bloquesAHtml(t.bloques) : aHtml(t);
      const llamar = async (h, d) => { const r = (await mcp.callTool(DRIVE, h, d)).payload; return typeof r === "string" ? JSON.parse(r) : r; };
      const c = (await llamar("search_files", { query: "title contains '01 · Borradores' and mimeType = 'application/vnd.google-apps.folder'", excludeContentSnippets: true })).files?.find(f => f.title === "01 · Borradores");
      const d = await llamar("create_file", { title: nombre(t), textContent: html, contentMimeType: "text/html", ...(c && { parentId: c.id }) });
      const enlace = /^https:\/\/(docs|drive)\.google\.com\//.test(d.viewUrl || "") ? d.viewUrl : d.id ? `https://docs.google.com/document/d/${encodeURIComponent(d.id)}/edit` : "";
      return { enlace, aviso: (c ? "Doc creado en «01 · Borradores»." : "Doc creado en tu Drive, fuera de la carpeta de borradores.") + fotos };
    },
  };
}

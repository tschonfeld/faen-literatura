// Pasa un texto a Google Docs. Dentro de Claude lo crea en «01 · Borradores»; fuera, lo copia con formato.
import { nombre } from "./modelo.js";
import { aHtml } from "../cuaderno/borrador.js";
import { bloquesAHtml } from "../cuaderno/outline.js";
const DRIVE = "Google Drive";

export function crearADocs() {
  let mcp = null;
  return {
    usarClaude: m => { mcp = m; },
    directo: () => !!mcp,
    async pasar(t) {
      const html = t.bloques ? bloquesAHtml(t.bloques) : aHtml(t), fotos = t.fotos.length ? " Las fotos siguen en Cuaderno." : "";
      if (!mcp) {
        await navigator.clipboard.write([new ClipboardItem({ "text/html": new Blob([html], { type: "text/html" }), "text/plain": new Blob([t.cuerpo], { type: "text/plain" }) })]);
        return { aviso: "Copiado. Pegalo en un Google Doc." + fotos };
      }
      const llamar = async (h, d) => { const r = (await mcp.callTool(DRIVE, h, d)).payload; return typeof r === "string" ? JSON.parse(r) : r; };
      const c = (await llamar("search_files", { query: "title contains '01 · Borradores' and mimeType = 'application/vnd.google-apps.folder'", excludeContentSnippets: true })).files?.find(f => f.title === "01 · Borradores");
      const d = await llamar("create_file", { title: nombre(t), textContent: html, contentMimeType: "text/html", ...(c && { parentId: c.id }) });
      const enlace = /^https:\/\/(docs|drive)\.google\.com\//.test(d.viewUrl || "") ? d.viewUrl : d.id ? `https://docs.google.com/document/d/${encodeURIComponent(d.id)}/edit` : "";
      return { enlace, aviso: (c ? "Doc creado en «01 · Borradores»." : "Doc creado en tu Drive, fuera de la carpeta de borradores.") + fotos };
    },
  };
}

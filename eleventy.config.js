// FAEN — configuración del sitio (Eleventy)
const PREVIEW = process.env.PREVIEW === "1";

const fecha = new Intl.DateTimeFormat("es-AR", {
  day: "numeric", month: "long", year: "numeric", timeZone: "UTC",
});

export default function (cfg) {
  cfg.addPassthroughCopy({ "src/imagenes": "imagenes" });
  cfg.addPassthroughCopy({ "src/estilo.css": "estilo.css" });
  cfg.addPassthroughCopy({ "src/CNAME": "CNAME" });
  cfg.addPassthroughCopy({ "src/buscar.js": "buscar.js" });
  cfg.addPassthroughCopy({ "src/favicon.svg": "favicon.svg" });

  // Todos los posts, del más nuevo al más viejo
  cfg.addCollection("posts", (api) =>
    api.getFilteredByGlob("src/posts/*.md").sort((a, b) => b.date - a.date)
  );

  cfg.addFilter("fecha", (d) => fecha.format(new Date(d)));
  cfg.addFilter("fechaAnio", () => new Date().getFullYear());
  cfg.addFilter("fechaISO", (d) => new Date(d).toISOString().slice(0, 10));
  cfg.addFilter("enSeccion", (posts, nombre) =>
    posts.filter((p) => (p.data.secciones || []).includes(nombre))
  );
  // Resumen: el campo "resumen" o las primeras ~40 palabras del texto
  cfg.addFilter("extracto", (post, n = 40) => {
    if (post.data.resumen) return post.data.resumen;
    const html = post.templateContent || post.content || "";
    const primero = (html.match(/<p>([\s\S]*?)<\/p>/) || [, html])[1];
    const txt = primero
      .replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
    const w = txt.split(" ");
    return w.length > n ? w.slice(0, n).join(" ") + "…" : txt;
  });

  // Texto plano de un HTML (para buscador, descripciones y RSS)
  const plano = (html = "") =>
    String(html)
      .replace(/<(script|style)[\s\S]*?<\/\1>/g, " ")
      .replace(/<\/?(p|br|hr|h\d|li|ul|ol|blockquote|div|figure|figcaption|tr|td)\b[^>]*>/gi, " ")
      .replace(/<[^>]+>/g, "")
      .replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&quot;/g, '"')
      .replace(/&#39;|&#039;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
      .replace(/\s+/g, " ").trim();
  cfg.addFilter("plano", plano);

  // Descripción corta para buscadores y redes (~160 caracteres)
  // (si el HTML tiene <div class="texto">, usa solo esa parte)
  const cuerpo = (html = "") => String(html).split('<div class="texto">')[1] || String(html);
  cfg.addFilter("descripcion", (html, resumen) => {
    const t = resumen ? plano(resumen) : plano(cuerpo(html));
    if (t.length <= 160) return t;
    return t.slice(0, 157).replace(/\s+\S*$/, "") + "…";
  });

  // Primera imagen de un HTML (para la vista previa en redes)
  cfg.addFilter("primeraImagen", (html = "") => {
    const m = cuerpo(html).match(/<img[^>]+src="([^"]+)"/);
    return m ? m[1] : "";
  });

  // URL absoluta
  cfg.addFilter("absoluta", (url, base) =>
    !url ? "" : /^https?:/.test(url) ? url : base.replace(/\/$/, "") + (url.startsWith("/") ? "" : "/") + url
  );

  // HTML para RSS (Nunjucks lo escapa solo), con enlaces e imágenes absolutos
  cfg.addFilter("htmlAbsoluto", (html = "", base) =>
    String(html)
      .replace(/(href|src)="\/(?!\/)/g, `$1="${base.replace(/\/$/, "")}/`)
  );
  cfg.addFilter("head", (arr, n) => arr.slice(0, n));

  cfg.addFilter("fechaCompleta", (d) => new Date(d).toISOString());

  // Índice del buscador: un objeto por post
  cfg.addFilter("indiceBusqueda", (posts) =>
    JSON.stringify(
      posts.map((p) => ({
        t: p.data.title,
        u: p.url,
        f: fecha.format(new Date(p.date)),
        s: p.data.secciones || [],
        e: p.data.etiquetas || [],
        x: plano(p.templateContent || p.content),
      }))
    )
  );

  // Solo para la vista previa: enlaces relativos que funcionan sin servidor
  if (PREVIEW) {
    cfg.addTransform("relativos", function (html) {
      const out = this.page.outputPath || "";
      if (!out.endsWith(".html")) return html;
      const depth = (this.page.url || "/").split("/").filter(Boolean).length;
      const pre = depth ? "../".repeat(depth) : "./";
      return html.replace(/(href|src)="\/(?!\/)([^"#]*)(#[^"]*)?"/g, (m, attr, path, hash = "") => {
        let p = path;
        if (attr === "href" && (p === "" || p.endsWith("/"))) p += "index.html";
        return `${attr}="${pre}${p}${hash}"`;
      });
    });
  }

  return {
    dir: { input: "src", output: "_site", includes: "_includes", data: "_data" },
    markdownTemplateEngine: "njk",
    htmlTemplateEngine: "njk",
  };
}

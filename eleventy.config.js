// FAEN — configuración del sitio (Eleventy)
const PREVIEW = process.env.PREVIEW === "1";

const fecha = new Intl.DateTimeFormat("es-AR", {
  day: "numeric", month: "long", year: "numeric", timeZone: "UTC",
});

export default function (cfg) {
  cfg.addPassthroughCopy({ "src/imagenes": "imagenes" });
  cfg.addPassthroughCopy({ "src/estilo.css": "estilo.css" });
  cfg.addPassthroughCopy({ "src/CNAME": "CNAME" });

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

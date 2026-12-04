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
  cfg.addPassthroughCopy({ "src/faen.js": "faen.js" });

  // Todos los posts, del más nuevo al más viejo
  // (los marcados como «Borrador» en Pages CMS no se publican)
  const publicados = (api) =>
    api.getFilteredByGlob("src/posts/*.md").filter((p) => !p.data.borrador);
  cfg.addCollection("posts", (api) => publicados(api).sort((a, b) => b.date - a.date));

  // Post de portada: el último marcado «Destacar en portada» o, si no hay, el más nuevo
  cfg.addFilter("destacado", (posts) => posts.find((p) => p.data.destacado) || posts[0]);
  cfg.addFilter("sin", (posts, quitar) => posts.filter((p) => p !== quitar));
  // Secciones que tienen al menos un post, en el orden del menú
  cfg.addFilter("seccionesConPosts", (todas, posts) =>
    todas.filter((s) => posts.some((p) => (p.data.secciones || []).includes(s)))
  );

  // Series: { nombre, slug, posts (ordenados por "orden" y fecha) }
  const porOrden = (a, b) =>
    (a.data.orden ?? 1e9) - (b.data.orden ?? 1e9) || a.date - b.date;
  cfg.addCollection("series", (api) => {
    const mapa = new Map();
    for (const p of publicados(api)) {
      const n = p.data.serie;
      if (!n) continue;
      if (!mapa.has(n)) mapa.set(n, []);
      mapa.get(n).push(p);
    }
    return [...mapa]
      .map(([nombre, posts]) => ({ nombre, slug: cfg.getFilter("slugify")(nombre), posts: posts.sort(porOrden) }))
      .sort((a, b) => b.posts.at(-1).date - a.posts.at(-1).date);
  });
  cfg.addFilter("serieDe", (series, nombre) => series.find((s) => s.nombre === nombre));

  // Posts relacionados: comparten etiquetas (2 pts) y secciones (1 pt).
  // Excluye los de la misma serie y trae como mucho uno de cada serie.
  cfg.addFilter("relacionados", (posts, actual, n = 3) => {
    const et = new Set(actual.data.etiquetas || []);
    const se = new Set(actual.data.secciones || []);
    return posts
      .filter((p) => p.url !== actual.url)
      // los de la misma serie ya aparecen en el recuadro de la serie
      .filter((p) => !actual.data.serie || p.data.serie !== actual.data.serie)
      .map((p) => {
        let pts = 0;
        for (const e of p.data.etiquetas || []) if (et.has(e)) pts += 2;
        for (const s of p.data.secciones || []) if (se.has(s)) pts += 1;
        return { p, pts };
      })
      .filter((x) => x.pts > 0)
      .sort((a, b) => b.pts - a.pts || b.p.date - a.p.date)
      // como mucho un texto de cada serie, para variar
      .filter(function (x) {
        const s = x.p.data.serie;
        if (!s) return true;
        this.vistas = this.vistas || new Set();
        if (this.vistas.has(s)) return false;
        this.vistas.add(s);
        return true;
      }, {})
      .slice(0, n)
      .map((x) => x.p);
  });

  // Minutos de lectura (~220 palabras por minuto)
  cfg.addFilter("minutos", (html) =>
    Math.max(1, Math.round(plano(html).split(" ").length / 220))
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
    const txt = plano(primero);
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

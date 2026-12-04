// Datos comunes a todos los posts.
// «Borrador» (Pages CMS): el post se guarda pero no se publica.
export default {
  layout: "post.njk",
  eleventyComputed: {
    permalink: (d) => (d.borrador ? false : `/${d.page.fileSlug}/`),
  },
};

# FAEN — Literatura

Blog de [faen.ar](https://faen.ar).

## Cómo escribir un post

1. Entrá a **app.pagescms.org** y tocá *Sign in with GitHub*.
2. Elegí el sitio **faen**.
3. **Posts → Add an entry** (Nuevo).
4. Completá *Título*, *Fecha* y *Secciones*, y escribí en *Texto* (podés pegar desde Word o Google Docs).
5. Tocá **Save**. En uno o dos minutos el post está publicado en faen.ar.

Para corregir un post: abrilo en la lista, cambialo y tocá **Save**.
Para guardarlo sin publicar: tildá **Borrador**. Cuando esté listo, destildalo y tocá **Save**.
Para que un post quede arriba de todo en la portada: tildá **Destacar en portada**.
Para borrarlo: menú «⋯» del post → *Delete*.

## Detalles

- Las imágenes se suben desde el botón de imagen del editor.
- *Resumen* es opcional: si lo dejás vacío, la portada muestra el primer párrafo.
- Las secciones del menú, las literaturas de «Apuntes Lit.», Instagram y el newsletter se cambian en Pages CMS → **Configuración del sitio** (`src/_data/site.json`). Una sección nueva también tiene que agregarse como opción de *Secciones* en `.pages.yml`.

## Funciones del sitio

- **Buscador** en `/buscar/`: busca en títulos, secciones, etiquetas y texto, sin importar tildes. Se actualiza solo con cada post nuevo.
- **Vista previa en redes** (WhatsApp, Facebook, X): cada post muestra su título y el comienzo del texto. La imagen es la primera del post o, si no tiene, `src/imagenes/faen-redes.png`.
- **RSS** en `/feed.xml` (los últimos 20 posts) y **sitemap** en `/sitemap.xml` para Google.
- **Compartir** (WhatsApp, X, Facebook, Telegram, mail, copiar enlace) al pie de cada post; en celulares aparece también el botón de compartir del teléfono.
- **Menú en celulares**: botón ☰ con buscador y secciones; la barra queda fija arriba al bajar.
- **Opciones de lectura** (botón **Aa** del menú): tema automático, claro, sepia u oscuro; tamaño de letra; interlineado; letra con o sin serifa. Cada lector las guarda en su dispositivo.
- **Portada con filtros**: botones por sección que filtran sin recargar (la dirección queda como `/?seccion=ensayo`, para compartir) y «Cargar más textos» de a 12.
- **Guardados** (`/guardados/`): botón *Guardar* en cada post para leerlo después; queda en el dispositivo del lector.
- **Retomar**: en los textos largos, al volver aparece «¿Seguís donde lo dejaste?».
- **Índice** flotante en los posts con 3 subtítulos o más, y botón para **volver arriba**.
- **Tiempo de lectura** y **barra de progreso**.
- **Seguí leyendo**: 3 posts relacionados según etiquetas y secciones.
- **Series** (`/series/`): en Pages CMS, elegí la *Serie* de la lista (las nuevas se crean en *Estilo de las series*) y, si querés, *Número dentro de la serie*. El post muestra «parte 3 de 5» y el índice de la serie.
- **Instagram** en el pie: se cambia en `src/_data/site.json` (`instagram`).
- **Newsletter**: el formulario aparece solo cuando `newsletter.usuario` en `src/_data/site.json` tiene el usuario de Buttondown.
- **Mapa de viajes**: usa OpenStreetMap, sin cuenta. Si pedís una clave gratuita en carto.com/basemaps/apikey, pegala en Pages CMS → *Configuración del sitio* → *Clave de CARTO* y cambia solo.
- **Galería**: los enlaces aparecen cuando hay al menos una foto cargada.
- **Pasajes** (`/pasajes/`): citas en texto, con botón para compartirlas como imagen. Una distinta aparece cada día en la portada. Se cargan en Pages CMS → *Pasajes (citas)*.
- **Autores** (`/autores/`): se arma con el campo *Autores de los que habla* de cada post.
- **Recorridos** (`/recorridos/`): listas cortas de textos en orden, en Pages CMS → *Recorridos de lectura*.
- **Firma**: *Configuración del sitio* → *Firma*. Si está vacía, no se muestra ningún nombre.

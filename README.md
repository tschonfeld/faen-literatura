# FAEN — Literatura

Blog de [faen.ar](https://faen.ar).

## Cómo escribir un post

1. Entrá a **app.pagescms.org** y tocá *Sign in with GitHub*.
2. Elegí el sitio **faen**.
3. **Posts → Add an entry** (Nuevo).
4. Completá *Título*, *Fecha* y *Secciones*, y escribí en *Texto* (podés pegar desde Word o Google Docs).
5. Tocá **Save**. En uno o dos minutos el post está publicado en faen.ar.

Para corregir un post: abrilo en la lista, cambialo y tocá **Save**.
Para borrarlo: menú «⋯» del post → *Delete*.

## Detalles

- Las imágenes se suben desde el botón de imagen del editor.
- *Resumen* es opcional: si lo dejás vacío, la portada muestra el primer párrafo.
- Las secciones del menú y las literaturas de «Apuntes Lit.» están en `src/_data/site.json`.

## Funciones del sitio

- **Buscador** en `/buscar/`: busca en títulos, secciones, etiquetas y texto, sin importar tildes. Se actualiza solo con cada post nuevo.
- **Vista previa en redes** (WhatsApp, Facebook, X): cada post muestra su título y el comienzo del texto. La imagen es la primera del post o, si no tiene, `src/imagenes/faen-redes.png`.
- **RSS** en `/feed.xml` (los últimos 20 posts) y **sitemap** en `/sitemap.xml` para Google.
- **Compartir** (WhatsApp, X, Facebook, Telegram, mail, copiar enlace) al pie de cada post; en celulares aparece también el botón de compartir del teléfono.
- **Tiempo de lectura**, **barra de progreso**, botones **A− / A+** para el tamaño de letra y **modo oscuro** (luna en el menú; arranca según la configuración del dispositivo).
- **Seguí leyendo**: 3 posts relacionados según etiquetas y secciones.
- **Series** (`/series/`): en Pages CMS, completá *Serie* con el nombre exacto y, si querés, *Número dentro de la serie*. El post muestra «parte 3 de 5» y el índice de la serie.
- **Instagram** en el pie: se cambia en `src/_data/site.json` (`instagram`).
- **Newsletter**: el formulario aparece solo cuando `newsletter.usuario` en `src/_data/site.json` tiene el usuario de Buttondown.

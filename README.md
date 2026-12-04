# Administración — estudio personal

Aplicación estática, responsive y sin backend para preparar el examen final de Administración. Los apuntes y las flashcards se almacenan en módulos JavaScript locales; el progreso y las preferencias se guardan en LocalStorage.

## Ejecutar localmente

Requiere Node.js y npm.

```bash
npm install
npm run dev
```

Vite muestra la URL local en la terminal. Para generar y revisar la versión de producción:

```bash
npm run build
npm run preview
npm test
```

## Estructura

```text
index.html
vite.config.js
vercel.json
.gitignore
src/
  app.js
  data/
    units/
      unit-1.js
      unit-2.js
      unit-3.js
      unit-4.js
    flashcards/
      unit-1.js
      unit-2.js
      unit-3.js
      unit-4.js
  services/
    progress.js
    search.js
    storage.js
    timer.js
  styles/
    base.css
    components.css
    layout.css
```

No abras `index.html` con doble clic (`file://`): los módulos ES y los imports de CSS requieren un servidor. Usá `npm run dev` o `npm run preview`.

## Editar o agregar apuntes

Cada módulo de `src/data/units/` exporta una unidad con `id`, `number`, `title`, `description` y una lista `sections`. Cada sección contiene su identificador, numeración fuente, título, cuerpo HTML estático y texto indexable (`plainText`). Para agregar contenido, conservá el formato de sección usado en el archivo correspondiente y añadí su identificador y número original. El cuerpo admite párrafos, listas, definiciones destacadas y tablas HTML.

Las ausencias se conservan expresamente: el documento de la Unidad 2 comienza en 2.2 (no incluye 2.1) y el de la Unidad 4 pasa de 4.2 a 4.4 (no incluye 4.3). No se completaron esos apartados con fuentes externas.

## Agregar flashcards

Cada archivo de `src/data/flashcards/` exporta un arreglo de tarjetas con `id` único, `sectionId` existente, `question` y `answer`. La aplicación completa la unidad a partir del archivo. Para sumar una nueva unidad, agregá su módulo de apuntes y de tarjetas e importalos en `src/app.js`.

Las calificaciones «nuevamente», «difícil», «bien» y «fácil» quedan guardadas con fecha y cantidad de repasos; las tarjetas problemáticas pueden filtrarse desde Flashcards.

## Tema claro y oscuro

El botón con forma de luna o sol en la barra superior alterna entre el tema claro original y un tema oscuro cálido de bajo brillo azul. La preferencia se guarda en LocalStorage y se aplica antes de pintar la página para evitar destellos. Si querés cambiar los colores, editá los tokens de `:root` y `[data-theme="dark"]` en `src/styles/base.css`.

## Reproductor de Spotify

En Configuración, pegá una URL de `open.spotify.com` de playlist, álbum, canción, artista o episodio (también se aceptan enlaces con prefijo de idioma como `/intl-es/` y URIs `spotify:album:…`). Se carga el embed oficial de Spotify en un reproductor flotante que se puede minimizar y que **sigue sonando al cambiar de vista**. La reproducción no es automática: hay que pulsar ▶ dentro del reproductor. La disponibilidad depende de Spotify y de las restricciones del navegador. No se piden credenciales ni se descarga música. Los enlaces cortos `spotify.link` no se pueden incrustar directamente: hay que abrirlos y copiar la URL final.

## Persistencia y despliegue

El progreso se guarda localmente en el navegador; borrar los datos del sitio o cambiar de navegador/dispositivo elimina o no comparte ese progreso. Configuración ofrece una acción confirmada para restablecerlo.

### GitHub Pages

El workflow `.github/workflows/deploy.yml` compila el proyecto y publica `dist/` en GitHub Pages en cada push a `main`. Requiere una única configuración en el repositorio: **Settings → Pages → Build and deployment → Source: GitHub Actions**. No hay que subir `dist/` al repositorio. La URL queda en `https://<usuario>.github.io/<repositorio>/`.

### Vercel

El proyecto también está preparado para Vercel con `vercel.json`: importá el directorio, usá `npm run build` como comando de build y `dist` como directorio de salida. No requiere variables de entorno ni backend.

# PiliEstudio — estudio personal

Aplicación estática, responsive y sin backend para preparar exámenes finales por materia. El catálogo incluye Administración, Fundamentos de Marketing y Logística y Transporte. Los apuntes, las flashcards y las actividades de práctica se almacenan como archivos JSON locales en `public/content/`; el progreso se guarda por materia y las preferencias globales en LocalStorage.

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
public/
  content/
    catalog.json
    administracion/
      subject.json
      units/unit-*.json
      flashcards/unit-*.json
      practice/unit-*.json
    fundamentos-de-marketing/
      subject.json
      units/unit-*.json
      flashcards/unit-*.json
      practice/unit-*.json
    logistica-y-transporte/
      subject.json
      units/unit-*.json
      flashcards/unit-*.json
      practice/unit-*.json
src/
  app.js
  views/
    renderers.js
  data/
    contentBlocks.js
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
    practice/
      unit-1.js
      unit-2.js
      unit-3.js
      unit-4.js
  services/
    contentCatalog.js
    contentRenderer.js
    exam.js
    flashcards.js
    pomodoroEngine.js
    pomodoroProfiles.js
    pomodoroStats.js
    practice.js
    progress.js
    ratings.js
    search.js
    statistics.js
    storage.js
    timer.js
  styles/
    base.css
    components.css
    layout.css
```

Los módulos de `src/data/units/`, `src/data/flashcards/` y `src/data/practice/` quedan como referencia y fixture de las pruebas de conversión; la aplicación ya no los importa.

No abras `index.html` con doble clic (`file://`): los módulos ES, los imports de CSS y la carga con `fetch` requieren un servidor. Usá `npm run dev` o `npm run preview`.

## Lectura en escritorio y pantallas intermedias

En escritorio, Apuntes usa un contenedor de hasta 1520 px, un índice lateral fijo de 300 px que se mantiene visible con scroll propio y una columna de lectura amplia; los párrafos se limitan a 72ch para facilitar la lectura prolongada. El botón junto al título superior permite colapsar y restaurar el menú principal. En pantallas intermedias las grillas se ajustan; en móvil el índice se convierte en selector de apartados y la navegación puede ocultarse desde el mismo botón.

## Catálogo de materias y contenido

`public/content/catalog.json` lista las materias disponibles y apunta a los metadatos de cada una. Cada `public/content/<materia>/subject.json` declara las unidades y las rutas relativas a sus apuntes, flashcards y práctica. El selector de la barra superior se genera desde ese catálogo. Todos los archivos incluyen `schemaVersion: 1`; una versión distinta, un JSON inválido o un archivo ausente detienen la carga con un mensaje explícito y la opción de reintentar.

El selector de materia de la barra superior se genera desde ese catálogo. Al cambiar de materia se cargan sus archivos declarados y se mantiene el progreso separado en LocalStorage; el Pomodoro y las preferencias globales siguen compartidos. El cargador (`src/services/contentCatalog.js`) solo acepta rutas locales relativas, sin `..` ni URLs absolutas, y valida que los IDs sean únicos, que las actividades apunten a apartados existentes y que los bloques usen tipos permitidos. El contenido se lee con `fetch` desde rutas relativas, por lo que funciona en GitHub Pages bajo subruta y en `npm run preview`. No se guarda contenido académico en LocalStorage.

Las plantillas de las vistas están separadas en `src/views/renderers.js`; `src/app.js` conserva el estado de la interfaz, el enrutado y los controladores de eventos. Las pruebas incluyen una materia mínima de fixture para verificar que el cargador y las relaciones de contenido no dependen de Administración; no se publica como contenido de estudio.

## Editar o agregar apuntes

Cada archivo `public/content/<materia>/units/unit-*.json` contiene `unitId` y una lista `sections`. Cada sección tiene `id`, numeración fuente, título y una lista de `blocks`. Los tipos de bloque admitidos son `paragraph`, `definition`, `subtitle`, `list` y `table`; el texto se guarda como dato plano, nunca como HTML ni código. `plainText` se deriva de los bloques para la búsqueda, así que no hace falta escribirlo a mano.

Para agregar contenido, conservá el identificador y el número original del apartado. Si agregás una unidad, declarala en `subject.json` con las rutas a sus tres archivos JSON. Para agregar otra materia, creá su carpeta bajo `public/content/`, sus metadatos y archivos por unidad con los mismos esquemas, y agregá una entrada con ID único en `catalog.json`; aparecerá automáticamente en el selector. El renderizador (`src/services/contentRenderer.js`) construye el DOM de forma segura y no interpreta etiquetas ni atributos provenientes del JSON.

Las ausencias se conservan expresamente: el documento de la Unidad 2 comienza en 2.2 (no incluye 2.1) y el de la Unidad 4 pasa de 4.2 a 4.4 (no incluye 4.3). No se completaron esos apartados con fuentes externas.

## Agregar flashcards

Cada archivo `public/content/<materia>/flashcards/unit-*.json` contiene `unitId` y un arreglo `cards` con `id` único, `sectionId` existente, `question` y `answer`. La aplicación completa la unidad a partir del archivo. Para sumar una nueva unidad, agregá sus archivos de apuntes, tarjetas y práctica, y declarala en `subject.json`.

Las calificaciones «Mal», «Más o menos» y «Bien» quedan guardadas con fecha y cantidad de repasos; las tarjetas problemáticas (mal o más o menos) pueden filtrarse desde Flashcards. El orden mezclado se conserva durante el repaso y la navegación entre vistas. También podés marcar favoritas y filtrarlas.

La repetición espaciada usa intervalos sencillos: «Mal» vuelve a estar disponible enseguida, «Más o menos» al día siguiente y «Bien» en tres días. El filtro «Para repasar» muestra tarjetas vencidas o historial antiguo sin fecha programada. Las calificaciones anteriores se migran al esquema actual sin borrar el resto del historial.

Al calificar la última tarjeta de un repaso se muestra un resumen con el resultado guardado y la opción de empezar de nuevo, en lugar de volver a la primera tarjeta.

## Simulacros de examen

En **Simulacro** podés elegir unidades, tipos de pregunta y cantidad. Las preguntas se seleccionan al azar, sin repetir dentro del mismo intento, a partir de las preguntas abiertas y multiple choice ya verificadas en `public/content/<materia>/practice/`; no se generan preguntas nuevas. Las respuestas y la posición se guardan mientras el intento está en curso, por lo que podés cambiar de vista o recargar y retomarlo.

Las respuestas correctas y sus explicaciones aparecen recién al finalizar. Las multiple choice se califican automáticamente; las respuestas abiertas se comparan con la referencia y se autoevalúan manualmente, sin puntaje automático. Las preguntas objetivas sin responder cuentan como incorrectas; los desarrollos pendientes de autoevaluación quedan sugeridos para repasar. El historial y los resultados por unidad se conservan localmente.

## Estadísticas de estudio

El dashboard amplía el progreso de lectura con flashcards calificadas «Bien», tarjetas para reforzar, simulacros, resultados de multiple choice y respuestas abiertas autoevaluadas por unidad, y minutos de concentración en ciclos Pomodoro completados. Las métricas se derivan de la actividad guardada; antes de que haya datos, se indica que todavía no hay resultados en lugar de inventar porcentajes.

## Pomodoro

Pomodoro ofrece perfiles clásicos (25/5/15) y extendidos (50/10/30), además de perfiles propios y ciclos personalizados con descansos cortos y largos, sesiones por bloque, límite opcional y automatización independiente de enfoques y descansos. El motor calcula el tiempo con timestamps; al volver a la aplicación recupera el ciclo guardado y registra una fase que haya vencido mientras estaba cerrada sin iniciar automáticamente la siguiente. Cambiar la configuración reinicia el bloque actual, no borra el historial ni el progreso académico.

Cada sesión puede asociarse a una unidad, apartado, actividad y tarea. El historial local incluye sesiones completas e interrumpidas; la vista Pomodoro muestra el objetivo diario, los últimos siete días, la racha y los minutos por unidad. Se puede activar el modo concentración, el aviso sonoro y las notificaciones del navegador (con permiso explícito). Los atajos, disponibles en la vista Pomodoro fuera de campos editables, son espacio para iniciar o pausar, R para reiniciar el bloque y S para finalizar el enfoque o saltar el descanso. El reproductor de Spotify queda oculto visualmente durante el modo concentración.

Las sesiones históricas de versiones anteriores se conservan en sus contadores originales; no se inventan fechas ni duraciones para incorporarlas a las estadísticas nuevas. La configuración Pomodoro previa, incluidas las duraciones personalizadas, se migra automáticamente.

## Práctica al final de cada apartado

Cada apartado incluye un bloque de práctica con tres actividades vinculadas a su `sectionId`:

- **Flashcards:** reutiliza las tarjetas existentes del mazo general, sin duplicarlas en los datos de práctica. La calificación se guarda en el mismo historial que la vista Flashcards y, al terminar la última tarjeta del apartado, se muestra un resumen con lo respondido.
- **Preguntas abiertas:** permiten escribir una respuesta, compararla con una referencia y autoevaluarse con «No la sabía», «Más o menos» o «La sabía». No hay corrección automática; se guardan el borrador y la última autoevaluación.
- **Multiple choice:** registra la opción elegida, indica si fue correcta y explica la respuesta. El intento puede repetirse.

Los datos viven en `public/content/<materia>/practice/unit-*.json`, organizados por `sectionId`. Si un apartado no tuviera preguntas verificadas, la interfaz lo indica explícitamente y no inventa actividades. Los tests comprueban que cada sección tenga una entrada de práctica, que los identificadores pertenezcan al apartado correcto y que las opciones tengan una respuesta válida y una explicación.

## Tema claro y oscuro

El botón con forma de luna o sol en la barra superior alterna entre el tema claro original y un tema oscuro cálido de bajo brillo azul. La preferencia se guarda en LocalStorage y se aplica antes de pintar la página para evitar destellos. Si querés cambiar los colores, editá los tokens de `:root` y `[data-theme="dark"]` en `src/styles/base.css`.

## Reproductor de Spotify

En Configuración, pegá una URL de `open.spotify.com` de playlist, álbum, canción, artista o episodio (también se aceptan enlaces con prefijo de idioma como `/intl-es/` y URIs `spotify:album:…`). Se carga el embed oficial de Spotify en un reproductor flotante que se puede minimizar y que **sigue sonando al cambiar de vista**. La reproducción no es automática: hay que pulsar ▶ dentro del reproductor. La disponibilidad depende de Spotify y de las restricciones del navegador. No se piden credenciales ni se descarga música. Los enlaces cortos `spotify.link` no se pueden incrustar directamente: hay que abrirlos y copiar la URL final.

## Persistencia y despliegue

El progreso se guarda localmente en el navegador; borrar los datos del sitio o cambiar de navegador/dispositivo elimina o no comparte ese progreso. Se conservan los apartados completados, el historial de flashcards, los borradores y autoevaluaciones de preguntas abiertas, los intentos de multiple choice, los simulacros en curso y completados, las preferencias, las sesiones Pomodoro y el enlace musical. Configuración ofrece una acción confirmada para restablecerlo.

Los minutos de concentración se suman al completar ciclos de enfoque a partir de esta versión. Se conservan las sesiones Pomodoro completadas previamente, pero no se infieren sus minutos porque el historial anterior no guardaba la duración real de cada ciclo.

### GitHub Pages

El workflow `.github/workflows/deploy.yml` ejecuta `npm test`, compila el proyecto y publica `dist/` en GitHub Pages en cada push a `main`. Requiere una única configuración en el repositorio: **Settings → Pages → Build and deployment → Source: GitHub Actions**. No hay que subir `dist/` al repositorio. La URL queda en `https://<usuario>.github.io/<repositorio>/`.

### Vercel

El proyecto también está preparado para Vercel con `vercel.json`: importá el directorio, usá `npm run build` como comando de build y `dist` como directorio de salida. No requiere variables de entorno ni backend.

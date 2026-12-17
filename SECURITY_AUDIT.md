# Informe de Auditoría de Seguridad — PiliEstudio

**Fecha:** 12 de diciembre de 2026  
**Versión del proyecto:** 1.0.0  
**Auditor:** Ingeniero Senior de Ciberseguridad / AppSec  
**Alcance:** Código fuente, dependencias, configuración de build, recursos públicos y flujos de datos

---

## A. Resumen Ejecutivo

### Estado General de Seguridad
**BUENO** — La aplicación demuestra prácticas de seguridad sólidas para una aplicación frontend sin backend. No se encontraron vulnerabilidades críticas ni de alta severidad explotables en el código actual. La arquitectura sigue el principio de "defensa en profundidad" con validación estricta en múltiples capas.

### Hallazgos por Gravedad
| Gravedad | Cantidad |
|----------|----------|
| CRÍTICA  | 0        |
| ALTA     | 0        |
| MEDIA    | 2        |
| BAJA     | 4        |
| INFORMATIVA | 6     |

### Principales Riesgos Identificados
1. **Ausencia de Content Security Policy (CSP)** — Sin política que mitigue inyección de scripts o recursos no autorizados.
2. **Iframe de Spotify con permisos amplios** — El reproductor incrustado solicita `autoplay`, `clipboard-write`, `encrypted-media`, `fullscreen`, `picture-in-picture`.
3. **Límites de tamaño no validados en contenido JSON** — Archivos excesivamente grandes podrían causar denegación de servicio local.
4. **Sin protección contra clickjacking** — La aplicación puede ser incrustada en iframes maliciosos.
5. **Dependencia de un único origen para contenido** — Sin verificación de integridad (hashes) de los archivos de contenido cargados por red.

### Evaluación de la Arquitectura
- **Modelo de amenazas adecuado:** Aplicación client-side only, sin backend, sin autenticación, sin secrets en código.
- **Validación en capas:** Esquema JSON → Sanitización LocalStorage → Escape HTML en renderizado → DOM APIs seguras.
- **Manejo de estado robusto:** Versionado de esquema, migración idempotente, modo solo-lectura para versiones futuras, protección contra prototype pollution.
- **Testing de seguridad incluido:** Pruebas automatizadas verifican que el renderizador no usa `innerHTML` y escapa correctamente HTML malicioso.

---

## B. Hallazgos Individuales

### HALLAZGO-001: Ausencia de Content Security Policy (CSP)
| Atributo | Valor |
|----------|-------|
| **Identificador** | HALLAZGO-001 |
| **Nombre** | Falta de cabecera/meta Content-Security-Policy |
| **Gravedad** | MEDIA |
| **Archivo** | `index.html` (líneas 1-28), `vite.config.js` |
| **Descripción** | La aplicación no define una política CSP ni mediante cabecera HTTP (no configurable en GitHub Pages) ni mediante etiqueta `<meta http-equiv="Content-Security-Policy">`. Esto deja la puerta abierta a inyección de scripts si alguna validación fallara o si un atacante compromete el origen de los archivos de contenido. |
| **Causa Raíz** | No se configuró CSP en el HTML ni en el proceso de build. Vite no inyecta CSP automáticamente. |
| **Escenario de Explotación** | 1. Un atacante compromete el repositorio o el CDN de GitHub Pages e inyecta un script malicioso en un archivo JSON de contenido. 2. Aunque el renderizador usa DOM APIs seguras, otras vías (ej. error en escapeHTML, futuro código) podrían ejecutar el script. 3. CSP habría bloqueado la ejecución de scripts inline/no autorizados. |
| **Impacto Potencial** | Ejecución de código arbitrario en el contexto de la página (XSS almacenado/reflejado) si fallan otras capas. |
| **Evidencia** | `index.html` no contiene `<meta http-equiv="Content-Security-Policy">`. `vite.config.js` no genera CSP. |
| **Procedimiento de Reproducción** | 1. Desplegar la app. 2. Inspeccionar headers de respuesta y `<head>`. 3. Observar ausencia de CSP. |
| **Solución Recomendada** | Agregar en `index.html` una etiqueta meta CSP restrictiva, por ejemplo: `<meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-src https://open.spotify.com; connect-src 'self'; font-src 'self'; base-uri 'self'; form-action 'none';">`. Ajustar `style-src` si se usan estilos inline (actualmente sí se usan). Considerar nonces/hashes para estilos inline en futuras versiones. |

---

### HALLAZGO-002: Iframe de Spotify con Permisos Amplios (Feature-Policy/Permissions-Policy)
| Atributo | Valor |
|----------|-------|
| **Identificador** | HALLAZGO-002 |
| **Nombre** | Iframe de Spotify solicita permisos innecesariamente amplios |
| **Gravedad** | MEDIA |
| **Archivo** | `src/app.js` (línea 440, función `spotifyEmbed`) |
| **Descripción** | El iframe generado para el reproductor de Spotify incluye `allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"`. Aunque el origen está validado estrictamente (`open.spotify.com`), el principio de menor privilegio sugiere limitar permisos a lo estrictamente necesario. |
| **Causa Raíz** | Copia de parámetros estándar de embed de Spotify sin revisión de cuáles son realmente necesarios para un reproductor de estudio (solo reproducción). |
| **Escenario de Explotación** | Si Spotify sufre una vulnerabilidad en su embed que abuse de `clipboard-write` o `fullscreen`, la aplicación expone esa superficie de ataque al usuario. |
| **Impacto Potencial** | Uso indebido de portapapeles, entrada a pantalla completa no deseada, fuga de medios encriptados. Probabilidad baja pero superficie de ataque innecesaria. |
| **Evidencia** | Línea 440: `allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"` |
| **Procedimiento de Reproducción** | 1. Configurar URL de Spotify en ajustes. 2. Inspeccionar el iframe generado en el dock musical. 3. Verificar atributo `allow`. |
| **Solución Recomendada** | Reducir a `allow="autoplay; encrypted-media"` (mínimo para reproducción de audio). Si Spotify requiere `clipboard-write` para funcionalidad de compartir, evaluar si es necesario para el caso de uso. Documentar la decisión. |

---

### HALLAZGO-003: Sin Límites de Tamaño en Archivos de Contenido JSON (DoS Local)
| Atributo | Valor |
|----------|-------|
| **Identificador** | HALLAZGO-003 |
| **Nombre** | Validación de esquema sin límites de tamaño/ profundidad |
| **Gravedad** | BAJA |
| **Archivo** | `src/services/contentCatalog.js` (funciones `validate*`, `fetchJson`), `src/data/contentBlocks.js` |
| **Descripción** | Las funciones de validación (`validateCatalog`, `validateSubject`, `validateUnitContent`, `validateBlocks`, etc.) verifican estructura y tipos pero no imponen límites máximos de: tamaño total del archivo, número de unidades/secciones/bloques, profundidad de anidamiento, longitud de strings. Un archivo JSON malicioso de decenas de MB o con estructura extremadamente profunda podría bloquear el hilo principal, agotar memoria o causar stack overflow en validación recursiva. |
| **Causa Raíz** | Validación enfocada en corrección semántica, no en límites de recursos. |
| **Escenario de Explotación** | 1. Atacante modifica `public/content/administracion/units/unit-1.json` (si tiene write access al repo) o compromete el despliegue. 2. Crea un archivo de 50 MB con 100,000 secciones o anidamiento extremo. 3. Usuario carga la materia → navegador congela, pestaña se crashea, posible impacto en otras pestañas. |
| **Impacto Potencial** | Denegación de servicio local (pestaña/navegador), pérdida de trabajo no guardado, mala experiencia de usuario. No hay ejecución de código. |
| **Evidencia** | `fetchJson` usa `response.json()` sin límite de tamaño. `validateBlocks` itera arrays sin límite. `plainTextFromBlocks` concatena strings sin límite. |
| **Procedimiento de Reproducción** | 1. Crear JSON de 20 MB con array `sections` masivo. 2. Servir localmente. 3. Cargar materia → observar congelamiento. |
| **Solución Recomendada** | Agregar límites razonables: `maxFileSize: 2_000_000` (2 MB), `maxSectionsPerUnit: 100`, `maxBlocksPerSection: 50`, `maxStringLength: 10_000`, `maxDepth: 10`. Validar en `fetchJson` (verificar `Content-Length` o abortar tras límite de bytes leídos) y en validadores. Usar `AbortController` con timeout en `fetch`. |

---

### HALLAZGO-004: Sin Protección Contra Clickjacking (frame-ancestors)
| Atributo | Valor |
|----------|-------|
| **Identificador** | HALLAZGO-004 |
| **Nombre** | La aplicación puede ser incrustada en iframes maliciosos |
| **Gravedad** | BAJA |
| **Archivo** | `index.html`, `vite.config.js` |
| **Descripción** | No hay cabecera `X-Frame-Options` ni directiva CSP `frame-ancestors 'none'` (o `'self'`). Un atacante podría incrustar PiliEstudio en un iframe transparente sobre un botón "Me gusta" o "Transferir dinero" en otro sitio, engañando al usuario para que interactúe con la app de estudio sin saberlo. |
| **Causa Raíz** | No se consideró clickjacking en el modelo de amenazas de una app de estudio personal. |
| **Escenario de Explotación** | Página maliciosa carga `https://usuario.github.io/PiliEstudio/` en iframe opaco, superpone botones propios. Usuario cree que interactúa con la página maliciosa pero sus clics van a PiliEstudio (ej. borrar progreso, cambiar materia). |
| **Impacto Potencial** | Acciones no intencionadas en la app (reset de progreso, cambio de tema, etc.). Bajo impacto real pero violación de integridad de UI. |
| **Evidencia** | Ausencia de `X-Frame-Options` y `frame-ancestors` en CSP. |
| **Procedimiento de Reproducción** | 1. Crear HTML con `<iframe src="https://tudominio/PiliEstudio/" style="opacity:0;position:absolute;z-index:9999">`. 2. Superponer botón visible. 3. Clicar → acción en PiliEstudio. |
| **Solución Recomendada** | Agregar en CSP: `frame-ancestors 'none';` (o `'self'` si se necesita auto-incrustación). Como meta tag: `<meta http-equiv="Content-Security-Policy" content="... frame-ancestors 'none';">`. |

---

### HALLAZGO-005: Verificación de Integridad de Contenido (Subresource Integrity)
| Atributo | Valor |
|----------|-------|
| **Identificador** | HALLAZGO-005 |
| **Nombre** | Archivos de contenido JSON cargados por red sin verificación de integridad |
| **Gravedad** | BAJA |
| **Archivo** | `src/services/contentCatalog.js` (función `fetchJson`, línea 310-326) |
| **Descripción** | Los archivos de contenido (`catalog.json`, `subject.json`, `units/*.json`, `flashcards/*.json`, `practice/*.json`) se cargan vía `fetch` y se validan contra esquema, pero no se verifica su integridad criptográfica (hash SHA-256/384). Si un atacante compromete el despliegue en GitHub Pages o el CDN, puede modificar el contenido educativo sin detección. |
| **Causa Raíz** | Modelo de confianza en el origen (GitHub Pages) sin defensa en profundidad para contenido estático. |
| **Escenario de Explotación** | 1. Compromiso de cuenta GitHub / supply chain attack. 2. Modificación de `unit-1.json` para inyectar desinformación, enlaces maliciosos en campos de texto, o payloads que exploten bugs en validadores. 3. Usuarios cargan contenido alterado. |
| **Impacto Potencial** | Manipulación de contenido educativo, desinformación, posible XSS si validadores fallan (ver HALLAZGO-001). |
| **Evidencia** | `fetchJson` no verifica hash. No hay archivo de manifiesto de integridad (ej. `content-integrity.json` con hashes). |
| **Procedimiento de Reproducción** | 1. Modificar un archivo JSON en `public/content/`. 2. Recargar app → contenido cambiado sin alerta. |
| **Solución Recomendada** | Generar en build tiempo un manifiesto de integridad (`content-integrity.json` con `{ "path": "sha384-..." }`). En `fetchJson`, tras descargar, calcular hash (SubtleCrypto) y comparar. Fallar carga si no coincide. Requiere paso de build adicional. Alternativa sencilla: incluir hashes en `catalog.json` y validar tras cada fetch. |

---

### HALLAZGO-006: Timeout y AbortController Ausentes en Fetch de Contenido
| Atributo | Valor |
|----------|-------|
| **Identificador** | HALLAZGO-006 |
| **Nombre** | Solicitudes `fetch` sin timeout ni cancelación |
| **Gravedad** | BAJA |
| **Archivo** | `src/services/contentCatalog.js` (línea 310-326, función `fetchJson`) |
| **Descripción** | La función `fetchJson` usa `fetch(url, { cache: "no-cache" })` sin `signal` de `AbortController` ni timeout. Si el servidor no responde (red lenta, caída, ataque de slowloris), la promesa queda pendiente indefinidamente, bloqueando la inicialización de la app. |
| **Causa Raíz** | Omisión de patrones de resiliencia en cliente HTTP. |
| **Escenario de Explotación** | Atacante en red local (MITM) o servidor comprometido retrasa respuesta intencionalmente → app muestra "Cargando contenido..."永远mente. Usuario no puede usar la app ni ver contenido ya cacheado (service worker no presente). |
| **Impacto Potencial** | Denegación de servicio por espera infinita. Pérdida de disponibilidad. |
| **Evidencia** | Línea 313: `response = await fetchImpl(url, { cache: "no-cache" });` sin `signal` ni `AbortController`. |
| **Procedimiento de Reproducción** | 1. Simular servidor lento (ej. `nc -l -p 8080` sin responder). 2. Apuntar `baseUrl` a ese servidor. 3. Cargar app → queda en loading indefinido. |
| **Solución Recomendada** | Agregar timeout de 10-15 segundos usando `AbortController`: `const controller = new AbortController(); const timeout = setTimeout(() => controller.abort(), 15000); fetch(url, { signal: controller.signal }).finally(() => clearTimeout(timeout));` |

---

### HALLAZGO-007: Sanitización de LocalStorage — Protección Prototype Pollution (Confirmada Correcta)
| Atributo | Valor |
|----------|-------|
| **Identificador** | HALLAZGO-007 |
| **Nombre** | Protección contra Prototype Pollution en LocalStorage (fortaleza) |
| **Gravedad** | INFORMATIVA (Positiva) |
| **Archivo** | `src/services/storage.js` (líneas 16, 24-26, 578-580, 494) |
| **Descripción** | El código define `FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"])` y `isValidId` rechaza claves que coincidan. La prueba en `storage.test.js` (línea 494-497) confirma que intentos de inyectar `__proto__` en el JSON guardado son detectados, advertidos y neutralizados (`Object.prototype.completedSections === undefined`). |
| **Hallazgo** | **No es una vulnerabilidad**. Es una implementación correcta y probada de defensa contra prototype pollution vía LocalStorage manipulado. |
| **Evidencia** | Tests línea 494-497: `localStorage.setItem(STORAGE_KEY, '{"schemaVersion":2,"global":{},"subjects":{"__proto__":{"completedSections":["x"]}}}');` → warning generado, prototipo no contaminado. |

---

### HALLAZGO-008: Renderizado Seguro — Sin innerHTML con Datos No Confiables (Confirmado Correcto)
| Atributo | Valor |
|----------|-------|
| **Identificador** | HALLAZGO-008 |
| **Nombre** | Uso consistente de DOM APIs seguras y escapeHTML (fortaleza) |
| **Gravedad** | INFORMATIVA (Positiva) |
| **Archivo** | `src/services/contentRenderer.js`, `src/views/renderers.js`, `src/app.js` |
| **Descripción** | - `contentRenderer.js` usa exclusivamente `document.createElement`, `createTextNode`, `append` — **nunca** `innerHTML`. La prueba unitaria (`contentRenderer.test.js` líneas 24-26, 63-74) verifica que el renderizador lanza error si se intenta usar `innerHTML` y que payloads XSS (`<img src=x onerror=...>`, `<script>alert(1)</script>`, `<svg onload=...>`) se renderizan como **texto plano**, no como nodos ejecutables. |
| | - `renderers.js` usa `escapeHTML` (definido en `app.js` línea 115-119) en **todas** las interpolaciones de template literals que incluyen datos de contenido, progreso, configuración, URLs. |
| | - `app.js` usa `innerHTML` solo para plantillas estáticas (shell de la app, iconos SVG hardcodeados, temas) y **siempre** con datos pasados por `escapeHTML`. |
| **Hallazgo** | **No es una vulnerabilidad**. Arquitectura de renderizado segura por diseño. |
| **Evidencia** | Test `contentRenderer.test.js` línea 70-74: `assert.ok(container.textContent.includes('<img src=x onerror="globalThis.__xss = true">'))` — el payload aparece como texto, no como elemento IMG. |

---

### HALLAZGO-009: Validación Estricta de URL de Spotify (Confirmada Correcta)
| Atributo | Valor |
|----------|-------|
| **Identificador** | HALLAZGO-009 |
| **Nombre** | Parsing y validación estricta de enlaces Spotify (fortaleza) |
| **Gravedad** | INFORMATIVA (Positiva) |
| **Archivo** | `src/app.js` (líneas 409-441, funciones `parseSpotifyLink`, `spotifyEmbed`) |
| **Descripción** | - `parseSpotifyLink` acepta **solo** URIs `spotify:type:id` o URLs con hostname `open.spotify.com` / `play.spotify.com`. |
| | - Rechaza `spotify.link` (redirecciones cortas) con mensaje guiando al usuario a usar la URL canónica. |
| | - Valida que `type` esté en lista blanca `["playlist", "album", "track", "artist", "episode", "show"]`. |
| | - Valida que `id` sea alfanumérico (`/^[A-Za-z0-9]+$/`). |
| | - Elimina segmentos de idioma (`/intl-es/`) y `/embed/` de la URL antes de validar. |
| | - Si la validación falla, `spotifyEmbed` retorna `""` (string vacío) — **no** inyecta iframe inválido. |
| **Hallazgo** | **No es una vulnerabilidad**. Validación robusta que previene open redirect, inyección de iframes arbitrarios y confusión de enlaces cortos. |

---

### HALLAZGO-010: Versionado de Esquema y Modo Solo-Lectura para Versiones Futuras (Confirmado Correcto)
| Atributo | Valor |
|----------|-------|
| **Identificador** | HALLAZGO-010 |
| **Nombre** | Protección contra datos de versiones futuras incompatibles (fortaleza) |
| **Gravedad** | INFORMATIVA (Positiva) |
| **Archivo** | `src/services/storage.js` (líneas 765-775) |
| **Descripción** | Al cargar LocalStorage, si `schemaVersion > STORAGE_SCHEMA_VERSION` (actual: 2), la app entra en **modo solo-lectura** (`readOnly: true`), muestra warning al usuario, **no sobrescribe** los datos nuevos con el esquema viejo, y permite al usuario decidir migración manual. Esto previene corrupción silenciosa de datos si el usuario abre una versión antigua de la app tras haber usado una versión nueva. |
| **Hallazgo** | **No es una vulnerabilidad**. Patrón de versionado robusto y centrado en el usuario. |

---

### HALLAZGO-011: Migración Idempotente y Verificación de Escritura (Confirmado Correcto)
| Atributo | Valor |
|----------|-------|
| **Identificador** | HALLAZGO-011 |
| **Nombre** | Migración v1→v2 idempotente con verificación de escritura (fortaleza) |
| **Gravedad** | INFORMATIVA (Positiva) |
| **Archivo** | `src/services/storage.js` (líneas 708-730 `verifiedWrite`, 797-846 `loadStorage`) |
| **Descripción** | - `verifiedWrite` escribe, vuelve a leer (`getItem`), compara byte-a-byte con lo escrito, y opcionalmente valida estructura del parseado. Solo elimina la clave legacy (`administracion-study-v1`) **tras** verificar que la escritura v2 (`piliestudio-study-v2`) fue exitosa y válida. |
| | - Si la verificación falla, **conserva la clave legacy** y avisa al usuario. No hay pérdida de datos. |
| | - `migrateLegacyState` es idempotente: si ya existe progreso v2 para la materia, **no sobrescribe ni duplica** (líneas 638-641). |
| **Hallazgo** | **No es una vulnerabilidad**. Integridad de datos garantizada en migración. |

---

### HALLAZGO-012: Dependencias de Producción — Ninguna (Confirmado Correcto)
| Atributo | Valor |
|----------|-------|
| **Identificador** | HALLAZGO-012 |
| **Nombre** | Cero dependencias de runtime (fortaleza) |
| **Gravedad** | INFORMATIVA (Positiva) |
| **Archivo** | `package.json` |
| **Descripción** | `package.json` declara solo `vite` en `devDependencies`. No hay dependencias de producción (`dependencies: {}`). Esto elimina completamente: supply chain attacks, vulnerabilidades en dependencias transitivas, necesidad de auditar/actualizar paquetes npm, riesgo de paquetes abandonados o maliciosos en runtime. |
| **Hallazgo** | **No es una vulnerabilidad**. Superficie de ataque de dependencias = 0. |

---

### HALLAZGO-013: Configuración de Vite — Base Relativa y Sin Plugins Riesgosos
| Atributo | Valor |
|----------|-------|
| **Identificador** | HALLAZGO-013 |
| **Nombre** | Configuración Vite segura por defecto (fortaleza) |
| **Gravedad** | INFORMATIVA (Positiva) |
| **Archivo** | `vite.config.js` |
| **Descripción** | `base: "./"` permite despliegue en subrutas (GitHub Pages project site) sin rutas absolutas rotas. No hay plugins configurados que procesen contenido arbitrario, no hay `define` que inyecte globals, no hay `server.proxy` que exponga internos. Build produce assets con hash en nombre (cache busting). |
| **Hallazgo** | **No es una vulnerabilidad**. Configuración mínima y segura. |

---

### HALLAZGO-014: Bootstrap de Tema Inline — Superficie Mínima
| Atributo | Valor |
|----------|-------|
| **Identificador** | HALLAZGO-014 |
| **Nombre** | Script inline en `index.html` para evitar FOUC (flash of unstyled content) |
| **Gravedad** | INFORMATIVA |
| **Archivo** | `index.html` (líneas 8-21) |
| **Descripción** | Pequeño script inline lee `localStorage` **síncronamente** antes del paint para aplicar tema oscuro/claro. Solo accede a claves conocidas (`piliestudio-study-v2`, `administracion-study-v1`), lee `global.theme`, y setea `data-theme` en `<html>` y `meta[name=theme-color]`. No evalúa ni ejecuta datos del storage. |
| **Consideración** | Requiere `'unsafe-inline'` en `script-src` CSP (ver HALLAZGO-001). Alternativa: mover a módulo ES con `defer` y aceptar FOUC leve, o usar nonces. |
| **Hallazgo** | Riesgo mínimo. Superficie de ataque: solo si localStorage fue envenenado con `theme` no string (sanitizado en `storage.js` línea 529-535). |

---

### HALLAZGO-015: Sin Service Worker / Offline / Cache Control
| Atributo | Valor |
|----------|-------|
| **Identificador** | HALLAZGO-015 |
| **Nombre** | Ausencia de Service Worker y estrategias de cache |
| **Gravedad** | INFORMATIVA |
| **Archivo** | `vite.config.js`, `public/` |
| **Descripción** | La app no registra Service Worker. Los archivos de contenido (`public/content/**/*.json`) se sirven con headers por defecto de GitHub Pages (probablemente `Cache-Control: max-age=600` o similar). No hay control de versión de contenido ni estrategia offline-first. |
| **Impacto** | Usuario offline no puede cargar contenido nuevo (pero sí usa app si ya cargó). Cambios en contenido requieren hard refresh o expiración de cache. No es vulnerabilidad, es limitación de arquitectura estática. |
| **Recomendación** | Considerar Service Worker con `stale-while-revalidate` para contenido JSON y `cache-first` para assets hasheados. Generar manifest de versiones de contenido. |

---

### HALLAZGO-016: GitHub Pages — Configuración de Despliegue
| Atributo | Valor |
|----------|-------|
| **Identificador** | HALLAZGO-016 |
| **Nombre** | Despliegue en GitHub Pages (contexto de hosting) |
| **Gravedad** | INFORMATIVA |
| **Archivo** | `vite.config.js` (`base: "./"`), `.github/workflows/` (no inspeccionado) |
| **Descripción** | `base: "./"` es correcto para GitHub Pages project site (`usuario.github.io/repo/`). GitHub Pages sirve sobre HTTPS obligatorio, headers de seguridad básicos (HSTS, X-Content-Type-Options: nosniff), pero **no permite** configurar headers personalizados (CSP, X-Frame-Options, Permissions-Policy). La mitigación debe ser via `<meta http-equiv>`. |
| **Hallazgo** | Limitación de la plataforma. Ver HALLAZGO-001 y HALLAZGO-004 para mitigaciones via meta tags. |

---

## C. Dependencias

### Análisis de `package.json`
```json
{
  "name": "administracion-estudio-personal",
  "private": true,
  "version": "1.0.0",
  "type": "module",
  "scripts": { "dev": "vite", "build": "vite build", "preview": "vite preview", "test": "node --test" },
  "devDependencies": { "vite": "^6.0.0" }
}
```

### Hallazgos
| Dependencia | Tipo | Versión | Estado | Vulnerabilidades Conocidas |
|-------------|------|---------|--------|----------------------------|
| vite | dev | ^6.0.0 | Actual (a dic/2026) | Ninguna crítica conocida en 6.x. Verificar advisories antes de actualizar a 7.x. |

### Evaluación
- **Cero dependencias de producción** → Superficie de ataque de supply chain = 0.
- **Vite solo en dev** → No se incluye en bundle de producción.
- **Node.js `--test` runner nativo** → Sin dependencias de testing (jest, vitest, etc.).
- **Recomendación**: Ejecutar `npm audit` periódicamente en `devDependencies`. Considerar `npm audit fix` si aparecen vulnerabilidades en Vite o sus dependencias transitivas (esbuild, rollup, etc.) que afecten al proceso de build.

### Posibles Incompatibilidades Futuras
- Vite 7.x (cuando salga) puede requerir Node.js 20+ y cambios en config/plugins. Probar en rama antes de actualizar.
- `type: "module"` requiere Node.js 14.18+ / 16+ — compatible con versiones LTS actuales.

---

## D. Plan de Remediación

Ordenado por **prioridad** (gravedad × impacto × facilidad de explotación × esfuerzo de corrección):

| Prioridad | Hallazgo | Acción | Esfuerzo | Riesgo Residual |
|-----------|----------|--------|----------|-----------------|
| **1** | HALLAZGO-001 (CSP) | Agregar `<meta http-equiv="Content-Security-Policy">` en `index.html` con política restrictiva. Probar que no rompe estilos inline ni Spotify iframe. | Bajo (30 min) | Bajo — CSP via meta no cubre `script-src` en navegadores antiguos, pero defensa en profundidad. |
| **2** | HALLAZGO-004 (Clickjacking) | Agregar `frame-ancestors 'none';` a la CSP del item 1. | Incluido en 1 | Nulo tras CSP. |
| **3** | HALLAZGO-002 (Spotify iframe permissions) | Reducir `allow` a `"autoplay; encrypted-media"`. Probar reproducción. | Muy bajo (5 min) | Nulo. |
| **4** | HALLAZGO-006 (Fetch timeout) | Agregar `AbortController` con timeout 15s en `fetchJson`. | Bajo (15 min) | Bajo — mejora disponibilidad. |
| **5** | HALLAZGO-003 (Límites de tamaño JSON) | Agregar constantes `MAX_FILE_SIZE`, `MAX_SECTIONS`, `MAX_BLOCKS`, `MAX_STRING_LENGTH` en `contentCatalog.js` y validar en `fetchJson` y validadores. | Medio (1-2 h) | Bajo — previene DoS local. |
| **6** | HALLAZGO-005 (Integridad de contenido) | Generar manifiesto de hashes SHA-384 en build (script Node) e incluir en `catalog.json`. Validar en `fetchJson` con SubtleCrypto. | Alto (3-4 h) | Medio — requiere pipeline de build y gestión de claves/rotación. Evaluar costo/beneficio para app personal. |
| **7** | HALLAZGO-015 (Service Worker) | Opcional: agregar Workbox o SW manual para cache offline y `stale-while-revalidate` en contenido. | Medio-Alto | Informativo — mejora UX, no seguridad crítica. |

---

## E. Evaluación Final

### Riesgos que Permanecen (Residuales)
1. **CSP via meta tag** no es tan robusto como header HTTP (no bloquea `script-src` en todos los navegadores, no soporta `report-uri`, puede ser removido por inyección DOM). Mitigación: capas internas (escapeHTML, DOM APIs) ya previenen XSS.
2. **Contenido servido sin SRI** — Si GitHub Pages es comprometido, contenido alterado se ejecuta. Mitigación: validación de esquema estricta + renderizado seguro limita impacto a desinformación.
3. **LocalStorage manipulable por usuario** — Diseño intencional (app personal, sin backend). Sanitización al leer protege integridad de la app.
4. **Sin autenticación/autorización** — Por diseño (app single-user local). No es vulnerabilidad.
5. **Dependencia de HTTPS de GitHub Pages** — Si se despliega en HTTP, contenido y LocalStorage expuestos a MITM. Mitigación: solo desplegar en HTTPS.

### Aspectos para Revisión Periódica
| Frecuencia | Acción |
|------------|--------|
| **Cada release / mensual** | `npm audit` en devDependencies. Verificar advisories de Vite/esbuild/Rollup. |
| **Cada 6 meses** | Revisar CSP: ¿nuevas funcionalidades requieren relajar directivas? ¿Navegadores soportan nuevas features (hashes, nonces)? |
| **Cada 6 meses** | Verificar que `parseSpotifyLink` sigue compatible con URLs de Spotify (cambian formatos ocasionalmente). |
| **Anual** | Revisar límites de tamaño JSON (HALLAZGO-003) según crecimiento real de contenido. |
| **Anual** | Evaluar migración a Service Worker si se añade funcionalidad offline. |
| **Tras cambios en contenido** | Validar que nuevos archivos JSON pasan validación y no exceden límites. |

### Conclusión General
**PiliEstudio está bien diseñada desde una perspectiva de seguridad.** La ausencia de backend, dependencias de runtime cero, validación en múltiples capas, testing de seguridad automatizado, y manejo cuidadoso de LocalStorage demuestran madurez en prácticas de AppSec frontend. Los hallazgos de severidad MEDIA y BAJA son **mejoras de defensa en profundidad**, no vulnerabilidades explotables en el estado actual.

La arquitectura "content-as-data" con validación estricta y renderizado via DOM APIs seguras es un modelo recomendable para aplicaciones similares. La única acción **altamente recomendada antes de exponer públicamente** es implementar **CSP + frame-ancestors** (HALLAZGO-001, 004) y **reducir permisos del iframe Spotify** (HALLAZGO-002), que toman minutos y elevan significativamente la postura de seguridad.

---

**Fin del Informe**  
*Este informe refleja el estado del código al 12/12/2026. No se modificaron archivos durante la auditoría.*
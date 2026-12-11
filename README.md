# PiliEstudio

Aplicación web de estudio para preparar exámenes por materia. Incluye apuntes, flashcards, actividades de práctica, simulacros de examen y herramientas de seguimiento del estudio.

Características

- Catálogo de materias y contenido modular en JSON.
- Apuntes organizados por unidades y secciones.
- Flashcards con repetición espaciada.
- Actividades de práctica y simulacros de examen.
- Seguimiento del progreso y estadísticas.
- Temporizador Pomodoro personalizable.
- Temas claro y oscuro.
- Reproductor integrado de Spotify.

Tecnologías

- JavaScript (ES Modules)
- HTML y CSS
- Vite
- JSON
- LocalStorage

Aplicación estática, sin backend ni autenticación. El contenido académico se carga desde archivos locales y el progreso se almacena en el navegador.

Instalación

Requiere "Node.js" (https://nodejs.org/) y npm.

git clone <repository-url>
cd piliestudio
npm install
npm run dev

Para generar la versión de producción:

npm run build
npm run preview

Ejecutar las pruebas:

npm test

Estructura

public/
  content/
    catalog.json
    <subject>/
      subject.json
      units/
      flashcards/
      practice/

src/
  app.js
  views/
  data/
  services/
  styles/

Las materias y sus contenidos se gestionan mediante archivos JSON independientes. Esto permite incorporar nuevas materias y unidades sin modificar la lógica principal de la aplicación.

Despliegue

Compatible con GitHub Pages y Vercel. El proyecto incluye configuración para compilación y despliegue automatizados.

---

PiliEstudio — Proyecto personal.
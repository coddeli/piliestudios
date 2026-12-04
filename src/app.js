import "./styles/base.css";
import "./styles/layout.css";
import "./styles/components.css";
import unit1 from "./data/units/unit-1.js";
import unit2 from "./data/units/unit-2.js";
import unit3 from "./data/units/unit-3.js";
import unit4 from "./data/units/unit-4.js";
import cards1 from "./data/flashcards/unit-1.js";
import cards2 from "./data/flashcards/unit-2.js";
import cards3 from "./data/flashcards/unit-3.js";
import cards4 from "./data/flashcards/unit-4.js";
import { loadState, resetState, saveState } from "./services/storage.js";
import { calculateProgress } from "./services/progress.js";
import { highlightText, searchSections } from "./services/search.js";
import { createTimer, formatTime } from "./services/timer.js";

const units = [unit1, unit2, unit3, unit4];
const allSections = units.flatMap((unit) => unit.sections.map((section) => ({ unit, section })));
const allCards = [
  ...cards1.map((card) => ({ ...card, unitId: "unit-1" })),
  ...cards2.map((card) => ({ ...card, unitId: "unit-2" })),
  ...cards3.map((card) => ({ ...card, unitId: "unit-3" })),
  ...cards4.map((card) => ({ ...card, unitId: "unit-4" })),
];
const app = document.querySelector("#app");
const musicDock = document.createElement("aside");
musicDock.className = "music-widget is-minimized";
musicDock.setAttribute("aria-label", "Reproductor musical");
document.body.append(musicDock);
let musicDockBuilt = false;
let musicDockUrl = null;
let state = loadState();
let activeView = "home";
let selectedSection = state.lastSection || allSections[0].section.id;
let contentSearch = "";
let flashUnit = "all";
let flashFilter = "all";
let currentCardId = null;
let flashFlipped = false;
let musicMinimized = true;
let toastTimeout;
const timer = createTimer(state.pomodoro);

const navItems = [
  ["home", "Inicio", "⌂"],
  ["content", "Apuntes", "▤"],
  ["flashcards", "Flashcards", "◇"],
  ["pomodoro", "Pomodoro", "◷"],
  ["settings", "Configuración", "⚙"],
];

function escapeHTML(value = "") {
  return String(value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[char]);
}

function themeIcon(theme) {
  if (theme === "dark") {
    return `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"></circle><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"></path></svg>`;
  }
  return `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.79A9 9 0 1 1 11.21 3a7 7 0 0 0 9.79 9.79Z"></path></svg>`;
}

function applyTheme() {
  const dark = state.theme === "dark";
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", dark ? "#191816" : "#f6f5f0");
  const button = document.querySelector("[data-theme-toggle]");
  if (!button) return;
  button.innerHTML = themeIcon(state.theme);
  button.setAttribute("aria-pressed", String(dark));
  button.title = dark ? "Cambiar a modo claro" : "Cambiar a modo oscuro";
}

function persist() {
  saveState(state);
}

function toast(message) {
  document.querySelector(".toast")?.remove();
  const element = document.createElement("div");
  element.className = "toast";
  element.setAttribute("role", "status");
  element.textContent = message;
  document.body.append(element);
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => element.remove(), 2600);
}

function findSection(id) {
  return allSections.find(({ section }) => section.id === id) || allSections[0];
}

function getProgress() {
  return calculateProgress(units, state.completedSections);
}

function renderShell() {
  app.innerHTML = `
    <div class="app-shell">
      <aside class="sidebar" aria-label="Navegación principal">
        <div>
          <div class="brand"><div class="brand-mark" aria-hidden="true">A</div><div><div class="brand-title">piliestudio :33</div><div class="brand-subtitle">Estudio personal</div></div></div>
          <div class="nav-label">Preparación del final</div>
          <nav><ul class="nav-list">${navItems.map(([id, label, icon]) => `
            <li><a class="nav-link" href="#${id}" data-view="${id}" ${activeView === id ? 'aria-current="page"' : ""}><span class="nav-icon" aria-hidden="true">${icon}</span>${label}</a></li>`).join("")}</ul></nav>
        </div>
        <div class="sidebar-bottom">Material organizado a partir de los resúmenes proporcionados.<br>Tu progreso queda guardado en este dispositivo.</div>
      </aside>
      <main class="main-area">
        <header class="topbar"><p class="topbar-title">Preparación del examen final</p><div class="topbar-actions"><span class="topbar-caption">${getProgress().completed} de ${getProgress().total} apartados estudiados</span><button class="theme-toggle" type="button" data-theme-toggle aria-label="Modo oscuro" aria-pressed="${state.theme === "dark"}" title="${state.theme === "dark" ? "Cambiar a modo claro" : "Cambiar a modo oscuro"}">${themeIcon(state.theme)}</button></div></header>
        <div id="view-root"></div>
      </main>
    </div>`;
  document.documentElement.style.setProperty("--scale", `${state.fontScale || 100}%`);
}

function renderPage() {
  renderShell();
  const root = document.querySelector("#view-root");
  if (activeView === "home") root.innerHTML = renderDashboard();
  if (activeView === "content") root.innerHTML = renderContent();
  if (activeView === "flashcards") root.innerHTML = renderFlashcards();
  if (activeView === "pomodoro") root.innerHTML = renderPomodoro();
  if (activeView === "settings") root.innerHTML = renderSettings();
  if (activeView === "content") {
    const body = document.querySelector(".article-body");
    if (body && contentSearch) highlightText(body, contentSearch);
  }
  renderMusicDock();
  updateTimerDisplay();
}

function renderDashboard() {
  const progress = getProgress();
  const current = findSection(state.lastSection || selectedSection);
  const cardCount = Object.keys(state.cardHistory).length;
  const unitsStudied = progress.units.filter((unit) => unit.status === "Estudiada").length;
  const inProgress = progress.units.filter((unit) => unit.status === "En progreso").length;
  const pending = progress.units.filter((unit) => unit.status === "Pendiente").length;
  return `<div class="content-wrap">
    <p class="eyebrow">Cuaderno de estudio · Administración</p>
    <h1 class="page-heading">Estudiar con claridad,<br>avanzar con intención.</h1>
    <p class="page-intro">Un espacio de lectura y repaso para preparar el examen final, construido a partir de tus resúmenes y con el progreso guardado localmente.</p>
    <section class="grid grid-3" aria-label="Resumen de estudio" style="margin-top:30px">
      <div class="panel stat-panel"><span class="stat-label">Progreso de lectura</span><strong class="stat-number">${progress.percentage}%</strong><div class="progress-track" role="progressbar" aria-label="Progreso general de lectura" aria-valuenow="${progress.percentage}" aria-valuemin="0" aria-valuemax="100"><div class="progress-value" style="width:${progress.percentage}%"></div></div><span class="stat-label">${progress.completed} de ${progress.total} apartados marcados como estudiados</span></div>
      <div class="panel stat-panel"><span class="stat-label">Unidades estudiadas</span><strong class="stat-number">${unitsStudied}<span style="font:400 16px 'DM Sans',sans-serif;color:var(--text-secondary)"> / ${units.length}</span></strong><span class="stat-label">${inProgress} en progreso · ${pending} pendientes</span></div>
      <div class="panel stat-panel"><span class="stat-label">Tarjetas repasadas</span><strong class="stat-number">${cardCount}</strong><span class="stat-label">Tarjetas con al menos una respuesta registrada</span></div>
    </section>
    <section style="margin-top:34px">
      <div class="panel-heading" style="margin-bottom:14px"><div><p class="eyebrow">Tu recorrido</p><h2 class="panel-title">Las cuatro unidades</h2></div><button class="text-button" data-view="flashcards">Ir a flashcards →</button></div>
      <div class="grid grid-2">${units.map((unit, index) => {
        const status = progress.units[index];
        const firstIncomplete = unit.sections.find((section) => !state.completedSections.includes(section.id));
        const nextSection = firstIncomplete || unit.sections[0];
        return `<article class="unit-card"><div class="unit-card-top"><span class="unit-number">${unit.number}</span><span class="status-pill">${status.status}</span></div><h3>${escapeHTML(unit.title)}</h3><p>${escapeHTML(unit.description)}</p><div class="progress-track" aria-label="${status.completed} de ${status.total} apartados"><div class="progress-value" style="width:${Math.round(status.completed / status.total * 100)}%"></div></div><div class="unit-card-footer"><span>${status.completed}/${status.total} apartados</span><button class="text-button" data-open-section="${nextSection.id}">Estudiar →</button></div></article>`;
      }).join("")}</div>
    </section>
    <section class="panel" style="margin-top:22px"><div class="panel-heading"><div><p class="eyebrow">Continuar</p><h2 class="panel-title">${escapeHTML(current.section.number)} · ${escapeHTML(current.section.title)}</h2><p class="panel-subtitle">${escapeHTML(current.unit.number)} · Último apartado visitado</p></div><button class="button" data-open-section="${current.section.id}">Continuar leyendo →</button></div></section>
    <section class="grid grid-2" style="margin-top:18px"><button class="panel" data-view="pomodoro" style="text-align:left"><span class="eyebrow">Concentración</span><h2 class="panel-title" style="margin-top:8px">Iniciar Pomodoro</h2><p class="panel-subtitle">Ciclos configurables de concentración y descanso.</p></button><button class="panel" data-view="settings" style="text-align:left"><span class="eyebrow">Preferencias</span><h2 class="panel-title" style="margin-top:8px">Configurar tu espacio</h2><p class="panel-subtitle">Duración de sesiones, tamaño de lectura y datos locales.</p></button></section>
  </div>`;
}

function renderSectionIndex() {
  return `<aside class="section-nav" aria-label="Índice de contenidos"><h2>Índice</h2>
    <label class="mobile-index-select">Ir a un apartado<select class="select" id="section-picker">${units.map((unit) => `<optgroup label="${escapeHTML(unit.number)} · ${escapeHTML(unit.title)}${unit.note ? " · numeración incompleta en la fuente" : ""}">${unit.sections.map((section) => `<option value="${section.id}" ${selectedSection === section.id ? "selected" : ""}>${section.number} ${escapeHTML(section.title)}</option>`).join("")}</optgroup>`).join("")}</select></label>
    <div class="section-nav-links">${units.map((unit) => `
      <div class="section-nav-unit">${escapeHTML(unit.number)} · ${escapeHTML(unit.title)}</div>
      ${unit.note ? `<div class="section-nav-note">${escapeHTML(unit.note)}</div>` : ""}
      ${unit.sections.map((section) => `<a href="#${section.id}" data-open-section="${section.id}" ${selectedSection === section.id ? 'aria-current="true"' : ""}>${section.number} ${escapeHTML(section.title)} ${state.completedSections.includes(section.id) ? "✓" : ""}</a>`).join("")}
    `).join("")}</div></aside>`;
}

function renderContent() {
  const { unit, section } = findSection(selectedSection);
  const sectionIndex = allSections.findIndex((entry) => entry.section.id === section.id);
  const previous = allSections[sectionIndex - 1]?.section;
  const next = allSections[sectionIndex + 1]?.section;
  const done = state.completedSections.includes(section.id);
  const results = contentSearch ? searchSections(units, contentSearch) : [];
  return `<div class="content-wrap">
    <p class="eyebrow">Biblioteca de apuntes</p><h1 class="page-heading">Leer y comprender</h1>
    <p class="page-intro">Contenido organizado respetando títulos y numeración de los documentos fuente. El índice muestra explícitamente los apartados ausentes.</p>
    <div class="content-tools" style="margin-top:23px">
      <label class="search-field"><span class="sr-only">Buscar en todas las unidades</span><input id="content-search" type="search" value="${escapeHTML(contentSearch)}" placeholder="Buscar conceptos, autores o temas…" autocomplete="off"></label>
      <label class="sr-only" for="unit-picker">Elegir unidad</label><select class="select" id="unit-picker">${units.map((item) => `<option value="${item.id}" ${item.id === unit.id ? "selected" : ""}>${escapeHTML(item.number)} · ${escapeHTML(item.title)}</option>`).join("")}</select>
    </div>
    ${contentSearch ? `<div class="search-results" aria-live="polite">${results.length ? `<span class="muted" style="font-size:11px">${results.length} apartados encontrados</span>${results.map(({ unit: resultUnit, section: resultSection }) => `<button class="search-result" data-open-section="${resultSection.id}"><span>${escapeHTML(resultUnit.number)} · ${resultSection.number}</span>${escapeHTML(resultSection.title)}</button>`).join("")}` : `<div class="empty-state">No se encontraron coincidencias para «${escapeHTML(contentSearch)}».</div>`}</div>` : ""}
    ${unit.note ? `<div class="article-note" role="note">${escapeHTML(unit.note)}</div>` : ""}
    <div class="split-layout">${renderSectionIndex()}
      <article class="content-article">
        <div class="article-kicker">${escapeHTML(unit.number)} · Apartado ${section.number}</div>
        <h2 class="article-title">${escapeHTML(section.title)}</h2>
        <div class="article-body">${section.body}</div>
        <footer class="article-footer"><span class="muted" style="font-size:11px">${done ? "Apartado marcado como estudiado" : "Marcá el apartado cuando termines de estudiarlo."}</span><div class="button-row">
          ${previous ? `<button class="button secondary" data-open-section="${previous.id}">← Anterior</button>` : ""}
          <button class="button ${done ? "secondary" : ""}" data-toggle-section="${section.id}" aria-pressed="${done}">${done ? "✓ Estudiado" : "Marcar estudiado"}</button>
          ${next ? `<button class="button secondary" data-open-section="${next.id}">Siguiente →</button>` : ""}
        </div></footer>
      </article>
    </div>
  </div>`;
}

function getDeck() {
  return allCards.filter((card) => {
    const history = state.cardHistory[card.id];
    if (flashUnit !== "all" && card.unitId !== flashUnit) return false;
    if (flashFilter === "pending" && history) return false;
    if (flashFilter === "difficult" && !["again", "hard"].includes(history?.rating)) return false;
    return true;
  });
}

function shuffle(items) {
  const shuffled = items.slice();
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const other = Math.floor(Math.random() * (index + 1));
    [shuffled[index], shuffled[other]] = [shuffled[other], shuffled[index]];
  }
  return shuffled;
}

function renderFlashcards() {
  const deck = getDeck();
  if (!deck.some((card) => card.id === currentCardId)) currentCardId = deck[0]?.id || null;
  const index = deck.findIndex((card) => card.id === currentCardId);
  const card = deck[index];
  const history = card ? state.cardHistory[card.id] : null;
  return `<div class="content-wrap">
    <p class="eyebrow">Repaso activo</p><h1 class="page-heading">Flashcards</h1><p class="page-intro">Intentá responder antes de revelar. Calificá el recuerdo para identificar qué conviene volver a estudiar.</p>
    <div class="content-tools" style="margin-top:23px">
      <label class="field">Unidad<select class="select" id="flash-unit"><option value="all" ${flashUnit === "all" ? "selected" : ""}>Todas las unidades</option>${units.map((unit) => `<option value="${unit.id}" ${flashUnit === unit.id ? "selected" : ""}>${escapeHTML(unit.number)}</option>`).join("")}</select></label>
      <label class="field">Repaso<select class="select" id="flash-filter"><option value="all" ${flashFilter === "all" ? "selected" : ""}>Repaso general</option><option value="pending" ${flashFilter === "pending" ? "selected" : ""}>Pendientes (sin responder)</option><option value="difficult" ${flashFilter === "difficult" ? "selected" : ""}>Problemáticas</option></select></label>
      <button class="button secondary" data-shuffle>Mezclar tarjetas</button>
    </div>
    ${card ? `<div class="panel-heading" style="margin:0 0 10px"><span class="muted" style="font-size:12px">${index + 1} / ${deck.length} tarjetas en este filtro</span><span class="muted" style="font-size:11px">${history ? `${history.reviews} repasos · ${ratingLabel(history.rating)}` : "Aún no respondida"}</span></div>
      <div class="progress-track" style="margin-bottom:14px"><div class="progress-value" style="width:${((index + 1) / deck.length) * 100}%"></div></div>
      <div class="flashcard-shell"><div class="flashcard ${flashFlipped ? "is-flipped" : ""}" id="flashcard" tabindex="0" role="button" aria-label="${flashFlipped ? "Tarjeta revelada. Activá para volver al frente." : "Tarjeta. Activá para revelar la respuesta."}" aria-pressed="${flashFlipped}">
        <div class="flashcard-face"><span class="flashcard-label">Pregunta · ${escapeHTML(units.find((unit) => unit.id === card.unitId).number)} · ${escapeHTML(findSection(card.sectionId).section.number)}</span><div class="flashcard-question">${escapeHTML(card.question)}</div><div class="flashcard-footer"><span>${escapeHTML(findSection(card.sectionId).section.title)}</span><span>Activá la tarjeta para revelar</span></div></div>
        <div class="flashcard-face flashcard-back"><span class="flashcard-label">Respuesta</span><div class="flashcard-answer">${escapeHTML(card.answer)}</div><div class="flashcard-footer"><span>${escapeHTML(findSection(card.sectionId).section.title)}</span><span>Calificá cómo te fue</span></div></div>
      </div></div>
      <div class="rating-row" ${flashFlipped ? "" : 'hidden'}>
        <button class="button danger" data-rate="again">Nuevamente</button><button class="button secondary" data-rate="hard">Difícil</button><button class="button subtle" data-rate="good">Bien</button><button class="button" data-rate="easy">Fácil</button>
      </div>
      <div class="button-row" style="justify-content:center;margin-top:16px"><button class="button secondary" data-card-step="-1" ${index <= 0 ? "disabled" : ""}>← Anterior</button><button class="button secondary" data-flip>${flashFlipped ? "Ver pregunta" : "Mostrar respuesta"}</button><button class="button secondary" data-card-step="1" ${index >= deck.length - 1 ? "disabled" : ""}>Siguiente →</button></div>
      <p class="muted" style="margin-top:15px;text-align:center;font-size:11px">Teclas: espacio para voltear · ← / → para navegar</p>
    ` : `<div class="empty-state">${flashFilter === "pending" ? "¡No quedan tarjetas pendientes en este filtro!" : flashFilter === "difficult" ? "Todavía no hay tarjetas calificadas como nuevamente o difícil." : "No hay tarjetas para este filtro."} Podés cambiar la unidad o el tipo de repaso.</div>`}
    <section class="panel" style="margin-top:24px"><p class="eyebrow">Recuerdo por unidad</p><div class="grid grid-2">${units.map((unit) => { const count = allCards.filter((item) => item.unitId === unit.id && state.cardHistory[item.id]).length; const total = allCards.filter((item) => item.unitId === unit.id).length; return `<div><div class="unit-card-top"><span class="unit-number">${escapeHTML(unit.number)}</span><span class="muted" style="font-size:11px">${count} / ${total} repasadas</span></div><div class="progress-track" style="margin-top:8px"><div class="progress-value" style="width:${count / total * 100}%"></div></div></div>`; }).join("")}</div></section>
  </div>`;
}

function ratingLabel(rating) {
  return ({ again: "nuevamente", hard: "difícil", good: "bien", easy: "fácil" })[rating] || "";
}

function renderPomodoro() {
  const snapshot = timer.snapshot();
  return `<div class="content-wrap">
    <p class="eyebrow">Ritmo de estudio</p><h1 class="page-heading">Pomodoro</h1><p class="page-intro">Concentrate en una tarea y descansá entre ciclos. El tiempo se calcula con marcas de tiempo, incluso si cambiás de pestaña.</p>
    <section class="panel timer-panel" style="margin-top:24px"><div>
      <div id="timer-phase" class="timer-phase">${snapshot.phase === "focus" ? "Concentración" : "Descanso"}</div><div id="timer-display" class="timer-digits" aria-live="off">${formatTime(snapshot.remainingMs)}</div>
      <p id="timer-status" class="muted" style="margin:0 0 22px">${snapshot.sessions} sesiones completadas</p>
      <div class="button-row" style="justify-content:center"><button id="timer-toggle" class="button">${snapshot.status === "running" ? "Pausar" : snapshot.status === "paused" ? "Reanudar" : "Iniciar"}</button><button id="timer-reset" class="button secondary">Reiniciar ciclo</button></div>
    </div></section>
    <section class="panel" style="margin-top:17px"><div class="panel-heading"><div><p class="eyebrow">Configuración actual</p><h2 class="panel-title">${state.pomodoro.focusMinutes} min de concentración · ${state.pomodoro.breakMinutes} min de descanso</h2></div><button class="text-button" data-view="settings">Cambiar duración →</button></div></section>
  </div>`;
}

function renderSettings() {
  return `<div class="content-wrap">
    <p class="eyebrow">Tu espacio</p><h1 class="page-heading">Configuración</h1><p class="page-intro">Preferencias y datos guardados exclusivamente en este navegador.</p>
    <section class="panel" style="margin-top:24px">
      <div class="settings-section"><h2>Pomodoro</h2><p>Duración de los ciclos. Los cambios se aplican al próximo ciclo y reinician el temporizador actual.</p><form id="timer-settings" class="field-row"><label class="field">Concentración (minutos)<input class="input" type="number" name="focus" min="1" max="180" required value="${state.pomodoro.focusMinutes}"></label><label class="field">Descanso (minutos)<input class="input" type="number" name="break" min="1" max="60" required value="${state.pomodoro.breakMinutes}"></label><button class="button" type="submit">Guardar duración</button></form></div>
      <div class="settings-section"><h2>Lectura</h2><p>Ajustá el tamaño tipográfico de los apuntes.</p><label class="field">Tamaño de letra<select class="select" id="font-scale"><option value="90" ${state.fontScale === 90 ? "selected" : ""}>Pequeño</option><option value="100" ${state.fontScale === 100 ? "selected" : ""}>Normal</option><option value="110" ${state.fontScale === 110 ? "selected" : ""}>Grande</option><option value="120" ${state.fontScale === 120 ? "selected" : ""}>Muy grande</option></select></label></div>
      <div class="settings-section"><h2>Música de estudio</h2><p>Pegá una URL de playlist, álbum, canción, artista o episodio de Spotify (también funciona la URI <code>spotify:album:…</code>). Se usa el reproductor oficial; no se solicitan credenciales ni se retransmite audio. El navegador no lo inicia solo: pulsá ▶ dentro del reproductor.</p>
        <form id="spotify-form" class="field-row"><label class="field" style="flex:1;min-width:min(100%,300px)">URL de Spotify<input class="input" type="url" name="spotify" placeholder="https://open.spotify.com/album/…" value="${escapeHTML(state.playlistUrl)}"></label><button class="button" type="submit">Guardar enlace</button>${state.playlistUrl ? '<button class="button secondary" type="button" data-clear-music>Quitar</button>' : ""}</form><div id="spotify-error" class="article-note" hidden style="margin-top:12px"></div><p class="muted" style="margin:12px 0 0;font-size:11px">El reproductor aparece abajo a la derecha y sigue sonando mientras navegás. Si no se inicia solo, pulsá ▶ dentro del recuadro: los navegadores bloquean el autoplay.</p>
      </div>
      <div class="settings-section"><h2>Progreso local</h2><p>Se guardan apartados completados, tarjetas calificadas, preferencias, sesiones Pomodoro y enlace musical en LocalStorage. No se envían a ningún servidor.</p><button class="button danger" data-reset-progress>Restablecer progreso</button></div>
    </section>
    <p class="muted" style="margin-top:14px;font-size:11px">Material fuente: Resumen_Administracion_Unidades_1_a_3.pdf y Resumen_Administracion_Unidad_4.pdf.</p>
  </div>`;
}

const SPOTIFY_TYPES = ["playlist", "album", "track", "artist", "episode", "show"];

function parseSpotifyLink(value) {
  const input = String(value || "").trim();
  if (!input) return null;

  // URI nativa copiada desde la app de escritorio: spotify:album:ID
  const uriMatch = input.match(/^spotify:(playlist|album|track|artist|episode|show):([A-Za-z0-9]+)$/i);
  if (uriMatch) return { type: uriMatch[1].toLowerCase(), id: uriMatch[2] };

  let url;
  try {
    url = new URL(input);
  } catch (error) {
    return null;
  }
  if (!/^(open\.spotify\.com|play\.spotify\.com)$/i.test(url.hostname)) return null;

  const parts = url.pathname.split("/").filter(Boolean);
  // Spotify intercala el idioma en los enlaces compartidos: /intl-es/album/ID
  while (parts.length && /^intl-[a-z]{2}(-[a-z]{2})?$/i.test(parts[0])) parts.shift();
  // También acepta la URL del iframe ya generado: /embed/album/ID
  if (parts[0]?.toLowerCase() === "embed") parts.shift();

  const type = parts[0]?.toLowerCase();
  const id = parts[1];
  if (!SPOTIFY_TYPES.includes(type) || !/^[A-Za-z0-9]+$/.test(id || "")) return null;
  return { type, id };
}

function spotifyEmbed(value) {
  const link = parseSpotifyLink(value);
  if (!link) return "";
  return `<iframe class="spotify-frame" src="https://open.spotify.com/embed/${link.type}/${link.id}" title="Reproductor de Spotify" allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" loading="lazy"></iframe>`;
}

function renderMusicDock() {
  if (!musicDockBuilt) {
    musicDock.innerHTML = `<div class="music-widget-head"><span class="music-widget-title">♫ Música de estudio</span><button class="icon-button" data-music-toggle></button></div><div class="music-widget-body"></div>`;
    musicDockBuilt = true;
  }

  musicDock.classList.toggle("is-minimized", musicMinimized);
  const toggle = musicDock.querySelector("[data-music-toggle]");
  toggle.textContent = musicMinimized ? "+" : "−";
  toggle.setAttribute("aria-label", musicMinimized ? "Expandir reproductor musical" : "Minimizar reproductor musical");

  const body = musicDock.querySelector(".music-widget-body");
  body.inert = musicMinimized;
  body.setAttribute("aria-hidden", String(musicMinimized));

  if (state.playlistUrl === musicDockUrl) return;
  musicDockUrl = state.playlistUrl;

  if (!state.playlistUrl) {
    body.innerHTML = `<div class="muted music-widget-hint">Agregá una URL de Spotify desde configuración.</div><button class="text-button" data-view="settings">Configurar reproductor →</button>`;
    return;
  }

  const embed = spotifyEmbed(state.playlistUrl);
  body.innerHTML = embed
    ? `${embed}<button class="text-button" data-view="settings" style="margin-top:7px">Cambiar enlace</button>`
    : `<div class="article-note" style="margin:0 0 8px">El enlace guardado no es una URL de contenido de Spotify reconocida. Volvé a configurarlo.</div><button class="text-button" data-view="settings">Configurar reproductor →</button>`;
}

function setView(view) {
  activeView = view;
  renderPage();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function openSection(id) {
  selectedSection = id;
  state.lastSection = id;
  persist();
  activeView = "content";
  renderPage();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function changeCard(step) {
  const deck = getDeck();
  const index = deck.findIndex((card) => card.id === currentCardId);
  const nextCard = deck[index + step];
  if (!nextCard) return;
  currentCardId = nextCard.id;
  flashFlipped = false;
  renderPage();
}

function rateCard(rating) {
  if (!currentCardId) return;
  const previous = state.cardHistory[currentCardId];
  state.cardHistory[currentCardId] = {
    rating,
    reviews: (previous?.reviews || 0) + 1,
    lastReviewedAt: new Date().toISOString(),
  };
  persist();
  const deck = getDeck();
  const index = deck.findIndex((card) => card.id === currentCardId);
  const next = deck[index + 1] || deck[index - 1];
  currentCardId = next?.id || null;
  flashFlipped = false;
  renderPage();
}

function toggleSection(id) {
  state.completedSections = state.completedSections.includes(id)
    ? state.completedSections.filter((item) => item !== id)
    : [...state.completedSections, id];
  persist();
  renderPage();
}

function playNotification() {
  try {
    const context = new (window.AudioContext || window.webkitAudioContext)();
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = "sine";
    oscillator.frequency.value = 660;
    gain.gain.setValueAtTime(0.0001, context.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.16, context.currentTime + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + 0.42);
    oscillator.connect(gain).connect(context.destination);
    oscillator.start();
    oscillator.stop(context.currentTime + 0.44);
    oscillator.onended = () => context.close();
  } catch (error) {
    console.warn("No se pudo reproducir el aviso sonoro.", error);
  }
}

function timerTick() {
  const snapshot = timer.snapshot();
  if (snapshot.status === "running" && snapshot.remainingMs <= 0) {
    const before = snapshot.phase;
    const completed = timer.complete(Date.now());
    state.pomodoro.completedSessions = completed.sessions;
    persist();
    playNotification();
    toast(before === "focus" ? "Terminó la concentración. Es hora de descansar." : "Terminó el descanso. A concentrarse.");
    if (activeView === "pomodoro") renderPage();
  }
  updateTimerDisplay();
}

function updateTimerDisplay() {
  const display = document.querySelector("#timer-display");
  if (!display) return;
  const snapshot = timer.snapshot();
  display.textContent = formatTime(snapshot.remainingMs);
  const phase = document.querySelector("#timer-phase");
  if (phase) phase.textContent = snapshot.phase === "focus" ? "Concentración" : "Descanso";
  const status = document.querySelector("#timer-status");
  if (status) status.textContent = `${snapshot.sessions} sesiones completadas`;
  const toggle = document.querySelector("#timer-toggle");
  if (toggle) toggle.textContent = snapshot.status === "running" ? "Pausar" : snapshot.status === "paused" ? "Reanudar" : "Iniciar";
  document.title = snapshot.status === "running" ? `${formatTime(snapshot.remainingMs)} · Administración` : "Administración — Estudio personal";
}

document.addEventListener("click", (event) => {
  const target = event.target.closest("button, a, #flashcard");
  if (!target) return;
  if (target.id === "flashcard") {
    flashFlipped = !flashFlipped;
    renderPage();
    document.querySelector("#flashcard")?.focus();
  } else if (target.dataset.view) {
    event.preventDefault();
    setView(target.dataset.view);
  } else if (target.hasAttribute("data-theme-toggle")) {
    state.theme = state.theme === "dark" ? "light" : "dark";
    persist();
    applyTheme();
  } else if (target.dataset.openSection) {
    event.preventDefault();
    openSection(target.dataset.openSection);
  } else if (target.dataset.toggleSection) {
    toggleSection(target.dataset.toggleSection);
  } else if (target.hasAttribute("data-flip")) {
    flashFlipped = !flashFlipped;
    renderPage();
  } else if (target.dataset.cardStep) {
    changeCard(Number(target.dataset.cardStep));
  } else if (target.dataset.rate) {
    rateCard(target.dataset.rate);
  } else if (target.hasAttribute("data-shuffle")) {
    const deck = shuffle(getDeck());
    currentCardId = deck[0]?.id || null;
    flashFlipped = false;
    renderPage();
  } else if (target.hasAttribute("data-music-toggle")) {
    if (musicMinimized && !state.playlistUrl) {
      activeView = "settings";
      musicMinimized = false;
      renderPage();
    } else {
      musicMinimized = !musicMinimized;
      renderMusicDock();
    }
  } else if (target.hasAttribute("data-reset-progress")) {
    if (window.confirm("¿Restablecer el progreso, las tarjetas calificadas, las preferencias y el enlace musical? Esta acción no se puede deshacer.")) {
      state = resetState();
      timer.setDurations(state.pomodoro.focusMinutes, state.pomodoro.breakMinutes);
      timer.resetProgress();
      selectedSection = allSections[0].section.id;
      currentCardId = null;
      contentSearch = "";
      musicMinimized = true;
      applyTheme();
      renderPage();
      toast("Progreso restablecido.");
    }
  } else if (target.hasAttribute("data-clear-music")) {
    state.playlistUrl = "";
    musicMinimized = true;
    persist();
    renderPage();
  } else if (target.id === "timer-toggle") {
    const snapshot = timer.snapshot();
    if (snapshot.status === "running") timer.pause();
    else timer.start();
    updateTimerDisplay();
  } else if (target.id === "timer-reset") {
    timer.reset();
    updateTimerDisplay();
  }
});

app.addEventListener("change", (event) => {
  if (event.target.id === "unit-picker") {
    const unit = units.find((item) => item.id === event.target.value);
    if (unit) openSection(unit.sections[0].id);
  } else if (event.target.id === "flash-unit") {
    flashUnit = event.target.value;
    currentCardId = null;
    flashFlipped = false;
    renderPage();
  } else if (event.target.id === "flash-filter") {
    flashFilter = event.target.value;
    currentCardId = null;
    flashFlipped = false;
    renderPage();
  } else if (event.target.id === "section-picker") {
    openSection(event.target.value);
  } else if (event.target.id === "font-scale") {
    state.fontScale = Number(event.target.value);
    persist();
    document.documentElement.style.setProperty("--scale", `${state.fontScale}%`);
  }
});

app.addEventListener("input", (event) => {
  if (event.target.id !== "content-search") return;
  const cursor = event.target.selectionStart;
  contentSearch = event.target.value;
  renderPage();
  const input = document.querySelector("#content-search");
  input?.focus();
  input?.setSelectionRange(cursor, cursor);
});

app.addEventListener("submit", (event) => {
  if (event.target.id === "timer-settings") {
    event.preventDefault();
    const formData = new FormData(event.target);
    const focusMinutes = Number(formData.get("focus"));
    const breakMinutes = Number(formData.get("break"));
    if (!Number.isInteger(focusMinutes) || focusMinutes < 1 || focusMinutes > 180 || !Number.isInteger(breakMinutes) || breakMinutes < 1 || breakMinutes > 60) {
      toast("Ingresá una duración válida dentro de los límites indicados.");
      return;
    }
    state.pomodoro = { ...state.pomodoro, focusMinutes, breakMinutes };
    timer.setDurations(focusMinutes, breakMinutes);
    persist();
    renderPage();
    toast("Duración del Pomodoro actualizada.");
  }
  if (event.target.id === "spotify-form") {
    event.preventDefault();
    const url = new FormData(event.target).get("spotify").trim();
    if (!spotifyEmbed(url)) {
      const error = document.querySelector("#spotify-error");
      const shortLink = /^https?:\/\/(?:www\.)?spotify\.link\//i.test(url);
      error.hidden = false;
      error.textContent = shortLink
        ? "Los enlaces spotify.link son redirecciones cortas. Abrilos, esperá a que cargue Spotify y copiá la URL de open.spotify.com (o la URI spotify:album:…)."
        : "URL no reconocida. Usá un enlace de open.spotify.com (playlist, álbum, canción, artista o episodio) o una URI spotify:album:….";
      return;
    }
    state.playlistUrl = url;
    musicMinimized = false;
    persist();
    renderPage();
    toast("Enlace de Spotify guardado. Pulsá ▶ en el reproductor.");
  }
});

app.addEventListener("keydown", (event) => {
  if (activeView !== "flashcards" || !document.querySelector("#flashcard")) return;
  const typing = ["INPUT", "TEXTAREA", "SELECT"].includes(event.target.tagName);
  if (typing) return;
  if (event.key === " " && (event.target.id === "flashcard" || event.target === document.body)) {
    event.preventDefault();
    flashFlipped = !flashFlipped;
    renderPage();
    document.querySelector("#flashcard")?.focus();
  } else if (event.key === "ArrowRight") {
    changeCard(1);
  } else if (event.key === "ArrowLeft") {
    changeCard(-1);
  }
});

document.addEventListener("visibilitychange", timerTick);
applyTheme();
renderPage();
setInterval(timerTick, 250);

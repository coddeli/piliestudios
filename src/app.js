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
import practice1 from "./data/practice/unit-1.js";
import practice2 from "./data/practice/unit-2.js";
import practice3 from "./data/practice/unit-3.js";
import practice4 from "./data/practice/unit-4.js";
import { loadState, resetState, saveState } from "./services/storage.js";
import { calculateProgress } from "./services/progress.js";
import { getPracticeStats, OPEN_RATINGS, recordChoiceAttempt, recordOpenAttempt, saveOpenDraft } from "./services/practice.js";
import {
  buildExamBank,
  countExamAnswers,
  createExam,
  EXAM_QUESTION_TYPES,
  finishExam,
  getEligibleExamQuestions,
  getExamQuestionIdsToReview,
  recordExamOpenRating,
  saveExamAnswer,
  setExamQuestionIndex,
} from "./services/exam.js";
import { calculateStudyStatistics } from "./services/statistics.js";
import { CARD_RATINGS, ratingLabel } from "./services/ratings.js";
import {
  createFlashcardSession,
  isDueForReview,
  recordCardReview as updateCardReview,
  reviewDueLabel,
  toggleFavoriteCard,
} from "./services/flashcards.js";
import { highlightText, searchSections } from "./services/search.js";
import { formatTime } from "./services/timer.js";
import { createPomodoroEngine, PHASE, STATUS, phaseLabel } from "./services/pomodoroEngine.js";
import {
  allProfiles,
  configFromProfile,
  createSavedProfile,
  removeSavedProfile,
  resolveProfile,
} from "./services/pomodoroProfiles.js";
import { calculatePomodoroStats, recordPomodoroSession } from "./services/pomodoroStats.js";

const units = [unit1, unit2, unit3, unit4];
const practiceBySection = { ...practice1, ...practice2, ...practice3, ...practice4 };
const allSections = units.flatMap((unit) => unit.sections.map((section) => ({ unit, section })));
const examBank = buildExamBank(practiceBySection, units);
const examQuestionById = new Map(examBank.map((question) => [question.id, question]));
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
let sidebarCollapsed = false;
if (!units.some((unit) => unit.id === state.pomodoro.context.unitId)) {
  state.pomodoro.context.unitId = units[0].id;
}
const contextUnit = units.find((unit) => unit.id === state.pomodoro.context.unitId) || units[0];
if (!contextUnit.sections.some((section) => section.id === state.pomodoro.context.sectionId)) {
  state.pomodoro.context.sectionId = contextUnit.sections[0].id;
}
let activeView = "home";
let selectedExamResultId = null;
let selectedSection = state.lastSection || allSections[0].section.id;
let contentSearch = "";
let flashUnit = "all";
let flashFilter = "all";
let currentCardId = null;
let flashFlipped = false;
let flashRoundComplete = false;
let flashSession = null;
let practiceCardId = null;
let practiceCardFlipped = false;
let practiceRoundComplete = false;
const revealedOpen = new Set();
const choiceRetrying = new Set();
let musicMinimized = true;
let toastTimeout;
const pomodoro = createPomodoroEngine({
  config: state.pomodoro.config,
  snapshot: state.pomodoro.activeSnapshot,
});
let lastPomodoroPersistAt = Date.now();

const navItems = [
  ["home", "Inicio", "⌂"],
  ["content", "Apuntes", "▤"],
  ["flashcards", "Flashcards", "◇"],
  ["exam", "Simulacro", "✎"],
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
  document.body.classList.toggle("pomodoro-focus-mode", state.pomodoro.focusMode && activeView === "pomodoro");
  app.innerHTML = `
    <div class="app-shell ${state.pomodoro.focusMode && activeView === "pomodoro" ? "is-focus-mode" : ""} ${sidebarCollapsed ? "is-sidebar-collapsed" : ""}">
      <aside id="primary-sidebar" class="sidebar" aria-label="Navegación principal">
        <div>
          <div class="brand"><div class="brand-mark" aria-hidden="true">A</div><div><div class="brand-title">piliestudio :33</div><div class="brand-subtitle">Estudio personal</div></div></div>
          <div class="nav-label">Preparación del final</div>
          <nav><ul class="nav-list">${navItems.map(([id, label, icon]) => `
            <li><a class="nav-link" href="#${id}" data-view="${id}" ${activeView === id ? 'aria-current="page"' : ""}><span class="nav-icon" aria-hidden="true">${icon}</span>${label}</a></li>`).join("")}</ul></nav>
        </div>
        <div class="sidebar-bottom">Material organizado a partir de los resúmenes proporcionados.<br>Tu progreso queda guardado en este dispositivo.</div>
      </aside>
      <main class="main-area">
        <header class="topbar"><div class="topbar-leading"><button class="sidebar-toggle" type="button" data-sidebar-toggle aria-label="${sidebarCollapsed ? "Mostrar" : "Ocultar"} menú lateral" aria-controls="primary-sidebar" aria-expanded="${!sidebarCollapsed}" title="${sidebarCollapsed ? "Mostrar menú lateral" : "Ocultar menú lateral"}"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"></path></svg></button><p class="topbar-title">Preparación del examen final</p></div><div class="topbar-actions"><span class="topbar-caption">${getProgress().completed} de ${getProgress().total} apartados estudiados</span><button class="theme-toggle" type="button" data-theme-toggle aria-label="Modo oscuro" aria-pressed="${state.theme === "dark"}" title="${state.theme === "dark" ? "Cambiar a modo claro" : "Cambiar a modo oscuro"}">${themeIcon(state.theme)}</button></div></header>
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
  if (activeView === "exam") root.innerHTML = renderExam();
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
  const statistics = calculateStudyStatistics({
    units,
    cards: allCards,
    cardHistory: state.cardHistory,
    practice: state.practice,
    practiceBySection,
    examHistory: state.examHistory,
    pomodoro: state.pomodoro,
  });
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
    <section style="margin-top:26px" aria-labelledby="study-statistics-title">
      <div class="panel-heading" style="margin-bottom:12px"><div><p class="eyebrow">Actividad registrada</p><h2 id="study-statistics-title" class="panel-title">Tu estudio, en datos</h2></div><button class="text-button" data-view="exam">Iniciar simulacro →</button></div>
      <div class="grid grid-3">
        <div class="panel stat-panel"><span class="stat-label">Flashcards dominadas</span><strong class="stat-number">${statistics.cards.mastered}</strong><span class="stat-label">${statistics.cards.difficult} para reforzar · ${statistics.cards.reviewed} de ${statistics.cards.total} repasadas</span></div>
        <div class="panel stat-panel"><span class="stat-label">Simulacros completados</span><strong class="stat-number">${statistics.exams.completed}</strong><span class="stat-label">${statistics.exams.percentage === null ? "Sin resultados objetivos todavía" : `${statistics.exams.correct}/${statistics.exams.total} correctas en multiple choice · ${statistics.exams.percentage}% acumulado`}</span></div>
        <div class="panel stat-panel"><span class="stat-label">Concentración completada</span><strong class="stat-number">${statistics.focus.focusedMinutes}<span style="font:400 16px 'DM Sans',sans-serif;color:var(--text-secondary)"> min</span></strong><span class="stat-label">${statistics.focus.completedSessions} ciclos Pomodoro completados</span></div>
      </div>
      <section class="panel" style="margin-top:14px"><div class="panel-heading"><div><p class="eyebrow">Rendimiento</p><h3 class="panel-title">Resultados por unidad</h3></div></div>
        ${statistics.units.some((unit) => unit.exams.total || unit.exams.openRated || unit.practice.choicesAnswered || unit.practice.openRated) ? `<div class="unit-results">${statistics.units.map((unit) => `<div class="unit-result"><div><strong>${escapeHTML(unit.unitNumber)}</strong><span>${escapeHTML(unit.unitTitle)}</span></div><p>${unit.exams.total ? `${unit.exams.correct}/${unit.exams.total} correctas en simulacros (${unit.exams.percentage}%)` : "Sin respuestas de simulacros"}<br>${unit.exams.openTotal ? `${unit.exams.openRated}/${unit.exams.openTotal} desarrollos de simulacros autoevaluados` : "Sin desarrollos de simulacros autoevaluados"}<br>${unit.practice.choicesAnswered ? `${unit.practice.choicesCorrect}/${unit.practice.choicesAnswered} multiple choice de práctica correctas` : "Sin multiple choice de práctica respondidas"} · ${unit.practice.openRated}/${unit.practice.openTotal} preguntas abiertas de práctica autoevaluadas</p></div>`).join("")}</div>` : `<p class="muted" style="margin:12px 0 0;font-size:12px">Los resultados por unidad aparecerán cuando registres respuestas de práctica o completes un simulacro.</p>`}
      </section>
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

function renderExamConfiguration() {
  const unitIds = units.map((unit) => unit.id);
  const types = [...EXAM_QUESTION_TYPES];
  const availableCount = getEligibleExamQuestions(examBank, unitIds, types).length;
  const questionCount = Math.min(10, availableCount);
  return `<div class="content-wrap">
    <p class="eyebrow">Evaluación personal</p><h1 class="page-heading">Simulacro de examen</h1>
    <p class="page-intro">Elegí unidades, cantidad y tipos de pregunta. Las respuestas y explicaciones se muestran al finalizar; las preguntas abiertas se comparan y autoevalúan, sin corrección automática.</p>
    <form id="exam-config" class="panel exam-config" style="margin-top:24px">
      <fieldset class="exam-fieldset"><legend>Unidades</legend><div class="exam-check-grid">${units.map((unit) => `<label class="exam-check"><input type="checkbox" name="unitIds" value="${unit.id}" checked><span><strong>${escapeHTML(unit.number)}</strong>${escapeHTML(unit.title)}</span></label>`).join("")}</div></fieldset>
      <fieldset class="exam-fieldset"><legend>Tipos de pregunta</legend><div class="exam-check-grid exam-type-grid">
        <label class="exam-check"><input type="checkbox" name="types" value="multipleChoice" checked><span><strong>Multiple choice</strong>Corrección objetiva con explicación.</span></label>
        <label class="exam-check"><input type="checkbox" name="types" value="open" checked><span><strong>Desarrollo</strong>Compará tu respuesta con la referencia.</span></label>
      </div></fieldset>
      <label class="field exam-count-field">Cantidad de preguntas<input class="input" type="number" name="questionCount" min="1" max="${availableCount}" value="${questionCount}" required></label>
      <div class="exam-config-footer"><span class="muted" data-exam-availability>${availableCount} preguntas verificadas disponibles con esta selección.</span><button class="button" type="submit" ${availableCount ? "" : "disabled"}>Comenzar simulacro</button></div>
    </form>
    ${renderExamHistory()}
  </div>`;
}

function renderExamHistory() {
  const history = state.examHistory.slice().sort((left, right) => Date.parse(right.completedAt) - Date.parse(left.completedAt));
  if (!history.length) return `<section class="panel" style="margin-top:20px"><h2 class="panel-title">Intentos anteriores</h2><p class="muted" style="margin:8px 0 0;font-size:12px">Todavía no completaste simulacros. Tu primer resultado aparecerá acá.</p></section>`;
  return `<section class="panel" style="margin-top:20px"><h2 class="panel-title">Intentos anteriores</h2><div class="exam-history">${history.slice(0, 8).map((exam) => `<article class="exam-history-item"><div><strong>${exam.score.total ? `${exam.score.correct}/${exam.score.total} multiple choice · ${exam.score.percentage}%` : "Sin preguntas multiple choice"}</strong><span>${new Date(exam.completedAt).toLocaleString("es-AR")} · ${exam.questionIds.length} preguntas</span></div><button class="button secondary" type="button" data-exam-result="${escapeHTML(exam.id)}">Ver resultado</button></article>`).join("")}</div></section>`;
}

function renderActiveExam(exam) {
  const questions = exam.questionIds.map((id) => examQuestionById.get(id)).filter(Boolean);
  const question = examQuestionById.get(exam.questionIds[exam.currentIndex]);
  if (questions.length !== exam.questionIds.length || !question) {
    return `<div class="content-wrap"><p class="eyebrow">Simulacro en curso</p><h1 class="page-heading">No se puede cargar este intento</h1><p class="page-intro">Algunas preguntas guardadas ya no están disponibles en los apuntes actuales. El intento sigue guardado; podés descartarlo para iniciar uno nuevo.</p><button class="button danger" type="button" data-exam-abandon>Descartar intento</button></div>`;
  }
  const answer = exam.answers?.[question.id];
  const index = exam.currentIndex;
  const answered = countExamAnswers(exam, examBank);
  const prompt = question.type === "multipleChoice"
    ? `<div class="exam-options" role="group" aria-label="Opciones de respuesta">${question.options.map((option, optionIndex) => `<button class="exam-option ${answer?.selectedIndex === optionIndex ? "is-selected" : ""}" type="button" data-exam-choice="${question.id}" data-option="${optionIndex}" aria-pressed="${answer?.selectedIndex === optionIndex}">${escapeHTML(option)}</button>`).join("")}</div>`
    : `<label class="field exam-answer-field"><span>Tu respuesta</span><textarea class="practice-textarea" data-exam-open-answer="${question.id}" rows="6" placeholder="Escribí tu respuesta con tus palabras…">${escapeHTML(answer?.text || "")}</textarea></label>`;
  return `<div class="content-wrap">
    <p class="eyebrow">Simulacro en curso · ${answered} de ${exam.questionIds.length} respondidas</p><h1 class="page-heading">Pregunta ${index + 1} de ${exam.questionIds.length}</h1>
    <div class="progress-track exam-progress" role="progressbar" aria-label="Avance del simulacro" aria-valuenow="${index + 1}" aria-valuemin="1" aria-valuemax="${exam.questionIds.length}"><div class="progress-value" style="width:${((index + 1) / exam.questionIds.length) * 100}%"></div></div>
    <article class="panel exam-question-panel"><div class="exam-question-meta"><span>${escapeHTML(question.unitNumber)} · ${escapeHTML(question.sectionNumber)} · ${escapeHTML(question.sectionTitle)}</span><span>${question.type === "multipleChoice" ? "Multiple choice" : "Desarrollo"}</span></div><h2>${escapeHTML(question.prompt)}</h2>${prompt}</article>
    <div class="exam-navigation"><button class="button secondary" type="button" data-exam-step="-1" ${index === 0 ? "disabled" : ""}>← Anterior</button><span class="muted">${index + 1} / ${exam.questionIds.length}</span>${index < exam.questionIds.length - 1 ? `<button class="button secondary" type="button" data-exam-step="1">Siguiente →</button>` : `<button class="button" type="button" data-exam-finish>Finalizar simulacro</button>`}<button class="text-button" type="button" data-exam-abandon>Abandonar simulacro</button></div>
  </div>`;
}

function renderExamResult(exam) {
  const questions = exam.questionIds.map((id) => examQuestionById.get(id)).filter(Boolean);
  const recommendations = getExamQuestionIdsToReview(exam, examBank)
    .map((id) => examQuestionById.get(id))
    .filter(Boolean);
  return `<div class="content-wrap">
    <p class="eyebrow">Resultado guardado · ${new Date(exam.completedAt).toLocaleString("es-AR")}</p><h1 class="page-heading">Simulacro finalizado</h1>
    <section class="grid grid-3 exam-result-summary" aria-label="Resumen del simulacro">
      <div class="panel stat-panel"><span class="stat-label">Multiple choice</span><strong class="stat-number">${exam.score.total ? `${exam.score.correct}/${exam.score.total}` : "—"}</strong><span class="stat-label">${exam.score.percentage === null ? "No hubo preguntas objetivas" : `${exam.score.percentage}% · las no respondidas cuentan como incorrectas`}</span></div>
      <div class="panel stat-panel"><span class="stat-label">Desarrollo</span><strong class="stat-number">${exam.open.answered}/${exam.open.total}</strong><span class="stat-label">Respuestas escritas; autoevaluación personal, sin corrección automática</span></div>
      <div class="panel stat-panel"><span class="stat-label">Duración</span><strong class="stat-number">${Math.floor(exam.elapsedMs / 60_000)}<span style="font:400 16px 'DM Sans',sans-serif;color:var(--text-secondary)"> min</span></strong><span class="stat-label">Tiempo transcurrido en este intento</span></div>
    </section>
    <section class="panel" style="margin-top:18px"><h2 class="panel-title">Resultado por unidad</h2><div class="unit-results">${units.filter((unit) => exam.byUnit[unit.id]).map((unit) => { const result = exam.byUnit[unit.id]; return `<div class="unit-result"><div><strong>${escapeHTML(unit.number)}</strong><span>${escapeHTML(unit.title)}</span></div><p>${result.total ? `${result.correct}/${result.total} multiple choice correctas (${Math.round(result.correct / result.total * 100)}%)` : "Sin preguntas multiple choice"}<br>${result.openAnswered}/${result.openTotal} respuestas de desarrollo escritas</p></div>`; }).join("")}</div></section>
    ${recommendations.length ? `<section class="panel" style="margin-top:18px"><h2 class="panel-title">Contenidos para repasar</h2><p class="panel-subtitle">Incluye respuestas objetivas incorrectas o sin contestar y desarrollos que todavía no se autoevaluaron como conocidos.</p><div class="exam-review-list">${recommendations.map((question) => `<div class="exam-review-item"><span>${escapeHTML(question.unitNumber)} · ${escapeHTML(question.sectionNumber)} · ${escapeHTML(question.sectionTitle)}</span><button class="text-button" type="button" data-open-section="${question.sectionId}">Ir a los apuntes →</button></div>`).join("")}</section>` : `<p class="article-note" style="margin-top:18px">${exam.open.total ? "No quedaron respuestas objetivas incorrectas y todos los desarrollos fueron autoevaluados como conocidos." : "No quedaron respuestas objetivas incorrectas ni desarrollos pendientes de autoevaluación."}</p>`}
    <section class="exam-answer-list" aria-label="Respuestas y explicaciones"><h2 class="panel-title">Respuestas y explicaciones</h2>${questions.map((question) => {
      const answer = exam.answers?.[question.id];
      if (question.type === "multipleChoice") {
        const selected = Number.isInteger(answer?.selectedIndex) ? question.options[answer.selectedIndex] : null;
        const correct = answer?.selectedIndex === question.correctIndex;
        return `<article class="panel exam-answer-card"><div class="exam-question-meta"><span>${escapeHTML(question.unitNumber)} · ${escapeHTML(question.sectionNumber)}</span><span>${correct ? "Correcta" : "Para repasar"}</span></div><h3>${escapeHTML(question.prompt)}</h3><p><strong>Tu respuesta:</strong> ${selected ? escapeHTML(selected) : "Sin responder"}</p><p><strong>Respuesta correcta:</strong> ${escapeHTML(question.options[question.correctIndex])}</p><div class="practice-feedback ${correct ? "is-correct" : "is-wrong"}"><strong>Explicación</strong><p>${escapeHTML(question.explanation)}</p></div></article>`;
      }
      const rating = answer?.selfRating;
      return `<article class="panel exam-answer-card"><div class="exam-question-meta"><span>${escapeHTML(question.unitNumber)} · ${escapeHTML(question.sectionNumber)}</span><span>Desarrollo · ${rating ? OPEN_RATINGS[rating] : "Sin autoevaluar"}</span></div><h3>${escapeHTML(question.prompt)}</h3><div class="exam-written-answer"><strong>Tu respuesta</strong><p>${answer?.text?.trim() ? escapeHTML(answer.text) : "Sin respuesta escrita."}</p></div><div class="practice-reference"><span class="practice-tag">Respuesta de referencia</span><p>${escapeHTML(question.reference)}</p><div class="practice-self-check"><span>Después de comparar, ¿cómo evaluarías tu respuesta?</span><div class="practice-rating">${Object.entries(OPEN_RATINGS).map(([value, label]) => `<button class="button ${rating === value ? "" : "secondary"}" type="button" data-exam-open-rating="${question.id}" data-rating="${value}" aria-pressed="${rating === value}">${label}</button>`).join("")}</div></div></div></article>`;
    }).join("")}</section>
    <div class="button-row" style="margin-top:18px"><button class="button secondary" type="button" data-exam-back>Volver a simulacros</button><button class="button" type="button" data-new-exam>Nuevo simulacro</button></div>
  </div>`;
}

function renderExam() {
  if (state.activeExam) return renderActiveExam(state.activeExam);
  if (selectedExamResultId) {
    const result = state.examHistory.find((exam) => exam.id === selectedExamResultId);
    if (result) return renderExamResult(result);
    selectedExamResultId = null;
  }
  return renderExamConfiguration();
}

function updateExamQuestionLimit(form) {
  const formData = new FormData(form);
  const available = getEligibleExamQuestions(examBank, formData.getAll("unitIds"), formData.getAll("types")).length;
  const countInput = form.querySelector('[name="questionCount"]');
  const submitButton = form.querySelector('[type="submit"]');
  const availability = form.querySelector("[data-exam-availability]");
  countInput.max = String(available);
  if (available && Number(countInput.value) > available) countInput.value = String(available);
  if (!available) countInput.value = "1";
  submitButton.disabled = available === 0;
  availability.textContent = `${available} preguntas verificadas disponibles con esta selección.`;
}

function completeActiveExam() {
  if (!state.activeExam) return;
  const answered = countExamAnswers(state.activeExam, examBank);
  const unanswered = state.activeExam.questionIds.length - answered;
  if (unanswered && !window.confirm(`Quedan ${unanswered} preguntas sin responder. Se contarán como incorrectas o pendientes de autoevaluar. ¿Finalizar igualmente?`)) return;
  const result = finishExam(state.activeExam, examBank);
  state.examHistory = [result, ...state.examHistory];
  state.activeExam = null;
  selectedExamResultId = result.id;
  persist();
  renderPage();
}

function renderFavoriteToggle(cardId) {
  const favorite = state.favoriteCards.includes(cardId);
  const label = favorite ? "Quitar de favoritas" : "Agregar a favoritas";
  return `<button class="favorite-toggle" type="button" data-toggle-favorite="${escapeHTML(cardId)}" aria-label="${label}" aria-pressed="${favorite}" title="${label}">${favorite ? "★" : "☆"}</button>`;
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

function renderSectionPractice(section) {
  const practice = practiceBySection[section.id] || { open: [], multipleChoice: [] };
  const cards = allCards.filter((card) => card.sectionId === section.id);
  const stats = getPracticeStats(state.practice, practice);
  const reviewedCards = cards.filter((card) => state.cardHistory[card.id]).length;
  const done = stats.done + reviewedCards;
  const total = stats.total + cards.length;

  if (!cards.some((card) => card.id === practiceCardId)) practiceCardId = cards[0]?.id || null;
  const cardIndex = cards.findIndex((card) => card.id === practiceCardId);
  const card = cards[cardIndex];
  const history = card ? state.cardHistory[card.id] : null;
  const roundDone = practiceRoundComplete && cards.length > 0 && cards.every((item) => state.cardHistory[item.id]);
  const ratingSummary = Object.entries(CARD_RATINGS)
    .map(([value, label]) => {
      const count = cards.filter((item) => state.cardHistory[item.id]?.rating === value).length;
      return count ? `${count} ${label.toLowerCase()}` : "";
    })
    .filter(Boolean)
    .join(" · ");

  return `<section class="section-practice" aria-labelledby="practice-${section.id}">
    <div class="practice-header">
      <div><p class="eyebrow">Práctica del apartado</p><h3 id="practice-${section.id}" class="practice-title">Poné a prueba lo leído</h3><p class="practice-subtitle">Actividades vinculadas a ${section.number} · ${done} de ${total} con resultado registrado en este dispositivo.</p></div>
      <span class="status-pill">${done}/${total}</span>
    </div>
    <div class="practice-block">
      <div class="practice-block-head"><div><h4>Flashcards</h4><p>Se reutilizan las tarjetas del mazo general, sin duplicarlas.</p></div><span class="practice-count">${reviewedCards}/${cards.length} repasadas</span></div>
      ${roundDone ? `<div class="practice-card practice-complete">
        <div class="practice-card-meta"><span class="practice-tag">Repaso completado</span><span>${reviewedCards}/${cards.length} con resultado</span></div>
        <p class="practice-question">Terminaste las ${cards.length} flashcard${cards.length === 1 ? "" : "s"} de este apartado.</p>
        <p class="muted" style="margin:0;font-size:12px">${ratingSummary ? `Tus resultados: ${ratingSummary}. ` : ""}Quedaron guardados para la próxima vez.</p>
        <div class="practice-card-actions"><button class="button secondary" type="button" data-practice-restart>Repasar de nuevo</button></div>
      </div>` : card ? `<div class="practice-card">
        <div class="practice-card-meta"><span class="practice-tag">Tarjeta ${cardIndex + 1} de ${cards.length}</span><span>${history ? `${history.reviews} repaso${history.reviews === 1 ? "" : "s"} · ${ratingLabel(history.rating)} · ${reviewDueLabel(history)}` : "Sin repasar"}</span>${renderFavoriteToggle(card.id)}</div>
        <p class="practice-question">${escapeHTML(card.question)}</p>
        ${practiceCardFlipped ? `<div class="practice-answer"><span class="practice-tag">Respuesta</span><p>${escapeHTML(card.answer)}</p></div>
          <div class="practice-rating">${Object.entries(CARD_RATINGS).map(([value, label]) => `<button class="button ${value === "bad" ? "danger" : value === "partial" ? "secondary" : "subtle"}" type="button" data-practice-rate="${card.id}" data-rating="${value}">${label}</button>`).join("")}</div>`
          : `<div class="practice-card-actions"><button class="button secondary" type="button" data-practice-flip>Mostrar respuesta</button></div>`}
        <div class="practice-nav"><button class="button secondary" type="button" data-practice-step="-1" ${cardIndex <= 0 ? "disabled" : ""}>← Anterior</button><span class="muted">${cardIndex + 1} / ${cards.length}</span><button class="button secondary" type="button" data-practice-step="1" ${cardIndex >= cards.length - 1 ? "disabled" : ""}>Siguiente →</button></div>
      </div>` : `<div class="practice-empty">No hay flashcards verificadas para este apartado.</div>`}
    </div>
    <div class="practice-block">
      <div class="practice-block-head"><div><h4>Preguntas abiertas</h4><p>Escribí tu respuesta, comparala con la referencia y autoevaluá. No hay corrección automática.</p></div><span class="practice-count">${stats.open.done}/${stats.open.total} autoevaluadas</span></div>
      ${practice.open.length ? practice.open.map((question, index) => {
        const attempt = state.practice.open[question.id];
        const savedDraft = attempt?.draft || "";
        const rated = attempt?.rating ? attempt : null;
        const revealed = revealedOpen.has(question.id) || Boolean(rated);
        return `<article class="practice-card">
          <div class="practice-card-meta"><span class="practice-tag">Abierta ${index + 1}</span><span>${rated ? `${OPEN_RATINGS[rated.rating]} · ${rated.reviews} autoevaluación${rated.reviews === 1 ? "" : "es"}` : "Sin autoevaluar"}</span></div>
          <p class="practice-question">${escapeHTML(question.question)}</p>
          <label class="practice-draft"><span class="sr-only">Tu respuesta</span><textarea class="practice-textarea" data-open-draft="${question.id}" rows="3" placeholder="Escribí tu respuesta con tus palabras…">${escapeHTML(savedDraft)}</textarea></label>
          <div class="practice-card-actions"><button class="button secondary" type="button" data-reveal-open="${question.id}" aria-expanded="${revealed}" aria-controls="reference-${question.id}">${revealed ? "Ocultar referencia" : "Ver referencia"}</button></div>
          ${revealed ? `<div class="practice-reference" id="reference-${question.id}"><span class="practice-tag">Respuesta de referencia</span><p>${escapeHTML(question.reference)}</p><div class="practice-self-check"><span>¿Qué tan cerca estuvo tu respuesta?</span><div class="practice-rating">${Object.entries(OPEN_RATINGS).map(([value, label]) => `<button class="button ${rated?.rating === value ? "" : "secondary"}" type="button" data-open-rate="${question.id}" data-rating="${value}" aria-pressed="${rated?.rating === value}">${label}</button>`).join("")}</div></div></div>` : ""}
        </article>`;
      }).join("") : `<div class="practice-empty">No hay preguntas abiertas verificadas para este apartado en los resúmenes. No se inventan preguntas.</div>`}
    </div>
    <div class="practice-block">
      <div class="practice-block-head"><div><h4>Multiple choice</h4><p>Elegí una opción y leé la explicación de la respuesta.</p></div><span class="practice-count">${stats.multipleChoice.done}/${stats.multipleChoice.total} respondidas</span></div>
      ${practice.multipleChoice.length ? practice.multipleChoice.map((question, index) => {
        const retrying = choiceRetrying.has(question.id);
        const attempt = retrying ? null : state.practice.multipleChoice[question.id];
        return `<article class="practice-card">
          <div class="practice-card-meta"><span class="practice-tag">Multiple choice ${index + 1}</span><span>${attempt ? (attempt.correct ? "Correcta" : "Incorrecta") : (retrying ? "Reintentando" : "Sin responder")}</span></div>
          <p class="practice-question">${escapeHTML(question.question)}</p>
          <div class="practice-options" role="group" aria-label="Opciones de respuesta">${question.options.map((option, optionIndex) => {
            const isSelected = attempt?.selectedIndex === optionIndex;
            const isCorrect = optionIndex === question.correctIndex;
            const stateClass = attempt ? (isCorrect ? " is-correct" : (isSelected ? " is-wrong" : "")) : "";
            const marks = [attempt && isCorrect ? "Respuesta correcta" : "", attempt && isSelected ? "Tu elección" : ""].filter(Boolean);
            return `<button class="practice-option${stateClass}" type="button" data-choice="${question.id}" data-option="${optionIndex}" ${attempt ? "disabled" : ""}><span>${escapeHTML(option)}</span>${marks.length ? `<span class="practice-option-mark">${marks.join(" · ")}</span>` : ""}</button>`;
          }).join("")}</div>
          ${attempt ? `<div class="practice-feedback ${attempt.correct ? "is-correct" : "is-wrong"}" role="status"><strong>${attempt.correct ? "Correcto." : "Incorrecto."}</strong><p>${escapeHTML(question.explanation)}</p><button class="text-button" type="button" data-retry-choice="${question.id}">Intentar de nuevo</button></div>` : ""}
        </article>`;
      }).join("") : `<div class="practice-empty">No hay preguntas multiple choice verificadas para este apartado en los resúmenes. No se inventan preguntas.</div>`}
    </div>
  </section>`;
}

function renderContent() {
  const { unit, section } = findSection(selectedSection);
  const sectionIndex = allSections.findIndex((entry) => entry.section.id === section.id);
  const previous = allSections[sectionIndex - 1]?.section;
  const next = allSections[sectionIndex + 1]?.section;
  const done = state.completedSections.includes(section.id);
  const results = contentSearch ? searchSections(units, contentSearch) : [];
  return `<div class="content-wrap content-wrap-reading">
    <p class="eyebrow reading-eyebrow">Biblioteca de apuntes</p><h1 class="page-heading reading-heading">Leer y comprender</h1>
    <p class="page-intro reading-intro">Contenido organizado respetando títulos y numeración de los documentos fuente. El índice muestra explícitamente los apartados ausentes.</p>
    <div class="content-tools reading-tools">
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
        ${renderSectionPractice(section)}
        <footer class="article-footer"><span class="muted" style="font-size:11px">${done ? "Apartado marcado como estudiado" : "Marcá el apartado cuando termines de estudiarlo."}</span><div class="button-row">
          ${previous ? `<button class="button secondary" data-open-section="${previous.id}">← Anterior</button>` : ""}
          <button class="button ${done ? "secondary" : ""}" data-toggle-section="${section.id}" aria-pressed="${done}">${done ? "✓ Estudiado" : "Marcar estudiado"}</button>
          ${next ? `<button class="button secondary" data-open-section="${next.id}">Siguiente →</button>` : ""}
        </div></footer>
      </article>
    </div>
  </div>`;
}

function getEligibleDeck() {
  const favorites = new Set(state.favoriteCards);
  return allCards.filter((card) => {
    const history = state.cardHistory[card.id];
    if (flashUnit !== "all" && card.unitId !== flashUnit) return false;
    if (flashFilter === "pending" && history) return false;
    if (flashFilter === "difficult" && !["bad", "partial"].includes(history?.rating)) return false;
    if (flashFilter === "favorites" && !favorites.has(card.id)) return false;
    if (flashFilter === "due" && !isDueForReview(history)) return false;
    return true;
  });
}

function getDeck() {
  if (!flashSession) flashSession = createFlashcardSession(getEligibleDeck());
  return flashSession.getCards();
}

function renderFlashcards() {
  const deck = getDeck();
  if (!deck.some((card) => card.id === currentCardId)) currentCardId = deck[0]?.id || null;
  const index = deck.findIndex((card) => card.id === currentCardId);
  const card = deck[index];
  const history = card ? state.cardHistory[card.id] : null;
  const roundDone = flashRoundComplete && deck.length > 0;
  return `<div class="content-wrap">
    <p class="eyebrow">Repaso activo</p><h1 class="page-heading">Flashcards</h1><p class="page-intro">Intentá responder antes de revelar. Calificá el recuerdo para identificar qué conviene volver a estudiar.</p>
    <div class="content-tools" style="margin-top:23px">
      <label class="field">Unidad<select class="select" id="flash-unit"><option value="all" ${flashUnit === "all" ? "selected" : ""}>Todas las unidades</option>${units.map((unit) => `<option value="${unit.id}" ${flashUnit === unit.id ? "selected" : ""}>${escapeHTML(unit.number)}</option>`).join("")}</select></label>
      <label class="field">Repaso<select class="select" id="flash-filter"><option value="all" ${flashFilter === "all" ? "selected" : ""}>Repaso general</option><option value="pending" ${flashFilter === "pending" ? "selected" : ""}>Pendientes (sin responder)</option><option value="difficult" ${flashFilter === "difficult" ? "selected" : ""}>Problemáticas</option><option value="favorites" ${flashFilter === "favorites" ? "selected" : ""}>Favoritas</option><option value="due" ${flashFilter === "due" ? "selected" : ""}>Para repasar</option></select></label>
      <button class="button secondary" data-shuffle>Mezclar tarjetas</button>
    </div>
    ${roundDone ? `<div class="empty-state"><strong>Terminaste este repaso.</strong> Recorriste las ${deck.length} tarjetas de este filtro y tus autoevaluaciones quedaron guardadas.<div class="button-row" style="justify-content:center;margin-top:14px"><button class="button secondary" type="button" data-restart-flash>Volver a empezar</button></div></div>` : card ? `<div class="panel-heading flashcard-session-meta" style="margin:0 0 10px"><span class="muted" style="font-size:12px">${index + 1} / ${deck.length} tarjetas en este filtro</span><div class="flashcard-meta-actions"><span class="muted" style="font-size:11px">${history ? `${history.reviews} repasos · ${ratingLabel(history.rating)} · ${reviewDueLabel(history)}` : "Aún no respondida"}</span>${renderFavoriteToggle(card.id)}</div></div>
      <div class="progress-track" style="margin-bottom:14px"><div class="progress-value" style="width:${((index + 1) / deck.length) * 100}%"></div></div>
      <div class="flashcard-shell"><div class="flashcard ${flashFlipped ? "is-flipped" : ""}" id="flashcard" tabindex="0" role="button" aria-label="${flashFlipped ? "Tarjeta revelada. Activá para volver al frente." : "Tarjeta. Activá para revelar la respuesta."}" aria-pressed="${flashFlipped}">
        <div class="flashcard-face"><span class="flashcard-label">Pregunta · ${escapeHTML(units.find((unit) => unit.id === card.unitId).number)} · ${escapeHTML(findSection(card.sectionId).section.number)}</span><div class="flashcard-question">${escapeHTML(card.question)}</div><div class="flashcard-footer"><span>${escapeHTML(findSection(card.sectionId).section.title)}</span><span>Activá la tarjeta para revelar</span></div></div>
        <div class="flashcard-face flashcard-back"><span class="flashcard-label">Respuesta</span><div class="flashcard-answer">${escapeHTML(card.answer)}</div><div class="flashcard-footer"><span>${escapeHTML(findSection(card.sectionId).section.title)}</span><span>Calificá cómo te fue</span></div></div>
      </div></div>
      <div class="rating-row" ${flashFlipped ? "" : 'hidden'}>
        <button class="button danger" data-rate="bad">Mal</button><button class="button secondary" data-rate="partial">Más o menos</button><button class="button subtle" data-rate="good">Bien</button>
      </div>
      <div class="button-row" style="justify-content:center;margin-top:16px"><button class="button secondary" data-card-step="-1" ${index <= 0 ? "disabled" : ""}>← Anterior</button><button class="button secondary" data-flip>${flashFlipped ? "Ver pregunta" : "Mostrar respuesta"}</button><button class="button secondary" data-card-step="1" ${index >= deck.length - 1 ? "disabled" : ""}>Siguiente →</button></div>
      <p class="muted" style="margin-top:15px;text-align:center;font-size:11px">Teclas: espacio para voltear · ← / → para navegar</p>
    ` : `<div class="empty-state">${flashFilter === "pending" ? "¡No quedan tarjetas pendientes en este filtro!" : flashFilter === "difficult" ? "Todavía no hay tarjetas calificadas como mal o más o menos." : "No hay tarjetas para este filtro."} Podés cambiar la unidad o el tipo de repaso.</div>`}
    <section class="panel" style="margin-top:24px"><p class="eyebrow">Recuerdo por unidad</p><div class="grid grid-2">${units.map((unit) => { const count = allCards.filter((item) => item.unitId === unit.id && state.cardHistory[item.id]).length; const total = allCards.filter((item) => item.unitId === unit.id).length; return `<div><div class="unit-card-top"><span class="unit-number">${escapeHTML(unit.number)}</span><span class="muted" style="font-size:11px">${count} / ${total} repasadas</span></div><div class="progress-track" style="margin-top:8px"><div class="progress-value" style="width:${count / total * 100}%"></div></div></div>`; }).join("")}</div></section>
  </div>`;
}

function renderPomodoro() {
  const snapshot = pomodoro.snapshot();
  const stats = calculatePomodoroStats(state.pomodoro.history, {
    dailyGoalMinutes: state.pomodoro.dailyGoalMinutes,
    unitNames: Object.fromEntries(units.map((unit) => [unit.id, `${unit.number} · ${unit.title}`])),
  });
  const context = state.pomodoro.context;
  const activeFocusSession = snapshot.phase === PHASE.FOCUS && Boolean(snapshot.sessionId);
  const selectedContext = activeFocusSession ? state.pomodoro.activeContext || context : context;
  const selectedUnit = units.find((unit) => unit.id === selectedContext.unitId) || units[0];
  const sessions = state.pomodoro.history.slice(-8).reverse();
  const phaseProgress = Math.round(snapshot.progress * 100);
  const weekScale = Math.max(1, state.pomodoro.dailyGoalMinutes, ...stats.lastSevenDays.daily.map((day) => day.minutes));
  return `<div class="content-wrap">
    <p class="eyebrow">Ritmo de estudio</p><h1 class="page-heading">Pomodoro</h1><p class="page-intro">Concentrate en una tarea y descansá entre ciclos. El tiempo se calcula con marcas de tiempo y se recupera al volver a abrir la página.</p>
    <section class="panel timer-panel" style="margin-top:24px">
      <div class="timer-content">
        <div class="timer-phase">${phaseLabel(snapshot.phase)} · ciclo ${snapshot.cycleFocusCompleted + (snapshot.phase === PHASE.FOCUS ? 1 : 0)} de ${snapshot.sessionsBeforeLongBreak}</div>
        <div class="timer-ring" style="--timer-progress:${phaseProgress}%" role="timer" aria-label="${phaseLabel(snapshot.phase)}: ${formatTime(snapshot.remainingMs)}"><span id="timer-display" class="timer-digits" aria-live="off">${formatTime(snapshot.remainingMs)}</span></div>
        <p id="timer-status" class="muted timer-status">${snapshot.status === STATUS.RUNNING ? "Sesión en curso" : snapshot.runComplete ? "Bloque completado" : `${snapshot.runFocusCount} sesiones de enfoque completadas en este bloque`}</p>
        <div class="button-row timer-actions">
          <button id="timer-toggle" class="button">${snapshot.status === STATUS.RUNNING ? "Pausar" : snapshot.status === STATUS.PAUSED ? "Reanudar" : "Iniciar"}</button>
          ${snapshot.phase === PHASE.FOCUS && snapshot.status !== STATUS.IDLE ? '<button id="timer-finish" class="button secondary">Terminar enfoque</button>' : ""}
          ${snapshot.phase !== PHASE.FOCUS ? '<button id="timer-skip" class="button secondary">Saltar descanso</button>' : ""}
          <button id="timer-reset" class="button secondary">Reiniciar bloque</button>
          <button id="focus-mode-toggle" class="button subtle" aria-pressed="${state.pomodoro.focusMode}">${state.pomodoro.focusMode ? "Salir de concentración" : "Modo concentración"}</button>
        </div>
        <p class="muted timer-shortcuts">Atajos: espacio iniciar/pausar · R reiniciar · S saltar fase</p>
      </div>
    </section>
    <section class="grid grid-3 pomodoro-metrics" aria-label="Estadísticas Pomodoro">
      <div class="panel stat-panel"><span class="stat-label">Objetivo de hoy</span><strong class="stat-number">${stats.today.minutes}<span class="stat-label"> / ${stats.today.goalMinutes} min</span></strong><div class="progress-track" role="progressbar" aria-label="Objetivo diario de concentración" aria-valuenow="${stats.today.goalProgress}" aria-valuemin="0" aria-valuemax="100"><div class="progress-value" style="width:${stats.today.goalProgress}%"></div></div></div>
      <div class="panel stat-panel"><span class="stat-label">Últimos 7 días</span><strong class="stat-number">${stats.lastSevenDays.minutes}<span class="stat-label"> min</span></strong><span class="stat-label">${stats.lastSevenDays.sessions} sesiones registradas</span></div>
      <div class="panel stat-panel"><span class="stat-label">Racha de estudio</span><strong class="stat-number">${stats.streakDays}<span class="stat-label"> días</span></strong><span class="stat-label">${stats.total.sessions} enfoques completados · ${stats.total.interrupted} interrumpidos</span></div>
    </section>
    <section class="panel pomodoro-week" style="margin-top:16px"><div class="panel-heading"><div><p class="eyebrow">Últimos 7 días</p><h2 class="panel-title">Ritmo de concentración</h2></div></div>
      <div class="week-bars" role="img" aria-label="${stats.lastSevenDays.minutes} minutos de enfoque en los últimos siete días">${stats.lastSevenDays.daily.map((day) => `<div class="week-bar-column" aria-label="${escapeHTML(day.label)}: ${day.minutes} min"><div class="week-bar-rail"><div class="week-bar-fill" style="height:${Math.max(day.minutes ? 5 : 0, Math.round(day.minutes / weekScale * 100))}%"></div></div><span>${escapeHTML(day.label)}</span></div>`).join("")}</div>
    </section>
    <section class="panel pomodoro-context" style="margin-top:18px">
      <div class="panel-heading"><div><p class="eyebrow">${activeFocusSession ? "Contexto de esta sesión" : "Contexto de la próxima sesión"}</p><h2 class="panel-title">${escapeHTML(selectedContext.activity || "Lectura")}${selectedContext.task ? ` · ${escapeHTML(selectedContext.task)}` : ""}</h2></div><button class="text-button" data-view="settings">Configurar ciclos →</button></div>
      <div class="field-row">
        <label class="field">Unidad<select class="select" id="pomodoro-unit" ${activeFocusSession ? "disabled" : ""}>${units.map((unit) => `<option value="${unit.id}" ${selectedUnit.id === unit.id ? "selected" : ""}>${escapeHTML(unit.number)} · ${escapeHTML(unit.title)}</option>`).join("")}</select></label>
        <label class="field">Apartado<select class="select" id="pomodoro-section" ${activeFocusSession ? "disabled" : ""}>${selectedUnit.sections.map((section) => `<option value="${section.id}" ${selectedContext.sectionId === section.id ? "selected" : ""}>${escapeHTML(section.number)} · ${escapeHTML(section.title)}</option>`).join("")}</select></label>
        <label class="field">Actividad<select class="select" id="pomodoro-activity" ${activeFocusSession ? "disabled" : ""}>${["Lectura", "Flashcards", "Práctica", "Simulacro", "Otra"].map((item) => `<option ${selectedContext.activity === item ? "selected" : ""}>${item}</option>`).join("")}</select></label>
        <label class="field timer-task-field">Tarea<input class="input" id="pomodoro-task" maxlength="120" value="${escapeHTML(selectedContext.task || "")}" placeholder="Ej. repasar teorías clásicas" ${activeFocusSession ? "disabled" : ""}></label>
      </div>
    </section>
    <section class="panel" style="margin-top:18px"><div class="panel-heading"><div><p class="eyebrow">Por unidad</p><h2 class="panel-title">Tiempo de concentración</h2></div></div>
      ${stats.byUnit.length ? `<div class="unit-results">${stats.byUnit.map((item) => `<div class="unit-result"><div><strong>${escapeHTML(item.unitName)}</strong></div><p>${item.minutes} min</p></div>`).join("")}</div>` : '<p class="muted" style="margin:12px 0 0;font-size:12px">Las sesiones asociadas a una unidad aparecerán acá.</p>'}
    </section>
    <section class="panel" style="margin-top:18px"><div class="panel-heading"><div><p class="eyebrow">Historial local</p><h2 class="panel-title">Sesiones recientes</h2></div></div>
      ${sessions.length ? `<div class="exam-history">${sessions.map((session) => {
    const unitName = units.find((unit) => unit.id === session.unitId)?.number || "Sin unidad";
    const section = findSection(session.sectionId).section;
    return `<article class="exam-history-item"><div><strong>${session.completed ? "Completada" : "Interrumpida"} · ${Math.round(session.focusMs / 60_000)} min</strong><span>${new Date(session.endedAt).toLocaleString("es-AR")} · ${escapeHTML(session.activity || "Enfoque")} · ${escapeHTML(unitName)}${session.sectionId ? ` · ${escapeHTML(section.number)}` : ""}${session.task ? ` · ${escapeHTML(session.task)}` : ""}</span></div><span class="muted">${escapeHTML(session.profileName)}</span></article>`;
  }).join("")}</div>` : '<p class="muted" style="margin:12px 0 0;font-size:12px">Todavía no hay sesiones guardadas.</p>'}
    </section>
  </div>`;
}

function renderSettings() {
  return `<div class="content-wrap">
    <p class="eyebrow">Tu espacio</p><h1 class="page-heading">Configuración</h1><p class="page-intro">Preferencias y datos guardados exclusivamente en este navegador.</p>
    <section class="panel" style="margin-top:24px">
      <div class="settings-section"><h2>Pomodoro</h2><p>Elegí un perfil o configurá duraciones, descansos largos, automatización, avisos y tu objetivo diario. Aplicar una configuración reinicia solo el bloque actual.</p>
        <form id="pomodoro-config" class="pomodoro-config">
          <label class="field">Perfil<select class="select" id="pomodoro-profile-select" name="profileId">${allProfiles(state.pomodoro.savedProfiles).map((profile) => `<option value="${escapeHTML(profile.id)}" ${state.pomodoro.config.profileId === profile.id ? "selected" : ""}>${escapeHTML(profile.name)}${profile.builtIn ? " · integrado" : " · propio"}</option>`).join("")}<option value="custom" ${state.pomodoro.config.profileId === "custom" ? "selected" : ""}>Personalizado</option></select></label>
          <label class="field">Concentración (min)<input class="input" type="number" name="focusMinutes" min="1" max="180" required value="${state.pomodoro.config.focusMinutes}"></label>
          <label class="field">Descanso corto (min)<input class="input" type="number" name="shortBreakMinutes" min="1" max="60" required value="${state.pomodoro.config.shortBreakMinutes}"></label>
          <label class="field">Descanso largo (min)<input class="input" type="number" name="longBreakMinutes" min="1" max="180" required value="${state.pomodoro.config.longBreakMinutes}"></label>
          <label class="field">Sesiones por bloque<input class="input" type="number" name="sessionsBeforeLongBreak" min="1" max="12" required value="${state.pomodoro.config.sessionsBeforeLongBreak}"></label>
          <label class="field">Límite de ciclos (opcional)<input class="input" type="number" name="maxCycles" min="1" max="100" value="${state.pomodoro.config.maxCycles || ""}" placeholder="Sin límite"></label>
          <label class="field">Objetivo diario (min)<input class="input" type="number" name="dailyGoalMinutes" min="0" max="1440" required value="${state.pomodoro.dailyGoalMinutes}"></label>
          <label class="check-line"><input type="checkbox" name="autoStartBreak" ${state.pomodoro.config.autoStartBreak ? "checked" : ""}> Iniciar descansos automáticamente</label>
          <label class="check-line"><input type="checkbox" name="autoStartFocus" ${state.pomodoro.config.autoStartFocus ? "checked" : ""}> Iniciar enfoques automáticamente</label>
          <label class="check-line"><input type="checkbox" name="soundEnabled" ${state.pomodoro.soundEnabled ? "checked" : ""}> Aviso sonoro</label>
          <label class="check-line"><input type="checkbox" name="notificationsEnabled" ${state.pomodoro.notificationsEnabled ? "checked" : ""}> Notificaciones del navegador</label>
          <div class="button-row"><button class="button" type="submit">Aplicar configuración</button></div>
        </form>
        <form id="pomodoro-profile-save" class="field-row" style="margin-top:16px"><label class="field">Guardar configuración como perfil<input class="input" type="text" name="profileName" maxlength="60" required placeholder="Ej. Repaso breve"></label><button class="button secondary" type="submit">Guardar perfil</button>${state.pomodoro.config.profileId !== "classic" && state.pomodoro.config.profileId !== "extended" && state.pomodoro.config.profileId !== "custom" ? `<button class="button danger" type="button" data-delete-pomodoro-profile="${escapeHTML(state.pomodoro.config.profileId)}">Eliminar perfil actual</button>` : ""}</form>
      </div>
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
  flashFlipped = false;
  flashRoundComplete = false;
  renderPage();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function openSection(id) {
  selectedSection = id;
  state.lastSection = id;
  practiceCardId = null;
  practiceCardFlipped = false;
  practiceRoundComplete = false;
  revealedOpen.clear();
  choiceRetrying.clear();
  persist();
  activeView = "content";
  renderPage();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function recordCardReview(cardId, rating) {
  state.cardHistory = updateCardReview(state.cardHistory, cardId, rating);
  persist();
}

function toggleCardFavorite(cardId) {
  if (!allCards.some((card) => card.id === cardId)) return;
  state.favoriteCards = toggleFavoriteCard(state.favoriteCards, cardId);
  persist();
  renderPage();
}

function ratePracticeCard(cardId, rating) {
  const card = allCards.find((item) => item.id === cardId);
  if (!card) return;
  const cards = allCards.filter((item) => item.sectionId === card.sectionId);
  recordCardReview(cardId, rating);
  const remaining = cards.filter((item) => !state.cardHistory[item.id]);
  if (remaining.length) {
    practiceCardId = remaining[0].id;
    practiceRoundComplete = false;
  } else {
    practiceRoundComplete = true;
  }
  practiceCardFlipped = false;
  renderPage();
}

function restartPracticeRound() {
  const cards = allCards.filter((item) => item.sectionId === selectedSection);
  practiceCardId = cards[0]?.id || null;
  practiceCardFlipped = false;
  practiceRoundComplete = false;
  renderPage();
}

function findPracticeChoice(questionId) {
  for (const practice of Object.values(practiceBySection)) {
    const question = practice.multipleChoice.find((item) => item.id === questionId);
    if (question) return question;
  }
  return null;
}

function findPracticeOpen(questionId) {
  for (const practice of Object.values(practiceBySection)) {
    const question = practice.open.find((item) => item.id === questionId);
    if (question) return question;
  }
  return null;
}

function answerPracticeChoice(questionId, optionIndex) {
  const question = findPracticeChoice(questionId);
  if (!question) return;
  choiceRetrying.delete(questionId);
  state.practice = recordChoiceAttempt(state.practice, questionId, optionIndex, question.correctIndex);
  persist();
  renderPage();
}

function ratePracticeOpen(questionId, rating) {
  if (!findPracticeOpen(questionId)) return;
  state.practice = recordOpenAttempt(state.practice, questionId, rating);
  persist();
  renderPage();
}

function changeCard(step) {
  getDeck();
  const nextCard = flashSession.getRelative(currentCardId, step);
  if (!nextCard) return;
  currentCardId = nextCard.id;
  flashFlipped = false;
  flashRoundComplete = false;
  renderPage();
}

function rateCard(rating) {
  if (!currentCardId) return;
  recordCardReview(currentCardId, rating);
  const next = flashSession.getRelative(currentCardId, 1);
  if (next) {
    currentCardId = next.id;
    flashRoundComplete = false;
  } else {
    flashRoundComplete = true;
  }
  flashFlipped = false;
  renderPage();
}

function restartFlashRound() {
  const deck = getDeck();
  currentCardId = flashSession.getFirst()?.id || deck[0]?.id || null;
  flashFlipped = false;
  flashRoundComplete = false;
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
  const result = pomodoro.tick();
  if (result.events.length) {
    handlePomodoroEvents(result.events);
    if (activeView === "pomodoro") renderPage();
  } else if (result.snapshot.status === STATUS.RUNNING && Date.now() - lastPomodoroPersistAt >= 5_000) {
    persistPomodoro();
  }
  updateTimerDisplay();
}

function notifyPomodoro(message) {
  if (state.pomodoro.soundEnabled) playNotification();
  if (state.pomodoro.notificationsEnabled && "Notification" in window && Notification.permission === "granted") {
    new Notification("Pomodoro · Administración", { body: message });
  }
  toast(message);
}

function handlePomodoroEvents(events) {
  let shouldNotify = false;
  for (const event of events) {
    if (event.type === "focusEnd") {
      const context = state.pomodoro.activeContext || state.pomodoro.context;
      state.pomodoro.history = recordPomodoroSession(state.pomodoro.history, event, {
        ...context,
        profileName: event.config?.profileName || state.pomodoro.config.profileName,
      });
      if (event.completed) {
        state.pomodoro.completedSessions += 1;
        state.pomodoro.focusedMinutes += Math.floor(event.focusMs / 60_000);
      }
      state.pomodoro.activeContext = null;
      shouldNotify = true;
    } else if (event.type === "breakEnd" || event.type === "breakSkipped") {
      shouldNotify = true;
    }
  }
  persistPomodoro();
  if (shouldNotify) {
    const lastEvent = events.at(-1);
    notifyPomodoro(lastEvent?.type === "focusEnd"
      ? lastEvent.completed ? "Terminó la concentración. Es hora de descansar." : "La sesión de concentración quedó guardada."
      : "Terminó el descanso. A concentrarse.");
  }
}

function persistPomodoro() {
  state.pomodoro.activeSnapshot = pomodoro.serialize();
  state.pomodoro.focusMinutes = state.pomodoro.config.focusMinutes;
  state.pomodoro.breakMinutes = state.pomodoro.config.shortBreakMinutes;
  lastPomodoroPersistAt = Date.now();
  persist();
}

function startPomodoro() {
  const before = pomodoro.snapshot();
  if (before.runComplete) pomodoro.resetRun();
  if (before.phase === PHASE.FOCUS && !before.sessionId) {
    const unit = units.find((item) => item.id === state.pomodoro.context.unitId) || units[0];
    state.pomodoro.activeContext = {
      ...state.pomodoro.context,
      unitId: unit.id,
      sectionId: unit.sections.some((section) => section.id === state.pomodoro.context.sectionId)
        ? state.pomodoro.context.sectionId
        : unit.sections[0].id,
    };
  }
  pomodoro.start();
  persistPomodoro();
  updateTimerDisplay();
}

function resetPomodoroRun() {
  const snapshot = pomodoro.snapshot();
  if (snapshot.phase === PHASE.FOCUS && snapshot.sessionId && snapshot.sessionFocusMs > 0) {
    const result = pomodoro.finishFocusEarly(Date.now(), "reset");
    if (result.event) handlePomodoroEvents([result.event]);
  }
  pomodoro.resetRun();
  state.pomodoro.activeContext = null;
  persistPomodoro();
  if (activeView === "pomodoro") renderPage();
  else updateTimerDisplay();
}

function updateTimerDisplay() {
  const display = document.querySelector("#timer-display");
  if (!display) return;
  const snapshot = pomodoro.snapshot();
  display.textContent = formatTime(snapshot.remainingMs);
  const phase = document.querySelector(".timer-phase");
  if (phase) phase.textContent = `${phaseLabel(snapshot.phase)} · ciclo ${snapshot.cycleFocusCompleted + (snapshot.phase === PHASE.FOCUS ? 1 : 0)} de ${snapshot.sessionsBeforeLongBreak}`;
  const ring = document.querySelector(".timer-ring");
  if (ring) {
    ring.style.setProperty("--timer-progress", `${Math.round(snapshot.progress * 100)}%`);
    ring.setAttribute("aria-label", `${phaseLabel(snapshot.phase)}: ${formatTime(snapshot.remainingMs)}`);
  }
  const status = document.querySelector("#timer-status");
  if (status) status.textContent = snapshot.status === STATUS.RUNNING
    ? "Sesión en curso"
    : snapshot.runComplete ? "Bloque completado · iniciá un nuevo bloque" : `${snapshot.runFocusCount} sesiones de enfoque completadas en este bloque`;
  const toggle = document.querySelector("#timer-toggle");
  if (toggle) toggle.textContent = snapshot.status === STATUS.RUNNING ? "Pausar" : snapshot.status === STATUS.PAUSED ? "Reanudar" : "Iniciar";
  document.title = snapshot.status === STATUS.RUNNING ? `${formatTime(snapshot.remainingMs)} · Administración` : "Administración — Estudio personal";
}

document.addEventListener("click", (event) => {
  const target = event.target.closest("button, a, #flashcard");
  if (!target) return;
  if (target.id === "flashcard") {
    flashFlipped = !flashFlipped;
    renderPage();
    document.querySelector("#flashcard")?.focus();
  } else if (target.dataset.practiceRate) {
    ratePracticeCard(target.dataset.practiceRate, target.dataset.rating);
  } else if (target.hasAttribute("data-practice-flip")) {
    practiceCardFlipped = !practiceCardFlipped;
    renderPage();
  } else if (target.dataset.practiceStep) {
    const cards = allCards.filter((card) => card.sectionId === selectedSection);
    const index = cards.findIndex((card) => card.id === practiceCardId);
    const next = cards[index + Number(target.dataset.practiceStep)];
    if (next) {
      practiceCardId = next.id;
      practiceCardFlipped = false;
      practiceRoundComplete = false;
      renderPage();
    }
  } else if (target.hasAttribute("data-practice-restart")) {
    restartPracticeRound();
  } else if (target.dataset.revealOpen) {
    if (revealedOpen.has(target.dataset.revealOpen)) revealedOpen.delete(target.dataset.revealOpen);
    else revealedOpen.add(target.dataset.revealOpen);
    renderPage();
  } else if (target.dataset.openRate) {
    revealedOpen.add(target.dataset.openRate);
    ratePracticeOpen(target.dataset.openRate, target.dataset.rating);
  } else if (target.dataset.choice) {
    answerPracticeChoice(target.dataset.choice, Number(target.dataset.option));
  } else if (target.dataset.retryChoice) {
    choiceRetrying.add(target.dataset.retryChoice);
    renderPage();
  } else if (target.dataset.examChoice && state.activeExam) {
    state.activeExam = saveExamAnswer(state.activeExam, examBank, target.dataset.examChoice, Number(target.dataset.option));
    persist();
    renderPage();
  } else if (target.dataset.examStep && state.activeExam) {
    state.activeExam = setExamQuestionIndex(state.activeExam, state.activeExam.currentIndex + Number(target.dataset.examStep));
    persist();
    renderPage();
  } else if (target.hasAttribute("data-exam-finish")) {
    completeActiveExam();
  } else if (target.dataset.examOpenRating) {
    state.examHistory = recordExamOpenRating(
      state.examHistory,
      selectedExamResultId,
      target.dataset.examOpenRating,
      target.dataset.rating,
    );
    persist();
    renderPage();
  } else if (target.dataset.examResult) {
    selectedExamResultId = target.dataset.examResult;
    renderPage();
  } else if (target.hasAttribute("data-exam-back") || target.hasAttribute("data-new-exam")) {
    selectedExamResultId = null;
    renderPage();
  } else if (target.hasAttribute("data-exam-abandon")) {
    if (window.confirm("¿Descartar este simulacro? Se eliminarán las respuestas del intento en curso.")) {
      state.activeExam = null;
      persist();
      renderPage();
    }
  } else if (target.dataset.view) {
    event.preventDefault();
    setView(target.dataset.view);
  } else if (target.hasAttribute("data-sidebar-toggle")) {
    sidebarCollapsed = !sidebarCollapsed;
    renderPage();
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
  } else if (target.dataset.toggleFavorite) {
    toggleCardFavorite(target.dataset.toggleFavorite);
  } else if (target.hasAttribute("data-restart-flash")) {
    restartFlashRound();
  } else if (target.hasAttribute("data-shuffle")) {
    flashSession = createFlashcardSession(getEligibleDeck());
    const deck = flashSession.shuffle();
    currentCardId = deck[0]?.id || null;
    flashFlipped = false;
    flashRoundComplete = false;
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
      pomodoro.setConfig(state.pomodoro.config);
      state.pomodoro.activeSnapshot = pomodoro.serialize();
      selectedSection = allSections[0].section.id;
      currentCardId = null;
      flashSession = null;
      flashFlipped = false;
      flashRoundComplete = false;
      practiceCardId = null;
      practiceCardFlipped = false;
      practiceRoundComplete = false;
      revealedOpen.clear();
      choiceRetrying.clear();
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
  } else if (target.id === "focus-mode-toggle") {
    state.pomodoro.focusMode = !state.pomodoro.focusMode;
    persist();
    renderPage();
  } else if (target.hasAttribute("data-delete-pomodoro-profile")) {
    const profileId = target.dataset.deletePomodoroProfile;
    state.pomodoro.savedProfiles = removeSavedProfile(state.pomodoro.savedProfiles, profileId);
    state.pomodoro.config = {
      ...state.pomodoro.config,
      profileId: "custom",
      profileName: "Personalizado",
    };
    pomodoro.setConfig(state.pomodoro.config);
    persistPomodoro();
    renderPage();
  } else if (target.id === "timer-toggle") {
    if (pomodoro.status === STATUS.RUNNING) {
      pomodoro.pause();
      persistPomodoro();
      updateTimerDisplay();
    } else {
      startPomodoro();
    }
  } else if (target.id === "timer-finish") {
    const result = pomodoro.finishFocusEarly(Date.now(), "finished-early");
    if (result.event) handlePomodoroEvents([result.event]);
    if (activeView === "pomodoro") renderPage();
  } else if (target.id === "timer-skip") {
    const result = pomodoro.skip();
    if (result.event?.type === "focusEnd") handlePomodoroEvents([result.event]);
    else {
      if (result.event) notifyPomodoro("Descanso omitido. Podés volver a concentrarte.");
      persistPomodoro();
    }
    if (activeView === "pomodoro") renderPage();
  } else if (target.id === "timer-reset") {
    resetPomodoroRun();
  }
});

app.addEventListener("change", (event) => {
  if (event.target.closest("#exam-config")) {
    updateExamQuestionLimit(event.target.closest("#exam-config"));
  } else if (event.target.id === "unit-picker") {
    const unit = units.find((item) => item.id === event.target.value);
    if (unit) openSection(unit.sections[0].id);
  } else if (event.target.id === "flash-unit") {
    flashUnit = event.target.value;
    currentCardId = null;
    flashSession = null;
    flashFlipped = false;
    flashRoundComplete = false;
    renderPage();
  } else if (event.target.id === "flash-filter") {
    flashFilter = event.target.value;
    currentCardId = null;
    flashSession = null;
    flashFlipped = false;
    flashRoundComplete = false;
    renderPage();
  } else if (event.target.id === "section-picker") {
    openSection(event.target.value);
  } else if (event.target.id === "font-scale") {
    state.fontScale = Number(event.target.value);
    persist();
    document.documentElement.style.setProperty("--scale", `${state.fontScale}%`);
  } else if (event.target.id === "pomodoro-unit") {
    const unit = units.find((item) => item.id === event.target.value);
    if (unit) {
      state.pomodoro.context.unitId = unit.id;
      state.pomodoro.context.sectionId = unit.sections[0].id;
      persist();
      renderPage();
    }
  } else if (event.target.id === "pomodoro-section") {
    state.pomodoro.context.sectionId = event.target.value;
    persist();
  } else if (event.target.id === "pomodoro-activity") {
    state.pomodoro.context.activity = event.target.value;
    persist();
  } else if (event.target.id === "pomodoro-task") {
    state.pomodoro.context.task = event.target.value.slice(0, 120);
    persist();
  } else if (event.target.id === "pomodoro-profile-select") {
    const profile = resolveProfile(event.target.value, state.pomodoro.savedProfiles, state.pomodoro.config);
    const form = event.target.closest("form");
    for (const [name, value] of Object.entries({
      focusMinutes: profile.focusMinutes,
      shortBreakMinutes: profile.shortBreakMinutes,
      longBreakMinutes: profile.longBreakMinutes,
      sessionsBeforeLongBreak: profile.sessionsBeforeLongBreak,
      maxCycles: profile.maxCycles || "",
    })) {
      const input = form.elements.namedItem(name);
      if (input) input.value = value;
    }
  }
});

app.addEventListener("input", (event) => {
  if (event.target.dataset.openDraft) {
    state.practice = saveOpenDraft(state.practice, event.target.dataset.openDraft, event.target.value);
    persist();
    return;
  }
  if (event.target.dataset.examOpenAnswer && state.activeExam) {
    state.activeExam = saveExamAnswer(
      state.activeExam,
      examBank,
      event.target.dataset.examOpenAnswer,
      event.target.value,
    );
    persist();
    return;
  }
  if (event.target.id !== "content-search") return;
  const cursor = event.target.selectionStart;
  contentSearch = event.target.value;
  renderPage();
  const input = document.querySelector("#content-search");
  input?.focus();
  input?.setSelectionRange(cursor, cursor);
});

app.addEventListener("submit", (event) => {
  if (event.target.id === "exam-config") {
    event.preventDefault();
    const formData = new FormData(event.target);
    const unitIds = formData.getAll("unitIds").map(String);
    const types = formData.getAll("types").map(String);
    const questionCount = Number(formData.get("questionCount"));
    const available = getEligibleExamQuestions(examBank, unitIds, types).length;
    if (!available || !Number.isInteger(questionCount) || questionCount < 1 || questionCount > available) {
      toast(`Elegí unidades y tipos de pregunta válidos; hay ${available} preguntas disponibles.`);
      return;
    }
    state.activeExam = createExam(examBank, { unitIds, types, questionCount });
    selectedExamResultId = null;
    persist();
    renderPage();
  }
  if (event.target.id === "pomodoro-config") {
    event.preventDefault();
    const formData = new FormData(event.target);
    const configInput = {
      focusMinutes: Number(formData.get("focusMinutes")),
      shortBreakMinutes: Number(formData.get("shortBreakMinutes")),
      longBreakMinutes: Number(formData.get("longBreakMinutes")),
      sessionsBeforeLongBreak: Number(formData.get("sessionsBeforeLongBreak")),
      maxCycles: formData.get("maxCycles") || null,
    };
    const valid = Number.isInteger(configInput.focusMinutes) && configInput.focusMinutes >= 1 && configInput.focusMinutes <= 180
      && Number.isInteger(configInput.shortBreakMinutes) && configInput.shortBreakMinutes >= 1 && configInput.shortBreakMinutes <= 60
      && Number.isInteger(configInput.longBreakMinutes) && configInput.longBreakMinutes >= 1 && configInput.longBreakMinutes <= 180
      && Number.isInteger(configInput.sessionsBeforeLongBreak) && configInput.sessionsBeforeLongBreak >= 1 && configInput.sessionsBeforeLongBreak <= 12
      && (configInput.maxCycles === null || (Number.isInteger(Number(configInput.maxCycles)) && Number(configInput.maxCycles) >= 1 && Number(configInput.maxCycles) <= 100));
    const dailyGoalMinutes = Number(formData.get("dailyGoalMinutes"));
    if (!valid || !Number.isInteger(dailyGoalMinutes) || dailyGoalMinutes < 0 || dailyGoalMinutes > 1440) {
      toast("Ingresá una duración válida dentro de los límites indicados.");
      return;
    }
    const requestedProfileId = String(formData.get("profileId"));
    const selectedProfile = resolveProfile(requestedProfileId, state.pomodoro.savedProfiles, configInput);
    const profileMatchesDurations = selectedProfile.focusMinutes === configInput.focusMinutes
      && selectedProfile.shortBreakMinutes === configInput.shortBreakMinutes
      && selectedProfile.longBreakMinutes === configInput.longBreakMinutes
      && selectedProfile.sessionsBeforeLongBreak === configInput.sessionsBeforeLongBreak
      && (selectedProfile.maxCycles ?? null) === (configInput.maxCycles === null ? null : Number(configInput.maxCycles));
    const profileId = profileMatchesDurations ? requestedProfileId : "custom";
    const config = {
      ...configInput,
      profileId,
      profileName: profileId === "custom" ? "Personalizado" : selectedProfile.name,
      autoStartBreak: formData.has("autoStartBreak"),
      autoStartFocus: formData.has("autoStartFocus"),
    };
    const currentSnapshot = pomodoro.snapshot();
    if (currentSnapshot.phase === PHASE.FOCUS && currentSnapshot.sessionId && currentSnapshot.sessionFocusMs > 0) {
      const ended = pomodoro.finishFocusEarly(Date.now(), "configuration-changed");
      if (ended.event) {
        state.pomodoro.history = recordPomodoroSession(state.pomodoro.history, ended.event, {
          ...(state.pomodoro.activeContext || state.pomodoro.context),
          profileName: currentSnapshot.config.profileName,
        });
      }
    }
    state.pomodoro.config = config;
    state.pomodoro.focusMinutes = config.focusMinutes;
    state.pomodoro.breakMinutes = config.shortBreakMinutes;
    state.pomodoro.dailyGoalMinutes = dailyGoalMinutes;
    state.pomodoro.soundEnabled = formData.has("soundEnabled");
    state.pomodoro.notificationsEnabled = formData.has("notificationsEnabled");
    state.pomodoro.activeContext = null;
    pomodoro.setConfig(config);
    if (state.pomodoro.notificationsEnabled && "Notification" in window && Notification.permission === "default") {
      Notification.requestPermission().then((permission) => {
        if (permission !== "granted") toast("El navegador no habilitó las notificaciones.");
      }).catch((error) => console.warn("No se pudo solicitar permiso de notificaciones.", error));
    }
    persistPomodoro();
    renderPage();
    toast("Configuración del Pomodoro actualizada.");
  }
  if (event.target.id === "pomodoro-profile-save") {
    event.preventDefault();
    const profileName = new FormData(event.target).get("profileName").trim();
    const result = createSavedProfile({
      name: profileName,
      ...state.pomodoro.config,
    }, state.pomodoro.savedProfiles);
    if (!result.profile) {
      toast(result.error);
      return;
    }
    state.pomodoro.savedProfiles = result.profiles;
    state.pomodoro.config = configFromProfile(result.profile);
    pomodoro.setConfig(state.pomodoro.config);
    persistPomodoro();
    renderPage();
    toast("Perfil Pomodoro guardado.");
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
  const typing = ["INPUT", "TEXTAREA", "SELECT"].includes(event.target.tagName) || event.target.isContentEditable;
  if (typing) return;
  if (activeView === "pomodoro" && !event.altKey && !event.ctrlKey && !event.metaKey
    && !["BUTTON", "A"].includes(event.target.tagName)) {
    if (event.code === "Space") {
      event.preventDefault();
      if (pomodoro.status === STATUS.RUNNING) {
        pomodoro.pause();
        persistPomodoro();
        updateTimerDisplay();
      } else {
        startPomodoro();
      }
    } else if (event.key.toLowerCase() === "r") {
      resetPomodoroRun();
    } else if (event.key.toLowerCase() === "s") {
      const snapshot = pomodoro.snapshot();
      if (snapshot.phase === PHASE.FOCUS && snapshot.sessionId) {
        const result = pomodoro.finishFocusEarly(Date.now(), "skipped");
        if (result.event) handlePomodoroEvents([result.event]);
        renderPage();
      } else if (snapshot.phase !== PHASE.FOCUS) {
        const result = pomodoro.skip();
        if (result.event) notifyPomodoro("Descanso omitido. Podés volver a concentrarte.");
        persistPomodoro();
        renderPage();
      }
    }
    return;
  }
  if (activeView !== "flashcards" || !document.querySelector("#flashcard")) return;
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
const recoveredPomodoro = pomodoro.catchUp(Date.now());
if (recoveredPomodoro.events.length) handlePomodoroEvents(recoveredPomodoro.events);
applyTheme();
renderPage();
setInterval(timerTick, 250);

import "./styles/base.css";
import "./styles/layout.css";
import "./styles/components.css";
import { loadSubjectContent } from "./services/contentCatalog.js";
import {
  DEFAULT_SUBJECT_ID,
  ensureSubjectProgress,
  loadStorage,
  resetState,
  resetSubjectProgress,
  saveState,
} from "./services/storage.js";
import { renderBlocks } from "./services/contentRenderer.js";
import { createViewRenderers } from "./views/renderers.js";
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

let units = [];
let allCards = [];
let practiceBySection = {};
let allSections = [];
let examBank = [];
let examQuestionById = new Map();
let subject = null;
let subjectCatalog = null;
let subjectSwitching = false;
let contentReady = false;
const app = document.querySelector("#app");
const musicDock = document.createElement("aside");
musicDock.className = "music-widget is-minimized";
musicDock.setAttribute("aria-label", "Reproductor musical");
document.body.append(musicDock);
let musicDockBuilt = false;
let musicDockUrl = null;
const initialLoad = loadStorage({ defaultSubjectId: DEFAULT_SUBJECT_ID });
let rootState = initialLoad.state;
let storageReadOnly = initialLoad.readOnly;
let pendingStorageWarnings = [...initialLoad.warnings];
let currentSubjectId = rootState.activeSubjectId || DEFAULT_SUBJECT_ID;
ensureSubjectProgress(rootState, currentSubjectId);

function globalState() {
  return rootState.global;
}

function subjectState() {
  return ensureSubjectProgress(rootState, currentSubjectId);
}

let sidebarCollapsed = false;
let activeView = "home";
let selectedExamResultId = null;
let selectedSection = subjectState().lastSection || null;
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
  config: globalState().pomodoro.config,
  snapshot: globalState().pomodoro.activeSnapshot,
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
  const theme = globalState().theme;
  const dark = theme === "dark";
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", dark ? "#191816" : "#f6f5f0");
  const button = document.querySelector("[data-theme-toggle]");
  if (!button) return;
  button.innerHTML = themeIcon(theme);
  button.setAttribute("aria-pressed", String(dark));
  button.title = dark ? "Cambiar a modo claro" : "Cambiar a modo oscuro";
}

function persist() {
  if (storageReadOnly) return;
  saveState(rootState);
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

function renderBootState({ title, message, error = false }) {
  app.innerHTML = `<div class="content-wrap" style="max-width:720px;margin:10vh auto" role="${error ? "alert" : "status"}">
    <p class="eyebrow">PiliEstudio</p>
    <h1 class="page-heading">${escapeHTML(title)}</h1>
    <p class="page-intro">${escapeHTML(message)}</p>
    ${error ? '<button class="button" type="button" data-reload-content>Reintentar</button>' : ""}
  </div>`;
}

function syncDefaultPomodoroContext(progress) {
  if (!units.length) return false;
  let changed = false;
  if (!units.some((unit) => unit.id === progress.pomodoro.context.unitId)) {
    progress.pomodoro.context.unitId = units[0].id;
    changed = true;
  }
  const contextUnit = units.find((unit) => unit.id === progress.pomodoro.context.unitId) || units[0];
  if (!contextUnit.sections.some((section) => section.id === progress.pomodoro.context.sectionId)) {
    progress.pomodoro.context.sectionId = contextUnit.sections[0].id;
    changed = true;
  }
  return changed;
}

function resetSubjectUiState() {
  selectedSection = allSections[0]?.section.id || null;
  selectedExamResultId = null;
  currentCardId = null;
  flashSession = null;
  flashFlipped = false;
  flashRoundComplete = false;
  practiceCardId = null;
  practiceCardFlipped = false;
  practiceRoundComplete = false;
  flashUnit = "all";
  flashFilter = "all";
  revealedOpen.clear();
  choiceRetrying.clear();
  contentSearch = "";
}

function installLoadedContent(loaded) {
  subjectCatalog = loaded.catalog;
  units = loaded.units;
  allCards = loaded.flashcards;
  practiceBySection = loaded.practiceBySection;
  allSections = loaded.sections;
  subject = loaded.subject;
  currentSubjectId = loaded.subject.id;
  document.title = `${subject.title} — Estudio personal`;
  rootState.activeSubjectId = currentSubjectId;
  const currentProgress = subjectState();
  examBank = buildExamBank(practiceBySection, units);
  examQuestionById = new Map(examBank.map((question) => [question.id, question]));
  resetSubjectUiState();
  syncDefaultPomodoroContext(currentProgress);
  selectedSection = allSections.some(({ section }) => section.id === currentProgress.lastSection)
    ? currentProgress.lastSection
    : allSections[0].section.id;
}

async function initializeContent(subjectId = currentSubjectId) {
  renderBootState({ title: "Cargando contenido…", message: "Leyendo el catálogo local de materias." });
  try {
    const loaded = await loadSubjectContent({ subjectId });
    installLoadedContent(loaded);
    contentReady = true;
    renderPage();
    if (pendingStorageWarnings.length) {
      toast(storageReadOnly
        ? "Los datos guardados pertenecen a una versión más reciente. Se abrió en modo de solo lectura para protegerlos."
        : "Algunos datos guardados estaban dañados y se sanearon para conservar tu progreso.");
      pendingStorageWarnings = [];
    }
  } catch (error) {
    console.error("No se pudo cargar el contenido académico.", error);
    renderBootState({
      title: "No se pudo cargar el contenido",
      message: error?.message || "Error desconocido al cargar el catálogo.",
      error: true,
    });
  }
}

async function changeSubject(subjectId) {
  if (subjectSwitching || subjectId === currentSubjectId) return;
  const catalogEntry = subjectCatalog?.subjects.find((entry) => entry.id === subjectId);
  if (!catalogEntry) {
    toast("La materia seleccionada no está disponible en el catálogo local.");
    renderPage();
    return;
  }

  subjectSwitching = true;
  renderPage();
  try {
    const loaded = await loadSubjectContent({ subjectId });
    installLoadedContent(loaded);
    persist();
    subjectSwitching = false;
    renderPage();
    toast(`Materia cargada: ${loaded.subject.title}.`);
  } catch (error) {
    subjectSwitching = false;
    console.error(`No se pudo cargar la materia "${catalogEntry.title}".`, error);
    renderPage();
    toast(`No se pudo cambiar de materia: ${error?.message || "error de carga"}`);
  }
}

function currentSubjectTitle() {
  return subject?.title || "Materia activa";
}

function findSection(id) {
  return allSections.find(({ section }) => section.id === id) || allSections[0];
}

function getProgress() {
  return calculateProgress(units, subjectState().completedSections);
}

function getEligibleDeck() {
  const currentProgress = subjectState();
  const favorites = new Set(currentProgress.favoriteCards);
  return allCards.filter((card) => {
    const history = currentProgress.cardHistory[card.id];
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

function applyFontScale() {
  document.documentElement.style.setProperty("--scale", String((globalState().fontScale || 100) / 100));
}

function renderShell() {
  const global = globalState();
  document.body.classList.toggle("pomodoro-focus-mode", global.pomodoro.focusMode && activeView === "pomodoro");
  app.innerHTML = `
    <div class="app-shell ${global.pomodoro.focusMode && activeView === "pomodoro" ? "is-focus-mode" : ""} ${sidebarCollapsed ? "is-sidebar-collapsed" : ""}">
      <aside id="primary-sidebar" class="sidebar" aria-label="Navegación principal">
        <div>
          <div class="brand"><div class="brand-mark" aria-hidden="true">A</div><div><div class="brand-title">piliestudio :33</div><div class="brand-subtitle">te amo gorda</div></div></div>
          <div class="nav-label">Preparación del final</div>
          <nav><ul class="nav-list">${navItems.map(([id, label, icon]) => `
            <li><a class="nav-link" href="#${id}" data-view="${id}" ${activeView === id ? 'aria-current="page"' : ""}><span class="nav-icon" aria-hidden="true">${icon}</span>${label}</a></li>`).join("")}</ul></nav>
        </div>
        <div class="sidebar-bottom">Material organizado a partir de los resúmenes proporcionados.<br>Tu progreso queda guardado en este dispositivo.</div>
      </aside>
      <main class="main-area">
        <header class="topbar"><div class="topbar-leading"><button class="sidebar-toggle" type="button" data-sidebar-toggle aria-label="${sidebarCollapsed ? "Mostrar" : "Ocultar"} menú lateral" aria-controls="primary-sidebar" aria-expanded="${!sidebarCollapsed}" title="${sidebarCollapsed ? "Mostrar menú lateral" : "Ocultar menú lateral"}"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"></path></svg></button><p class="topbar-title">Preparación del examen final</p></div><div class="topbar-actions"><label class="sr-only" for="subject-picker">Materia activa</label><select class="select subject-picker" id="subject-picker" aria-label="Cambiar materia" ${subjectSwitching ? "disabled" : ""}>${(subjectCatalog?.subjects || []).map((entry) => `<option value="${escapeHTML(entry.id)}" ${entry.id === currentSubjectId ? "selected" : ""}>${escapeHTML(entry.title)}</option>`).join("")}</select><span class="topbar-caption">${getProgress().completed} de ${getProgress().total} apartados estudiados</span><button class="theme-toggle" type="button" data-theme-toggle aria-label="Modo oscuro" aria-pressed="${global.theme === "dark"}" title="${global.theme === "dark" ? "Cambiar a modo claro" : "Cambiar a modo oscuro"}">${themeIcon(global.theme)}</button></div></header>
        <div id="view-root"></div>
      </main>
    </div>`;
  applyFontScale();
}

function renderPage() {
  if (!contentReady) return;
  if (activeView === "content") {
    const practiceCards = allCards.filter((card) => card.sectionId === selectedSection);
    if (!practiceCards.some((card) => card.id === practiceCardId)) {
      practiceCardId = practiceCards[0]?.id || null;
    }
  }
  if (activeView === "flashcards") {
    const deck = getDeck();
    if (!deck.some((card) => card.id === currentCardId)) currentCardId = deck[0]?.id || null;
  }
  if (activeView === "exam" && selectedExamResultId
    && !subjectState().examHistory.some((exam) => exam.id === selectedExamResultId)) {
    selectedExamResultId = null;
  }
  renderShell();
  const root = document.querySelector("#view-root");
  const views = createViewRenderers({
    allCards,
    allSections,
    calculatePomodoroStats,
    calculateStudyStatistics,
    CARD_RATINGS,
    choiceRetrying,
    contentSearch,
    countExamAnswers,
    currentCardId,
    currentSubjectId,
    currentSubjectTitle,
    examBank,
    examQuestionById,
    EXAM_QUESTION_TYPES,
    escapeHTML,
    findSection,
    flashFilter,
    flashFlipped,
    flashRoundComplete,
    flashUnit,
    formatTime,
    getDeck,
    getEligibleExamQuestions,
    getExamQuestionIdsToReview,
    getPracticeStats,
    getProgress,
    globalState,
    isDueForReview,
    OPEN_RATINGS,
    phaseLabel,
    PHASE,
    pomodoro,
    practiceBySection,
    practiceCardFlipped,
    practiceCardId,
    practiceRoundComplete,
    ratingLabel,
    reviewDueLabel,
    revealedOpen,
    searchSections,
    selectedExamResultId,
    selectedSection,
    subject,
    subjectState,
    units,
    allProfiles,
    STATUS,
  });
  if (activeView === "home") root.innerHTML = views.renderDashboard();
  if (activeView === "content") root.innerHTML = views.renderContent();
  if (activeView === "flashcards") root.innerHTML = views.renderFlashcards();
  if (activeView === "exam") root.innerHTML = views.renderExam();
  if (activeView === "pomodoro") root.innerHTML = views.renderPomodoro();
  if (activeView === "settings") root.innerHTML = views.renderSettings();
  if (activeView === "content") {
    const { section } = findSection(selectedSection);
    const body = document.querySelector(".article-body");
    if (body) renderBlocks(body, section.blocks);
    if (body && contentSearch) highlightText(body, contentSearch);
  }
  renderMusicDock();
  updateTimerDisplay();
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
  const currentProgress = subjectState();
  if (!currentProgress.activeExam) return;
  const answered = countExamAnswers(currentProgress.activeExam, examBank);
  const unanswered = currentProgress.activeExam.questionIds.length - answered;
  if (unanswered && !window.confirm(`Quedan ${unanswered} preguntas sin responder. Se contarán como incorrectas o pendientes de autoevaluar. ¿Finalizar igualmente?`)) return;
  const result = finishExam(currentProgress.activeExam, examBank);
  currentProgress.examHistory = [result, ...currentProgress.examHistory];
  currentProgress.activeExam = null;
  selectedExamResultId = result.id;
  persist();
  renderPage();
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

  const playlistUrl = globalState().playlistUrl;
  if (playlistUrl === musicDockUrl) return;
  musicDockUrl = playlistUrl;

  if (!playlistUrl) {
    body.innerHTML = `<div class="muted music-widget-hint">Agregá una URL de Spotify desde configuración.</div><button class="text-button" data-view="settings">Configurar reproductor →</button>`;
    return;
  }

  const embed = spotifyEmbed(playlistUrl);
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
  subjectState().lastSection = id;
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
  const currentProgress = subjectState();
  currentProgress.cardHistory = updateCardReview(currentProgress.cardHistory, cardId, rating);
  persist();
}

function toggleCardFavorite(cardId) {
  if (!allCards.some((card) => card.id === cardId)) return;
  const currentProgress = subjectState();
  currentProgress.favoriteCards = toggleFavoriteCard(currentProgress.favoriteCards, cardId);
  persist();
  renderPage();
}

function ratePracticeCard(cardId, rating) {
  const card = allCards.find((item) => item.id === cardId);
  if (!card) return;
  const cards = allCards.filter((item) => item.sectionId === card.sectionId);
  recordCardReview(cardId, rating);
  const currentProgress = subjectState();
  const remaining = cards.filter((item) => !currentProgress.cardHistory[item.id]);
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
  const currentProgress = subjectState();
  currentProgress.practice = recordChoiceAttempt(currentProgress.practice, questionId, optionIndex, question.correctIndex);
  persist();
  renderPage();
}

function ratePracticeOpen(questionId, rating) {
  if (!findPracticeOpen(questionId)) return;
  const currentProgress = subjectState();
  currentProgress.practice = recordOpenAttempt(currentProgress.practice, questionId, rating);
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
  const currentProgress = subjectState();
  currentProgress.completedSections = currentProgress.completedSections.includes(id)
    ? currentProgress.completedSections.filter((item) => item !== id)
    : [...currentProgress.completedSections, id];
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
  const globalPomodoro = globalState().pomodoro;
  if (globalPomodoro.soundEnabled) playNotification();
  if (globalPomodoro.notificationsEnabled && "Notification" in window && Notification.permission === "granted") {
    new Notification(`Pomodoro · ${currentSubjectTitle()}`, { body: message });
  }
  toast(message);
}

function recordEndedFocusSession(event, profileNameOverride) {
  const globalPomodoro = globalState().pomodoro;
  const activeContext = globalPomodoro.activeContext;
  const targetSubjectId = activeContext?.subjectId || currentSubjectId;
  const targetPomodoro = ensureSubjectProgress(rootState, targetSubjectId).pomodoro;
  const context = activeContext && (!activeContext.subjectId || activeContext.subjectId === targetSubjectId)
    ? activeContext
    : targetPomodoro.context;
  targetPomodoro.history = recordPomodoroSession(targetPomodoro.history, event, {
    ...context,
    profileName: profileNameOverride || event.config?.profileName || globalPomodoro.config.profileName,
  });
  return targetPomodoro;
}

function handlePomodoroEvents(events) {
  let shouldNotify = false;
  const globalPomodoro = globalState().pomodoro;
  for (const event of events) {
    if (event.type === "focusEnd") {
      const targetPomodoro = recordEndedFocusSession(event);
      if (event.completed) {
        targetPomodoro.completedSessions += 1;
        targetPomodoro.focusedMinutes += Math.floor(event.focusMs / 60_000);
      }
      globalPomodoro.activeContext = null;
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
  const globalPomodoro = globalState().pomodoro;
  globalPomodoro.activeSnapshot = pomodoro.serialize();
  globalPomodoro.focusMinutes = globalPomodoro.config.focusMinutes;
  globalPomodoro.breakMinutes = globalPomodoro.config.shortBreakMinutes;
  lastPomodoroPersistAt = Date.now();
  persist();
}

function startPomodoro() {
  const before = pomodoro.snapshot();
  if (before.runComplete) pomodoro.resetRun();
  if (before.phase === PHASE.FOCUS && !before.sessionId) {
    const currentContext = subjectState().pomodoro.context;
    const unit = units.find((item) => item.id === currentContext.unitId) || units[0];
    globalState().pomodoro.activeContext = {
      ...currentContext,
      subjectId: currentSubjectId,
      unitId: unit.id,
      sectionId: unit.sections.some((section) => section.id === currentContext.sectionId)
        ? currentContext.sectionId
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
  globalState().pomodoro.activeContext = null;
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
  document.title = snapshot.status === STATUS.RUNNING ? `${formatTime(snapshot.remainingMs)} · ${currentSubjectTitle()}` : `${currentSubjectTitle()} — Estudio personal`;
}

document.addEventListener("click", (event) => {
  const target = event.target.closest("button, a, #flashcard");
  if (!target) return;
  if (target.hasAttribute("data-reload-content")) {
    window.location.reload();
    return;
  }
  if (!contentReady) return;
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
  } else if (target.dataset.examChoice && subjectState().activeExam) {
    const currentProgress = subjectState();
    currentProgress.activeExam = saveExamAnswer(currentProgress.activeExam, examBank, target.dataset.examChoice, Number(target.dataset.option));
    persist();
    renderPage();
  } else if (target.dataset.examStep && subjectState().activeExam) {
    const currentProgress = subjectState();
    currentProgress.activeExam = setExamQuestionIndex(currentProgress.activeExam, currentProgress.activeExam.currentIndex + Number(target.dataset.examStep));
    persist();
    renderPage();
  } else if (target.hasAttribute("data-exam-finish")) {
    completeActiveExam();
  } else if (target.dataset.examOpenRating) {
    const currentProgress = subjectState();
    currentProgress.examHistory = recordExamOpenRating(
      currentProgress.examHistory,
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
      subjectState().activeExam = null;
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
    const global = globalState();
    global.theme = global.theme === "dark" ? "light" : "dark";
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
    if (musicMinimized && !globalState().playlistUrl) {
      activeView = "settings";
      musicMinimized = false;
      renderPage();
    } else {
      musicMinimized = !musicMinimized;
      renderMusicDock();
    }
  } else if (target.hasAttribute("data-reset-progress")) {
    if (window.confirm(`¿Restablecer el progreso de ${currentSubjectTitle()} (apartados completados, flashcards, favoritas, práctica, simulacros y sesiones Pomodoro de esta materia)? Tus preferencias globales y el progreso de otras materias se conservarán. Esta acción no se puede deshacer.`)) {
      const wasActiveForSubject = globalState().pomodoro.activeContext?.subjectId === currentSubjectId;
      rootState = resetSubjectProgress(currentSubjectId);
      storageReadOnly = false;
      if (wasActiveForSubject) {
        pomodoro.resetRun();
        globalState().pomodoro.activeSnapshot = pomodoro.serialize();
      }
      const contextChanged = syncDefaultPomodoroContext(subjectState());
      if (wasActiveForSubject || contextChanged) persist();
      resetSubjectUiState();
      renderPage();
      toast(`Progreso de ${currentSubjectTitle()} restablecido.`);
    }
  } else if (target.hasAttribute("data-reset-all")) {
    if (window.confirm("¿Restablecer todo el almacenamiento local (el progreso de todas las materias, preferencias, perfiles Pomodoro y enlace musical)? Esta acción no se puede deshacer.")) {
      rootState = resetState();
      storageReadOnly = false;
      currentSubjectId = subject?.id || rootState.activeSubjectId || DEFAULT_SUBJECT_ID;
      rootState.activeSubjectId = currentSubjectId;
      syncDefaultPomodoroContext(subjectState());
      pomodoro.setConfig(globalState().pomodoro.config);
      globalState().pomodoro.activeSnapshot = pomodoro.serialize();
      resetSubjectUiState();
      musicMinimized = true;
      musicDockUrl = null;
      applyTheme();
      renderPage();
      toast("Todos los datos y preferencias fueron restablecidos.");
    }
  } else if (target.hasAttribute("data-clear-music")) {
    globalState().playlistUrl = "";
    musicMinimized = true;
    persist();
    renderPage();
  } else if (target.id === "focus-mode-toggle") {
    globalState().pomodoro.focusMode = !globalState().pomodoro.focusMode;
    persist();
    renderPage();
  } else if (target.hasAttribute("data-delete-pomodoro-profile")) {
    const profileId = target.dataset.deletePomodoroProfile;
    const globalPomodoro = globalState().pomodoro;
    globalPomodoro.savedProfiles = removeSavedProfile(globalPomodoro.savedProfiles, profileId);
    globalPomodoro.config = {
      ...globalPomodoro.config,
      profileId: "custom",
      profileName: "Personalizado",
    };
    pomodoro.setConfig(globalPomodoro.config);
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
  if (!contentReady) return;
  if (event.target.id === "subject-picker") {
    void changeSubject(event.target.value);
  } else if (event.target.closest("#exam-config")) {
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
    globalState().fontScale = Number(event.target.value);
    persist();
    applyFontScale();
  } else if (event.target.id === "pomodoro-unit") {
    const unit = units.find((item) => item.id === event.target.value);
    if (unit) {
      const currentPomodoro = subjectState().pomodoro;
      currentPomodoro.context.unitId = unit.id;
      currentPomodoro.context.sectionId = unit.sections[0].id;
      persist();
      renderPage();
    }
  } else if (event.target.id === "pomodoro-section") {
    subjectState().pomodoro.context.sectionId = event.target.value;
    persist();
  } else if (event.target.id === "pomodoro-activity") {
    subjectState().pomodoro.context.activity = event.target.value;
    persist();
  } else if (event.target.id === "pomodoro-task") {
    subjectState().pomodoro.context.task = event.target.value.slice(0, 120);
    persist();
  } else if (event.target.id === "pomodoro-profile-select") {
    const globalPomodoro = globalState().pomodoro;
    const profile = resolveProfile(event.target.value, globalPomodoro.savedProfiles, globalPomodoro.config);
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
  if (!contentReady) return;
  if (event.target.dataset.openDraft) {
    const currentProgress = subjectState();
    currentProgress.practice = saveOpenDraft(currentProgress.practice, event.target.dataset.openDraft, event.target.value);
    persist();
    return;
  }
  if (event.target.dataset.examOpenAnswer && subjectState().activeExam) {
    const currentProgress = subjectState();
    currentProgress.activeExam = saveExamAnswer(
      currentProgress.activeExam,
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
  if (!contentReady) return;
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
    subjectState().activeExam = createExam(examBank, { unitIds, types, questionCount });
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
    const globalPomodoro = globalState().pomodoro;
    const requestedProfileId = String(formData.get("profileId"));
    const selectedProfile = resolveProfile(requestedProfileId, globalPomodoro.savedProfiles, configInput);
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
        recordEndedFocusSession(ended.event, currentSnapshot.config.profileName);
      }
    }
    globalPomodoro.config = config;
    globalPomodoro.focusMinutes = config.focusMinutes;
    globalPomodoro.breakMinutes = config.shortBreakMinutes;
    globalPomodoro.dailyGoalMinutes = dailyGoalMinutes;
    globalPomodoro.soundEnabled = formData.has("soundEnabled");
    globalPomodoro.notificationsEnabled = formData.has("notificationsEnabled");
    globalPomodoro.activeContext = null;
    pomodoro.setConfig(config);
    if (globalPomodoro.notificationsEnabled && "Notification" in window && Notification.permission === "default") {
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
    const globalPomodoro = globalState().pomodoro;
    const profileName = new FormData(event.target).get("profileName").trim();
    const result = createSavedProfile({
      name: profileName,
      ...globalPomodoro.config,
    }, globalPomodoro.savedProfiles);
    if (!result.profile) {
      toast(result.error);
      return;
    }
    globalPomodoro.savedProfiles = result.profiles;
    globalPomodoro.config = configFromProfile(result.profile);
    pomodoro.setConfig(globalPomodoro.config);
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
    globalState().playlistUrl = url;
    musicMinimized = false;
    persist();
    renderPage();
    toast("Enlace de Spotify guardado. Pulsá ▶ en el reproductor.");
  }
});

app.addEventListener("keydown", (event) => {
  if (!contentReady) return;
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
setInterval(timerTick, 250);
renderMusicDock();
initializeContent();

import test from "node:test";
import assert from "node:assert/strict";
import { createViewRenderers } from "./renderers.js";

const SOURCE = "Resumen Maestro Fundamentos de Marketing.pdf";

function buildFixture(unitCount = 11) {
  const units = Array.from({ length: unitCount }, (_, index) => {
    const number = index + 1;
    return {
      id: `unit-${number}`,
      number: `Unidad ${number}`,
      title: `Tema ${number}`,
      description: `Descripción de la unidad ${number}.`,
      sections: [{
        id: `section-${number}`,
        number: `${number}.1`,
        title: `Apartado ${number}`,
      }],
    };
  });
  const allSections = units.flatMap((unit) => unit.sections.map((section) => ({ unit, section })));
  const allCards = units.map((unit, index) => ({
    id: `card-${index + 1}`,
    unitId: unit.id,
    sectionId: unit.sections[0].id,
    question: `Pregunta ${index + 1}`,
    answer: `Respuesta ${index + 1}`,
  }));
  const practiceBySection = Object.fromEntries(
    allSections.map(({ section }) => [section.id, { open: [], multipleChoice: [] }]),
  );
  const progress = {
    completedSections: [],
    lastSection: allSections[0].section.id,
    cardHistory: {},
    favoriteCards: [],
    practice: { open: {}, multipleChoice: {} },
    examHistory: [],
    activeExam: null,
    pomodoro: {
      completedSessions: 0,
      focusedMinutes: 0,
      history: [],
      context: { unitId: units[0].id, sectionId: allSections[0].section.id, activity: "Lectura", task: "" },
    },
  };
  return { units, allSections, allCards, practiceBySection, progress };
}

function buildContext(overrides = {}) {
  const fixture = buildFixture();
  const { units, allSections, allCards, practiceBySection, progress } = fixture;
  const globalPomodoro = {
    config: {
      profileId: "classic",
      profileName: "Pomodoro clásico",
      focusMinutes: 25,
      shortBreakMinutes: 5,
      longBreakMinutes: 15,
      sessionsBeforeLongBreak: 4,
      maxCycles: null,
      autoStartBreak: false,
      autoStartFocus: false,
    },
    savedProfiles: [],
    dailyGoalMinutes: 60,
    soundEnabled: true,
    notificationsEnabled: false,
    focusMode: false,
    activeSnapshot: null,
    activeContext: null,
  };
  const context = {
    allCards,
    allSections,
    allProfiles: (saved = []) => [{ id: "classic", name: "Pomodoro clásico", builtIn: true }, ...saved],
    calculatePomodoroStats: () => ({
      today: { minutes: 0, goalMinutes: 60, goalProgress: 0 },
      lastSevenDays: { minutes: 0, sessions: 0, daily: [] },
      streakDays: 0,
      total: { sessions: 0, interrupted: 0 },
      byUnit: [],
    }),
    calculateStudyStatistics: () => ({
      cards: { total: allCards.length, mastered: 0, difficult: 0, reviewed: 0 },
      exams: { completed: 0, correct: 0, total: 0, percentage: null },
      focus: { focusedMinutes: 0, completedSessions: 0 },
      units: units.map((unit) => ({
        unitNumber: unit.number,
        unitTitle: unit.title,
        exams: { total: 0, correct: 0, percentage: 0, openTotal: 0, openRated: 0 },
        practice: { choicesAnswered: 0, choicesCorrect: 0, openRated: 0, openTotal: 0 },
      })),
    }),
    CARD_RATINGS: { bad: "Mal", partial: "Más o menos", good: "Bien" },
    choiceRetrying: new Set(),
    contentSearch: "",
    countExamAnswers: () => 0,
    currentCardId: allCards[0].id,
    currentSubjectId: "fundamentos-de-marketing",
    currentSubjectTitle: () => "Fundamentos de Marketing",
    examBank: [],
    examQuestionById: new Map(),
    EXAM_QUESTION_TYPES: ["multipleChoice", "open"],
    escapeHTML: (value = "") => String(value).replace(/[&<>"']/g, (character) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
    })[character]),
    findSection: (id) => allSections.find(({ section }) => section.id === id) || allSections[0],
    flashFilter: "all",
    flashFlipped: false,
    flashRoundComplete: false,
    flashUnit: "all",
    formatTime: () => "25:00",
    getDeck: () => allCards,
    getEligibleExamQuestions: () => [],
    getExamQuestionIdsToReview: () => [],
    getPracticeStats: () => ({
      done: 0,
      total: 0,
      open: { done: 0, total: 0 },
      multipleChoice: { done: 0, total: 0 },
    }),
    getProgress: () => ({
      percentage: 0,
      completed: 0,
      total: allSections.length,
      units: units.map((unit) => ({ status: "Pendiente", completed: 0, total: unit.sections.length })),
    }),
    globalState: () => ({
      theme: "light",
      fontScale: 100,
      playlistUrl: "",
      pomodoro: globalPomodoro,
    }),
    isDueForReview: () => true,
    OPEN_RATINGS: { again: "Otra vez", partial: "Parcial", known: "Conocida" },
    phaseLabel: () => "Concentración",
    PHASE: { FOCUS: "focus", SHORT_BREAK: "shortBreak", LONG_BREAK: "longBreak" },
    pomodoro: {
      snapshot: () => ({
        phase: "focus",
        status: "idle",
        progress: 0,
        remainingMs: 1_500_000,
        cycleFocusCompleted: 0,
        sessionsBeforeLongBreak: 4,
        runComplete: false,
        runFocusCount: 0,
        sessionId: null,
      }),
    },
    practiceBySection,
    practiceCardFlipped: false,
    practiceCardId: allCards[0].id,
    practiceRoundComplete: false,
    ratingLabel: () => "Bien",
    reviewDueLabel: () => "Hoy",
    revealedOpen: new Set(),
    searchSections: () => [],
    selectedExamResultId: null,
    selectedSection: allSections[0].section.id,
    subject: {
      id: "fundamentos-de-marketing",
      title: "Fundamentos de Marketing",
      source: SOURCE,
    },
    subjectState: () => progress,
    units,
    STATUS: { RUNNING: "running", PAUSED: "paused", IDLE: "idle" },
    ...overrides,
  };
  return { context, ...fixture };
}

test("las vistas se adaptan a una materia de 11 unidades sin textos fijos de Administración", () => {
  const { context } = buildContext();
  const views = createViewRenderers(context);

  const dashboard = views.renderDashboard();
  assert.match(dashboard, /Unidades de la materia/);
  assert.doesNotMatch(dashboard, /cuatro unidades/i);
  assert.equal((dashboard.match(/class="unit-card"/g) || []).length, 11);
  assert.match(dashboard, /\/ 11<\/span>/);

  const settings = views.renderSettings();
  assert.match(settings, new RegExp(SOURCE.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  assert.doesNotMatch(settings, /Resumen_Administracion/);

  const exam = views.renderExam();
  assert.equal((exam.match(/name="unitIds"/g) || []).length, 11);

  const flashcards = views.renderFlashcards();
  assert.equal((flashcards.match(/<option value="unit-/g) || []).length, 11);

  const content = views.renderContent();
  assert.equal((content.match(/<option value="unit-/g) || []).length, 11);
  assert.equal((content.match(/<optgroup/g) || []).length, 11);

  const pomodoro = views.renderPomodoro();
  const unitSelect = pomodoro.match(/id="pomodoro-unit"[\s\S]*?<\/select>/)?.[0] || "";
  assert.equal((unitSelect.match(/<option/g) || []).length, 11);
});

test("la fuente mostrada cambia con la materia y usa un texto genérico si falta", () => {
  const { context } = buildContext();
  const withSource = createViewRenderers(context).renderSettings();
  assert.match(withSource, /Material fuente: Resumen Maestro Fundamentos de Marketing\.pdf\./);

  const withoutSource = createViewRenderers({
    ...context,
    subject: { id: "otra-materia", title: "Otra materia" },
  }).renderSettings();
  assert.match(withoutSource, /Material fuente: resúmenes de Otra materia\./);
  assert.doesNotMatch(withoutSource, /Resumen_Administracion/);
});

test("escapa identificadores y numeración de contenido al construir templates", () => {
  const { context, units } = buildContext();
  const unit = units[0];
  const section = unit.sections[0];
  unit.id = 'unit-1" onmouseover="alert(1)';
  unit.number = '<img src=x onerror=alert(1)>';
  unit.title = '<img src=x onerror=alert(1)>';
  section.id = 'section-1" onmouseover="alert(1)';
  section.number = '<svg onload=alert(1)>';
  section.title = '<svg onload=alert(1)>';
  context.selectedSection = section.id;

  const content = createViewRenderers(context).renderContent();

  assert.doesNotMatch(content, /<img|<svg|data-toggle-section="[^"]*" onmouseover=/);
  assert.match(content, /data-toggle-section="section-1&quot; onmouseover=&quot;alert\(1\)"/);
  assert.match(content, /&lt;img src=x onerror=alert\(1\)&gt;/);
  assert.match(content, /&lt;svg onload=alert\(1\)&gt;/);
});

test("escapa texto y atributos de flashcards en la vista de repaso", () => {
  const { context, allCards } = buildContext();
  const card = allCards[0];
  card.id = 'card-1" onmouseover="alert(1)';
  card.question = '<img src=x onerror=alert(1)>';
  card.answer = '<svg onload=alert(1)>';
  context.currentCardId = card.id;

  const flashcards = createViewRenderers(context).renderFlashcards();

  assert.doesNotMatch(flashcards, /<img|<svg|data-toggle-favorite="[^"]*" onmouseover=/);
  assert.match(flashcards, /data-toggle-favorite="card-1&quot; onmouseover=&quot;alert\(1\)"/);
  assert.match(flashcards, /&lt;img src=x onerror=alert\(1\)&gt;/);
  assert.match(flashcards, /&lt;svg onload=alert\(1\)&gt;/);
});

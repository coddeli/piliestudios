import test from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_SUBJECT_ID,
  LEGACY_STORAGE_KEY,
  STORAGE_KEY,
  STORAGE_SCHEMA_VERSION,
  ensureSubjectProgress,
  getSubjectProgress,
  initialState,
  loadState,
  loadStorage,
  migrateLegacyState,
  resetState,
  resetSubjectProgress,
  revertToLegacyState,
  rollbackToLegacyStorage,
  saveState,
  updateSubjectProgress,
} from "./storage.js";
import { createPomodoroEngine, PHASE, STATUS } from "./pomodoroEngine.js";
import { buildExamBank, createExam, finishExam, saveExamAnswer, setExamQuestionIndex } from "./exam.js";

const memory = new Map();
globalThis.localStorage = {
  getItem(key) {
    return memory.has(key) ? memory.get(key) : null;
  },
  setItem(key, value) {
    memory.set(key, String(value));
  },
  removeItem(key) {
    memory.delete(key);
  },
};

function withSilencedConsole(fn) {
  const warnings = [];
  const errors = [];
  const originalWarn = console.warn;
  const originalError = console.error;
  console.warn = (...args) => warnings.push(args.map(String).join(" "));
  console.error = (...args) => errors.push(args.map(String).join(" "));
  try {
    return { result: fn(), warnings, errors };
  } finally {
    console.warn = originalWarn;
    console.error = originalError;
  }
}

function makeSampleExams() {
  const units = [{ id: "unit-1", number: "Unidad 1", sections: [{ id: "u1-1-1", number: "1.1", title: "Org" }] }];
  const bank = buildExamBank({
    "u1-1-1": {
      multipleChoice: [{
        id: "u1-1-1-m1",
        question: "Pregunta MC",
        options: ["A", "B", "C"],
        correctIndex: 1,
        explanation: "B",
      }],
      open: [{
        id: "u1-1-1-o1",
        question: "Pregunta abierta",
        reference: "Referencia",
      }],
    },
  }, units);
  let activeExam = createExam(bank, {
    unitIds: ["unit-1"],
    types: ["multipleChoice", "open"],
    questionCount: 2,
  }, { now: 10_000, random: () => 0, id: "active-1" });
  activeExam = saveExamAnswer(activeExam, bank, "u1-1-1-m1", 1);
  activeExam = setExamQuestionIndex(activeExam, 1);

  const completedExam = finishExam(activeExam, bank, 25_000);
  return { bank, activeExam, completedExam };
}

test.beforeEach(() => memory.clear());

test("define las claves y la versión de esquema esperadas", () => {
  assert.equal(LEGACY_STORAGE_KEY, "administracion-study-v1");
  assert.equal(STORAGE_KEY, "piliestudio-study-v2");
  assert.equal(STORAGE_SCHEMA_VERSION, 2);
  assert.equal(DEFAULT_SUBJECT_ID, "administracion");
});

test("migra desde un fixture completo del formato antiguo exclusivamente hacia Administración", () => {
  const { activeExam, completedExam } = makeSampleExams();
  const legacyFixture = {
    completedSections: ["u1-1-1", "u2-2-2"],
    lastSection: "u2-2-2",
    cardHistory: {
      "u1-f1": { rating: "again", reviews: 2, lastReviewedAt: "2026-01-01T00:00:00.000Z" },
      "u1-f2": { rating: "hard", reviews: 1 },
      "u1-f3": { rating: "good", reviews: 3 },
      "u1-f4": { rating: "easy", reviews: 4 },
      "u1-f5": { rating: "bad", reviews: 1 },
    },
    favoriteCards: ["u1-f1", "u1-f3"],
    practice: {
      open: { "u1-1-1-o1": { rating: "known", reviews: 2, draft: "mi borrador" } },
      multipleChoice: { "u1-1-1-m1": { selectedIndex: 1, correct: true, attempts: 1 } },
    },
    examHistory: [completedExam],
    activeExam,
    pomodoro: {
      focusMinutes: 30,
      breakMinutes: 10,
      completedSessions: 2,
      focusedMinutes: 60,
      history: [{
        sessionId: "focus-1",
        startedAt: 1_000,
        endedAt: 61_000,
        focusMs: 60_000,
        plannedMs: 60_000,
        completed: true,
        unitId: "unit-1",
        sectionId: "u1-1-1",
        activity: "Lectura",
        task: "Resumen",
        profileName: "Personalizado",
      }],
      savedProfiles: [{ id: "saved-1", name: "Breve", focusMinutes: 20, shortBreakMinutes: 5, longBreakMinutes: 10, sessionsBeforeLongBreak: 3 }],
      context: { unitId: "unit-1", sectionId: "u1-1-1", activity: "Flashcards", task: "Repaso" },
      dailyGoalMinutes: 90,
      soundEnabled: false,
      notificationsEnabled: true,
      focusMode: true,
    },
    playlistUrl: "https://open.spotify.com/album/abc",
    fontScale: 110,
    theme: "dark",
  };
  localStorage.setItem(LEGACY_STORAGE_KEY, JSON.stringify(legacyFixture));

  const { result: loaded, warnings, errors } = withSilencedConsole(() => loadStorage());
  assert.deepEqual(warnings, []);
  assert.deepEqual(errors, []);
  assert.equal(loaded.migrated, true);
  assert.deepEqual(loaded.warnings, []);
  assert.equal(loaded.state.schemaVersion, 2);
  assert.equal(loaded.state.activeSubjectId, "administracion");
  assert.deepEqual(Object.keys(loaded.state.subjects), ["administracion"]);

  const global = loaded.state.global;
  assert.equal(global.theme, "dark");
  assert.equal(global.fontScale, 110);
  assert.equal(global.playlistUrl, "https://open.spotify.com/album/abc");
  assert.equal(global.pomodoro.config.focusMinutes, 30);
  assert.equal(global.pomodoro.config.shortBreakMinutes, 10);
  assert.equal(global.pomodoro.config.profileId, "custom");
  assert.equal(global.pomodoro.savedProfiles.length, 1);
  assert.equal(global.pomodoro.dailyGoalMinutes, 90);
  assert.equal(global.pomodoro.soundEnabled, false);
  assert.equal(global.pomodoro.notificationsEnabled, true);
  assert.equal(global.pomodoro.focusMode, true);

  const admin = getSubjectProgress(loaded.state, "administracion");
  assert.deepEqual(admin.completedSections, ["u1-1-1", "u2-2-2"]);
  assert.equal(admin.lastSection, "u2-2-2");
  assert.deepEqual(admin.cardHistory["u1-f1"], { rating: "bad", reviews: 2, lastReviewedAt: "2026-01-01T00:00:00.000Z" });
  assert.equal(admin.cardHistory["u1-f2"].rating, "partial");
  assert.equal(admin.cardHistory["u1-f3"].rating, "good");
  assert.equal(admin.cardHistory["u1-f4"].rating, "good");
  assert.equal(admin.cardHistory["u1-f5"].rating, "bad");
  assert.deepEqual(admin.favoriteCards, ["u1-f1", "u1-f3"]);
  assert.deepEqual(admin.practice, legacyFixture.practice);
  assert.deepEqual(admin.examHistory, [completedExam]);
  assert.deepEqual(admin.activeExam, activeExam);
  assert.equal(admin.pomodoro.completedSessions, 2);
  assert.equal(admin.pomodoro.focusedMinutes, 60);
  assert.equal(admin.pomodoro.history.length, 1);
  assert.deepEqual(admin.pomodoro.context, legacyFixture.pomodoro.context);

  // La clave antigua se elimina solo tras verificar la escritura nueva.
  assert.equal(localStorage.getItem(LEGACY_STORAGE_KEY), null);
  assert.ok(localStorage.getItem(STORAGE_KEY));

  // Reversibilidad: se puede reconstruir el formato v1 y revertir el almacenamiento.
  const reverted = revertToLegacyState(loaded.state, "administracion");
  assert.deepEqual(reverted.completedSections, legacyFixture.completedSections);
  assert.deepEqual(reverted.favoriteCards, legacyFixture.favoriteCards);
  assert.deepEqual(reverted.activeExam, activeExam);
  assert.deepEqual(reverted.examHistory, [completedExam]);
  assert.equal(reverted.pomodoro.completedSessions, 2);
  assert.equal(reverted.theme, "dark");

  const rollback = rollbackToLegacyStorage({ removeVersioned: true });
  assert.equal(rollback.verified, true);
  assert.ok(localStorage.getItem(LEGACY_STORAGE_KEY));
  assert.equal(localStorage.getItem(STORAGE_KEY), null);
});

test("migra un fixture v1 mínimo sin datos de práctica ni historial", () => {
  localStorage.setItem(LEGACY_STORAGE_KEY, JSON.stringify({
    completedSections: ["u1-1-1"],
    pomodoro: { focusMinutes: 32, breakMinutes: 7, completedSessions: 9, focusedMinutes: 225 },
  }));

  const { result: loaded, warnings } = withSilencedConsole(() => loadStorage());
  assert.deepEqual(warnings, []);
  const admin = getSubjectProgress(loaded.state, "administracion");
  assert.deepEqual(admin.completedSections, ["u1-1-1"]);
  assert.deepEqual(admin.favoriteCards, []);
  assert.deepEqual(admin.practice, { open: {}, multipleChoice: {} });
  assert.deepEqual(admin.examHistory, []);
  assert.equal(admin.activeExam, null);
  assert.equal(admin.pomodoro.completedSessions, 9);
  assert.equal(admin.pomodoro.focusedMinutes, 225);
  assert.equal(loaded.state.global.pomodoro.config.focusMinutes, 32);
  assert.equal(loaded.state.global.pomodoro.config.shortBreakMinutes, 7);
  assert.equal(loaded.state.global.pomodoro.config.longBreakMinutes, 15);
  assert.equal(loaded.state.global.pomodoro.config.profileId, "custom");
});

test("no borra la clave antigua si falla la verificación de escritura en el nuevo esquema", () => {
  const legacy = { completedSections: ["u1-1-1"], theme: "dark" };
  const failingStorage = {
    data: new Map([[LEGACY_STORAGE_KEY, JSON.stringify(legacy)]]),
    getItem(key) {
      return this.data.has(key) ? this.data.get(key) : null;
    },
    setItem(key, value) {
      if (key === STORAGE_KEY) {
        // Simula una escritura truncada / fallida sin lanzar excepción.
        this.data.set(key, String(value).slice(0, 10));
        return;
      }
      this.data.set(key, String(value));
    },
    removeItem(key) {
      this.data.delete(key);
    },
  };

  const { result: loaded, errors } = withSilencedConsole(() => loadStorage({ storage: failingStorage }));
  assert.equal(loaded.migrated, false);
  assert.ok(loaded.warnings.length > 0);
  assert.ok(errors.length > 0);
  assert.equal(failingStorage.getItem(LEGACY_STORAGE_KEY), JSON.stringify(legacy));
});

test("migración repetida sin duplicar ni perder datos", () => {
  const { completedExam } = makeSampleExams();
  const legacy = {
    completedSections: ["u1-1-1"],
    lastSection: "u1-1-1",
    favoriteCards: ["u1-f1"],
    examHistory: [completedExam],
    pomodoro: {
      completedSessions: 3,
      focusedMinutes: 75,
      history: [{
        sessionId: "focus-dup",
        startedAt: 1_000,
        endedAt: 2_000,
        focusMs: 1_000,
        plannedMs: 1_000,
        completed: true,
      }],
      savedProfiles: [{ id: "p1", name: "Perfil", focusMinutes: 20, shortBreakMinutes: 5, longBreakMinutes: 15, sessionsBeforeLongBreak: 4 }],
    },
  };

  localStorage.setItem(LEGACY_STORAGE_KEY, JSON.stringify(legacy));
  const first = loadStorage();
  assert.equal(first.migrated, true);

  // Segunda carga desde STORAGE_KEY.
  const second = loadStorage();
  assert.equal(second.migrated, false);
  assert.deepEqual(second.state, first.state);

  // Incluso si quedara la clave antigua o se ejecutara migrateLegacyState de nuevo, no duplica ni pisa.
  localStorage.setItem(LEGACY_STORAGE_KEY, JSON.stringify(legacy));
  const third = loadStorage();
  assert.deepEqual(third.state, first.state);

  const repeatedPure = migrateLegacyState(legacy, { existingState: first.state });
  const admin = getSubjectProgress(repeatedPure.state, "administracion");
  assert.deepEqual(admin.completedSections, ["u1-1-1"]);
  assert.deepEqual(admin.favoriteCards, ["u1-f1"]);
  assert.equal(admin.examHistory.length, 1);
  assert.equal(admin.pomodoro.history.length, 1);
  assert.equal(admin.pomodoro.completedSessions, 3);
  assert.equal(admin.pomodoro.focusedMinutes, 75);
  assert.equal(repeatedPure.state.global.pomodoro.savedProfiles.length, 1);
});

test("mantiene dos materias con progreso independiente y restablece solo la elegida o todo", () => {
  let state = initialState("administracion");
  state.global.theme = "dark";
  state.global.fontScale = 120;
  state.global.playlistUrl = "https://open.spotify.com/album/xyz";

  state = updateSubjectProgress(state, "administracion", {
    completedSections: ["u1-1-1"],
    lastSection: "u1-1-1",
    cardHistory: { "u1-f1": { rating: "good", reviews: 1 } },
    favoriteCards: ["u1-f1"],
    practice: { open: { "u1-1-1-o1": { rating: "known", reviews: 1 } }, multipleChoice: {} },
    pomodoro: { completedSessions: 2, focusedMinutes: 50, history: [], context: { unitId: "unit-1", sectionId: "u1-1-1", activity: "Lectura", task: "Admin" } },
  });
  state = updateSubjectProgress(state, "economia", {
    completedSections: ["eco-1-1"],
    lastSection: "eco-1-1",
    cardHistory: { "eco-f1": { rating: "bad", reviews: 1 } },
    favoriteCards: ["eco-f1"],
    practice: { open: {}, multipleChoice: { "eco-1-1-m1": { selectedIndex: 0, correct: true, attempts: 1 } } },
    pomodoro: { completedSessions: 5, focusedMinutes: 125, history: [], context: { unitId: "unit-1", sectionId: "eco-1-1", activity: "Práctica", task: "Eco" } },
  });
  saveState(state);

  const reloaded = loadState();
  const admin = getSubjectProgress(reloaded, "administracion");
  const eco = getSubjectProgress(reloaded, "economia");

  assert.deepEqual(admin.completedSections, ["u1-1-1"]);
  assert.deepEqual(eco.completedSections, ["eco-1-1"]);
  assert.deepEqual(Object.keys(admin.cardHistory), ["u1-f1"]);
  assert.deepEqual(Object.keys(eco.cardHistory), ["eco-f1"]);
  assert.equal(admin.pomodoro.focusedMinutes, 50);
  assert.equal(eco.pomodoro.focusedMinutes, 125);

  // Cambiar solo la materia activa o restablecer una materia no toca la otra ni las preferencias globales.
  const afterResetAdmin = resetSubjectProgress("administracion");
  const adminReset = getSubjectProgress(afterResetAdmin, "administracion");
  const ecoIntact = getSubjectProgress(afterResetAdmin, "economia");
  assert.deepEqual(adminReset.completedSections, []);
  assert.deepEqual(adminReset.cardHistory, {});
  assert.equal(adminReset.pomodoro.focusedMinutes, 0);
  assert.deepEqual(ecoIntact, eco);
  assert.equal(afterResetAdmin.global.theme, "dark");
  assert.equal(afterResetAdmin.global.fontScale, 120);
  assert.equal(afterResetAdmin.global.playlistUrl, "https://open.spotify.com/album/xyz");

  // ensureSubjectProgress usa el id estable sin afectar otras materias.
  ensureSubjectProgress(afterResetAdmin, "contabilidad").completedSections.push("c-1");
  saveState(afterResetAdmin);
  assert.deepEqual(getSubjectProgress(loadState(), "economia").completedSections, ["eco-1-1"]);

  // resetState limpia todo el almacenamiento local (v2 y legacy).
  const fullReset = resetState();
  assert.equal(localStorage.getItem(STORAGE_KEY), null);
  assert.equal(localStorage.getItem(LEGACY_STORAGE_KEY), null);
  assert.equal(fullReset.global.theme, "light");
});

test("mantiene separados los historiales de Logística y Marketing al cambiar de materia activa", () => {
  let state = initialState("logistica-y-transporte");
  state.global.theme = "dark";
  state.global.fontScale = 110;
  state.global.playlistUrl = "https://open.spotify.com/playlist/estudio";
  const { completedExam } = makeSampleExams();

  state = updateSubjectProgress(state, "logistica-y-transporte", {
    completedSections: ["lt-1-1"],
    lastSection: "lt-1-1",
    cardHistory: { "lt-1-1-01": { rating: "good", reviews: 2 } },
    favoriteCards: ["lt-1-1-01"],
    practice: {
      open: { "lt-p-1-1-o1": { rating: "known", reviews: 1 } },
      multipleChoice: { "lt-p-1-1-m1": { selectedIndex: 2, correct: true, attempts: 1 } },
    },
    examHistory: [{ ...completedExam, id: "exam-logistica" }],
    pomodoro: {
      completedSessions: 3,
      focusedMinutes: 75,
      history: [],
      context: { unitId: "unit-1", sectionId: "lt-1-1", activity: "Lectura", task: "Logística" },
    },
  });
  state = updateSubjectProgress(state, "fundamentos-de-marketing", {
    completedSections: ["fm-1-1"],
    lastSection: "fm-1-1",
    cardHistory: { "fm-1-1-01": { rating: "partial", reviews: 1 } },
    favoriteCards: ["fm-1-1-01"],
    practice: {
      open: { "fm-p-1-1-o1": { rating: "partial", reviews: 2 } },
      multipleChoice: { "fm-p-1-1-m1": { selectedIndex: 1, correct: false, attempts: 2 } },
    },
    examHistory: [{ ...completedExam, id: "exam-marketing" }],
    pomodoro: {
      completedSessions: 5,
      focusedMinutes: 125,
      history: [],
      context: { unitId: "unit-1", sectionId: "fm-1-1", activity: "Práctica", task: "Marketing" },
    },
  });
  state = { ...state, activeSubjectId: "fundamentos-de-marketing" };
  saveState(state);

  const reloaded = loadState();
  assert.equal(reloaded.activeSubjectId, "fundamentos-de-marketing");
  const logistica = getSubjectProgress(reloaded, "logistica-y-transporte");
  const marketing = getSubjectProgress(reloaded, "fundamentos-de-marketing");

  assert.deepEqual(logistica.completedSections, ["lt-1-1"]);
  assert.deepEqual(marketing.completedSections, ["fm-1-1"]);
  assert.deepEqual(Object.keys(logistica.cardHistory), ["lt-1-1-01"]);
  assert.deepEqual(Object.keys(marketing.cardHistory), ["fm-1-1-01"]);
  assert.deepEqual(logistica.favoriteCards, ["lt-1-1-01"]);
  assert.deepEqual(marketing.favoriteCards, ["fm-1-1-01"]);
  assert.deepEqual(Object.keys(logistica.practice.open), ["lt-p-1-1-o1"]);
  assert.deepEqual(Object.keys(marketing.practice.open), ["fm-p-1-1-o1"]);
  assert.deepEqual(logistica.examHistory.map((exam) => exam.id), ["exam-logistica"]);
  assert.deepEqual(marketing.examHistory.map((exam) => exam.id), ["exam-marketing"]);
  assert.equal(logistica.pomodoro.focusedMinutes, 75);
  assert.equal(marketing.pomodoro.focusedMinutes, 125);
  assert.equal(reloaded.global.theme, "dark");
  assert.equal(reloaded.global.fontScale, 110);
  assert.equal(reloaded.global.playlistUrl, "https://open.spotify.com/playlist/estudio");

  // Volver a Logística cambia solo la materia activa; Marketing conserva todo su historial.
  saveState({ ...reloaded, activeSubjectId: "logistica-y-transporte" });
  const back = loadState();
  assert.equal(back.activeSubjectId, "logistica-y-transporte");
  assert.deepEqual(getSubjectProgress(back, "fundamentos-de-marketing"), marketing);
  assert.deepEqual(getSubjectProgress(back, "logistica-y-transporte"), logistica);
});

test("sanea estado corrupto o parcial sin errores silenciosos", () => {
  const { completedExam } = makeSampleExams();
  localStorage.setItem(STORAGE_KEY, JSON.stringify({
    schemaVersion: 2,
    activeSubjectId: "administracion",
    global: {
      theme: "oscuro",
      fontScale: "enorme",
      playlistUrl: 42,
      pomodoro: {
        dailyGoalMinutes: 5_000,
        activeSnapshot: { phase: "focus", status: "running" },
      },
    },
    subjects: {
      administracion: {
        completedSections: "no-es-array",
        favoriteCards: ["u1-f1", "u1-f1", "", 4, "u2-f2"],
        practice: {
          open: { "u1-1-1-o1": { rating: "desconocida", draft: "texto" } },
          multipleChoice: { "u1-1-1-m1": { selectedIndex: -1 } },
        },
        examHistory: [completedExam, { id: "damaged", questionIds: [] }, null],
        activeExam: { id: "broken" },
        pomodoro: { completedSessions: -2, focusedMinutes: "nan", history: [{ sessionId: "bad", startedAt: 10, endedAt: 5 }] },
      },
    },
  }));

  const { result: loaded, warnings } = withSilencedConsole(() => loadStorage());
  assert.ok(loaded.warnings.length >= 8);
  assert.equal(warnings.length, loaded.warnings.length);
  assert.equal(loaded.state.global.theme, "light");
  assert.equal(loaded.state.global.fontScale, 100);
  assert.equal(loaded.state.global.playlistUrl, "");
  assert.equal(loaded.state.global.pomodoro.dailyGoalMinutes, 1_440);
  assert.equal(loaded.state.global.pomodoro.activeSnapshot.status, "paused");
  assert.equal(loaded.state.global.pomodoro.activeSnapshot.deadline, null);

  const admin = getSubjectProgress(loaded.state, "administracion");
  assert.deepEqual(admin.completedSections, []);
  assert.deepEqual(admin.favoriteCards, ["u1-f1", "u2-f2"]);
  assert.deepEqual(admin.practice.open["u1-1-1-o1"], { draft: "texto" });
  assert.deepEqual(admin.practice.multipleChoice, {});
  assert.deepEqual(admin.examHistory, [completedExam]);
  assert.equal(admin.activeExam, null);
  assert.equal(admin.pomodoro.completedSessions, 0);
  assert.equal(admin.pomodoro.focusedMinutes, 0);
  assert.deepEqual(admin.pomodoro.history, []);
});

test("reporta JSON inválido y protege versiones futuras sin sobrescribirlas silenciosamente", () => {
  localStorage.setItem(STORAGE_KEY, "{");
  const badJson = withSilencedConsole(() => loadStorage());
  assert.ok(badJson.result.warnings.length > 0);
  assert.ok(badJson.errors.length > 0);
  assert.deepEqual(getSubjectProgress(badJson.result.state, "administracion").completedSections, []);

  const futurePayload = JSON.stringify({ schemaVersion: 99, futureData: true });
  localStorage.setItem(STORAGE_KEY, futurePayload);
  const future = withSilencedConsole(() => loadStorage());
  assert.equal(future.result.readOnly, true);
  assert.ok(future.result.warnings.length > 0);
  assert.ok(future.errors.length > 0);
  assert.equal(localStorage.getItem(STORAGE_KEY), futurePayload);

  // Rechaza claves peligrosas para evitar contaminación de prototipos.
  localStorage.setItem(STORAGE_KEY, '{"schemaVersion":2,"global":{},"subjects":{"__proto__":{"completedSections":["x"]}}}');
  const protoAttempt = withSilencedConsole(() => loadStorage());
  assert.ok(protoAttempt.result.warnings.length > 0);
  assert.equal(Object.prototype.completedSections, undefined);
});

test("conserva correctamente un Pomodoro activo y un simulacro en curso al migrar y recargar", () => {
  const { bank, activeExam } = makeSampleExams();
  const engine = createPomodoroEngine({
    config: { focusMinutes: 25, shortBreakMinutes: 5, longBreakMinutes: 15, sessionsBeforeLongBreak: 4 },
  });
  engine.start(1_000);
  engine.pause(11_000);
  engine.start(21_000);
  const serializedSnapshot = engine.serialize(26_000);

  localStorage.setItem(LEGACY_STORAGE_KEY, JSON.stringify({
    activeExam,
    pomodoro: {
      activeSnapshot: serializedSnapshot,
      context: { unitId: "unit-1", sectionId: "u1-1-1", activity: "Simulacro", task: "Unidad 1" },
    },
  }));

  const migrated = loadStorage();
  assert.equal(migrated.migrated, true);

  // Recarga desde el nuevo esquema versionado.
  const reloaded = loadStorage();
  const globalPomodoro = reloaded.state.global.pomodoro;
  const admin = getSubjectProgress(reloaded.state, "administracion");

  assert.equal(globalPomodoro.activeSnapshot.status, STATUS.RUNNING);
  assert.equal(globalPomodoro.activeSnapshot.phase, PHASE.FOCUS);
  assert.equal(globalPomodoro.activeContext.subjectId, "administracion");
  assert.equal(globalPomodoro.activeContext.unitId, "unit-1");

  const restoredEngine = createPomodoroEngine({
    config: globalPomodoro.config,
    snapshot: globalPomodoro.activeSnapshot,
  });
  assert.equal(restoredEngine.snapshot(30_000).sessionFocusMs, 19_000);
  assert.equal(restoredEngine.snapshot(30_000).remainingMs, 25 * 60_000 - 19_000);

  assert.deepEqual(admin.activeExam, activeExam);
  const finished = finishExam(admin.activeExam, bank, 40_000);
  assert.deepEqual(finished.score, { correct: 1, total: 1, percentage: 100 });
  assert.equal(finished.currentIndex, 1);
});

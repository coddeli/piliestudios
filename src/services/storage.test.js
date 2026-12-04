import test from "node:test";
import assert from "node:assert/strict";
import { STORAGE_KEY, loadState, resetState, saveState } from "./storage.js";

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

test.beforeEach(() => memory.clear());

test("migra el progreso anterior sin perder datos y agrega la práctica vacía", () => {
  const previous = {
    completedSections: ["u1-1-1"],
    lastSection: "u1-1-1",
    cardHistory: { "u1-f1": { rating: "good", reviews: 1 } },
    pomodoro: { focusMinutes: 30, breakMinutes: 10, completedSessions: 2 },
    playlistUrl: "https://open.spotify.com/album/abc",
    fontScale: 110,
    theme: "dark",
  };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(previous));

  const state = loadState();
  assert.deepEqual(state.completedSections, previous.completedSections);
  assert.deepEqual(state.cardHistory, previous.cardHistory);
  assert.equal(state.pomodoro.focusMinutes, 30);
  assert.equal(state.pomodoro.breakMinutes, 10);
  assert.equal(state.pomodoro.completedSessions, 2);
  assert.equal(state.pomodoro.focusedMinutes, 0);
  assert.equal(state.pomodoro.config.focusMinutes, 30);
  assert.equal(state.pomodoro.config.shortBreakMinutes, 10);
  assert.equal(state.pomodoro.config.profileId, "custom");
  assert.deepEqual(state.pomodoro.history, []);
  assert.equal(state.playlistUrl, previous.playlistUrl);
  assert.equal(state.fontScale, 110);
  assert.equal(state.theme, "dark");
  assert.deepEqual(state.favoriteCards, []);
  assert.deepEqual(state.practice, { open: {}, multipleChoice: {} });
  assert.deepEqual(state.examHistory, []);
  assert.equal(state.activeExam, null);
});

test("migra las calificaciones de flashcards al esquema de tres opciones", () => {
  localStorage.setItem(STORAGE_KEY, JSON.stringify({
    cardHistory: {
      "u1-f1": { rating: "again", reviews: 2, lastReviewedAt: "2026-01-01T00:00:00.000Z" },
      "u1-f2": { rating: "hard", reviews: 1 },
      "u1-f3": { rating: "good", reviews: 3 },
      "u1-f4": { rating: "easy", reviews: 4 },
      "u1-f5": { rating: "bad", reviews: 1 },
    },
  }));

  const state = loadState();
  assert.deepEqual(state.cardHistory["u1-f1"], { rating: "bad", reviews: 2, lastReviewedAt: "2026-01-01T00:00:00.000Z" });
  assert.equal(state.cardHistory["u1-f2"].rating, "partial");
  assert.equal(state.cardHistory["u1-f3"].rating, "good");
  assert.equal(state.cardHistory["u1-f4"].rating, "good");
  assert.equal(state.cardHistory["u1-f5"].rating, "bad");
  assert.equal(state.cardHistory["u1-f1"].reviews, 2);
});

test("conserva la práctica ya guardada y sanea estructuras inválidas", () => {
  localStorage.setItem(STORAGE_KEY, JSON.stringify({
    practice: {
      open: { "u1-1-1-o1": { rating: "known", reviews: 2, draft: "texto" } },
      multipleChoice: { "u1-1-1-m1": { selectedIndex: 1, correct: true, attempts: 1 } },
    },
    theme: "oscuro",
    completedSections: "no-es-array",
  }));

  const state = loadState();
  assert.deepEqual(state.practice.open["u1-1-1-o1"], { rating: "known", reviews: 2, draft: "texto" });
  assert.deepEqual(state.practice.multipleChoice["u1-1-1-m1"], { selectedIndex: 1, correct: true, attempts: 1 });
  assert.deepEqual(state.completedSections, []);
  assert.equal(state.theme, "light");
});

test("conserva favoritos guardados y elimina identificadores duplicados o inválidos", () => {
  localStorage.setItem(STORAGE_KEY, JSON.stringify({
    favoriteCards: ["u1-f1", "u1-f1", "", 4, "u2-f2"],
  }));
  assert.deepEqual(loadState().favoriteCards, ["u1-f1", "u2-f2"]);
});

test("conserva simulacros y métricas Pomodoro válidos y descarta registros dañados", () => {
  const activeExam = {
    id: "active-1",
    questionIds: ["u1-1-1-m1"],
    answers: {},
    currentIndex: 0,
    config: { unitIds: ["unit-1"], types: ["multipleChoice"], questionCount: 1 },
  };
  const completedExam = {
    ...activeExam,
    completedAt: "2026-01-02T00:00:00.000Z",
    elapsedMs: 1_000,
    score: { correct: 1, total: 1, percentage: 100 },
    open: { answered: 0, total: 0 },
    byUnit: { "unit-1": { correct: 1, total: 1 } },
  };
  localStorage.setItem(STORAGE_KEY, JSON.stringify({
    activeExam,
    examHistory: [completedExam, { id: "damaged", questionIds: [] }, null],
    pomodoro: { completedSessions: 4, focusedMinutes: 100 },
  }));

  const state = loadState();
  assert.deepEqual(state.activeExam, activeExam);
  assert.deepEqual(state.examHistory, [completedExam]);
  assert.equal(state.pomodoro.completedSessions, 4);
  assert.equal(state.pomodoro.focusedMinutes, 100);
});

test("migra configuraciones Pomodoro antiguas y conserva también las métricas históricas", () => {
  localStorage.setItem(STORAGE_KEY, JSON.stringify({
    completedSections: ["u1-1-1"],
    pomodoro: { focusMinutes: 32, breakMinutes: 7, completedSessions: 9, focusedMinutes: 225 },
  }));
  const state = loadState();
  assert.deepEqual(state.completedSections, ["u1-1-1"]);
  assert.equal(state.pomodoro.completedSessions, 9);
  assert.equal(state.pomodoro.focusedMinutes, 225);
  assert.equal(state.pomodoro.config.focusMinutes, 32);
  assert.equal(state.pomodoro.config.shortBreakMinutes, 7);
  assert.equal(state.pomodoro.config.longBreakMinutes, 15);
  assert.equal(state.pomodoro.config.profileId, "custom");
});

test("guarda, recupera y restablece el estado", () => {
  const state = loadState();
  state.practice = { open: { "u1-1-1-o1": { rating: "partial", reviews: 1 } }, multipleChoice: {} };
  saveState(state);
  assert.deepEqual(loadState().practice, state.practice);

  const reset = resetState();
  assert.deepEqual(reset.practice, { open: {}, multipleChoice: {} });
  assert.deepEqual(reset.examHistory, []);
  assert.equal(reset.activeExam, null);
  assert.equal(reset.pomodoro.focusedMinutes, 0);
  assert.equal(localStorage.getItem(STORAGE_KEY), null);
});

test("devuelve el estado inicial ante JSON inválido", () => {
  localStorage.setItem(STORAGE_KEY, "{");
  const originalError = console.error;
  console.error = () => {};
  try {
    const state = loadState();
    assert.deepEqual(state.practice, { open: {}, multipleChoice: {} });
    assert.deepEqual(state.completedSections, []);
  } finally {
    console.error = originalError;
  }
});

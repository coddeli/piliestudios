import test from "node:test";
import assert from "node:assert/strict";
import { calculateStudyStatistics } from "./statistics.js";

const units = [
  { id: "unit-1", number: "Unidad 1", title: "Organizaciones", sections: [{ id: "s1" }] },
  { id: "unit-2", number: "Unidad 2", title: "Administración", sections: [{ id: "s2" }] },
];

test("deriva tarjetas, práctica, simulacros y concentración del historial existente", () => {
  const stats = calculateStudyStatistics({
    units,
    cards: [
      { id: "c1", unitId: "unit-1" },
      { id: "c2", unitId: "unit-1" },
      { id: "c3", unitId: "unit-2" },
    ],
    cardHistory: { c1: { rating: "good" }, c2: { rating: "partial" }, unknown: { rating: "good" } },
    practice: {
      multipleChoice: { mc1: { correct: true }, mc2: { correct: false } },
      open: { open1: { rating: "known" } },
    },
    practiceBySection: {
      s1: {
        multipleChoice: [{ id: "mc1" }, { id: "mc2" }, { id: "mc3" }],
        open: [{ id: "open1" }, { id: "open2" }],
      },
      s2: { multipleChoice: [], open: [] },
    },
    examHistory: [
      {
        questionIds: ["open1"],
        answers: { open1: { selfRating: "again" } },
        score: { correct: 2, total: 3 },
        byUnit: { "unit-1": { correct: 2, total: 2 }, "unit-2": { correct: 0, total: 1 } },
      },
      {
        questionIds: ["open1"],
        answers: { open1: { selfRating: "known" } },
        score: { correct: 1, total: 1 },
        byUnit: { "unit-1": { correct: 0, total: 1 } },
      },
    ],
    pomodoro: { focusedMinutes: 75, completedSessions: 3 },
  });

  assert.deepEqual(stats.cards, { total: 3, reviewed: 2, mastered: 1, difficult: 1 });
  assert.deepEqual(stats.exams, { completed: 2, scored: 2, correct: 3, total: 4, percentage: 75 });
  assert.deepEqual(stats.focus, { focusedMinutes: 75, completedSessions: 3 });
  assert.deepEqual(stats.units[0], {
    unitId: "unit-1",
    unitNumber: "Unidad 1",
    unitTitle: "Organizaciones",
    cards: { total: 2, reviewed: 2, mastered: 1, difficult: 1 },
    practice: { choicesAnswered: 2, choicesCorrect: 1, openRated: 1, openTotal: 2 },
    exams: { correct: 2, total: 3, percentage: 67, attempts: 2, openTotal: 2, openRated: 2, openAgain: 1, openPartial: 0, openKnown: 1 },
  });
  assert.equal(stats.units[1].exams.percentage, 0);
});

test("no muestra porcentajes ni actividad ficticios cuando todavía no hay historial", () => {
  const stats = calculateStudyStatistics({ units, cards: [] });
  assert.deepEqual(stats.cards, { total: 0, reviewed: 0, mastered: 0, difficult: 0 });
  assert.deepEqual(stats.exams, { completed: 0, scored: 0, correct: 0, total: 0, percentage: null });
  assert.deepEqual(stats.focus, { focusedMinutes: 0, completedSessions: 0 });
  assert.equal(stats.units[0].exams.percentage, null);
});

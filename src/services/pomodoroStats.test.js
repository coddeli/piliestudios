import test from "node:test";
import assert from "node:assert/strict";
import {
  calculatePomodoroStats,
  normalizePomodoroHistory,
  recordPomodoroSession,
} from "./pomodoroStats.js";

test("registra sesiones una sola vez y conserva sesiones interrumpidas", () => {
  const event = {
    type: "focusEnd",
    sessionId: "focus-one",
    startedAt: 1_000,
    endedAt: 31_000,
    focusMs: 25_000,
    plannedMs: 60_000,
    completed: false,
    endReason: "skipped",
  };
  const once = recordPomodoroSession([], event, { unitId: "unit-1", sectionId: "section-1" });
  const twice = recordPomodoroSession(once, event, { unitId: "unit-2" });
  assert.equal(twice.length, 1);
  assert.equal(twice[0].completed, false);
  assert.equal(twice[0].unitId, "unit-1");
});

test("calcula actividad diaria, objetivo, unidad y racha con fechas locales", () => {
  const now = new Date(2026, 3, 5, 12).getTime();
  const today = new Date(2026, 3, 5, 10).getTime();
  const yesterday = new Date(2026, 3, 4, 10).getTime();
  const history = [
    { sessionId: "today", startedAt: today, endedAt: today + 25 * 60_000, focusMs: 25 * 60_000, plannedMs: 25 * 60_000, completed: true, unitId: "unit-1" },
    { sessionId: "yesterday", startedAt: yesterday, endedAt: yesterday + 25 * 60_000, focusMs: 25 * 60_000, plannedMs: 25 * 60_000, completed: true, unitId: "unit-1" },
  ];
  const stats = calculatePomodoroStats(history, { now, dailyGoalMinutes: 50, unitNames: { "unit-1": "Unidad 1" } });
  assert.equal(stats.today.minutes, 25);
  assert.equal(stats.today.goalProgress, 50);
  assert.equal(stats.lastSevenDays.minutes, 50);
  assert.equal(stats.lastSevenDays.daily.length, 7);
  assert.equal(stats.lastSevenDays.daily.at(-1).minutes, 25);
  assert.equal(stats.streakDays, 2);
  assert.deepEqual(stats.byUnit[0], { unitId: "unit-1", unitName: "Unidad 1", minutes: 50 });
});

test("sanea entradas inválidas y deduplica el historial persistido", () => {
  const history = normalizePomodoroHistory([
    { sessionId: "same", startedAt: 2, endedAt: 3, focusMs: 1, completed: true },
    { sessionId: "same", startedAt: 4, endedAt: 5, focusMs: 1, completed: true },
    { sessionId: "bad", startedAt: 5, endedAt: 4, focusMs: 1, completed: true },
  ]);
  assert.equal(history.length, 1);
  assert.equal(history[0].sessionId, "same");
});

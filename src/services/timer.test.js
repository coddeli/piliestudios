import test from "node:test";
import assert from "node:assert/strict";
import { createTimer, formatTime } from "./timer.js";

test("usa timestamps para pausar y reanudar sin perder tiempo restante", () => {
  const timer = createTimer({ focusMinutes: 1, breakMinutes: 5 });
  timer.start(1_000);
  assert.equal(timer.snapshot(16_000).remainingMs, 45_000);
  timer.pause(16_000);
  timer.start(50_000);
  assert.equal(timer.snapshot(55_000).remainingMs, 40_000);
});

test("avanza a descanso y contabiliza sesiones al terminar concentración", () => {
  const timer = createTimer({ focusMinutes: 1, breakMinutes: 5 });
  timer.start(0);
  assert.equal(timer.complete(59_999).phase, "focus");
  const next = timer.complete(60_000);
  assert.equal(next.phase, "break");
  assert.equal(next.sessions, 1);
  assert.equal(next.remainingMs, 300_000);
});

test("restablece fase y sesiones completadas", () => {
  const timer = createTimer({ focusMinutes: 1, breakMinutes: 5, completedSessions: 4 });
  timer.start(0);
  timer.complete(60_000);
  const reset = timer.resetProgress();
  assert.equal(reset.phase, "focus");
  assert.equal(reset.sessions, 0);
  assert.equal(reset.status, "idle");
});

test("formatea el tiempo restante y no muestra un segundo adicional al llegar a cero", () => {
  assert.equal(formatTime(60_000), "01:00");
  assert.equal(formatTime(1), "00:01");
  assert.equal(formatTime(0), "00:00");
});

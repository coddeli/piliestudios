import test from "node:test";
import assert from "node:assert/strict";
import {
  createPomodoroEngine,
  PHASE,
  STATUS,
} from "./pomodoroEngine.js";

const minute = 60_000;

function config(overrides = {}) {
  return {
    focusMs: minute,
    shortBreakMs: 10_000,
    longBreakMs: 30_000,
    sessionsBeforeLongBreak: 2,
    ...overrides,
  };
}

test("inicia, pausa, reanuda y calcula tiempo activo desde timestamps", () => {
  const timer = createPomodoroEngine({ config: config() });
  assert.equal(timer.start(1_000).status, STATUS.RUNNING);
  assert.equal(timer.snapshot(16_000).remainingMs, 45_000);
  assert.equal(timer.pause(16_000).sessionFocusMs, 15_000);
  assert.equal(timer.start(50_000).sessionFocusMs, 15_000);
  assert.equal(timer.snapshot(55_000).sessionFocusMs, 20_000);
  assert.equal(timer.snapshot(55_000).pauseCount, 1);
});

test("reinicia o descarta una fase sin cambiar el conteo de ciclos", () => {
  const timer = createPomodoroEngine({ config: config() });
  timer.start(0);
  timer.pause(10_000);
  assert.equal(timer.resetPhase().remainingMs, minute);
  assert.equal(timer.snapshot().sessionId, null);
  timer.start(20_000);
  timer.pause(25_000);
  assert.equal(timer.discardFocus().sessionId, null);
  assert.equal(timer.snapshot().cycleFocusCompleted, 0);
});

test("completa concentración, registra descanso corto y programa descanso largo", () => {
  const timer = createPomodoroEngine({ config: config() });
  timer.start(0);
  const first = timer.tick(minute);
  assert.equal(first.events[0].completed, true);
  assert.equal(first.events[0].focusMs, minute);
  assert.equal(first.snapshot.phase, PHASE.SHORT_BREAK);
  timer.start(minute);
  timer.tick(minute + 10_000);
  assert.equal(timer.snapshot().phase, PHASE.FOCUS);
  timer.start(minute + 10_000);
  const second = timer.tick(2 * minute + 10_000);
  assert.equal(second.events[0].cycleComplete, false);
  assert.equal(second.snapshot.phase, PHASE.LONG_BREAK);
});

test("finaliza el bloque al llegar al máximo de sesiones", () => {
  const timer = createPomodoroEngine({ config: config({ maxCycles: 1 }) });
  timer.start(0);
  const result = timer.tick(minute);
  assert.equal(result.snapshot.runComplete, true);
  assert.equal(result.events[0].cycleComplete, true);
  assert.equal(timer.start(minute).status, STATUS.IDLE);
  assert.equal(timer.resetRun().runComplete, false);
  assert.equal(timer.snapshot().runFocusCount, 0);
});

test("automatiza cada transición de forma independiente", () => {
  const timer = createPomodoroEngine({ config: config({ autoStartBreak: true, autoStartFocus: false }) });
  timer.start(0);
  const focusEnd = timer.tick(minute);
  assert.equal(focusEnd.events[0].willAutoStart, true);
  assert.equal(focusEnd.snapshot.phase, PHASE.SHORT_BREAK);
  assert.equal(focusEnd.snapshot.status, STATUS.RUNNING);
  const breakEnd = timer.tick(minute + 10_000);
  assert.equal(breakEnd.events[0].willAutoStart, false);
  assert.equal(breakEnd.snapshot.phase, PHASE.FOCUS);
  assert.equal(breakEnd.snapshot.status, STATUS.IDLE);

  timer.setAutomation({ autoStartBreak: false, autoStartFocus: true });
  timer.start(2 * minute);
  const next = timer.tick(3 * minute);
  assert.equal(next.events[0].willAutoStart, false);
  assert.equal(next.snapshot.status, STATUS.IDLE);
});

test("registra una fase interrumpida y salta descansos sin sumar concentración", () => {
  const timer = createPomodoroEngine({ config: config() });
  timer.start(1_000);
  timer.pause(16_000);
  const interrupted = timer.finishFocusEarly(20_000, "finished-early");
  assert.equal(interrupted.event.completed, false);
  assert.equal(interrupted.event.focusMs, 15_000);
  assert.equal(interrupted.event.pauseCount, 1);
  assert.equal(interrupted.snapshot.phase, PHASE.SHORT_BREAK);
  const skipped = timer.skip(21_000);
  assert.equal(skipped.event.type, "breakSkipped");
  assert.equal(skipped.snapshot.phase, PHASE.FOCUS);
  assert.equal(skipped.event.sessionId, undefined);
});

test("restaura una sesión activa y recupera una fase vencida sin doble conteo", () => {
  const timer = createPomodoroEngine({ config: config() });
  timer.start(1_000);
  timer.pause(11_000);
  timer.start(21_000);
  const saved = timer.serialize(26_000);
  const restored = createPomodoroEngine({ snapshot: saved });
  assert.equal(restored.snapshot(30_000).sessionFocusMs, 19_000);
  assert.equal(restored.snapshot(30_000).remainingMs, 41_000);
  const missed = restored.catchUp(72_000);
  assert.equal(missed.events.length, 1);
  assert.equal(missed.events[0].focusMs, minute);
  assert.equal(missed.snapshot.phase, PHASE.SHORT_BREAK);
  assert.equal(missed.snapshot.status, STATUS.IDLE);
  assert.equal(restored.catchUp(80_000).events.length, 0);
});

test("setConfig restablece ciclo y admite perfil reemplazado", () => {
  const timer = createPomodoroEngine({ config: config({ maxCycles: 1 }) });
  timer.start(0);
  timer.tick(minute);
  assert.equal(timer.snapshot().runComplete, true);
  const configured = timer.setConfig(config({ focusMs: 2 * minute, profileId: "extended" }));
  assert.equal(configured.phase, PHASE.FOCUS);
  assert.equal(configured.durationMs, 2 * minute);
  assert.equal(configured.runComplete, false);
  assert.equal(configured.config.profileId, "extended");
});

test("setConfig reemplaza duraciones previas en minutos sin retener milisegundos antiguos", () => {
  const timer = createPomodoroEngine({ config: config() });
  const updated = timer.setConfig({
    focusMinutes: 1,
    shortBreakMinutes: 2,
    longBreakMinutes: 3,
  });
  assert.equal(updated.durationMs, minute);
  assert.equal(updated.config.shortBreakMs, 2 * minute);
  assert.equal(updated.config.longBreakMs, 3 * minute);
});

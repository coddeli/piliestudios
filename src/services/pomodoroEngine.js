/**
 * Motor del Pomodoro.
 *
 * Es un módulo puro: no conoce el DOM, LocalStorage ni los sonidos. Toda la
 * cuenta de tiempo se apoya en marcas de tiempo reales (`Date.now()`), por lo
 * que seguir usando `setInterval` sólo sirve para repintar la interfaz y no
 * para calcular cuánto falta.
 */

export const PHASE = Object.freeze({
  FOCUS: "focus",
  SHORT_BREAK: "shortBreak",
  LONG_BREAK: "longBreak",
});

export const STATUS = Object.freeze({
  IDLE: "idle",
  RUNNING: "running",
  PAUSED: "paused",
});

const MINUTE_MS = 60_000;
const MAX_TRANSITIONS = 50;

function positiveMs(value, fallback) {
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? number : fallback;
}

function integer(value, fallback, minimum = 0, maximum = Number.MAX_SAFE_INTEGER) {
  const number = Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.min(maximum, Math.max(minimum, Math.round(number)));
}

function boolean(value, fallback = false) {
  return typeof value === "boolean" ? value : fallback;
}

export function normalizeEngineConfig(input = {}) {
  return {
    focusMs: positiveMs(input.focusMs, positiveMs(input.focusMinutes, 25) * MINUTE_MS),
    shortBreakMs: positiveMs(input.shortBreakMs, positiveMs(input.shortBreakMinutes ?? input.breakMinutes, 5) * MINUTE_MS),
    longBreakMs: positiveMs(input.longBreakMs, positiveMs(input.longBreakMinutes, 15) * MINUTE_MS),
    sessionsBeforeLongBreak: integer(input.sessionsBeforeLongBreak, 4, 1, 12),
    maxCycles: input.maxCycles == null || input.maxCycles === "" ? null : integer(input.maxCycles, 1, 1, 100),
    autoStartBreak: boolean(input.autoStartBreak, false),
    autoStartFocus: boolean(input.autoStartFocus, false),
    profileId: typeof input.profileId === "string" ? input.profileId : "custom",
    profileName: typeof input.profileName === "string" ? input.profileName : "Personalizado",
  };
}

function validPhase(value) {
  return Object.values(PHASE).includes(value);
}

function validStatus(value) {
  return Object.values(STATUS).includes(value);
}

let sessionCounter = 0;

function nextSessionId(now) {
  sessionCounter += 1;
  return `focus-${now}-${sessionCounter}`;
}

export function phaseLabel(phase) {
  if (phase === PHASE.SHORT_BREAK) return "Descanso corto";
  if (phase === PHASE.LONG_BREAK) return "Descanso largo";
  return "Concentración";
}

export function createPomodoroEngine({ config, snapshot: savedState } = {}) {
  let engineConfig = normalizeEngineConfig(savedState?.config ? { ...savedState.config, ...config } : config || {});

  let phase = PHASE.FOCUS;
  let status = STATUS.IDLE;
  let remainingMs = engineConfig.focusMs;
  let deadline = null;
  let phaseStartedAt = null;
  let lastResumedAt = null;
  let sessionId = null;
  let sessionStartedAt = null;
  let sessionFocusMs = 0;
  let pauseCount = 0;
  let cycleFocusCompleted = 0;
  let runFocusCount = 0;
  let runComplete = false;

  function durationFor(currentPhase) {
    if (currentPhase === PHASE.SHORT_BREAK) return engineConfig.shortBreakMs;
    if (currentPhase === PHASE.LONG_BREAK) return engineConfig.longBreakMs;
    return engineConfig.focusMs;
  }

  function clearSession() {
    sessionId = null;
    sessionStartedAt = null;
    sessionFocusMs = 0;
    pauseCount = 0;
    lastResumedAt = null;
  }

  function resetFocusSession() {
    clearSession();
    phaseStartedAt = null;
  }

  function resetPhaseState(nextPhase) {
    phase = nextPhase;
    status = STATUS.IDLE;
    remainingMs = durationFor(nextPhase);
    deadline = null;
    phaseStartedAt = null;
    resetFocusSession();
  }

  function focusElapsedMs(now = Date.now()) {
    if (phase !== PHASE.FOCUS) return 0;
    if (status === STATUS.RUNNING && lastResumedAt != null) {
      const end = deadline == null ? now : Math.min(now, deadline);
      return Math.max(0, sessionFocusMs + Math.max(0, end - lastResumedAt));
    }
    return Math.max(0, sessionFocusMs);
  }

  function nextPhasePreview() {
    if (phase === PHASE.FOCUS) {
      if (engineConfig.maxCycles && runFocusCount >= engineConfig.maxCycles) return null;
      return cycleFocusCompleted + 1 >= engineConfig.sessionsBeforeLongBreak ? PHASE.LONG_BREAK : PHASE.SHORT_BREAK;
    }
    return PHASE.FOCUS;
  }

  function progress(now = Date.now()) {
    const duration = durationFor(phase);
    const currentRemaining = status === STATUS.RUNNING ? Math.max(0, deadline - now) : remainingMs;
    if (!duration) return 0;
    return Math.min(1, Math.max(0, 1 - currentRemaining / duration));
  }

  function snapshot(now = Date.now()) {
    const currentRemaining = status === STATUS.RUNNING ? Math.max(0, deadline - now) : remainingMs;
    return {
      phase,
      status,
      remainingMs: currentRemaining,
      deadline,
      durationMs: durationFor(phase),
      progress: progress(now),
      phaseStartedAt,
      cycleFocusCompleted,
      sessionsBeforeLongBreak: engineConfig.sessionsBeforeLongBreak,
      runFocusCount,
      maxCycles: engineConfig.maxCycles,
      runComplete,
      sessionId,
      sessionStartedAt,
      sessionFocusMs: focusElapsedMs(now),
      pauseCount,
      nextPhase: nextPhasePreview(),
      config: { ...engineConfig },
    };
  }

  function start(now = Date.now()) {
    if (status === STATUS.RUNNING || runComplete) return snapshot(now);
    if (phase === PHASE.FOCUS && !sessionId) {
      sessionId = nextSessionId(now);
      sessionStartedAt = now;
      sessionFocusMs = 0;
      pauseCount = 0;
    }
    status = STATUS.RUNNING;
    if (phaseStartedAt == null) phaseStartedAt = now;
    deadline = now + remainingMs;
    if (phase === PHASE.FOCUS) lastResumedAt = now;
    return snapshot(now);
  }

  function pause(now = Date.now()) {
    if (status !== STATUS.RUNNING) return snapshot(now);
    remainingMs = Math.max(0, deadline - now);
    if (phase === PHASE.FOCUS) {
      if (lastResumedAt != null) {
        sessionFocusMs += Math.max(0, now - lastResumedAt);
      }
      lastResumedAt = null;
      pauseCount += 1;
    }
    status = STATUS.PAUSED;
    deadline = null;
    return snapshot(now);
  }

  function resetPhase() {
    resetPhaseState(phase);
    return snapshot();
  }

  function discardFocus() {
    if (phase !== PHASE.FOCUS) return snapshot();
    resetPhaseState(PHASE.FOCUS);
    return snapshot();
  }

  function resetRun() {
    cycleFocusCompleted = 0;
    runFocusCount = 0;
    runComplete = false;
    resetPhaseState(PHASE.FOCUS);
    return snapshot();
  }

  function setAutomation(options = {}) {
    if (typeof options.autoStartBreak === "boolean") engineConfig.autoStartBreak = options.autoStartBreak;
    if (typeof options.autoStartFocus === "boolean") engineConfig.autoStartFocus = options.autoStartFocus;
    return snapshot();
  }

  function setConfig(nextConfig = {}) {
    const mergedConfig = { ...engineConfig, ...nextConfig };
    if ("focusMinutes" in nextConfig && !("focusMs" in nextConfig)) delete mergedConfig.focusMs;
    if (("shortBreakMinutes" in nextConfig || "breakMinutes" in nextConfig) && !("shortBreakMs" in nextConfig)) {
      delete mergedConfig.shortBreakMs;
    }
    if ("longBreakMinutes" in nextConfig && !("longBreakMs" in nextConfig)) delete mergedConfig.longBreakMs;
    engineConfig = normalizeEngineConfig(mergedConfig);
    cycleFocusCompleted = 0;
    runFocusCount = 0;
    runComplete = false;
    resetPhaseState(PHASE.FOCUS);
    return snapshot();
  }

  function finishPhase(at, { allowAutoStart = true, reason = "completed" } = {}) {
    const finishedPhase = phase;
    let event;

    if (finishedPhase === PHASE.FOCUS) {
      if (status === STATUS.RUNNING && lastResumedAt != null) {
        sessionFocusMs += Math.max(0, at - lastResumedAt);
      }
      lastResumedAt = null;
      const startedAt = sessionStartedAt ?? Math.max(0, at - engineConfig.focusMs);
      event = {
        type: "focusEnd",
        sessionId: sessionId || nextSessionId(at),
        startedAt,
        endedAt: at,
        plannedMs: engineConfig.focusMs,
        focusMs: Math.max(0, Math.min(engineConfig.focusMs, sessionFocusMs)),
        pauseCount,
        completed: reason === "completed",
        endReason: reason,
        phase: PHASE.FOCUS,
        config: { ...engineConfig },
        willAutoStart: false,
        cycleComplete: false,
      };

      cycleFocusCompleted += 1;
      runFocusCount += 1;

      if (engineConfig.maxCycles && runFocusCount >= engineConfig.maxCycles) {
        runComplete = true;
        resetPhaseState(PHASE.FOCUS);
        event.cycleComplete = true;
        return event;
      }

      const nextPhase = cycleFocusCompleted >= engineConfig.sessionsBeforeLongBreak ? PHASE.LONG_BREAK : PHASE.SHORT_BREAK;
      resetPhaseState(nextPhase);
      if (allowAutoStart && engineConfig.autoStartBreak) {
        start(at);
        event.willAutoStart = true;
      }
      return event;
    }

    const breakPhase = finishedPhase;
    event = {
      type: "breakEnd",
      phase: breakPhase,
      endedAt: at,
      plannedMs: durationFor(breakPhase),
      completed: true,
      config: { ...engineConfig },
      willAutoStart: false,
    };

    if (breakPhase === PHASE.LONG_BREAK) cycleFocusCompleted = 0;
    resetPhaseState(PHASE.FOCUS);
    if (allowAutoStart && engineConfig.autoStartFocus) {
      start(at);
      event.willAutoStart = true;
    }
    return event;
  }

  function finishFocusEarly(now = Date.now(), reason = "finished-early") {
    if (phase !== PHASE.FOCUS) return { snapshot: snapshot(now), event: null };
    if (status === STATUS.RUNNING && lastResumedAt != null) {
      sessionFocusMs += Math.max(0, now - lastResumedAt);
      lastResumedAt = null;
    }
    status = STATUS.PAUSED;
    deadline = null;
    remainingMs = Math.max(0, durationFor(PHASE.FOCUS) - sessionFocusMs);

    const startedAt = sessionStartedAt ?? now;
    const event = {
      type: "focusEnd",
      sessionId: sessionId || nextSessionId(now),
      startedAt,
      endedAt: now,
      plannedMs: engineConfig.focusMs,
      focusMs: Math.max(0, Math.min(engineConfig.focusMs, sessionFocusMs)),
      pauseCount,
      completed: false,
      endReason: reason,
      phase: PHASE.FOCUS,
      config: { ...engineConfig },
      willAutoStart: false,
      cycleComplete: false,
    };

    const nextPhase = cycleFocusCompleted + 1 >= engineConfig.sessionsBeforeLongBreak
      ? PHASE.LONG_BREAK
      : PHASE.SHORT_BREAK;
    resetPhaseState(nextPhase);
    if (engineConfig.autoStartBreak) {
      start(now);
      event.willAutoStart = true;
    }
    return { snapshot: snapshot(now), event };
  }

  function skip(now = Date.now()) {
    if (phase === PHASE.FOCUS) {
      return finishFocusEarly(now, "skipped");
    }

    const skippedPhase = phase;
    if (skippedPhase === PHASE.LONG_BREAK) cycleFocusCompleted = 0;
    resetPhaseState(PHASE.FOCUS);
    const event = {
      type: "breakSkipped",
      phase: skippedPhase,
      endedAt: now,
      config: { ...engineConfig },
      willAutoStart: false,
    };
    if (engineConfig.autoStartFocus) {
      start(now);
      event.willAutoStart = true;
    }
    return { snapshot: snapshot(now), event };
  }

  function tick(now = Date.now(), { allowAutoStart = true, maxTransitions = MAX_TRANSITIONS } = {}) {
    const events = [];
    let transitions = 0;
    while (status === STATUS.RUNNING && deadline != null && now >= deadline && transitions < maxTransitions) {
      const event = finishPhase(deadline, { allowAutoStart, reason: "completed" });
      if (event) events.push(event);
      transitions += 1;
      if (!event?.willAutoStart) break;
    }
    return { snapshot: snapshot(now), events };
  }

  function catchUp(now = Date.now()) {
    if (status !== STATUS.RUNNING || deadline == null || now < deadline) {
      return { snapshot: snapshot(now), events: [] };
    }
    const event = finishPhase(deadline, { allowAutoStart: false, reason: "completed" });
    return { snapshot: snapshot(now), events: event ? [event] : [] };
  }

  function serialize(now = Date.now()) {
    return {
      ...snapshot(now),
      sessionFocusMs: focusElapsedMs(now),
      lastResumedAt: status === STATUS.RUNNING && phase === PHASE.FOCUS ? now : null,
    };
  }

  if (savedState && typeof savedState === "object") {
    phase = validPhase(savedState.phase) ? savedState.phase : PHASE.FOCUS;
    status = validStatus(savedState.status) ? savedState.status : STATUS.IDLE;
    remainingMs = Number.isFinite(savedState.remainingMs) && savedState.remainingMs >= 0
      ? savedState.remainingMs
      : durationFor(phase);
    deadline = Number.isFinite(savedState.deadline) ? savedState.deadline : null;
    phaseStartedAt = Number.isFinite(savedState.phaseStartedAt) ? savedState.phaseStartedAt : null;
    lastResumedAt = Number.isFinite(savedState.lastResumedAt) ? savedState.lastResumedAt : null;
    sessionId = typeof savedState.sessionId === "string" ? savedState.sessionId : null;
    sessionStartedAt = Number.isFinite(savedState.sessionStartedAt) ? savedState.sessionStartedAt : null;
    sessionFocusMs = Number.isFinite(savedState.sessionFocusMs) && savedState.sessionFocusMs >= 0 ? savedState.sessionFocusMs : 0;
    pauseCount = integer(savedState.pauseCount, 0, 0, 10_000);
    cycleFocusCompleted = integer(savedState.cycleFocusCompleted, 0, 0, 10_000);
    runFocusCount = integer(savedState.runFocusCount, 0, 0, 10_000);
    runComplete = savedState.runComplete === true;

    if (status === STATUS.RUNNING && !Number.isFinite(deadline)) {
      status = STATUS.PAUSED;
      deadline = null;
      remainingMs = durationFor(phase);
    }
    if (status === STATUS.RUNNING && lastResumedAt == null && phase === PHASE.FOCUS) {
      // Estado dañado: no podemos reconstruir el tiempo real de la fase.
      lastResumedAt = savedState.sessionStartedAt ?? Date.now();
    }
    if (phase !== PHASE.FOCUS) clearSession();
    if (status === STATUS.IDLE && remainingMs > durationFor(phase)) remainingMs = durationFor(phase);
  }

  return {
    snapshot,
    serialize,
    start,
    pause,
    resetPhase,
    discardFocus,
    resetRun,
    setAutomation,
    setConfig,
    finishFocusEarly,
    skip,
    tick,
    catchUp,
    getConfig: () => ({ ...engineConfig }),
    get phase() { return phase; },
    get status() { return status; },
  };
}

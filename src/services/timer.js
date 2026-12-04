export function createTimer({ focusMinutes = 25, breakMinutes = 5, completedSessions = 0 } = {}) {
  let phase = "focus";
  let status = "idle";
  let remainingMs = focusMinutes * 60_000;
  let deadline = null;
  let focusLength = focusMinutes * 60_000;
  let breakLength = breakMinutes * 60_000;
  let sessions = completedSessions;

  function snapshot(now = Date.now()) {
    const remaining = status === "running" ? Math.max(0, deadline - now) : remainingMs;
    return { phase, status, remainingMs: remaining, sessions, deadline };
  }

  return {
    snapshot,
    start(now = Date.now()) {
      if (status === "running") return snapshot(now);
      status = "running";
      deadline = now + remainingMs;
      return snapshot(now);
    },
    pause(now = Date.now()) {
      if (status === "running") {
        remainingMs = Math.max(0, deadline - now);
        status = "paused";
        deadline = null;
      }
      return snapshot(now);
    },
    reset() {
      status = "idle";
      deadline = null;
      remainingMs = phase === "focus" ? focusLength : breakLength;
      return snapshot();
    },
    resetProgress() {
      phase = "focus";
      status = "idle";
      deadline = null;
      remainingMs = focusLength;
      sessions = 0;
      return snapshot();
    },
    setDurations(focusMinutes, breakMinutes) {
      focusLength = focusMinutes * 60_000;
      breakLength = breakMinutes * 60_000;
      remainingMs = phase === "focus" ? focusLength : breakLength;
      status = "idle";
      deadline = null;
      return snapshot();
    },
    complete(now = Date.now()) {
      if (status !== "running" || now < deadline) return snapshot(now);
      if (phase === "focus") sessions += 1;
      phase = phase === "focus" ? "break" : "focus";
      remainingMs = phase === "focus" ? focusLength : breakLength;
      status = "idle";
      deadline = null;
      return snapshot(now);
    },
  };
}

export function formatTime(milliseconds) {
  const totalSeconds = Math.ceil(milliseconds / 1000);
  return `${String(Math.floor(totalSeconds / 60)).padStart(2, "0")}:${String(totalSeconds % 60).padStart(2, "0")}`;
}

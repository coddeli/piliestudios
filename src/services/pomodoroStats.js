const MAX_HISTORY = 2_000;

function validTimestamp(value) {
  if (typeof value === "number") return Number.isFinite(value) && value >= 0;
  return typeof value === "string" && Number.isFinite(Date.parse(value));
}

function timestampValue(value) {
  return typeof value === "number" ? value : Date.parse(value);
}

function localDateKey(timestamp) {
  const date = new Date(timestamp);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export function sanitizePomodoroSession(input) {
  if (!input || typeof input !== "object" || typeof input.sessionId !== "string"
    || !validTimestamp(input.startedAt) || !validTimestamp(input.endedAt)) return null;
  const startedAt = timestampValue(input.startedAt);
  const endedAt = timestampValue(input.endedAt);
  if (endedAt < startedAt) return null;
  return {
    sessionId: input.sessionId.slice(0, 120),
    startedAt,
    endedAt,
    focusMs: Number.isFinite(input.focusMs) ? Math.max(0, Math.round(input.focusMs)) : 0,
    plannedMs: Number.isFinite(input.plannedMs) ? Math.max(0, Math.round(input.plannedMs)) : 0,
    completed: input.completed === true,
    endReason: typeof input.endReason === "string" ? input.endReason.slice(0, 40) : "completed",
    unitId: typeof input.unitId === "string" ? input.unitId.slice(0, 80) : "",
    sectionId: typeof input.sectionId === "string" ? input.sectionId.slice(0, 120) : "",
    activity: typeof input.activity === "string" ? input.activity.slice(0, 120) : "",
    task: typeof input.task === "string" ? input.task.slice(0, 120) : "",
    profileName: typeof input.profileName === "string" ? input.profileName.slice(0, 60) : "",
  };
}

export function normalizePomodoroHistory(history) {
  if (!Array.isArray(history)) return [];
  const seen = new Set();
  return history
    .map(sanitizePomodoroSession)
    .filter((session) => {
      if (!session || seen.has(session.sessionId)) return false;
      seen.add(session.sessionId);
      return true;
    })
    .sort((left, right) => left.endedAt - right.endedAt)
    .slice(-MAX_HISTORY);
}

export function recordPomodoroSession(history, event, context = {}) {
  if (!event || event.type !== "focusEnd") return normalizePomodoroHistory(history);
  const session = sanitizePomodoroSession({
    ...event,
    ...context,
  });
  if (!session) return normalizePomodoroHistory(history);
  const existing = normalizePomodoroHistory(history);
  if (existing.some((item) => item.sessionId === session.sessionId)) return existing;
  return [...existing, session].slice(-MAX_HISTORY);
}

export function calculatePomodoroStats(history = [], { now = Date.now(), dailyGoalMinutes = 60, unitNames = {} } = {}) {
  const sessions = normalizePomodoroHistory(history);
  const todayKey = localDateKey(now);
  const dayStart = new Date(now);
  dayStart.setHours(0, 0, 0, 0);
  const weekStartDate = new Date(dayStart);
  weekStartDate.setDate(weekStartDate.getDate() - 6);
  const weekStart = weekStartDate.getTime();
  const todaySessions = sessions.filter((session) => localDateKey(session.endedAt) === todayKey);
  const weekSessions = sessions.filter((session) => session.endedAt >= weekStart && session.endedAt <= now);
  const minutes = (list) => Math.round(list.reduce((sum, session) => sum + session.focusMs, 0) / 60_000);
  const daily = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(weekStartDate);
    date.setDate(weekStartDate.getDate() + index);
    const key = localDateKey(date.getTime());
    const dateSessions = weekSessions.filter((session) => localDateKey(session.endedAt) === key);
    return {
      date: key,
      label: date.toLocaleDateString("es-AR", { weekday: "short" }).replace(/\.$/, ""),
      minutes: minutes(dateSessions),
      sessions: dateSessions.length,
    };
  });
  const byUnit = new Map();
  for (const session of sessions) {
    if (!session.unitId || !session.focusMs) continue;
    byUnit.set(session.unitId, (byUnit.get(session.unitId) || 0) + session.focusMs);
  }
  const dailyMinutes = minutes(todaySessions);
  const activeDays = new Set(sessions.filter((session) => session.focusMs > 0).map((session) => localDateKey(session.endedAt)));
  let streakDays = 0;
  const streakCursor = new Date(now);
  streakCursor.setHours(0, 0, 0, 0);
  while (activeDays.has(localDateKey(streakCursor.getTime()))) {
    streakDays += 1;
    streakCursor.setDate(streakCursor.getDate() - 1);
  }
  return {
    today: { minutes: dailyMinutes, sessions: todaySessions.length, goalMinutes: dailyGoalMinutes, goalProgress: dailyGoalMinutes > 0 ? Math.min(100, Math.round((dailyMinutes / dailyGoalMinutes) * 100)) : 0 },
    lastSevenDays: { minutes: minutes(weekSessions), sessions: weekSessions.length, daily },
    streakDays,
    total: { minutes: minutes(sessions), sessions: sessions.filter((session) => session.completed).length, interrupted: sessions.filter((session) => !session.completed).length },
    byUnit: [...byUnit.entries()].map(([unitId, focusMs]) => ({ unitId, unitName: unitNames[unitId] || unitId, minutes: Math.round(focusMs / 60_000) })).sort((left, right) => right.minutes - left.minutes),
    recent: sessions.slice(-8).reverse(),
  };
}

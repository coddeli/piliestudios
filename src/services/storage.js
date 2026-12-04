import { normalizeCardRating } from "./ratings.js";
import {
  BUILT_IN_PROFILES,
  CUSTOM_PROFILE_ID,
  DEFAULT_POMODORO_CONFIG,
  normalizeDurations,
  normalizeSavedProfiles,
} from "./pomodoroProfiles.js";
import { normalizePomodoroHistory } from "./pomodoroStats.js";

const STORAGE_KEY = "administracion-study-v1";

function initialPomodoroState() {
  return {
    ...DEFAULT_POMODORO_CONFIG,
    config: { ...DEFAULT_POMODORO_CONFIG, profileId: "classic", profileName: "Pomodoro clásico" },
    completedSessions: 0,
    focusedMinutes: 0,
    history: [],
    savedProfiles: [],
    activeSnapshot: null,
    context: { unitId: "", sectionId: "", activity: "Lectura", task: "" },
    dailyGoalMinutes: 60,
    soundEnabled: true,
    notificationsEnabled: false,
    focusMode: false,
  };
}

const initialState = () => ({
  completedSections: [],
  lastSection: null,
  cardHistory: {},
  favoriteCards: [],
  practice: { open: {}, multipleChoice: {} },
  examHistory: [],
  activeExam: null,
  pomodoro: initialPomodoroState(),
  playlistUrl: "",
  fontScale: 100,
  theme: "light",
});

function migrateCardHistory(saved) {
  if (!saved || typeof saved !== "object") return {};
  return Object.fromEntries(Object.entries(saved).map(([cardId, entry]) => {
    if (!entry || typeof entry !== "object") return [cardId, entry];
    const rating = normalizeCardRating(entry.rating);
    return [cardId, rating ? { ...entry, rating } : entry];
  }));
}

function isStoredExam(value, completed = false) {
  if (!value || typeof value !== "object" || Array.isArray(value) || typeof value.id !== "string"
    || !Array.isArray(value.questionIds) || !value.questionIds.length
    || !value.questionIds.every((id) => typeof id === "string")
    || !value.answers || typeof value.answers !== "object" || Array.isArray(value.answers)) return false;
  if (!completed) {
    return Number.isInteger(value.currentIndex) && value.currentIndex >= 0 && value.currentIndex < value.questionIds.length;
  }

  const score = value.score;
  const open = value.open;
  return typeof value.completedAt === "string"
    && Number.isFinite(Date.parse(value.completedAt))
    && Number.isInteger(value.elapsedMs) && value.elapsedMs >= 0
    && score && Number.isInteger(score.correct) && Number.isInteger(score.total)
    && score.correct >= 0 && score.total >= score.correct
    && (score.total ? Number.isInteger(score.percentage) && score.percentage >= 0 && score.percentage <= 100 : score.percentage === null)
    && open && Number.isInteger(open.answered) && Number.isInteger(open.total)
    && open.answered >= 0 && open.total >= open.answered
    && value.byUnit && typeof value.byUnit === "object" && !Array.isArray(value.byUnit);
}

export function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
    if (!saved || typeof saved !== "object") return initialState();
    const savedPractice = saved.practice && typeof saved.practice === "object" ? saved.practice : {};
    const savedPomodoro = saved.pomodoro && typeof saved.pomodoro === "object" ? saved.pomodoro : {};
    const legacyDurations = normalizeDurations({
      focusMinutes: savedPomodoro.config?.focusMinutes ?? savedPomodoro.focusMinutes,
      shortBreakMinutes: savedPomodoro.config?.shortBreakMinutes ?? savedPomodoro.breakMinutes,
      longBreakMinutes: savedPomodoro.config?.longBreakMinutes,
      sessionsBeforeLongBreak: savedPomodoro.config?.sessionsBeforeLongBreak,
      maxCycles: savedPomodoro.config?.maxCycles,
    });
    const savedProfiles = normalizeSavedProfiles(savedPomodoro.savedProfiles);
    const matchingBuiltIn = BUILT_IN_PROFILES.find((profile) => (
      profile.focusMinutes === legacyDurations.focusMinutes
      && profile.shortBreakMinutes === legacyDurations.shortBreakMinutes
      && profile.longBreakMinutes === legacyDurations.longBreakMinutes
      && profile.sessionsBeforeLongBreak === legacyDurations.sessionsBeforeLongBreak
    ));
    const profileId = typeof savedPomodoro.config?.profileId === "string"
      ? savedPomodoro.config.profileId
      : matchingBuiltIn?.id || CUSTOM_PROFILE_ID;
    const profile = BUILT_IN_PROFILES.find((item) => item.id === profileId)
      || savedProfiles.find((item) => item.id === profileId);
    const config = {
      ...legacyDurations,
      profileId: profile ? profile.id : CUSTOM_PROFILE_ID,
      profileName: profile?.name || "Personalizado",
      autoStartBreak: savedPomodoro.config?.autoStartBreak === true,
      autoStartFocus: savedPomodoro.config?.autoStartFocus === true,
    };
    const savedContext = savedPomodoro.context && typeof savedPomodoro.context === "object" ? savedPomodoro.context : {};
    return {
      ...initialState(),
      ...saved,
      completedSections: Array.isArray(saved.completedSections) ? saved.completedSections : [],
      cardHistory: migrateCardHistory(saved.cardHistory),
      favoriteCards: Array.isArray(saved.favoriteCards)
        ? [...new Set(saved.favoriteCards.filter((cardId) => typeof cardId === "string" && cardId))]
        : [],
      practice: {
        open: savedPractice.open && typeof savedPractice.open === "object" ? savedPractice.open : {},
        multipleChoice: savedPractice.multipleChoice && typeof savedPractice.multipleChoice === "object"
          ? savedPractice.multipleChoice
          : {},
      },
      examHistory: Array.isArray(saved.examHistory) ? saved.examHistory.filter((exam) => isStoredExam(exam, true)) : [],
      activeExam: isStoredExam(saved.activeExam) ? saved.activeExam : null,
      pomodoro: {
        ...initialPomodoroState(),
        ...savedPomodoro,
        ...legacyDurations,
        config,
        history: normalizePomodoroHistory(savedPomodoro.history),
        savedProfiles,
        activeSnapshot: savedPomodoro.activeSnapshot && typeof savedPomodoro.activeSnapshot === "object"
          ? savedPomodoro.activeSnapshot
          : null,
        activeContext: savedPomodoro.activeContext && typeof savedPomodoro.activeContext === "object"
          ? {
            unitId: typeof savedPomodoro.activeContext.unitId === "string" ? savedPomodoro.activeContext.unitId : "",
            sectionId: typeof savedPomodoro.activeContext.sectionId === "string" ? savedPomodoro.activeContext.sectionId : "",
            activity: typeof savedPomodoro.activeContext.activity === "string" ? savedPomodoro.activeContext.activity.slice(0, 60) : "Lectura",
            task: typeof savedPomodoro.activeContext.task === "string" ? savedPomodoro.activeContext.task.slice(0, 120) : "",
          }
          : null,
        context: {
          unitId: typeof savedContext.unitId === "string" ? savedContext.unitId : "",
          sectionId: typeof savedContext.sectionId === "string" ? savedContext.sectionId : "",
          activity: typeof savedContext.activity === "string" ? savedContext.activity.slice(0, 60) : "Lectura",
          task: typeof savedContext.task === "string" ? savedContext.task.slice(0, 120) : "",
        },
        dailyGoalMinutes: Number.isInteger(savedPomodoro.dailyGoalMinutes) && savedPomodoro.dailyGoalMinutes >= 0
          ? Math.min(1_440, savedPomodoro.dailyGoalMinutes)
          : 60,
        soundEnabled: savedPomodoro.soundEnabled !== false,
        notificationsEnabled: savedPomodoro.notificationsEnabled === true,
        focusMode: savedPomodoro.focusMode === true,
        completedSessions: Number.isInteger(saved.pomodoro?.completedSessions) && saved.pomodoro.completedSessions >= 0
          ? saved.pomodoro.completedSessions
          : 0,
        focusedMinutes: Number.isInteger(saved.pomodoro?.focusedMinutes) && saved.pomodoro.focusedMinutes >= 0
          ? saved.pomodoro.focusedMinutes
          : 0,
      },
      theme: saved.theme === "dark" ? "dark" : "light",
    };
  } catch (error) {
    console.error("No se pudo leer el progreso guardado.", error);
    return initialState();
  }
}

export function saveState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (error) {
    console.error("No se pudo guardar el progreso.", error);
    throw error;
  }
}

export function resetState() {
  localStorage.removeItem(STORAGE_KEY);
  return initialState();
}

export { STORAGE_KEY };

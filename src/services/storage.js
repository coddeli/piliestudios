import { normalizeCardRating } from "./ratings.js";

const STORAGE_KEY = "administracion-study-v1";

const initialState = () => ({
  completedSections: [],
  lastSection: null,
  cardHistory: {},
  favoriteCards: [],
  practice: { open: {}, multipleChoice: {} },
  examHistory: [],
  activeExam: null,
  pomodoro: { focusMinutes: 25, breakMinutes: 5, completedSessions: 0, focusedMinutes: 0 },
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
        ...initialState().pomodoro,
        ...(saved.pomodoro || {}),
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

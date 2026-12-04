const STORAGE_KEY = "administracion-study-v1";

const initialState = () => ({
  completedSections: [],
  lastSection: null,
  cardHistory: {},
  pomodoro: { focusMinutes: 25, breakMinutes: 5, completedSessions: 0 },
  playlistUrl: "",
  fontScale: 100,
  theme: "light",
});

export function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
    if (!saved || typeof saved !== "object") return initialState();
    return {
      ...initialState(),
      ...saved,
      completedSections: Array.isArray(saved.completedSections) ? saved.completedSections : [],
      cardHistory: saved.cardHistory && typeof saved.cardHistory === "object" ? saved.cardHistory : {},
      pomodoro: { ...initialState().pomodoro, ...(saved.pomodoro || {}) },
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

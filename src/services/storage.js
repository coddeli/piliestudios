import { normalizeCardRating } from "./ratings.js";
import {
  BUILT_IN_PROFILES,
  CUSTOM_PROFILE_ID,
  DEFAULT_POMODORO_CONFIG,
  normalizeDurations,
  normalizeSavedProfiles,
} from "./pomodoroProfiles.js";
import { normalizePomodoroHistory } from "./pomodoroStats.js";
import { isOpenRating } from "./practice.js";

const LEGACY_STORAGE_KEY = "administracion-study-v1";
const STORAGE_KEY = "piliestudio-study-v2";
const STORAGE_SCHEMA_VERSION = 2;
const DEFAULT_SUBJECT_ID = "administracion";
const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const VALID_POMODORO_PHASES = new Set(["focus", "shortBreak", "longBreak"]);
const VALID_POMODORO_STATUSES = new Set(["idle", "running", "paused"]);

function isPlainObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function isValidId(value) {
  return typeof value === "string" && value.trim().length > 0 && !FORBIDDEN_KEYS.has(value);
}

function warn(warnings, message) {
  if (warnings) warnings.push(message);
  console.warn(message);
}

function initialGlobalPomodoroState() {
  return {
    ...DEFAULT_POMODORO_CONFIG,
    breakMinutes: DEFAULT_POMODORO_CONFIG.shortBreakMinutes,
    config: {
      ...DEFAULT_POMODORO_CONFIG,
      profileId: "classic",
      profileName: "Pomodoro clásico",
      autoStartBreak: false,
      autoStartFocus: false,
    },
    savedProfiles: [],
    activeSnapshot: null,
    activeContext: null,
    dailyGoalMinutes: 60,
    soundEnabled: true,
    notificationsEnabled: false,
    focusMode: false,
  };
}

function initialSubjectPomodoroState() {
  return {
    completedSessions: 0,
    focusedMinutes: 0,
    history: [],
    context: { unitId: "", sectionId: "", activity: "Lectura", task: "" },
  };
}

export function initialGlobalState() {
  return {
    theme: "light",
    fontScale: 100,
    playlistUrl: "",
    pomodoro: initialGlobalPomodoroState(),
  };
}

export function initialSubjectProgress() {
  return {
    completedSections: [],
    lastSection: null,
    cardHistory: {},
    favoriteCards: [],
    practice: { open: {}, multipleChoice: {} },
    examHistory: [],
    activeExam: null,
    pomodoro: initialSubjectPomodoroState(),
  };
}

export function initialState(subjectId = DEFAULT_SUBJECT_ID) {
  const validSubjectId = isValidId(subjectId) ? subjectId : DEFAULT_SUBJECT_ID;
  return {
    schemaVersion: STORAGE_SCHEMA_VERSION,
    activeSubjectId: validSubjectId,
    global: initialGlobalState(),
    subjects: {
      [validSubjectId]: initialSubjectProgress(),
    },
  };
}

function isStoredExam(value, completed = false) {
  if (!isPlainObject(value) || typeof value.id !== "string" || !value.id.trim()
    || !Array.isArray(value.questionIds) || !value.questionIds.length
    || !value.questionIds.every((id) => typeof id === "string" && id.trim())
    || !isPlainObject(value.answers)) return false;
  if (!completed) {
    return Number.isInteger(value.currentIndex) && value.currentIndex >= 0 && value.currentIndex < value.questionIds.length;
  }

  const score = value.score;
  const open = value.open;
  return typeof value.completedAt === "string"
    && Number.isFinite(Date.parse(value.completedAt))
    && Number.isInteger(value.elapsedMs) && value.elapsedMs >= 0
    && isPlainObject(score) && Number.isInteger(score.correct) && Number.isInteger(score.total)
    && score.correct >= 0 && score.total >= score.correct
    && (score.total ? Number.isInteger(score.percentage) && score.percentage >= 0 && score.percentage <= 100 : score.percentage === null)
    && isPlainObject(open) && Number.isInteger(open.answered) && Number.isInteger(open.total)
    && open.answered >= 0 && open.total >= open.answered
    && isPlainObject(value.byUnit);
}

function sanitizeStringArray(raw, { warnings, label }) {
  if (raw === undefined) return [];
  if (!Array.isArray(raw)) {
    warn(warnings, `${label} no es una lista válida y fue restablecido.`);
    return [];
  }
  const seen = new Set();
  const clean = [];
  for (const item of raw) {
    if (typeof item !== "string" || !item.trim()) {
      warn(warnings, `Se descartó un identificador inválido en ${label}.`);
      continue;
    }
    if (seen.has(item)) {
      warn(warnings, `Se eliminó un identificador duplicado en ${label} (${item}).`);
      continue;
    }
    seen.add(item);
    clean.push(item);
  }
  return clean;
}

function sanitizeCardHistory(raw, { warnings, subjectId }) {
  if (raw === undefined) return {};
  if (!isPlainObject(raw)) {
    warn(warnings, `cardHistory de "${subjectId}" está dañado y fue restablecido.`);
    return {};
  }
  const result = {};
  for (const [cardId, entry] of Object.entries(raw)) {
    if (!isValidId(cardId)) {
      warn(warnings, `Se descartó un identificador inválido en cardHistory de "${subjectId}".`);
      continue;
    }
    if (!isPlainObject(entry)) {
      warn(warnings, `Se descartó la entrada dañada de tarjeta "${cardId}" en "${subjectId}".`);
      continue;
    }
    if (entry.rating !== undefined) {
      const rating = normalizeCardRating(entry.rating);
      if (!rating) {
        warn(warnings, `Calificación inválida en tarjeta "${cardId}" de "${subjectId}"; se saneó.`);
        const { rating: _ignored, ...rest } = entry;
        result[cardId] = rest;
        continue;
      }
      result[cardId] = { ...entry, rating };
      continue;
    }
    result[cardId] = { ...entry };
  }
  return result;
}

function sanitizePractice(raw, { warnings, subjectId }) {
  if (raw === undefined) return { open: {}, multipleChoice: {} };
  if (!isPlainObject(raw)) {
    warn(warnings, `El historial de práctica de "${subjectId}" está dañado y fue restablecido.`);
    return { open: {}, multipleChoice: {} };
  }

  const open = {};
  if (raw.open !== undefined) {
    if (!isPlainObject(raw.open)) {
      warn(warnings, `practice.open de "${subjectId}" está dañado y fue restablecido.`);
    } else {
      for (const [questionId, entry] of Object.entries(raw.open)) {
        if (!isValidId(questionId) || !isPlainObject(entry)) {
          warn(warnings, `Se descartó un registro inválido de pregunta abierta en "${subjectId}".`);
          continue;
        }
        if (entry.rating !== undefined && !isOpenRating(entry.rating)) {
          warn(warnings, `Autoevaluación inválida en pregunta abierta "${questionId}" de "${subjectId}"; se saneó.`);
          const { rating: _ignored, ...rest } = entry;
          open[questionId] = rest;
          continue;
        }
        open[questionId] = { ...entry };
      }
    }
  }

  const multipleChoice = {};
  if (raw.multipleChoice !== undefined) {
    if (!isPlainObject(raw.multipleChoice)) {
      warn(warnings, `practice.multipleChoice de "${subjectId}" está dañado y fue restablecido.`);
    } else {
      for (const [questionId, entry] of Object.entries(raw.multipleChoice)) {
        if (!isValidId(questionId) || !isPlainObject(entry)
          || !Number.isInteger(entry.selectedIndex) || entry.selectedIndex < 0
          || typeof entry.correct !== "boolean") {
          warn(warnings, `Se descartó un registro inválido de multiple choice en "${subjectId}".`);
          continue;
        }
        multipleChoice[questionId] = { ...entry };
      }
    }
  }

  return { open, multipleChoice };
}

function sanitizeExamHistory(raw, { warnings, subjectId }) {
  if (raw === undefined) return [];
  if (!Array.isArray(raw)) {
    warn(warnings, `examHistory de "${subjectId}" está dañado y fue restablecido.`);
    return [];
  }
  const seenIds = new Set();
  const valid = [];
  for (const exam of raw) {
    if (!isStoredExam(exam, true)) {
      warn(warnings, `Se descartó un simulacro dañado en el historial de "${subjectId}".`);
      continue;
    }
    if (seenIds.has(exam.id)) {
      warn(warnings, `Se eliminó un simulacro duplicado (${exam.id}) en "${subjectId}".`);
      continue;
    }
    seenIds.add(exam.id);
    valid.push(exam);
  }
  return valid;
}

function sanitizePomodoroContext(raw, { includeSubject = false, defaultSubjectId = DEFAULT_SUBJECT_ID, warnings, label }) {
  const base = { unitId: "", sectionId: "", activity: "Lectura", task: "" };
  if (raw === undefined || raw === null) {
    return includeSubject ? null : base;
  }
  if (!isPlainObject(raw)) {
    warn(warnings, `${label} está dañado y fue restablecido.`);
    return includeSubject ? null : base;
  }

  const context = {
    unitId: typeof raw.unitId === "string" ? raw.unitId : "",
    sectionId: typeof raw.sectionId === "string" ? raw.sectionId : "",
    activity: typeof raw.activity === "string" ? raw.activity.slice(0, 60) : "Lectura",
    task: typeof raw.task === "string" ? raw.task.slice(0, 120) : "",
  };
  if ((raw.unitId !== undefined && typeof raw.unitId !== "string")
    || (raw.sectionId !== undefined && typeof raw.sectionId !== "string")
    || (raw.activity !== undefined && typeof raw.activity !== "string")
    || (raw.task !== undefined && typeof raw.task !== "string")) {
    warn(warnings, `${label} contenía campos inválidos y fue saneado.`);
  }

  if (includeSubject) {
    if (raw.subjectId !== undefined && !isValidId(raw.subjectId)) {
      warn(warnings, `${label}.subjectId era inválido; se asoció a "${defaultSubjectId}".`);
      context.subjectId = defaultSubjectId;
    } else {
      context.subjectId = isValidId(raw.subjectId) ? raw.subjectId : defaultSubjectId;
    }
  }
  return context;
}

function sanitizeActiveSnapshot(raw, warnings) {
  if (raw === undefined || raw === null) return null;
  if (!isPlainObject(raw)) {
    warn(warnings, "pomodoro.activeSnapshot estaba dañado y fue descartado.");
    return null;
  }
  if (!VALID_POMODORO_PHASES.has(raw.phase) || !VALID_POMODORO_STATUSES.has(raw.status)) {
    warn(warnings, "pomodoro.activeSnapshot tenía fase o estado inválido y fue descartado.");
    return null;
  }
  const snapshot = { ...raw };
  if (snapshot.status === "running" && !Number.isFinite(snapshot.deadline)) {
    warn(warnings, "La sesión Pomodoro activa no tenía fecha límite válida; se pausó para proteger el estado.");
    snapshot.status = "paused";
    snapshot.deadline = null;
  }
  if (snapshot.remainingMs !== undefined && (!Number.isFinite(snapshot.remainingMs) || snapshot.remainingMs < 0)) {
    warn(warnings, "pomodoro.activeSnapshot.remainingMs inválido; se saneó.");
    delete snapshot.remainingMs;
  }
  return snapshot;
}

function sanitizeSubjectPomodoro(raw, { warnings, subjectId }) {
  if (raw === undefined || raw === null) return initialSubjectPomodoroState();
  if (!isPlainObject(raw)) {
    warn(warnings, `El historial Pomodoro de "${subjectId}" estaba dañado y fue restablecido.`);
    return initialSubjectPomodoroState();
  }

  let completedSessions = 0;
  if (raw.completedSessions !== undefined) {
    if (Number.isInteger(raw.completedSessions) && raw.completedSessions >= 0) {
      completedSessions = raw.completedSessions;
    } else {
      warn(warnings, `completedSessions de "${subjectId}" era inválido y se restableció a 0.`);
    }
  }

  let focusedMinutes = 0;
  if (raw.focusedMinutes !== undefined) {
    if (Number.isInteger(raw.focusedMinutes) && raw.focusedMinutes >= 0) {
      focusedMinutes = raw.focusedMinutes;
    } else {
      warn(warnings, `focusedMinutes de "${subjectId}" era inválido y se restableció a 0.`);
    }
  }

  let history = [];
  if (raw.history !== undefined) {
    if (!Array.isArray(raw.history)) {
      warn(warnings, `El historial de sesiones Pomodoro de "${subjectId}" estaba dañado y fue restablecido.`);
    } else {
      history = normalizePomodoroHistory(raw.history);
      if (history.length < raw.history.length) {
        warn(warnings, `Se descartaron o deduplicaron sesiones Pomodoro inválidas en "${subjectId}".`);
      }
    }
  }

  return {
    completedSessions,
    focusedMinutes,
    history,
    context: sanitizePomodoroContext(raw.context, {
      includeSubject: false,
      warnings,
      label: `subjects.${subjectId}.pomodoro.context`,
    }),
  };
}

function sanitizeSubjectProgress(raw, { subjectId, warnings }) {
  if (raw === undefined || raw === null) return initialSubjectProgress();
  if (!isPlainObject(raw)) {
    warn(warnings, `El progreso de "${subjectId}" estaba dañado y fue restablecido.`);
    return initialSubjectProgress();
  }

  let lastSection = null;
  if (raw.lastSection !== undefined && raw.lastSection !== null) {
    if (typeof raw.lastSection === "string" && raw.lastSection.trim()) {
      lastSection = raw.lastSection;
    } else {
      warn(warnings, `lastSection de "${subjectId}" era inválido y fue restablecido.`);
    }
  }

  let activeExam = null;
  if (raw.activeExam !== undefined && raw.activeExam !== null) {
    if (isStoredExam(raw.activeExam, false)) {
      activeExam = raw.activeExam;
    } else {
      warn(warnings, `El simulacro en curso de "${subjectId}" estaba dañado y fue descartado.`);
    }
  }

  return {
    completedSections: sanitizeStringArray(raw.completedSections, {
      warnings,
      label: `completedSections de "${subjectId}"`,
    }),
    lastSection,
    cardHistory: sanitizeCardHistory(raw.cardHistory, { warnings, subjectId }),
    favoriteCards: sanitizeStringArray(raw.favoriteCards, {
      warnings,
      label: `favoriteCards de "${subjectId}"`,
    }),
    practice: sanitizePractice(raw.practice, { warnings, subjectId }),
    examHistory: sanitizeExamHistory(raw.examHistory, { warnings, subjectId }),
    activeExam,
    pomodoro: sanitizeSubjectPomodoro(raw.pomodoro, { warnings, subjectId }),
  };
}

function sanitizeGlobalPomodoro(raw, { defaultSubjectId, isLegacy = false, warnings }) {
  if (raw === undefined || raw === null) return initialGlobalPomodoroState();
  if (!isPlainObject(raw)) {
    warn(warnings, "La configuración Pomodoro estaba dañada y fue restablecida.");
    return initialGlobalPomodoroState();
  }

  if (raw.config !== undefined && !isPlainObject(raw.config)) {
    warn(warnings, "pomodoro.config estaba dañado y se usaron los valores por defecto.");
  }
  const rawConfig = isPlainObject(raw.config) ? raw.config : {};
  const durationInput = {
    focusMinutes: rawConfig.focusMinutes ?? raw.focusMinutes,
    shortBreakMinutes: rawConfig.shortBreakMinutes ?? raw.breakMinutes,
    longBreakMinutes: rawConfig.longBreakMinutes,
    sessionsBeforeLongBreak: rawConfig.sessionsBeforeLongBreak,
    maxCycles: rawConfig.maxCycles,
  };
  const durations = normalizeDurations(durationInput);

  if (durationInput.focusMinutes !== undefined && Number(durationInput.focusMinutes) !== durations.focusMinutes) {
    warn(warnings, "La duración de concentración Pomodoro estaba fuera de rango y fue saneada.");
  }
  if (durationInput.shortBreakMinutes !== undefined && Number(durationInput.shortBreakMinutes) !== durations.shortBreakMinutes) {
    warn(warnings, "La duración de descanso corto Pomodoro estaba fuera de rango y fue saneada.");
  }

  let savedProfiles = [];
  if (raw.savedProfiles !== undefined) {
    if (!Array.isArray(raw.savedProfiles)) {
      warn(warnings, "pomodoro.savedProfiles estaba dañado y fue restablecido.");
    } else {
      savedProfiles = normalizeSavedProfiles(raw.savedProfiles);
      if (savedProfiles.length < raw.savedProfiles.length) {
        warn(warnings, "Se descartaron perfiles Pomodoro inválidos o duplicados.");
      }
    }
  }

  const matchingBuiltIn = BUILT_IN_PROFILES.find((profile) => (
    profile.focusMinutes === durations.focusMinutes
    && profile.shortBreakMinutes === durations.shortBreakMinutes
    && profile.longBreakMinutes === durations.longBreakMinutes
    && profile.sessionsBeforeLongBreak === durations.sessionsBeforeLongBreak
  ));
  const rawProfileId = typeof rawConfig.profileId === "string"
    ? rawConfig.profileId
    : matchingBuiltIn?.id || CUSTOM_PROFILE_ID;
  const profile = BUILT_IN_PROFILES.find((item) => item.id === rawProfileId)
    || savedProfiles.find((item) => item.id === rawProfileId);

  if (rawConfig.autoStartBreak !== undefined && typeof rawConfig.autoStartBreak !== "boolean") {
    warn(warnings, "pomodoro.config.autoStartBreak inválido; se saneó.");
  }
  if (rawConfig.autoStartFocus !== undefined && typeof rawConfig.autoStartFocus !== "boolean") {
    warn(warnings, "pomodoro.config.autoStartFocus inválido; se saneó.");
  }

  const config = {
    ...durations,
    profileId: profile ? profile.id : CUSTOM_PROFILE_ID,
    profileName: profile?.name || "Personalizado",
    autoStartBreak: rawConfig.autoStartBreak === true,
    autoStartFocus: rawConfig.autoStartFocus === true,
  };

  let dailyGoalMinutes = 60;
  if (raw.dailyGoalMinutes !== undefined) {
    if (Number.isInteger(raw.dailyGoalMinutes) && raw.dailyGoalMinutes >= 0) {
      if (raw.dailyGoalMinutes > 1_440) {
        warn(warnings, "pomodoro.dailyGoalMinutes excede el máximo diario y se ajustó a 1440.");
        dailyGoalMinutes = 1_440;
      } else {
        dailyGoalMinutes = raw.dailyGoalMinutes;
      }
    } else {
      warn(warnings, "pomodoro.dailyGoalMinutes inválido; se usó 60.");
    }
  }

  if (raw.soundEnabled !== undefined && typeof raw.soundEnabled !== "boolean") {
    warn(warnings, "pomodoro.soundEnabled inválido; se usó true.");
  }
  if (raw.notificationsEnabled !== undefined && typeof raw.notificationsEnabled !== "boolean") {
    warn(warnings, "pomodoro.notificationsEnabled inválido; se usó false.");
  }
  if (raw.focusMode !== undefined && typeof raw.focusMode !== "boolean") {
    warn(warnings, "pomodoro.focusMode inválido; se usó false.");
  }

  const activeSnapshot = sanitizeActiveSnapshot(raw.activeSnapshot, warnings);
  let activeContext = sanitizePomodoroContext(raw.activeContext, {
    includeSubject: true,
    defaultSubjectId,
    warnings,
    label: "pomodoro.activeContext",
  });

  if (isLegacy && !activeContext && activeSnapshot?.phase === "focus" && activeSnapshot?.sessionId) {
    const fallbackContext = sanitizePomodoroContext(raw.context, {
      includeSubject: true,
      defaultSubjectId,
      warnings,
      label: "pomodoro.context",
    });
    activeContext = fallbackContext || {
      subjectId: defaultSubjectId,
      unitId: "",
      sectionId: "",
      activity: "Lectura",
      task: "",
    };
  }

  return {
    ...durations,
    breakMinutes: durations.shortBreakMinutes,
    config,
    savedProfiles,
    activeSnapshot,
    activeContext,
    dailyGoalMinutes,
    soundEnabled: raw.soundEnabled !== false,
    notificationsEnabled: raw.notificationsEnabled === true,
    focusMode: raw.focusMode === true,
  };
}

function sanitizeGlobalState(raw, { defaultSubjectId, isLegacy = false, warnings }) {
  if (raw === undefined || raw === null) return initialGlobalState();
  if (!isPlainObject(raw)) {
    warn(warnings, "Las preferencias globales estaban dañadas y fueron restablecidas.");
    return initialGlobalState();
  }

  let theme = "light";
  if (raw.theme !== undefined) {
    if (raw.theme === "dark" || raw.theme === "light") {
      theme = raw.theme;
    } else {
      warn(warnings, `Tema guardado inválido (${String(raw.theme)}); se usó "light".`);
    }
  }

  let fontScale = 100;
  if (raw.fontScale !== undefined) {
    if (typeof raw.fontScale === "number" && Number.isFinite(raw.fontScale) && raw.fontScale >= 50 && raw.fontScale <= 200) {
      fontScale = raw.fontScale;
    } else {
      warn(warnings, `Escala tipográfica inválida (${String(raw.fontScale)}); se usó 100.`);
    }
  }

  let playlistUrl = "";
  if (raw.playlistUrl !== undefined) {
    if (typeof raw.playlistUrl === "string") {
      playlistUrl = raw.playlistUrl;
    } else {
      warn(warnings, "El enlace de Spotify guardado era inválido y fue descartado.");
    }
  }

  return {
    theme,
    fontScale,
    playlistUrl,
    pomodoro: sanitizeGlobalPomodoro(raw.pomodoro, { defaultSubjectId, isLegacy, warnings }),
  };
}

function sanitizeRootState(raw, { defaultSubjectId = DEFAULT_SUBJECT_ID, warnings = [] } = {}) {
  const validDefaultSubjectId = isValidId(defaultSubjectId) ? defaultSubjectId : DEFAULT_SUBJECT_ID;
  if (!isPlainObject(raw)) {
    warn(warnings, "La estructura guardada no es un objeto válido y fue restablecida.");
    return initialState(validDefaultSubjectId);
  }

  const subjects = {};
  if (raw.subjects === undefined) {
    warn(warnings, "Falta la sección de materias en el estado guardado; se inicializó vacía.");
  } else if (!isPlainObject(raw.subjects)) {
    warn(warnings, "El mapa de materias guardadas estaba dañado y fue restablecido.");
  } else {
    for (const [subjectId, subjectData] of Object.entries(raw.subjects)) {
      if (!isValidId(subjectId)) {
        warn(warnings, `Se descartó una materia con identificador inválido: "${String(subjectId)}".`);
        continue;
      }
      subjects[subjectId] = sanitizeSubjectProgress(subjectData, { subjectId, warnings });
    }
  }

  if (raw.global === undefined) {
    warn(warnings, "Falta la sección global de preferencias en el estado guardado; se inicializó por defecto.");
  }

  if (!Object.hasOwn(subjects, validDefaultSubjectId)) {
    subjects[validDefaultSubjectId] = initialSubjectProgress();
  }

  let activeSubjectId = validDefaultSubjectId;
  if (raw.activeSubjectId !== undefined) {
    if (isValidId(raw.activeSubjectId)) {
      activeSubjectId = raw.activeSubjectId;
    } else {
      warn(warnings, `activeSubjectId inválido; se usó "${validDefaultSubjectId}".`);
    }
  }
  if (!Object.hasOwn(subjects, activeSubjectId)) {
    subjects[activeSubjectId] = initialSubjectProgress();
  }

  return {
    schemaVersion: STORAGE_SCHEMA_VERSION,
    activeSubjectId,
    global: sanitizeGlobalState(raw.global, { defaultSubjectId: validDefaultSubjectId, isLegacy: false, warnings }),
    subjects,
  };
}

export function migrateLegacyState(legacyRaw, { defaultSubjectId = DEFAULT_SUBJECT_ID, existingState = null } = {}) {
  const warnings = [];
  const validDefaultSubjectId = isValidId(defaultSubjectId) ? defaultSubjectId : DEFAULT_SUBJECT_ID;

  if (!isPlainObject(legacyRaw)) {
    warn(warnings, "El formato anterior guardado no es un objeto válido y no pudo migrarse.");
    const fallback = existingState
      ? sanitizeRootState(existingState, { defaultSubjectId: validDefaultSubjectId, warnings })
      : initialState(validDefaultSubjectId);
    return { state: fallback, warnings };
  }

  const migratedSubject = sanitizeSubjectProgress(legacyRaw, {
    subjectId: validDefaultSubjectId,
    warnings,
  });
  const migratedGlobal = sanitizeGlobalState(legacyRaw, {
    defaultSubjectId: validDefaultSubjectId,
    isLegacy: true,
    warnings,
  });

  if (existingState) {
    const base = sanitizeRootState(existingState, { defaultSubjectId: validDefaultSubjectId, warnings });
    // Migración idempotente: si la materia ya existe en v2, no sobrescribir ni duplicar su progreso.
    if (Object.hasOwn(base.subjects, validDefaultSubjectId)) {
      return { state: base, warnings };
    }
    return {
      state: {
        ...base,
        subjects: {
          ...base.subjects,
          [validDefaultSubjectId]: migratedSubject,
        },
      },
      warnings,
    };
  }

  return {
    state: {
      schemaVersion: STORAGE_SCHEMA_VERSION,
      activeSubjectId: validDefaultSubjectId,
      global: migratedGlobal,
      subjects: {
        [validDefaultSubjectId]: migratedSubject,
      },
    },
    warnings,
  };
}

export function revertToLegacyState(v2State, subjectId = DEFAULT_SUBJECT_ID) {
  const warnings = [];
  const validSubjectId = isValidId(subjectId) ? subjectId : DEFAULT_SUBJECT_ID;
  const clean = sanitizeRootState(v2State, { defaultSubjectId: validSubjectId, warnings });
  const global = clean.global;
  const subject = clean.subjects[validSubjectId] || initialSubjectProgress();
  const activeContext = global.pomodoro.activeContext
    && (!global.pomodoro.activeContext.subjectId || global.pomodoro.activeContext.subjectId === validSubjectId)
    ? {
      unitId: global.pomodoro.activeContext.unitId,
      sectionId: global.pomodoro.activeContext.sectionId,
      activity: global.pomodoro.activeContext.activity,
      task: global.pomodoro.activeContext.task,
    }
    : null;

  return {
    completedSections: [...subject.completedSections],
    lastSection: subject.lastSection,
    cardHistory: structuredClone(subject.cardHistory),
    favoriteCards: [...subject.favoriteCards],
    practice: {
      open: structuredClone(subject.practice.open),
      multipleChoice: structuredClone(subject.practice.multipleChoice),
    },
    examHistory: structuredClone(subject.examHistory),
    activeExam: subject.activeExam ? structuredClone(subject.activeExam) : null,
    pomodoro: {
      ...structuredClone(global.pomodoro),
      activeContext,
      completedSessions: subject.pomodoro.completedSessions,
      focusedMinutes: subject.pomodoro.focusedMinutes,
      history: structuredClone(subject.pomodoro.history),
      context: { ...subject.pomodoro.context },
    },
    playlistUrl: global.playlistUrl,
    fontScale: global.fontScale,
    theme: global.theme,
  };
}

function verifiedWrite(storage, key, data, verifyParsed) {
  const payload = JSON.stringify(data);
  try {
    storage.setItem(key, payload);
    const readBack = storage.getItem(key);
    if (readBack !== payload) {
      return {
        verified: false,
        error: new Error(`La verificación de lectura en "${key}" no coincidió con lo escrito.`),
      };
    }
    const parsed = JSON.parse(readBack);
    if (verifyParsed && !verifyParsed(parsed)) {
      return {
        verified: false,
        error: new Error(`Los datos verificados en "${key}" no superaron la validación de estructura.`),
      };
    }
    return { verified: true, error: null };
  } catch (error) {
    return { verified: false, error };
  }
}

export function loadStorage({ defaultSubjectId = DEFAULT_SUBJECT_ID, storage = globalThis.localStorage } = {}) {
  const warnings = [];
  const validDefaultSubjectId = isValidId(defaultSubjectId) ? defaultSubjectId : DEFAULT_SUBJECT_ID;

  try {
    const rawCurrent = storage.getItem(STORAGE_KEY);
    if (rawCurrent !== null) {
      let parsedCurrent;
      try {
        parsedCurrent = JSON.parse(rawCurrent);
      } catch (error) {
        console.error("No se pudo interpretar el estado guardado en v2.", error);
        warnings.push("El estado guardado en LocalStorage no es JSON válido y fue restablecido.");
        return {
          state: initialState(validDefaultSubjectId),
          warnings,
          migrated: false,
          readOnly: false,
          error,
        };
      }

      if (!isPlainObject(parsedCurrent)) {
        warn(warnings, "El estado guardado no es un objeto válido y fue restablecido.");
        return {
          state: initialState(validDefaultSubjectId),
          warnings,
          migrated: false,
          readOnly: false,
          error: null,
        };
      }

      if (Number.isInteger(parsedCurrent.schemaVersion) && parsedCurrent.schemaVersion > STORAGE_SCHEMA_VERSION) {
        const message = `El progreso guardado usa la versión ${parsedCurrent.schemaVersion}, más reciente que la admitida (${STORAGE_SCHEMA_VERSION}).`;
        console.error(message);
        warnings.push(message);
        return {
          state: initialState(validDefaultSubjectId),
          warnings,
          migrated: false,
          readOnly: true,
          error: new Error(message),
        };
      }

      if (parsedCurrent.schemaVersion !== STORAGE_SCHEMA_VERSION) {
        warn(warnings, `Versión de esquema no válida o ausente (${String(parsedCurrent.schemaVersion)}); se intentó recuperar el estado.`);
        if (!parsedCurrent.global && !parsedCurrent.subjects) {
          const recovered = migrateLegacyState(parsedCurrent, { defaultSubjectId: validDefaultSubjectId });
          warnings.push(...recovered.warnings);
          return {
            state: recovered.state,
            warnings,
            migrated: false,
            readOnly: false,
            error: null,
          };
        }
      }

      const state = sanitizeRootState(parsedCurrent, { defaultSubjectId: validDefaultSubjectId, warnings });
      return { state, warnings, migrated: false, readOnly: false, error: null };
    }

    const rawLegacy = storage.getItem(LEGACY_STORAGE_KEY);
    if (rawLegacy !== null) {
      let parsedLegacy;
      try {
        parsedLegacy = JSON.parse(rawLegacy);
      } catch (error) {
        console.error("No se pudo interpretar el progreso anterior.", error);
        warnings.push("El progreso anterior en LocalStorage no es JSON válido y no pudo migrarse.");
        return {
          state: initialState(validDefaultSubjectId),
          warnings,
          migrated: false,
          readOnly: false,
          error,
        };
      }

      const migrated = migrateLegacyState(parsedLegacy, { defaultSubjectId: validDefaultSubjectId });
      warnings.push(...migrated.warnings);

      const writeCheck = verifiedWrite(
        storage,
        STORAGE_KEY,
        migrated.state,
        (written) => isPlainObject(written)
          && written.schemaVersion === STORAGE_SCHEMA_VERSION
          && isPlainObject(written.global)
          && isPlainObject(written.subjects?.[validDefaultSubjectId]),
      );

      if (!writeCheck.verified) {
        console.error("No se pudo verificar la escritura migrada; se conserva la clave anterior.", writeCheck.error);
        warnings.push("No se pudo confirmar la escritura del nuevo formato; se conservó el almacenamiento anterior.");
        return {
          state: migrated.state,
          warnings,
          migrated: false,
          readOnly: false,
          error: writeCheck.error,
        };
      }

      storage.removeItem(LEGACY_STORAGE_KEY);
      return {
        state: migrated.state,
        warnings,
        migrated: true,
        readOnly: false,
        error: null,
      };
    }

    return {
      state: initialState(validDefaultSubjectId),
      warnings,
      migrated: false,
      readOnly: false,
      error: null,
    };
  } catch (error) {
    console.error("No se pudo leer el progreso guardado.", error);
    warnings.push("No se pudo acceder a LocalStorage para leer el progreso.");
    return {
      state: initialState(validDefaultSubjectId),
      warnings,
      migrated: false,
      readOnly: false,
      error,
    };
  }
}

export function loadState(options) {
  return loadStorage(options).state;
}

export function saveState(state, { storage = globalThis.localStorage } = {}) {
  try {
    const clean = sanitizeRootState(state, { defaultSubjectId: state?.activeSubjectId });
    const writeCheck = verifiedWrite(
      storage,
      STORAGE_KEY,
      clean,
      (written) => isPlainObject(written) && written.schemaVersion === STORAGE_SCHEMA_VERSION,
    );
    if (!writeCheck.verified) {
      throw writeCheck.error;
    }
    return clean;
  } catch (error) {
    console.error("No se pudo guardar el progreso.", error);
    throw error;
  }
}

export function ensureSubjectProgress(state, subjectId) {
  if (!isValidId(subjectId)) {
    throw new RangeError(`Identificador de materia inválido: ${String(subjectId)}`);
  }
  if (!isPlainObject(state.subjects)) state.subjects = {};
  if (!Object.hasOwn(state.subjects, subjectId)) {
    state.subjects[subjectId] = initialSubjectProgress();
  }
  return state.subjects[subjectId];
}

export function getSubjectProgress(state, subjectId) {
  if (!isValidId(subjectId)) {
    throw new RangeError(`Identificador de materia inválido: ${String(subjectId)}`);
  }
  if (isPlainObject(state?.subjects) && Object.hasOwn(state.subjects, subjectId)) {
    return state.subjects[subjectId];
  }
  return initialSubjectProgress();
}

export function updateSubjectProgress(state, subjectId, updater) {
  if (!isValidId(subjectId)) {
    throw new RangeError(`Identificador de materia inválido: ${String(subjectId)}`);
  }
  const current = getSubjectProgress(state, subjectId);
  const nextProgress = typeof updater === "function"
    ? updater(current)
    : { ...current, ...updater };
  const warnings = [];
  const sanitized = sanitizeSubjectProgress(nextProgress, { subjectId, warnings });
  return {
    ...state,
    subjects: {
      ...(isPlainObject(state?.subjects) ? state.subjects : {}),
      [subjectId]: sanitized,
    },
  };
}

export function resetSubjectProgress(subjectId = DEFAULT_SUBJECT_ID, { storage = globalThis.localStorage } = {}) {
  if (!isValidId(subjectId)) {
    throw new RangeError(`Identificador de materia inválido: ${String(subjectId)}`);
  }
  const { state } = loadStorage({ defaultSubjectId: subjectId, storage });
  const clearActivePomodoro = state.global.pomodoro.activeContext?.subjectId === subjectId;
  const next = {
    ...state,
    global: clearActivePomodoro
      ? {
        ...state.global,
        pomodoro: {
          ...state.global.pomodoro,
          activeSnapshot: null,
          activeContext: null,
        },
      }
      : state.global,
    subjects: {
      ...state.subjects,
      [subjectId]: initialSubjectProgress(),
    },
  };
  saveState(next, { storage });
  return next;
}

export function resetState({ storage = globalThis.localStorage } = {}) {
  storage.removeItem(STORAGE_KEY);
  storage.removeItem(LEGACY_STORAGE_KEY);
  return initialState();
}

export function rollbackToLegacyStorage({
  subjectId = DEFAULT_SUBJECT_ID,
  storage = globalThis.localStorage,
  removeVersioned = false,
} = {}) {
  const validSubjectId = isValidId(subjectId) ? subjectId : DEFAULT_SUBJECT_ID;
  const loaded = loadStorage({ defaultSubjectId: validSubjectId, storage });
  const legacyState = revertToLegacyState(loaded.state, validSubjectId);
  const writeCheck = verifiedWrite(
    storage,
    LEGACY_STORAGE_KEY,
    legacyState,
    (written) => isPlainObject(written) && Array.isArray(written.completedSections),
  );
  if (!writeCheck.verified) {
    console.error("No se pudo verificar la reversión al formato anterior.", writeCheck.error);
    throw writeCheck.error;
  }
  if (removeVersioned) {
    storage.removeItem(STORAGE_KEY);
  }
  return {
    legacyState,
    verified: true,
    warnings: loaded.warnings,
  };
}

export {
  DEFAULT_SUBJECT_ID,
  LEGACY_STORAGE_KEY,
  STORAGE_KEY,
  STORAGE_SCHEMA_VERSION,
};

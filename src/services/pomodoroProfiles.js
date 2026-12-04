/**
 * Perfiles de Pomodoro.
 *
 * Los perfiles integrados nunca se guardan en LocalStorage: se resuelven en
 * tiempo de ejecución para poder mejorarlos sin pisar los perfiles propios.
 * Los perfiles personalizados sí se persisten y se sanean al leerlos.
 */

export const BUILT_IN_PROFILES = Object.freeze([
  Object.freeze({
    id: "classic",
    name: "Pomodoro clásico",
    description: "25 min de concentración, 5 de descanso corto y 15 de descanso largo cada 4 sesiones.",
    focusMinutes: 25,
    shortBreakMinutes: 5,
    longBreakMinutes: 15,
    sessionsBeforeLongBreak: 4,
    maxCycles: null,
    builtIn: true,
  }),
  Object.freeze({
    id: "extended",
    name: "Pomodoro extendido",
    description: "50 min de concentración, 10 de descanso corto y 30 de descanso largo cada 4 sesiones.",
    focusMinutes: 50,
    shortBreakMinutes: 10,
    longBreakMinutes: 30,
    sessionsBeforeLongBreak: 4,
    maxCycles: null,
    builtIn: true,
  }),
]);

export const CUSTOM_PROFILE_ID = "custom";

export const DEFAULT_POMODORO_CONFIG = Object.freeze({
  focusMinutes: 25,
  shortBreakMinutes: 5,
  longBreakMinutes: 15,
  sessionsBeforeLongBreak: 4,
  maxCycles: null,
});

function clampInteger(value, minimum, maximum, fallback) {
  const number = Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.min(maximum, Math.max(minimum, Math.round(number)));
}

function optionalCycles(value) {
  if (value === null || value === undefined || value === "") return null;
  const number = Number(value);
  if (!Number.isFinite(number) || number < 1) return null;
  return Math.min(100, Math.round(number));
}

export function normalizeDurations(input = {}) {
  return {
    focusMinutes: clampInteger(input.focusMinutes, 1, 180, DEFAULT_POMODORO_CONFIG.focusMinutes),
    shortBreakMinutes: clampInteger(input.shortBreakMinutes ?? input.breakMinutes, 1, 60, DEFAULT_POMODORO_CONFIG.shortBreakMinutes),
    longBreakMinutes: clampInteger(input.longBreakMinutes, 1, 180, DEFAULT_POMODORO_CONFIG.longBreakMinutes),
    sessionsBeforeLongBreak: clampInteger(input.sessionsBeforeLongBreak, 1, 12, DEFAULT_POMODORO_CONFIG.sessionsBeforeLongBreak),
    maxCycles: optionalCycles(input.maxCycles),
  };
}

export function sanitizeSavedProfile(input, index = 0) {
  if (!input || typeof input !== "object") return null;
  const name = String(input.name || "").trim().slice(0, 60);
  if (!name) return null;
  const durations = normalizeDurations(input);
  const id = typeof input.id === "string" && input.id.trim()
    ? input.id.trim().slice(0, 80)
    : `saved-${index}-${name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "") || "perfil"}`;
  return { id, name, ...durations, builtIn: false };
}

export function normalizeSavedProfiles(profiles) {
  if (!Array.isArray(profiles)) return [];
  const seen = new Set(BUILT_IN_PROFILES.map((profile) => profile.id));
  const result = [];
  profiles.forEach((profile, index) => {
    const clean = sanitizeSavedProfile(profile, index);
    if (!clean || seen.has(clean.id)) return;
    seen.add(clean.id);
    result.push(clean);
  });
  return result;
}

export function allProfiles(savedProfiles = []) {
  return [...BUILT_IN_PROFILES.map((profile) => ({ ...profile })), ...normalizeSavedProfiles(savedProfiles)];
}

export function resolveProfile(profileId, savedProfiles = [], currentConfig = DEFAULT_POMODORO_CONFIG) {
  const builtIn = BUILT_IN_PROFILES.find((profile) => profile.id === profileId);
  if (builtIn) return { ...builtIn };
  const saved = normalizeSavedProfiles(savedProfiles).find((profile) => profile.id === profileId);
  if (saved) return { ...saved };
  return {
    id: CUSTOM_PROFILE_ID,
    name: "Personalizado",
    description: "Duraciones definidas a mano.",
    ...normalizeDurations(currentConfig),
    builtIn: false,
  };
}

export function createSavedProfile(input, existingProfiles = []) {
  const clean = sanitizeSavedProfile({
    ...input,
    id: input?.id,
  }, existingProfiles.length);
  if (!clean) return { profile: null, profiles: normalizeSavedProfiles(existingProfiles), error: "El perfil necesita un nombre." };

  const baseId = clean.id || `saved-${Date.now()}`;
  let id = baseId;
  let suffix = 2;
  const used = new Set([...BUILT_IN_PROFILES.map((profile) => profile.id), ...normalizeSavedProfiles(existingProfiles).map((profile) => profile.id)]);
  while (used.has(id)) {
    id = `${baseId}-${suffix}`;
    suffix += 1;
  }

  const profile = { ...clean, id };
  return {
    profile,
    profiles: [...normalizeSavedProfiles(existingProfiles), profile],
    error: null,
  };
}

export function updateSavedProfile(profiles, id, input) {
  const clean = sanitizeSavedProfile({ ...input, id });
  if (!clean) return { profiles: normalizeSavedProfiles(profiles), profile: null, error: "El perfil necesita un nombre." };
  const exists = normalizeSavedProfiles(profiles).some((profile) => profile.id === id);
  if (!exists) return { profiles: normalizeSavedProfiles(profiles), profile: null, error: "El perfil no existe." };
  return {
    profiles: normalizeSavedProfiles(profiles).map((profile) => (profile.id === id ? clean : profile)),
    profile: clean,
    error: null,
  };
}

export function removeSavedProfile(profiles, id) {
  return normalizeSavedProfiles(profiles).filter((profile) => profile.id !== id);
}

export function configFromProfile(profile) {
  const durations = normalizeDurations(profile);
  return {
    ...durations,
    profileId: profile.id,
    profileName: profile.name,
  };
}

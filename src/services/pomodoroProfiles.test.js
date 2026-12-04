import test from "node:test";
import assert from "node:assert/strict";
import {
  allProfiles,
  BUILT_IN_PROFILES,
  configFromProfile,
  createSavedProfile,
  normalizeDurations,
  normalizeSavedProfiles,
  removeSavedProfile,
  resolveProfile,
  updateSavedProfile,
} from "./pomodoroProfiles.js";

test("expone perfiles clásicos y extendidos con descansos largos", () => {
  assert.deepEqual(BUILT_IN_PROFILES.map(({ id, focusMinutes, shortBreakMinutes, longBreakMinutes }) => ({
    id, focusMinutes, shortBreakMinutes, longBreakMinutes,
  })), [
    { id: "classic", focusMinutes: 25, shortBreakMinutes: 5, longBreakMinutes: 15 },
    { id: "extended", focusMinutes: 50, shortBreakMinutes: 10, longBreakMinutes: 30 },
  ]);
});

test("sanea duraciones y perfiles guardados, conservando nombres y valores válidos", () => {
  assert.deepEqual(normalizeDurations({ focusMinutes: 500, shortBreakMinutes: -3, maxCycles: 0 }), {
    focusMinutes: 180,
    shortBreakMinutes: 1,
    longBreakMinutes: 15,
    sessionsBeforeLongBreak: 4,
    maxCycles: null,
  });
  const { profile, profiles } = createSavedProfile({
    name: "Lectura",
    focusMinutes: 45,
    shortBreakMinutes: 8,
    longBreakMinutes: 20,
    sessionsBeforeLongBreak: 3,
    maxCycles: 6,
  });
  assert.equal(profile.name, "Lectura");
  assert.equal(profiles.length, 1);
  assert.equal(allProfiles(profiles).length, 3);
  assert.deepEqual(normalizeSavedProfiles([...profiles, profiles[0], { name: "" }]), profiles);
});

test("resuelve, actualiza y elimina perfiles personalizados", () => {
  const { profile, profiles } = createSavedProfile({ name: "Intensivo", focusMinutes: 60 });
  assert.deepEqual(configFromProfile(resolveProfile(profile.id, profiles)).focusMinutes, 60);
  const updated = updateSavedProfile(profiles, profile.id, { name: "Repaso", focusMinutes: 35 });
  assert.equal(updated.profile.name, "Repaso");
  assert.equal(updated.profiles[0].focusMinutes, 35);
  assert.deepEqual(removeSavedProfile(updated.profiles, profile.id), []);
  assert.equal(resolveProfile("missing", []).id, "custom");
});

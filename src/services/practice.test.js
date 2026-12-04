import test from "node:test";
import assert from "node:assert/strict";
import {
  OPEN_RATINGS,
  clearChoiceAttempt,
  getPracticeStats,
  isOpenRating,
  recordChoiceAttempt,
  recordOpenAttempt,
  saveOpenDraft,
} from "./practice.js";

test("reconoce solo las autoevaluaciones admitidas", () => {
  assert.equal(isOpenRating("known"), true);
  assert.equal(isOpenRating("correct"), false);
  assert.deepEqual(Object.keys(OPEN_RATINGS), ["again", "partial", "known"]);
});

test("guarda el borrador sin marcar la pregunta como autoevaluada", () => {
  const practice = saveOpenDraft({ open: {}, multipleChoice: {} }, "u1-1-1-o1", "Mi respuesta");
  assert.equal(practice.open["u1-1-1-o1"].draft, "Mi respuesta");
  assert.equal(practice.open["u1-1-1-o1"].rating, undefined);
  assert.deepEqual(
    getPracticeStats(practice, { open: [{ id: "u1-1-1-o1" }], multipleChoice: [] }).open,
    { done: 0, total: 1 },
  );
});

test("registra la autoevaluación y conserva el borrador", () => {
  const practice = recordOpenAttempt(
    saveOpenDraft({ open: {}, multipleChoice: {} }, "u1-1-1-o1", "Mi respuesta"),
    "u1-1-1-o1",
    "partial",
    "2026-01-01T00:00:00.000Z",
  );
  assert.deepEqual(practice.open["u1-1-1-o1"], {
    draft: "Mi respuesta",
    rating: "partial",
    reviews: 1,
    lastReviewedAt: "2026-01-01T00:00:00.000Z",
  });
});

test("acumula repasos y descarta calificaciones inválidas", () => {
  let practice = recordOpenAttempt({ open: {}, multipleChoice: {} }, "u1-1-1-o1", "known", "2026-01-01T00:00:00.000Z");
  practice = recordOpenAttempt(practice, "u1-1-1-o1", "again", "2026-01-02T00:00:00.000Z");
  assert.equal(practice.open["u1-1-1-o1"].reviews, 2);
  assert.equal(practice.open["u1-1-1-o1"].rating, "again");
  const unchanged = recordOpenAttempt(practice, "u1-1-1-o1", "perfect");
  assert.equal(unchanged, practice);
});

test("registra la opción elegida y si fue correcta", () => {
  let practice = recordChoiceAttempt({ open: {}, multipleChoice: {} }, "u1-1-1-m1", 0, 1, "2026-01-01T00:00:00.000Z");
  assert.deepEqual(practice.multipleChoice["u1-1-1-m1"], {
    selectedIndex: 0,
    correct: false,
    attempts: 1,
    lastAttemptAt: "2026-01-01T00:00:00.000Z",
  });
  practice = recordChoiceAttempt(practice, "u1-1-1-m1", 1, 1, "2026-01-02T00:00:00.000Z");
  assert.equal(practice.multipleChoice["u1-1-1-m1"].correct, true);
  assert.equal(practice.multipleChoice["u1-1-1-m1"].attempts, 2);
});

test("permite reintentar un multiple choice y calcula el avance", () => {
  let practice = recordChoiceAttempt({ open: {}, multipleChoice: {} }, "u1-1-1-m1", 0, 1);
  practice = recordChoiceAttempt(practice, "u1-1-1-m2", 1, 1);
  practice = saveOpenDraft(practice, "u1-1-1-o1", "borrador");
  practice = recordOpenAttempt(practice, "u1-1-1-o1", "known");
  const sectionPractice = {
    open: [{ id: "u1-1-1-o1" }, { id: "u1-1-1-o2" }],
    multipleChoice: [{ id: "u1-1-1-m1" }, { id: "u1-1-1-m2" }],
  };
  assert.deepEqual(getPracticeStats(practice, sectionPractice), {
    open: { done: 1, total: 2 },
    multipleChoice: { done: 2, total: 2 },
    done: 3,
    total: 4,
  });
  practice = clearChoiceAttempt(practice, "u1-1-1-m1");
  assert.equal(practice.multipleChoice["u1-1-1-m1"], undefined);
  assert.equal(getPracticeStats(practice, sectionPractice).multipleChoice.done, 1);
});

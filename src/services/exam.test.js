import test from "node:test";
import assert from "node:assert/strict";
import {
  buildExamBank,
  countExamAnswers,
  createExam,
  finishExam,
  getExamQuestionIdsToReview,
  recordExamOpenRating,
  saveExamAnswer,
  setExamQuestionIndex,
} from "./exam.js";

const units = [{
  id: "unit-1",
  number: "Unidad 1",
  sections: [{ id: "u1-1-1", number: "1.1", title: "Organización" }],
}];
const practice = {
  "u1-1-1": {
    multipleChoice: [{
      id: "mc-1",
      question: "Pregunta objetiva",
      options: ["A", "B"],
      correctIndex: 1,
      explanation: "B es correcta.",
    }],
    open: [{ id: "open-1", question: "Pregunta abierta", reference: "Respuesta de referencia." }],
  },
};
const bank = buildExamBank(practice, units);

test("construye el banco a partir de preguntas verificadas y sus secciones", () => {
  assert.equal(bank.length, 2);
  assert.equal(bank[0].unitId, "unit-1");
  assert.equal(bank[0].sectionNumber, "1.1");
  assert.equal(bank[0].type, "multipleChoice");
  assert.equal(bank[1].type, "open");
  assert.throws(() => buildExamBank({ "missing-section": practice["u1-1-1"] }, units), /no pertenece/);
});

test("selecciona preguntas sin duplicar, según unidades, tipo y cantidad", () => {
  const exam = createExam(bank, {
    unitIds: ["unit-1"],
    types: ["multipleChoice", "open"],
    questionCount: 2,
  }, { now: 1_000, random: () => 0, id: "test-exam" });

  assert.equal(exam.id, "test-exam");
  assert.equal(exam.questionIds.length, 2);
  assert.equal(new Set(exam.questionIds).size, 2);
  assert.equal(exam.startedAt, new Date(1_000).toISOString());
  assert.throws(() => createExam(bank, {
    unitIds: ["unit-1"],
    types: ["multipleChoice"],
    questionCount: 2,
  }), /entre 1 y 1/);
});

test("guarda respuestas, conserva el índice y finaliza con puntaje objetivo y detalle por unidad", () => {
  let exam = createExam(bank, {
    unitIds: ["unit-1"],
    types: ["multipleChoice", "open"],
    questionCount: 2,
  }, { now: 1_000, random: () => 0, id: "test-exam" });
  exam = saveExamAnswer(exam, bank, "mc-1", 1);
  exam = saveExamAnswer(exam, bank, "open-1", "Mi respuesta");
  assert.equal(countExamAnswers(exam, bank), 2);
  assert.equal(saveExamAnswer(exam, bank, "mc-1", 9), exam);
  exam = setExamQuestionIndex(exam, 1);
  assert.equal(setExamQuestionIndex(exam, 2), exam);

  const result = finishExam(exam, bank, 5_000);
  assert.deepEqual(result.score, { correct: 1, total: 1, percentage: 100 });
  assert.deepEqual(result.open, { answered: 1, total: 1 });
  assert.deepEqual(result.byUnit["unit-1"], { correct: 1, total: 1, openAnswered: 1, openTotal: 1 });
  assert.equal(result.elapsedMs, 4_000);
});

test("incluye respuestas objetivas sin responder en el denominador y separa autoevaluación", () => {
  const exam = createExam(bank, {
    unitIds: ["unit-1"],
    types: ["multipleChoice", "open"],
    questionCount: 2,
  }, { now: 1_000, random: () => 0, id: "test-exam" });
  const result = finishExam(exam, bank, 2_000);
  assert.deepEqual(result.score, { correct: 0, total: 1, percentage: 0 });
  assert.deepEqual(result.open, { answered: 0, total: 1 });
  assert.deepEqual(getExamQuestionIdsToReview(result, bank).sort(), ["mc-1", "open-1"]);

  const history = recordExamOpenRating([result], result.id, "open-1", "known", 3_000);
  assert.deepEqual(getExamQuestionIdsToReview(history[0], bank), ["mc-1"]);
  assert.equal(history[0].answers["open-1"].selfRatedAt, new Date(3_000).toISOString());
  assert.throws(() => recordExamOpenRating(history, result.id, "open-1", "invalid"), /autoevaluación/);
});

test("un simulacro solo de preguntas abiertas no inventa un porcentaje objetivo", () => {
  const exam = createExam(bank, {
    unitIds: ["unit-1"],
    types: ["open"],
    questionCount: 1,
  }, { now: 1_000, id: "open-exam" });
  const result = finishExam(exam, bank, 2_000);
  assert.deepEqual(result.score, { correct: 0, total: 0, percentage: null });
});

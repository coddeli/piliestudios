import { shuffleCards } from "./flashcards.js";
import { isOpenRating } from "./practice.js";

export const EXAM_QUESTION_TYPES = Object.freeze(["multipleChoice", "open"]);

function getQuestionMap(bank) {
  return new Map(bank.map((question) => [question.id, question]));
}

export function buildExamBank(practiceBySection, units) {
  const sectionMetadata = new Map(
    units.flatMap((unit) => unit.sections.map((section) => [
      section.id,
      {
        unitId: unit.id,
        unitNumber: unit.number,
        sectionNumber: section.number,
        sectionTitle: section.title,
      },
    ])),
  );
  const bank = [];

  for (const [sectionId, practice] of Object.entries(practiceBySection)) {
    const metadata = sectionMetadata.get(sectionId);
    if (!metadata) throw new RangeError(`La práctica ${sectionId} no pertenece a una sección existente.`);

    for (const question of practice.multipleChoice || []) {
      if (!Array.isArray(question.options) || !Number.isInteger(question.correctIndex)
        || question.correctIndex < 0 || question.correctIndex >= question.options.length
        || !question.explanation) {
        throw new TypeError(`La pregunta ${question.id} no tiene una respuesta verificable.`);
      }
      bank.push({
        ...metadata,
        ...question,
        id: question.id,
        sectionId,
        type: "multipleChoice",
        prompt: question.question,
      });
    }

    for (const question of practice.open || []) {
      if (!question.reference) throw new TypeError(`La pregunta abierta ${question.id} no tiene referencia.`);
      bank.push({
        ...metadata,
        ...question,
        id: question.id,
        sectionId,
        type: "open",
        prompt: question.question,
      });
    }
  }

  return bank;
}

export function getEligibleExamQuestions(bank, unitIds, types) {
  const units = new Set(unitIds);
  const selectedTypes = new Set(types);
  return bank.filter((question) => units.has(question.unitId) && selectedTypes.has(question.type));
}

export function createExam(bank, config, { now = Date.now(), random = Math.random, id } = {}) {
  const unitIds = [...new Set(config?.unitIds || [])];
  const types = [...new Set(config?.types || [])];
  if (!unitIds.length || !types.length || types.some((type) => !EXAM_QUESTION_TYPES.includes(type))) {
    throw new RangeError("Elegí al menos una unidad y un tipo de pregunta.");
  }

  const eligible = getEligibleExamQuestions(bank, unitIds, types);
  const questionCount = Number(config.questionCount);
  if (!Number.isInteger(questionCount) || questionCount < 1 || questionCount > eligible.length) {
    throw new RangeError(`La cantidad debe estar entre 1 y ${eligible.length}.`);
  }

  const chosen = shuffleCards(eligible, random).slice(0, questionCount);
  const uniqueId = id || `exam-${globalThis.crypto?.randomUUID?.() || `${now}-${Math.random().toString(36).slice(2)}`}`;
  return {
    id: uniqueId,
    startedAt: new Date(now).toISOString(),
    config: { unitIds, types, questionCount },
    questionIds: chosen.map((question) => question.id),
    answers: {},
    currentIndex: 0,
  };
}

export function saveExamAnswer(exam, bank, questionId, answer) {
  const question = getQuestionMap(bank).get(questionId);
  if (!exam || !exam.questionIds.includes(questionId) || !question) return exam;

  let savedAnswer;
  if (question.type === "multipleChoice") {
    if (!Number.isInteger(answer) || answer < 0 || answer >= question.options.length) return exam;
    savedAnswer = { selectedIndex: answer };
  } else {
    savedAnswer = { text: String(answer ?? "") };
  }

  return { ...exam, answers: { ...exam.answers, [questionId]: savedAnswer } };
}

export function setExamQuestionIndex(exam, index) {
  if (!exam || !Number.isInteger(index) || index < 0 || index >= exam.questionIds.length) return exam;
  return { ...exam, currentIndex: index };
}

export function countExamAnswers(exam, bank) {
  const questionMap = getQuestionMap(bank);
  return exam.questionIds.reduce((count, id) => {
    const question = questionMap.get(id);
    const answer = exam.answers?.[id];
    if (question?.type === "multipleChoice" && Number.isInteger(answer?.selectedIndex)) return count + 1;
    if (question?.type === "open" && answer?.text?.trim()) return count + 1;
    return count;
  }, 0);
}

export function finishExam(exam, bank, now = Date.now()) {
  if (!exam || !Array.isArray(exam.questionIds) || !exam.questionIds.length) {
    throw new TypeError("No hay un simulacro activo para finalizar.");
  }
  const questionMap = getQuestionMap(bank);
  const byUnit = {};
  let correct = 0;
  let total = 0;
  let openAnswered = 0;
  let openTotal = 0;

  for (const id of exam.questionIds) {
    const question = questionMap.get(id);
    if (!question) throw new RangeError(`No se encuentra la pregunta ${id} del simulacro.`);
    const result = byUnit[question.unitId] ||= { correct: 0, total: 0, openAnswered: 0, openTotal: 0 };
    const answer = exam.answers?.[id];

    if (question.type === "multipleChoice") {
      total += 1;
      result.total += 1;
      if (answer?.selectedIndex === question.correctIndex) {
        correct += 1;
        result.correct += 1;
      }
    } else {
      openTotal += 1;
      result.openTotal += 1;
      if (answer?.text?.trim()) {
        openAnswered += 1;
        result.openAnswered += 1;
      }
    }
  }

  const startedAt = Date.parse(exam.startedAt);
  return {
    ...exam,
    completedAt: new Date(now).toISOString(),
    elapsedMs: Number.isFinite(startedAt) ? Math.max(0, now - startedAt) : 0,
    score: { correct, total, percentage: total ? Math.round((correct / total) * 100) : null },
    open: { answered: openAnswered, total: openTotal },
    byUnit,
  };
}

export function recordExamOpenRating(history, examId, questionId, rating, now = Date.now()) {
  if (!isOpenRating(rating)) throw new RangeError("La autoevaluación no es válida.");
  const exams = Array.isArray(history) ? history : [];
  return exams.map((exam) => {
    if (exam.id !== examId || !exam.questionIds.includes(questionId)) return exam;
    const previous = exam.answers?.[questionId] || { text: "" };
    return {
      ...exam,
      answers: {
        ...exam.answers,
        [questionId]: { ...previous, selfRating: rating, selfRatedAt: new Date(now).toISOString() },
      },
    };
  });
}

export function getExamQuestionIdsToReview(exam, bank) {
  const questionMap = getQuestionMap(bank);
  return exam.questionIds.filter((id) => {
    const question = questionMap.get(id);
    const answer = exam.answers?.[id];
    if (question?.type === "multipleChoice") return answer?.selectedIndex !== question.correctIndex;
    return answer?.selfRating !== "known";
  });
}

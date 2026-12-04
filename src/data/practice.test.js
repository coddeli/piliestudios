import test from "node:test";
import assert from "node:assert/strict";
import unit1 from "./units/unit-1.js";
import unit2 from "./units/unit-2.js";
import unit3 from "./units/unit-3.js";
import unit4 from "./units/unit-4.js";
import cards1 from "./flashcards/unit-1.js";
import cards2 from "./flashcards/unit-2.js";
import cards3 from "./flashcards/unit-3.js";
import cards4 from "./flashcards/unit-4.js";
import practice1 from "./practice/unit-1.js";
import practice2 from "./practice/unit-2.js";
import practice3 from "./practice/unit-3.js";
import practice4 from "./practice/unit-4.js";

const units = [unit1, unit2, unit3, unit4];
const sections = units.flatMap((unit) => unit.sections);
const cards = [cards1, cards2, cards3, cards4].flat();
const practice = { ...practice1, ...practice2, ...practice3, ...practice4 };

test("la práctica cubre exactamente los apartados existentes", () => {
  assert.deepEqual(
    Object.keys(practice).sort(),
    sections.map((section) => section.id).sort(),
  );
});

test("cada apartado reutiliza al menos una flashcard y ofrece preguntas abiertas y multiple choice", () => {
  for (const section of sections) {
    const sectionCards = cards.filter((card) => card.sectionId === section.id);
    const current = practice[section.id];
    assert.ok(sectionCards.length >= 1, `${section.id} no tiene flashcards`);
    assert.ok(current.open.length >= 2, `${section.id} tiene menos de dos preguntas abiertas`);
    assert.ok(current.multipleChoice.length >= 2, `${section.id} tiene menos de dos preguntas multiple choice`);
    assert.equal(current.flashcards, undefined, `${section.id} no debe duplicar flashcards en la práctica`);
  }
});

test("todas las actividades están vinculadas al apartado que las declara", () => {
  const ids = new Set();
  for (const section of sections) {
    const current = practice[section.id];
    for (const question of [...current.open, ...current.multipleChoice]) {
      assert.ok(question.id.startsWith(`${section.id}-`), `${question.id} debería empezar con ${section.id}-`);
      assert.ok(!ids.has(question.id), `id duplicado: ${question.id}`);
      ids.add(question.id);
      assert.ok(question.question.trim().length > 0, `${question.id} no tiene enunciado`);
    }
  }
});

test("las preguntas abiertas tienen referencia para autoevaluarse", () => {
  for (const section of sections) {
    for (const question of practice[section.id].open) {
      assert.ok(question.reference.trim().length > 0, `${question.id} no tiene referencia`);
      assert.equal(question.correctIndex, undefined, `${question.id} no debe tener corrección automática`);
    }
  }
});

test("cada multiple choice tiene opciones, una respuesta válida y explicación", () => {
  for (const section of sections) {
    for (const question of practice[section.id].multipleChoice) {
      assert.ok(question.options.length >= 3, `${question.id} necesita al menos tres opciones`);
      assert.equal(new Set(question.options).size, question.options.length, `${question.id} repite opciones`);
      assert.ok(Number.isInteger(question.correctIndex), `${question.id} no tiene correctIndex entero`);
      assert.ok(question.correctIndex >= 0 && question.correctIndex < question.options.length, `${question.id} tiene un índice fuera de rango`);
      assert.ok(question.explanation.trim().length > 0, `${question.id} no explica la respuesta`);
    }
  }
});

test("las flashcards existentes no se duplican como preguntas nuevas", () => {
  const cardQuestions = new Set(cards.map((card) => card.question.trim().toLowerCase()));
  for (const current of Object.values(practice)) {
    for (const question of [...current.open, ...current.multipleChoice]) {
      assert.ok(!cardQuestions.has(question.question.trim().toLowerCase()), `pregunta duplicada de flashcard: ${question.id}`);
    }
  }
});

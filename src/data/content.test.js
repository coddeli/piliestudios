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

const units = [unit1, unit2, unit3, unit4];
const cards = [cards1, cards2, cards3, cards4].flat();

test("mantiene las cuatro unidades y la numeración documentada, sin completar huecos", () => {
  assert.deepEqual(units.map((unit) => unit.sections.map((section) => section.number)), [
    ["1.1", "1.2", "1.3", "1.4", "1.5", "1.6", "1.7", "1.8"],
    ["2.2", "2.3", "2.4", "2.5", "2.6"],
    ["3.1", "3.2", "3.3", "3.4", "3.5"],
    ["4.1", "4.2", "4.4", "4.5"],
  ]);
  assert.match(unit2.note, /2\.1/);
  assert.match(unit4.note, /4\.3/);
});

test("cada flashcard refiere a un apartado existente y tiene pregunta y respuesta", () => {
  const sectionIds = new Set(units.flatMap((unit) => unit.sections.map((section) => section.id)));
  assert.equal(new Set(cards.map((card) => card.id)).size, cards.length);
  for (const card of cards) {
    assert.ok(sectionIds.has(card.sectionId), `apartado inexistente en ${card.id}`);
    assert.ok(card.question.length > 10);
    assert.ok(card.answer.length > 20);
  }
});

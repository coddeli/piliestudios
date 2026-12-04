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

test("conserva los identificadores estables de unidades y apartados", () => {
  assert.deepEqual(units.map((unit) => unit.id), ["unit-1", "unit-2", "unit-3", "unit-4"]);
  assert.deepEqual(units.map((unit) => unit.sections.map((section) => section.id)), [
    ["u1-1-1", "u1-1-2", "u1-1-3", "u1-1-4", "u1-1-5", "u1-1-6", "u1-1-7", "u1-1-8"],
    ["u2-2-2", "u2-2-3", "u2-2-4", "u2-2-5", "u2-2-6"],
    ["u3-3-1", "u3-3-2", "u3-3-3", "u3-3-4", "u3-3-5"],
    ["u4-4-1", "u4-4-2", "u4-4-4", "u4-4-5"],
  ]);
  const sectionIds = units.flatMap((unit) => unit.sections.map((section) => section.id));
  assert.equal(new Set(sectionIds).size, sectionIds.length);
});

test("conserva los identificadores estables de las flashcards", () => {
  assert.deepEqual(cards.map((card) => card.id), [
    "u1-f1", "u1-f2", "u1-f3", "u1-f4", "u1-f5", "u1-f6", "u1-f7", "u1-f8",
    "u1-f9", "u1-f10", "u1-f11", "u1-f12", "u1-f13", "u1-f14", "u1-f15", "u1-f16",
    "u2-f1", "u2-f2", "u2-f3", "u2-f4", "u2-f5", "u2-f6", "u2-f7", "u2-f8", "u2-f9", "u2-f10",
    "u3-f1", "u3-f2", "u3-f3", "u3-f4", "u3-f5", "u3-f6", "u3-f7", "u3-f8", "u3-f9", "u3-f10", "u3-f11", "u3-f12",
    "u4-f1", "u4-f2", "u4-f3", "u4-f4", "u4-f5", "u4-f6", "u4-f7", "u4-f8", "u4-f9", "u4-f10", "u4-f11", "u4-f12", "u4-f13", "u4-f14",
  ]);
});

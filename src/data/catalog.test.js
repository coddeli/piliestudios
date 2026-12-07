import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { plainTextFromBlocks } from "./contentBlocks.js";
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

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const CONTENT = path.join(ROOT, "public", "content");

function readJson(relativePath) {
  return JSON.parse(readFileSync(path.join(CONTENT, relativePath), "utf8"));
}

const catalog = readJson("catalog.json");
const subject = readJson("administracion/subject.json");
const unitContents = [1, 2, 3, 4].map((number) => readJson(`administracion/units/unit-${number}.json`));
const cardsByUnit = [1, 2, 3, 4].map((number) => readJson(`administracion/flashcards/unit-${number}.json`).cards);
const practiceByUnit = [1, 2, 3, 4].map((number) => readJson(`administracion/practice/unit-${number}.json`).sections);
const sections = unitContents.flatMap((unit) => unit.sections);
const cards = cardsByUnit.flat();
const practice = Object.assign({}, ...practiceByUnit);

const legacyUnits = [unit1, unit2, unit3, unit4];
const legacyCards = [cards1, cards2, cards3, cards4].flat();
const legacyPractice = [practice1, practice2, practice3, practice4];

function assertNoHtml(value, location) {
  if (typeof value === "string") {
    assert.doesNotMatch(value, /<[a-zA-Z!/][^>]*>/, `${location} contiene HTML`);
    assert.doesNotMatch(value, /javascript:/i, `${location} contiene JavaScript`);
    return;
  }
  if (Array.isArray(value)) {
    value.forEach((item, index) => assertNoHtml(item, `${location}[${index}]`));
    return;
  }
  if (value && typeof value === "object") {
    for (const [key, item] of Object.entries(value)) assertNoHtml(item, `${location}.${key}`);
  }
}

test("el catálogo declara las materias y usa la versión de esquema admitida", () => {
  assert.equal(catalog.schemaVersion, 1);
  assert.deepEqual(catalog.subjects.map((item) => item.id), [
    "administracion",
    "logistica-y-transporte",
    "fundamentos-de-marketing",
  ]);
  assert.equal(catalog.subjects[0].metadata, "administracion/subject.json");
  assert.equal(catalog.subjects[1].metadata, "logistica-y-transporte/subject.json");
  assert.equal(catalog.subjects[2].metadata, "fundamentos-de-marketing/subject.json");
  assert.equal(subject.schemaVersion, 1);
  assert.equal(subject.id, "administracion");
  assert.deepEqual(subject.units.map((unit) => unit.id), ["unit-1", "unit-2", "unit-3", "unit-4"]);
  assert.deepEqual(
    catalog.subjects.map((entry) => readJson(entry.metadata).source),
    [
      "Resumen_Administracion_Unidades_1_a_3.pdf y Resumen_Administracion_Unidad_4.pdf",
      "Resumen_Logistica_y_Transporte.pdf",
      "Resumen Maestro Fundamentos de Marketing.pdf",
    ],
  );
  unitContents.forEach((content, index) => {
    assert.equal(content.schemaVersion, 1);
    assert.equal(content.unitId, subject.units[index].id);
  });
});

test("conserva IDs, numeración, títulos y huecos documentados", () => {
  assert.deepEqual(unitContents.map((unit) => unit.sections.map((section) => section.number)), [
    ["1.1", "1.2", "1.3", "1.4", "1.5", "1.6", "1.7", "1.8"],
    ["2.2", "2.3", "2.4", "2.5", "2.6"],
    ["3.1", "3.2", "3.3", "3.4", "3.5"],
    ["4.1", "4.2", "4.4", "4.5"],
  ]);
  assert.deepEqual(unitContents.map((unit) => unit.sections.map((section) => section.id)), [
    ["u1-1-1", "u1-1-2", "u1-1-3", "u1-1-4", "u1-1-5", "u1-1-6", "u1-1-7", "u1-1-8"],
    ["u2-2-2", "u2-2-3", "u2-2-4", "u2-2-5", "u2-2-6"],
    ["u3-3-1", "u3-3-2", "u3-3-3", "u3-3-4", "u3-3-5"],
    ["u4-4-1", "u4-4-2", "u4-4-4", "u4-4-5"],
  ]);
  assert.match(subject.units[1].note, /2\.1/);
  assert.match(subject.units[3].note, /4\.3/);
  assert.equal(new Set(sections.map((section) => section.id)).size, sections.length);
});

test("los bloques usan tipos permitidos y el JSON no contiene HTML ni JavaScript", () => {
  const allowedTypes = new Set(["paragraph", "definition", "subtitle", "list", "table"]);
  for (const section of sections) {
    assert.ok(Array.isArray(section.blocks) && section.blocks.length, `${section.id} no tiene bloques`);
    for (const block of section.blocks) {
      assert.ok(allowedTypes.has(block.type), `${section.id} usa el tipo ${block.type}`);
    }
    assert.equal(section.body, undefined, `${section.id} conserva body HTML`);
  }
  assertNoHtml({ catalog, subject, unitContents, cardsByUnit, practiceByUnit }, "contenido");
});

test("las actividades tienen IDs únicos y referencias válidas", () => {
  const sectionIds = new Set(sections.map((section) => section.id));
  const cardIds = new Set();
  for (const card of cards) {
    assert.ok(sectionIds.has(card.sectionId), `${card.id} refiere a ${card.sectionId}`);
    assert.ok(!cardIds.has(card.id), `flashcard duplicada: ${card.id}`);
    cardIds.add(card.id);
    assert.ok(card.question.trim().length > 10);
    assert.ok(card.answer.trim().length > 20);
  }

  assert.deepEqual(Object.keys(practice).sort(), [...sectionIds].sort());
  const questionIds = new Set();
  for (const [sectionId, current] of Object.entries(practice)) {
    for (const question of current.open) {
      assert.ok(question.id.startsWith(`${sectionId}-`), `${question.id} no pertenece a ${sectionId}`);
      assert.ok(!questionIds.has(question.id), `pregunta duplicada: ${question.id}`);
      questionIds.add(question.id);
      assert.ok(question.reference.trim().length > 0);
    }
    for (const question of current.multipleChoice) {
      assert.ok(question.id.startsWith(`${sectionId}-`), `${question.id} no pertenece a ${sectionId}`);
      assert.ok(!questionIds.has(question.id), `pregunta duplicada: ${question.id}`);
      questionIds.add(question.id);
      assert.ok(question.options.length >= 3);
      assert.equal(new Set(question.options).size, question.options.length);
      assert.ok(Number.isInteger(question.correctIndex));
      assert.ok(question.correctIndex >= 0 && question.correctIndex < question.options.length);
      assert.ok(question.explanation.trim().length > 0);
    }
  }
  assert.equal(cards.length, 52);
  assert.equal(questionIds.size, 92);
});

test("la conversión conserva el texto, los títulos y las actividades originales", () => {
  assert.deepEqual(unitContents.map((unit) => unit.unitId), legacyUnits.map((unit) => unit.id));
  legacyUnits.forEach((legacyUnit, unitIndex) => {
    const content = unitContents[unitIndex];
    assert.deepEqual(content.sections.map((section) => section.id), legacyUnit.sections.map((section) => section.id));
    assert.deepEqual(content.sections.map((section) => section.number), legacyUnit.sections.map((section) => section.number));
    assert.deepEqual(content.sections.map((section) => section.title), legacyUnit.sections.map((section) => section.title));
    legacyUnit.sections.forEach((legacySection, sectionIndex) => {
      assert.equal(
        plainTextFromBlocks(content.sections[sectionIndex].blocks),
        legacySection.plainText.trim(),
        `el texto cambió en ${legacySection.id}`,
      );
    });
  });
  assert.deepEqual(cardsByUnit, [cards1, cards2, cards3, cards4]);
  assert.deepEqual(practiceByUnit, legacyPractice);
  assert.equal(cards.length, legacyCards.length);
});

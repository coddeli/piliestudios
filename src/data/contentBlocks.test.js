import test from "node:test";
import assert from "node:assert/strict";
import { blockSection, plainTextFromBlocks } from "./contentBlocks.js";
import { flashcards, practiceBySection, units } from "./administracion.js";
import { searchSections } from "../services/search.js";

const sections = units.flatMap((unit) => unit.sections);
const pilot = sections.find((section) => section.id === "u1-1-3");

test("el apartado piloto conserva su identificador y sus vínculos con actividades", () => {
  assert.ok(pilot, "falta el apartado piloto u1-1-3");
  assert.equal(pilot.number, "1.3");
  assert.equal(pilot.title, "Visión sistémica");
  assert.equal(pilot.body, undefined);
  assert.ok(Array.isArray(pilot.blocks));
  assert.ok(practiceBySection[pilot.id], "la práctica del piloto se perdió");
  assert.ok(flashcards.some((card) => card.sectionId === pilot.id), "las flashcards del piloto se perdieron");

  const ids = sections.map((section) => section.id);
  assert.equal(new Set(ids).size, ids.length, "hay identificadores de apartado duplicados");
  assert.deepEqual(
    sections.filter((section) => section.blocks).map((section) => section.id),
    ["u1-1-3"],
    "solo el apartado piloto debe usar bloques en esta etapa",
  );
});

test("el piloto usa los cinco tipos de bloque y conserva su texto", () => {
  assert.deepEqual(
    pilot.blocks.map((block) => block.type),
    ["definition", "table", "subtitle", "list", "paragraph"],
  );
  assert.equal(pilot.plainText, plainTextFromBlocks(pilot.blocks));
  for (const expected of [
    "Sistema:",
    "Objetivos, elementos y estructura",
    "Características de los sistemas",
    "Estabilidad (homeostasis):",
    "Morfogénesis:",
    "Visión jerárquica:",
    "todo sistema se compone de subsistemas",
  ]) {
    assert.ok(pilot.plainText.includes(expected), `falta en plainText: ${expected}`);
  }
  assert.doesNotMatch(pilot.plainText, /<[^>]+>/);
});

test("la búsqueda sigue encontrando el texto del apartado migrado", () => {
  for (const query of ["homeostasis", "visión jerárquica", "IPA", "morfogénesis"]) {
    const found = searchSections(units, query).map(({ section }) => section.id);
    assert.ok(found.includes("u1-1-3"), `la búsqueda no encontró «${query}»`);
  }
});

test("un tipo de bloque desconocido no se acepta silenciosamente", () => {
  assert.throws(
    () => plainTextFromBlocks([{ type: "video", text: "contenido" }]),
    /Tipo de bloque desconocido/,
  );
  assert.throws(
    () => blockSection({ id: "x", number: "1", title: "Prueba", blocks: [{ type: "video" }] }),
    /Tipo de bloque desconocido/,
  );
});

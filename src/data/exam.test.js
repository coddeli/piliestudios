import test from "node:test";
import assert from "node:assert/strict";
import unit1 from "./units/unit-1.js";
import unit2 from "./units/unit-2.js";
import unit3 from "./units/unit-3.js";
import unit4 from "./units/unit-4.js";
import practice1 from "./practice/unit-1.js";
import practice2 from "./practice/unit-2.js";
import practice3 from "./practice/unit-3.js";
import practice4 from "./practice/unit-4.js";
import { buildExamBank } from "../services/exam.js";

const units = [unit1, unit2, unit3, unit4];
const practiceBySection = { ...practice1, ...practice2, ...practice3, ...practice4 };

test("el banco de simulacros incluye todas las actividades verificadas una sola vez", () => {
  const bank = buildExamBank(practiceBySection, units);
  const sourceCount = Object.values(practiceBySection)
    .reduce((count, practice) => count + practice.open.length + practice.multipleChoice.length, 0);

  assert.equal(bank.length, sourceCount);
  assert.equal(new Set(bank.map((question) => question.id)).size, sourceCount);
  assert.ok(bank.every((question) => units.some((unit) => unit.id === question.unitId
    && unit.sections.some((section) => section.id === question.sectionId))));
  assert.ok(bank.every((question) => question.type === "multipleChoice"
    ? Number.isInteger(question.correctIndex) && question.explanation
    : question.reference));
});

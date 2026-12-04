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

const flashcards = [
  ...cards1.map((card) => ({ ...card, unitId: "unit-1" })),
  ...cards2.map((card) => ({ ...card, unitId: "unit-2" })),
  ...cards3.map((card) => ({ ...card, unitId: "unit-3" })),
  ...cards4.map((card) => ({ ...card, unitId: "unit-4" })),
];

const practiceBySection = { ...practice1, ...practice2, ...practice3, ...practice4 };

const sections = units.flatMap((unit) => unit.sections.map((section) => ({ unit, section })));

export { units, flashcards, practiceBySection, sections };

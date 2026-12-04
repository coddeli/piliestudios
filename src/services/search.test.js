import test from "node:test";
import assert from "node:assert/strict";
import { normalizeText, searchSections } from "./search.js";

test("normaliza acentos para consultas y encuentra el apartado correcto", () => {
  const units = [{
    id: "one",
    sections: [
      { id: "a", title: "Administración", plainText: "Proceso administrativo" },
      { id: "b", title: "Cultura", plainText: "Valores compartidos" },
    ],
  }];
  assert.equal(normalizeText("Administración"), "administracion");
  assert.deepEqual(searchSections(units, "administracion").map(({ section }) => section.id), ["a"]);
});

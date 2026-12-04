import test from "node:test";
import assert from "node:assert/strict";
import { calculateProgress } from "./progress.js";

test("calcula el progreso solo con secciones marcadas", () => {
  const units = [
    { id: "one", sections: [{ id: "a" }, { id: "b" }] },
    { id: "two", sections: [{ id: "c" }] },
  ];
  const result = calculateProgress(units, ["a", "c"]);
  assert.equal(result.completed, 2);
  assert.equal(result.total, 3);
  assert.equal(result.percentage, 67);
  assert.deepEqual(result.units.map((unit) => unit.status), ["En progreso", "Estudiada"]);
});

test("mantiene como pendientes las unidades sin secciones completadas", () => {
  const result = calculateProgress([{ id: "one", sections: [{ id: "a" }] }], []);
  assert.equal(result.percentage, 0);
  assert.equal(result.units[0].status, "Pendiente");
});

test("ignora identificadores desconocidos y duplicados al calcular el progreso", () => {
  const units = [{ id: "one", sections: [{ id: "a" }, { id: "b" }, { id: "c" }] }];
  const result = calculateProgress(units, ["a", "a", "desconocida"]);
  assert.equal(result.completed, 1);
  assert.equal(result.total, 3);
  assert.equal(result.percentage, 33);
  assert.equal(result.units[0].status, "En progreso");
});

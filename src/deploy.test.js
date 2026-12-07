import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import config from "../vite.config.js";

test("mantiene rutas relativas y compatibilidad con GitHub Pages", () => {
  assert.equal(config.base, "./");
  assert.equal(existsSync(new URL("../public/.nojekyll", import.meta.url)), true);
});

test("la página base no fija una materia en el título ni en la descripción", () => {
  const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  assert.match(html, /<title>PiliEstudio/);
  assert.doesNotMatch(html, /<title>[^<]*Administración/i);
  assert.doesNotMatch(html, /name="description"[^>]*Administración/i);
});

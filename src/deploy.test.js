import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import config from "../vite.config.js";

test("mantiene rutas relativas y compatibilidad con GitHub Pages", () => {
  assert.equal(config.base, "./");
  assert.equal(existsSync(new URL("../public/.nojekyll", import.meta.url)), true);
});

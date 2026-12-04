import test from "node:test";
import assert from "node:assert/strict";
import { CARD_RATINGS, isCardRating, normalizeCardRating, ratingLabel } from "./ratings.js";

test("usa tres autoevaluaciones claras para las flashcards", () => {
  assert.deepEqual(CARD_RATINGS, { bad: "Mal", partial: "Más o menos", good: "Bien" });
  assert.deepEqual(Object.keys(CARD_RATINGS), ["bad", "partial", "good"]);
});

test("reconoce solo las autoevaluaciones nuevas", () => {
  assert.equal(isCardRating("good"), true);
  assert.equal(isCardRating("easy"), false);
  assert.equal(isCardRating("known"), false);
});

test("migra las calificaciones anteriores sin perder el resultado", () => {
  assert.equal(normalizeCardRating("again"), "bad");
  assert.equal(normalizeCardRating("hard"), "partial");
  assert.equal(normalizeCardRating("good"), "good");
  assert.equal(normalizeCardRating("easy"), "good");
  assert.equal(normalizeCardRating("bad"), "bad");
  assert.equal(normalizeCardRating("desconocida"), "");
});

test("traduce la calificación a una etiqueta visible", () => {
  assert.equal(ratingLabel("again"), "Mal");
  assert.equal(ratingLabel("hard"), "Más o menos");
  assert.equal(ratingLabel("easy"), "Bien");
  assert.equal(ratingLabel(""), "");
});

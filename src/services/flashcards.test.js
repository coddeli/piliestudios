import test from "node:test";
import assert from "node:assert/strict";
import {
  createFlashcardSession,
  isDueForReview,
  recordCardReview,
  reviewDueLabel,
  REVIEW_INTERVAL_DAYS,
  shuffleCards,
  toggleFavoriteCard,
} from "./flashcards.js";

const DAY_MS = 24 * 60 * 60 * 1000;

test("mezcla el mazo completo sin mutar el arreglo original", () => {
  const cards = ["a", "b", "c", "d"];
  const shuffled = shuffleCards(cards, () => 0);
  assert.deepEqual(cards, ["a", "b", "c", "d"]);
  assert.deepEqual(shuffled, ["b", "c", "d", "a"]);
  assert.deepEqual(shuffled.slice().sort(), cards);
});

test("mantiene el orden mezclado y la navegación dentro de la sesión", () => {
  const session = createFlashcardSession([{ id: "a" }, { id: "b" }, { id: "c" }]);
  const order = session.shuffle(() => 0);
  assert.deepEqual(session.getCards(), order);
  assert.equal(session.getFirst().id, order[0].id);
  assert.equal(session.getRelative(order[0].id, 1).id, order[1].id);
  assert.equal(session.getRelative(order[2].id, 1), null);
});

test("asigna intervalos básicos y conserva el historial previo de repaso", () => {
  const start = Date.UTC(2026, 0, 1);
  const history = { card: { reviews: 2, custom: "preservar" } };
  const updated = recordCardReview(history, "card", "partial", start);
  assert.deepEqual(REVIEW_INTERVAL_DAYS, { bad: 0, partial: 1, good: 3 });
  assert.equal(updated.card.reviews, 3);
  assert.equal(updated.card.custom, "preservar");
  assert.equal(updated.card.lastReviewedAt, new Date(start).toISOString());
  assert.equal(updated.card.nextReviewAt, new Date(start + DAY_MS).toISOString());
  assert.equal(isDueForReview(updated.card, start), false);
  assert.equal(isDueForReview(updated.card, start + DAY_MS), true);
  assert.equal(reviewDueLabel(updated.card, start), "Repasar en 1 día");
});

test("considera listas heredadas sin fecha de revisión como pendientes y permite repetir las calificadas mal", () => {
  const now = Date.UTC(2026, 0, 1);
  assert.equal(isDueForReview({ rating: "good", reviews: 1 }, now), true);
  const history = recordCardReview({}, "card", "bad", now);
  assert.equal(isDueForReview(history.card, now), true);
  assert.equal(reviewDueLabel(history.card, now), "Repasar ahora");
});

test("agrega y quita favoritos sin duplicarlos", () => {
  const favorites = toggleFavoriteCard(["a"], "b");
  assert.deepEqual(favorites, ["a", "b"]);
  assert.deepEqual(toggleFavoriteCard(favorites, "a"), ["b"]);
});

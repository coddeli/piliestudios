import { isCardRating } from "./ratings.js";

const DAY_MS = 24 * 60 * 60 * 1000;

export const REVIEW_INTERVAL_DAYS = Object.freeze({
  bad: 0,
  partial: 1,
  good: 3,
});

export function shuffleCards(cards, random = Math.random) {
  if (!Array.isArray(cards)) throw new TypeError("El mazo debe ser un arreglo.");
  const shuffled = cards.slice();
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const value = random();
    if (!Number.isFinite(value) || value < 0 || value >= 1) {
      throw new RangeError("La fuente aleatoria debe devolver un valor entre 0 y 1.");
    }
    const other = Math.floor(value * (index + 1));
    [shuffled[index], shuffled[other]] = [shuffled[other], shuffled[index]];
  }
  return shuffled;
}

export function createFlashcardSession(cards) {
  let orderedCards = cards.slice();

  return {
    getCards() {
      return orderedCards.slice();
    },
    getFirst() {
      return orderedCards[0] || null;
    },
    getRelative(cardId, offset) {
      const index = orderedCards.findIndex((card) => card.id === cardId);
      if (index < 0 || !Number.isInteger(offset)) return null;
      return orderedCards[index + offset] || null;
    },
    shuffle(random = Math.random) {
      orderedCards = shuffleCards(orderedCards, random);
      return orderedCards.slice();
    },
  };
}

export function toggleFavoriteCard(favorites, cardId) {
  if (typeof cardId !== "string" || !cardId) throw new TypeError("La tarjeta necesita un identificador.");
  const current = Array.isArray(favorites) ? favorites : [];
  return current.includes(cardId)
    ? current.filter((id) => id !== cardId)
    : [...new Set([...current, cardId])];
}

export function recordCardReview(cardHistory, cardId, rating, now = Date.now()) {
  if (typeof cardId !== "string" || !cardId) throw new TypeError("La tarjeta necesita un identificador.");
  if (!isCardRating(rating)) throw new RangeError("La calificación de la tarjeta no es válida.");
  if (!Number.isFinite(now)) throw new TypeError("La fecha de repaso no es válida.");

  const history = cardHistory && typeof cardHistory === "object" ? cardHistory : {};
  const previous = history[cardId];
  const intervalDays = REVIEW_INTERVAL_DAYS[rating];
  return {
    ...history,
    [cardId]: {
      ...previous,
      rating,
      reviews: (Number.isInteger(previous?.reviews) ? previous.reviews : 0) + 1,
      lastReviewedAt: new Date(now).toISOString(),
      intervalDays,
      nextReviewAt: new Date(now + intervalDays * DAY_MS).toISOString(),
    },
  };
}

export function isDueForReview(entry, now = Date.now()) {
  if (!entry || !entry.reviews) return false;
  if (!entry.nextReviewAt) return true;
  const nextReviewAt = Date.parse(entry.nextReviewAt);
  return !Number.isFinite(nextReviewAt) || nextReviewAt <= now;
}

export function reviewDueLabel(entry, now = Date.now()) {
  if (!entry?.nextReviewAt) return "Repaso pendiente";
  const nextReviewAt = Date.parse(entry.nextReviewAt);
  if (!Number.isFinite(nextReviewAt) || nextReviewAt <= now) return "Repasar ahora";
  const days = Math.ceil((nextReviewAt - now) / DAY_MS);
  return `Repasar en ${days} día${days === 1 ? "" : "s"}`;
}

export const CARD_RATINGS = {
  bad: "Mal",
  partial: "Más o menos",
  good: "Bien",
};

const LEGACY_RATINGS = {
  again: "bad",
  hard: "partial",
  easy: "good",
};

export function isCardRating(rating) {
  return Object.prototype.hasOwnProperty.call(CARD_RATINGS, rating);
}

export function normalizeCardRating(rating) {
  if (isCardRating(rating)) return rating;
  return LEGACY_RATINGS[rating] || "";
}

export function ratingLabel(rating) {
  return CARD_RATINGS[normalizeCardRating(rating)] || "";
}

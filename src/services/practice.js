export const OPEN_RATINGS = {
  again: "No la sabía",
  partial: "Más o menos",
  known: "La sabía",
};

export function isOpenRating(rating) {
  return Object.prototype.hasOwnProperty.call(OPEN_RATINGS, rating);
}

export function saveOpenDraft(practice, questionId, draft) {
  const current = practice || {};
  if (!questionId) return current;
  const open = current.open || {};
  const previous = open[questionId] || {};
  return {
    ...current,
    open: {
      ...open,
      [questionId]: { ...previous, draft: String(draft ?? "") },
    },
  };
}

export function recordOpenAttempt(practice, questionId, rating, timestamp = new Date().toISOString()) {
  const current = practice || {};
  if (!questionId || !isOpenRating(rating)) return current;
  const open = current.open || {};
  const previous = open[questionId] || {};
  return {
    ...current,
    open: {
      ...open,
      [questionId]: {
        ...previous,
        rating,
        reviews: (previous.reviews || 0) + 1,
        lastReviewedAt: timestamp,
      },
    },
  };
}

export function recordChoiceAttempt(practice, questionId, selectedIndex, correctIndex, timestamp = new Date().toISOString()) {
  const current = practice || {};
  if (!questionId || !Number.isInteger(selectedIndex) || !Number.isInteger(correctIndex) || selectedIndex < 0) {
    return current;
  }
  const multipleChoice = current.multipleChoice || {};
  const previous = multipleChoice[questionId];
  return {
    ...current,
    multipleChoice: {
      ...multipleChoice,
      [questionId]: {
        selectedIndex,
        correct: selectedIndex === correctIndex,
        attempts: (previous?.attempts || 0) + 1,
        lastAttemptAt: timestamp,
      },
    },
  };
}

export function clearChoiceAttempt(practice, questionId) {
  const current = practice || {};
  const multipleChoice = current.multipleChoice || {};
  if (!multipleChoice[questionId]) return current;
  const { [questionId]: removed, ...rest } = multipleChoice;
  return { ...current, multipleChoice: rest };
}

export function getPracticeStats(practice, sectionPractice) {
  const open = sectionPractice?.open || [];
  const multipleChoice = sectionPractice?.multipleChoice || [];
  const openDone = open.filter((question) => Boolean(practice?.open?.[question.id]?.rating)).length;
  const choiceDone = multipleChoice.filter((question) => Boolean(practice?.multipleChoice?.[question.id])).length;
  return {
    open: { done: openDone, total: open.length },
    multipleChoice: { done: choiceDone, total: multipleChoice.length },
    done: openDone + choiceDone,
    total: open.length + multipleChoice.length,
  };
}

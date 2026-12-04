function countByRating(history, cardIds, ratings) {
  return cardIds.filter((id) => ratings.includes(history?.[id]?.rating)).length;
}

export function calculateStudyStatistics({
  units,
  cards,
  cardHistory = {},
  practice = { open: {}, multipleChoice: {} },
  practiceBySection = {},
  examHistory = [],
  pomodoro = {},
}) {
  const sectionUnits = new Map();
  for (const unit of units) {
    for (const section of unit.sections) sectionUnits.set(section.id, unit.id);
  }
  const openQuestionUnit = new Map();
  for (const [sectionId, sectionPractice] of Object.entries(practiceBySection)) {
    const unitId = sectionUnits.get(sectionId);
    for (const question of sectionPractice.open || []) openQuestionUnit.set(question.id, unitId);
  }

  const unitStats = units.map((unit) => {
    const sectionIds = new Set(unit.sections.map((section) => section.id));
    const unitCards = cards.filter((card) => card.unitId === unit.id);
    const cardIds = unitCards.map((card) => card.id);
    const multipleChoice = Object.entries(practiceBySection)
      .filter(([sectionId]) => sectionIds.has(sectionId))
      .flatMap(([, sectionPractice]) => sectionPractice.multipleChoice || []);
    const openQuestions = Object.entries(practiceBySection)
      .filter(([sectionId]) => sectionIds.has(sectionId))
      .flatMap(([, sectionPractice]) => sectionPractice.open || []);
    const examResults = examHistory
      .map((exam) => exam.byUnit?.[unit.id])
      .filter(Boolean);
    const examCorrect = examResults.reduce((sum, result) => sum + (Number(result.correct) || 0), 0);
    const examTotal = examResults.reduce((sum, result) => sum + (Number(result.total) || 0), 0);
    const examOpenRatings = examHistory.flatMap((exam) => (exam.questionIds || [])
      .filter((id) => openQuestionUnit.get(id) === unit.id)
      .map((id) => exam.answers?.[id]?.selfRating));
    const examOpenAnswers = examOpenRatings.filter(Boolean);
    const choicesAnswered = multipleChoice.filter((question) => practice.multipleChoice?.[question.id]).length;
    const choicesCorrect = multipleChoice.filter((question) => practice.multipleChoice?.[question.id]?.correct).length;
    const openRated = openQuestions.filter((question) => practice.open?.[question.id]?.rating).length;

    return {
      unitId: unit.id,
      unitNumber: unit.number,
      unitTitle: unit.title,
      cards: {
        total: cardIds.length,
        reviewed: countByRating(cardHistory, cardIds, ["bad", "partial", "good"]),
        mastered: countByRating(cardHistory, cardIds, ["good"]),
        difficult: countByRating(cardHistory, cardIds, ["bad", "partial"]),
      },
      practice: { choicesAnswered, choicesCorrect, openRated, openTotal: openQuestions.length },
      exams: {
        correct: examCorrect,
        total: examTotal,
        percentage: examTotal ? Math.round((examCorrect / examTotal) * 100) : null,
        attempts: examResults.length,
        openTotal: examOpenRatings.length,
        openRated: examOpenAnswers.length,
        openAgain: examOpenAnswers.filter((rating) => rating === "again").length,
        openPartial: examOpenAnswers.filter((rating) => rating === "partial").length,
        openKnown: examOpenAnswers.filter((rating) => rating === "known").length,
      },
    };
  });

  const scores = examHistory.map((exam) => exam.score).filter((score) => Number.isInteger(score?.total) && score.total > 0);
  const correct = scores.reduce((sum, score) => sum + (Number(score.correct) || 0), 0);
  const total = scores.reduce((sum, score) => sum + score.total, 0);
  const completedSessions = Number.isInteger(pomodoro.completedSessions) ? Math.max(0, pomodoro.completedSessions) : 0;
  const focusedMinutes = Number.isFinite(pomodoro.focusedMinutes) ? Math.max(0, pomodoro.focusedMinutes) : 0;

  return {
    cards: {
      total: cards.length,
      reviewed: unitStats.reduce((sum, unit) => sum + unit.cards.reviewed, 0),
      mastered: unitStats.reduce((sum, unit) => sum + unit.cards.mastered, 0),
      difficult: unitStats.reduce((sum, unit) => sum + unit.cards.difficult, 0),
    },
    exams: {
      completed: examHistory.length,
      scored: scores.length,
      correct,
      total,
      percentage: total ? Math.round((correct / total) * 100) : null,
    },
    focus: { focusedMinutes, completedSessions },
    units: unitStats,
  };
}

export function createViewRenderers(context) {
  const {
    allCards,
    allSections,
    calculatePomodoroStats,
    calculateStudyStatistics,
    CARD_RATINGS,
    choiceRetrying,
    contentSearch,
    countExamAnswers,
    currentCardId,
    currentSubjectId,
    currentSubjectTitle,
    examBank,
    examQuestionById,
    EXAM_QUESTION_TYPES,
    escapeHTML,
    findSection,
    flashFilter,
    flashFlipped,
    flashRoundComplete,
    flashUnit,
    formatTime,
    getDeck,
    getEligibleExamQuestions,
    getExamQuestionIdsToReview,
    getPracticeStats,
    getProgress,
    globalState,
    isDueForReview,
    OPEN_RATINGS,
    phaseLabel,
    PHASE,
    pomodoro,
    practiceBySection,
    practiceCardFlipped,
    practiceCardId,
    practiceRoundComplete,
    ratingLabel,
    reviewDueLabel,
    revealedOpen,
    searchSections,
    selectedExamResultId,
    selectedSection,
    subject,
    subjectState,
    units,
    allProfiles,
    STATUS,
  } = context;

function renderDashboard() {
  const currentProgress = subjectState();
  const progress = getProgress();
  const current = findSection(currentProgress.lastSection || selectedSection);
  const cardCount = Object.keys(currentProgress.cardHistory).length;
  const statistics = calculateStudyStatistics({
    units,
    cards: allCards,
    cardHistory: currentProgress.cardHistory,
    practice: currentProgress.practice,
    practiceBySection,
    examHistory: currentProgress.examHistory,
    pomodoro: currentProgress.pomodoro,
  });
  const unitsStudied = progress.units.filter((unit) => unit.status === "Estudiada").length;
  const inProgress = progress.units.filter((unit) => unit.status === "En progreso").length;
  const pending = progress.units.filter((unit) => unit.status === "Pendiente").length;
  return `<div class="content-wrap">
    <p class="eyebrow">Cuaderno de estudio · ${escapeHTML(currentSubjectTitle())}</p>
    <h1 class="page-heading">Estudiar con claridad,<br>avanzar con intención.</h1>
    <p class="page-intro">Un espacio de lectura y repaso para preparar el examen final, construido a partir de tus resúmenes y con el progreso guardado localmente.</p>
    <section class="grid grid-3" aria-label="Resumen de estudio" style="margin-top:30px">
      <div class="panel stat-panel"><span class="stat-label">Progreso de lectura</span><strong class="stat-number">${progress.percentage}%</strong><div class="progress-track" role="progressbar" aria-label="Progreso general de lectura" aria-valuenow="${progress.percentage}" aria-valuemin="0" aria-valuemax="100"><div class="progress-value" style="width:${progress.percentage}%"></div></div><span class="stat-label">${progress.completed} de ${progress.total} apartados marcados como estudiados</span></div>
      <div class="panel stat-panel"><span class="stat-label">Unidades estudiadas</span><strong class="stat-number">${unitsStudied}<span style="font:400 16px 'DM Sans',sans-serif;color:var(--text-secondary)"> / ${units.length}</span></strong><span class="stat-label">${inProgress} en progreso · ${pending} pendientes</span></div>
      <div class="panel stat-panel"><span class="stat-label">Tarjetas repasadas</span><strong class="stat-number">${cardCount}</strong><span class="stat-label">Tarjetas con al menos una respuesta registrada</span></div>
    </section>
    <section style="margin-top:26px" aria-labelledby="study-statistics-title">
      <div class="panel-heading" style="margin-bottom:12px"><div><p class="eyebrow">Actividad registrada</p><h2 id="study-statistics-title" class="panel-title">Tu estudio, en datos</h2></div><button class="text-button" data-view="exam">Iniciar simulacro →</button></div>
      <div class="grid grid-3">
        <div class="panel stat-panel"><span class="stat-label">Flashcards dominadas</span><strong class="stat-number">${statistics.cards.mastered}</strong><span class="stat-label">${statistics.cards.difficult} para reforzar · ${statistics.cards.reviewed} de ${statistics.cards.total} repasadas</span></div>
        <div class="panel stat-panel"><span class="stat-label">Simulacros completados</span><strong class="stat-number">${statistics.exams.completed}</strong><span class="stat-label">${statistics.exams.percentage === null ? "Sin resultados objetivos todavía" : `${statistics.exams.correct}/${statistics.exams.total} correctas en multiple choice · ${statistics.exams.percentage}% acumulado`}</span></div>
        <div class="panel stat-panel"><span class="stat-label">Concentración completada</span><strong class="stat-number">${statistics.focus.focusedMinutes}<span style="font:400 16px 'DM Sans',sans-serif;color:var(--text-secondary)"> min</span></strong><span class="stat-label">${statistics.focus.completedSessions} ciclos Pomodoro completados</span></div>
      </div>
      <section class="panel" style="margin-top:14px"><div class="panel-heading"><div><p class="eyebrow">Rendimiento</p><h3 class="panel-title">Resultados por unidad</h3></div></div>
        ${statistics.units.some((unit) => unit.exams.total || unit.exams.openRated || unit.practice.choicesAnswered || unit.practice.openRated) ? `<div class="unit-results">${statistics.units.map((unit) => `<div class="unit-result"><div><strong>${escapeHTML(unit.unitNumber)}</strong><span>${escapeHTML(unit.unitTitle)}</span></div><p>${unit.exams.total ? `${unit.exams.correct}/${unit.exams.total} correctas en simulacros (${unit.exams.percentage}%)` : "Sin respuestas de simulacros"}<br>${unit.exams.openTotal ? `${unit.exams.openRated}/${unit.exams.openTotal} desarrollos de simulacros autoevaluados` : "Sin desarrollos de simulacros autoevaluados"}<br>${unit.practice.choicesAnswered ? `${unit.practice.choicesCorrect}/${unit.practice.choicesAnswered} multiple choice de práctica correctas` : "Sin multiple choice de práctica respondidas"} · ${unit.practice.openRated}/${unit.practice.openTotal} preguntas abiertas de práctica autoevaluadas</p></div>`).join("")}</div>` : `<p class="muted" style="margin:12px 0 0;font-size:12px">Los resultados por unidad aparecerán cuando registres respuestas de práctica o completes un simulacro.</p>`}
      </section>
    </section>
    <section style="margin-top:34px">
      <div class="panel-heading" style="margin-bottom:14px"><div><p class="eyebrow">Tu recorrido</p><h2 class="panel-title">Unidades de la materia</h2></div><button class="text-button" data-view="flashcards">Ir a flashcards →</button></div>
      <div class="grid grid-2">${units.map((unit, index) => {
        const status = progress.units[index];
        const firstIncomplete = unit.sections.find((section) => !currentProgress.completedSections.includes(section.id));
        const nextSection = firstIncomplete || unit.sections[0];
        return `<article class="unit-card"><div class="unit-card-top"><span class="unit-number">${escapeHTML(unit.number)}</span><span class="status-pill">${status.status}</span></div><h3>${escapeHTML(unit.title)}</h3><p>${escapeHTML(unit.description)}</p><div class="progress-track" aria-label="${status.completed} de ${status.total} apartados"><div class="progress-value" style="width:${Math.round(status.completed / status.total * 100)}%"></div></div><div class="unit-card-footer"><span>${status.completed}/${status.total} apartados</span><button class="text-button" data-open-section="${escapeHTML(nextSection.id)}">Estudiar →</button></div></article>`;
      }).join("")}</div>
    </section>
    <section class="panel" style="margin-top:22px"><div class="panel-heading"><div><p class="eyebrow">Continuar</p><h2 class="panel-title">${escapeHTML(current.section.number)} · ${escapeHTML(current.section.title)}</h2><p class="panel-subtitle">${escapeHTML(current.unit.number)} · Último apartado visitado</p></div><button class="button" data-open-section="${escapeHTML(current.section.id)}">Continuar leyendo →</button></div></section>
    <section class="grid grid-2" style="margin-top:18px"><button class="panel" data-view="pomodoro" style="text-align:left"><span class="eyebrow">Concentración</span><h2 class="panel-title" style="margin-top:8px">Iniciar Pomodoro</h2><p class="panel-subtitle">Ciclos configurables de concentración y descanso.</p></button><button class="panel" data-view="settings" style="text-align:left"><span class="eyebrow">Preferencias</span><h2 class="panel-title" style="margin-top:8px">Configurar tu espacio</h2><p class="panel-subtitle">Duración de sesiones, tamaño de lectura y datos locales.</p></button></section>
  </div>`;
}

function renderExamConfiguration() {
  const unitIds = units.map((unit) => unit.id);
  const types = [...EXAM_QUESTION_TYPES];
  const availableCount = getEligibleExamQuestions(examBank, unitIds, types).length;
  const questionCount = Math.min(10, availableCount);
  return `<div class="content-wrap">
    <p class="eyebrow">Evaluación personal</p><h1 class="page-heading">Simulacro de examen</h1>
    <p class="page-intro">Elegí unidades, cantidad y tipos de pregunta. Las respuestas y explicaciones se muestran al finalizar; las preguntas abiertas se comparan y autoevalúan, sin corrección automática.</p>
    <form id="exam-config" class="panel exam-config" style="margin-top:24px">
      <fieldset class="exam-fieldset"><legend>Unidades</legend><div class="exam-check-grid">${units.map((unit) => `<label class="exam-check"><input type="checkbox" name="unitIds" value="${escapeHTML(unit.id)}" checked><span><strong>${escapeHTML(unit.number)}</strong>${escapeHTML(unit.title)}</span></label>`).join("")}</div></fieldset>
      <fieldset class="exam-fieldset"><legend>Tipos de pregunta</legend><div class="exam-check-grid exam-type-grid">
        <label class="exam-check"><input type="checkbox" name="types" value="multipleChoice" checked><span><strong>Multiple choice</strong>Corrección objetiva con explicación.</span></label>
        <label class="exam-check"><input type="checkbox" name="types" value="open" checked><span><strong>Desarrollo</strong>Compará tu respuesta con la referencia.</span></label>
      </div></fieldset>
      <label class="field exam-count-field">Cantidad de preguntas<input class="input" type="number" name="questionCount" min="1" max="${availableCount}" value="${questionCount}" required></label>
      <div class="exam-config-footer"><span class="muted" data-exam-availability>${availableCount} preguntas verificadas disponibles con esta selección.</span><button class="button" type="submit" ${availableCount ? "" : "disabled"}>Comenzar simulacro</button></div>
    </form>
    ${renderExamHistory()}
  </div>`;
}

function renderExamHistory() {
  const history = subjectState().examHistory.slice().sort((left, right) => Date.parse(right.completedAt) - Date.parse(left.completedAt));
  if (!history.length) return `<section class="panel" style="margin-top:20px"><h2 class="panel-title">Intentos anteriores</h2><p class="muted" style="margin:8px 0 0;font-size:12px">Todavía no completaste simulacros. Tu primer resultado aparecerá acá.</p></section>`;
  return `<section class="panel" style="margin-top:20px"><h2 class="panel-title">Intentos anteriores</h2><div class="exam-history">${history.slice(0, 8).map((exam) => `<article class="exam-history-item"><div><strong>${exam.score.total ? `${exam.score.correct}/${exam.score.total} multiple choice · ${exam.score.percentage}%` : "Sin preguntas multiple choice"}</strong><span>${new Date(exam.completedAt).toLocaleString("es-AR")} · ${exam.questionIds.length} preguntas</span></div><button class="button secondary" type="button" data-exam-result="${escapeHTML(exam.id)}">Ver resultado</button></article>`).join("")}</div></section>`;
}

function renderActiveExam(exam) {
  const questions = exam.questionIds.map((id) => examQuestionById.get(id)).filter(Boolean);
  const question = examQuestionById.get(exam.questionIds[exam.currentIndex]);
  if (questions.length !== exam.questionIds.length || !question) {
    return `<div class="content-wrap"><p class="eyebrow">Simulacro en curso</p><h1 class="page-heading">No se puede cargar este intento</h1><p class="page-intro">Algunas preguntas guardadas ya no están disponibles en los apuntes actuales. El intento sigue guardado; podés descartarlo para iniciar uno nuevo.</p><button class="button danger" type="button" data-exam-abandon>Descartar intento</button></div>`;
  }
  const answer = exam.answers?.[question.id];
  const index = exam.currentIndex;
  const answered = countExamAnswers(exam, examBank);
  const prompt = question.type === "multipleChoice"
    ? `<div class="exam-options" role="group" aria-label="Opciones de respuesta">${question.options.map((option, optionIndex) => `<button class="exam-option ${answer?.selectedIndex === optionIndex ? "is-selected" : ""}" type="button" data-exam-choice="${escapeHTML(question.id)}" data-option="${optionIndex}" aria-pressed="${answer?.selectedIndex === optionIndex}">${escapeHTML(option)}</button>`).join("")}</div>`
    : `<label class="field exam-answer-field"><span>Tu respuesta</span><textarea class="practice-textarea" data-exam-open-answer="${escapeHTML(question.id)}" rows="6" placeholder="Escribí tu respuesta con tus palabras…">${escapeHTML(answer?.text || "")}</textarea></label>`;
  return `<div class="content-wrap">
    <p class="eyebrow">Simulacro en curso · ${answered} de ${exam.questionIds.length} respondidas</p><h1 class="page-heading">Pregunta ${index + 1} de ${exam.questionIds.length}</h1>
    <div class="progress-track exam-progress" role="progressbar" aria-label="Avance del simulacro" aria-valuenow="${index + 1}" aria-valuemin="1" aria-valuemax="${exam.questionIds.length}"><div class="progress-value" style="width:${((index + 1) / exam.questionIds.length) * 100}%"></div></div>
    <article class="panel exam-question-panel"><div class="exam-question-meta"><span>${escapeHTML(question.unitNumber)} · ${escapeHTML(question.sectionNumber)} · ${escapeHTML(question.sectionTitle)}</span><span>${question.type === "multipleChoice" ? "Multiple choice" : "Desarrollo"}</span></div><h2>${escapeHTML(question.prompt)}</h2>${prompt}</article>
    <div class="exam-navigation"><button class="button secondary" type="button" data-exam-step="-1" ${index === 0 ? "disabled" : ""}>← Anterior</button><span class="muted">${index + 1} / ${exam.questionIds.length}</span>${index < exam.questionIds.length - 1 ? `<button class="button secondary" type="button" data-exam-step="1">Siguiente →</button>` : `<button class="button" type="button" data-exam-finish>Finalizar simulacro</button>`}<button class="text-button" type="button" data-exam-abandon>Abandonar simulacro</button></div>
  </div>`;
}

function renderExamResult(exam) {
  const questions = exam.questionIds.map((id) => examQuestionById.get(id)).filter(Boolean);
  const recommendations = getExamQuestionIdsToReview(exam, examBank)
    .map((id) => examQuestionById.get(id))
    .filter(Boolean);
  return `<div class="content-wrap">
    <p class="eyebrow">Resultado guardado · ${new Date(exam.completedAt).toLocaleString("es-AR")}</p><h1 class="page-heading">Simulacro finalizado</h1>
    <section class="grid grid-3 exam-result-summary" aria-label="Resumen del simulacro">
      <div class="panel stat-panel"><span class="stat-label">Multiple choice</span><strong class="stat-number">${exam.score.total ? `${exam.score.correct}/${exam.score.total}` : "—"}</strong><span class="stat-label">${exam.score.percentage === null ? "No hubo preguntas objetivas" : `${exam.score.percentage}% · las no respondidas cuentan como incorrectas`}</span></div>
      <div class="panel stat-panel"><span class="stat-label">Desarrollo</span><strong class="stat-number">${exam.open.answered}/${exam.open.total}</strong><span class="stat-label">Respuestas escritas; autoevaluación personal, sin corrección automática</span></div>
      <div class="panel stat-panel"><span class="stat-label">Duración</span><strong class="stat-number">${Math.floor(exam.elapsedMs / 60_000)}<span style="font:400 16px 'DM Sans',sans-serif;color:var(--text-secondary)"> min</span></strong><span class="stat-label">Tiempo transcurrido en este intento</span></div>
    </section>
    <section class="panel" style="margin-top:18px"><h2 class="panel-title">Resultado por unidad</h2><div class="unit-results">${units.filter((unit) => exam.byUnit[unit.id]).map((unit) => { const result = exam.byUnit[unit.id]; return `<div class="unit-result"><div><strong>${escapeHTML(unit.number)}</strong><span>${escapeHTML(unit.title)}</span></div><p>${result.total ? `${result.correct}/${result.total} multiple choice correctas (${Math.round(result.correct / result.total * 100)}%)` : "Sin preguntas multiple choice"}<br>${result.openAnswered}/${result.openTotal} respuestas de desarrollo escritas</p></div>`; }).join("")}</div></section>
    ${recommendations.length ? `<section class="panel" style="margin-top:18px"><h2 class="panel-title">Contenidos para repasar</h2><p class="panel-subtitle">Incluye respuestas objetivas incorrectas o sin contestar y desarrollos que todavía no se autoevaluaron como conocidos.</p><div class="exam-review-list">${recommendations.map((question) => `<div class="exam-review-item"><span>${escapeHTML(question.unitNumber)} · ${escapeHTML(question.sectionNumber)} · ${escapeHTML(question.sectionTitle)}</span><button class="text-button" type="button" data-open-section="${escapeHTML(question.sectionId)}">Ir a los apuntes →</button></div>`).join("")}</section>` : `<p class="article-note" style="margin-top:18px">${exam.open.total ? "No quedaron respuestas objetivas incorrectas y todos los desarrollos fueron autoevaluados como conocidos." : "No quedaron respuestas objetivas incorrectas ni desarrollos pendientes de autoevaluación."}</p>`}
    <section class="exam-answer-list" aria-label="Respuestas y explicaciones"><h2 class="panel-title">Respuestas y explicaciones</h2>${questions.map((question) => {
      const answer = exam.answers?.[question.id];
      if (question.type === "multipleChoice") {
        const selected = Number.isInteger(answer?.selectedIndex) ? question.options[answer.selectedIndex] : null;
        const correct = answer?.selectedIndex === question.correctIndex;
        return `<article class="panel exam-answer-card"><div class="exam-question-meta"><span>${escapeHTML(question.unitNumber)} · ${escapeHTML(question.sectionNumber)}</span><span>${correct ? "Correcta" : "Para repasar"}</span></div><h3>${escapeHTML(question.prompt)}</h3><p><strong>Tu respuesta:</strong> ${selected ? escapeHTML(selected) : "Sin responder"}</p><p><strong>Respuesta correcta:</strong> ${escapeHTML(question.options[question.correctIndex])}</p><div class="practice-feedback ${correct ? "is-correct" : "is-wrong"}"><strong>Explicación</strong><p>${escapeHTML(question.explanation)}</p></div></article>`;
      }
      const rating = answer?.selfRating;
      return `<article class="panel exam-answer-card"><div class="exam-question-meta"><span>${escapeHTML(question.unitNumber)} · ${escapeHTML(question.sectionNumber)}</span><span>Desarrollo · ${escapeHTML(rating ? OPEN_RATINGS[rating] : "Sin autoevaluar")}</span></div><h3>${escapeHTML(question.prompt)}</h3><div class="exam-written-answer"><strong>Tu respuesta</strong><p>${answer?.text?.trim() ? escapeHTML(answer.text) : "Sin respuesta escrita."}</p></div><div class="practice-reference"><span class="practice-tag">Respuesta de referencia</span><p>${escapeHTML(question.reference)}</p><div class="practice-self-check"><span>Después de comparar, ¿cómo evaluarías tu respuesta?</span><div class="practice-rating">${Object.entries(OPEN_RATINGS).map(([value, label]) => `<button class="button ${rating === value ? "" : "secondary"}" type="button" data-exam-open-rating="${escapeHTML(question.id)}" data-rating="${escapeHTML(value)}" aria-pressed="${rating === value}">${escapeHTML(label)}</button>`).join("")}</div></div></div></article>`;
    }).join("")}</section>
    <div class="button-row" style="margin-top:18px"><button class="button secondary" type="button" data-exam-back>Volver a simulacros</button><button class="button" type="button" data-new-exam>Nuevo simulacro</button></div>
  </div>`;
}

function renderExam() {
  const currentProgress = subjectState();
  if (currentProgress.activeExam) return renderActiveExam(currentProgress.activeExam);
  if (selectedExamResultId) {
    const result = currentProgress.examHistory.find((exam) => exam.id === selectedExamResultId);
    if (result) return renderExamResult(result);
  }
  return renderExamConfiguration();
}

function updateExamQuestionLimit(form) {
  const formData = new FormData(form);
  const available = getEligibleExamQuestions(examBank, formData.getAll("unitIds"), formData.getAll("types")).length;
  const countInput = form.querySelector('[name="questionCount"]');
  const submitButton = form.querySelector('[type="submit"]');
  const availability = form.querySelector("[data-exam-availability]");
  countInput.max = String(available);
  if (available && Number(countInput.value) > available) countInput.value = String(available);
  if (!available) countInput.value = "1";
  submitButton.disabled = available === 0;
  availability.textContent = `${available} preguntas verificadas disponibles con esta selección.`;
}

function completeActiveExam() {
  const currentProgress = subjectState();
  if (!currentProgress.activeExam) return;
  const answered = countExamAnswers(currentProgress.activeExam, examBank);
  const unanswered = currentProgress.activeExam.questionIds.length - answered;
  if (unanswered && !window.confirm(`Quedan ${unanswered} preguntas sin responder. Se contarán como incorrectas o pendientes de autoevaluar. ¿Finalizar igualmente?`)) return;
  const result = finishExam(currentProgress.activeExam, examBank);
  currentProgress.examHistory = [result, ...currentProgress.examHistory];
  currentProgress.activeExam = null;
  selectedExamResultId = result.id;
  persist();
  renderPage();
}

function renderFavoriteToggle(cardId) {
  const favorite = subjectState().favoriteCards.includes(cardId);
  const label = favorite ? "Quitar de favoritas" : "Agregar a favoritas";
  return `<button class="favorite-toggle" type="button" data-toggle-favorite="${escapeHTML(cardId)}" aria-label="${label}" aria-pressed="${favorite}" title="${label}">${favorite ? "★" : "☆"}</button>`;
}

function renderSectionIndex() {
  const completedSections = subjectState().completedSections;
  return `<aside class="section-nav" aria-label="Índice de contenidos"><h2>Índice</h2>
    <label class="mobile-index-select">Ir a un apartado<select class="select" id="section-picker">${units.map((unit) => `<optgroup label="${escapeHTML(unit.number)} · ${escapeHTML(unit.title)}${unit.note ? " · numeración incompleta en la fuente" : ""}">${unit.sections.map((section) => `<option value="${escapeHTML(section.id)}" ${selectedSection === section.id ? "selected" : ""}>${escapeHTML(section.number)} ${escapeHTML(section.title)}</option>`).join("")}</optgroup>`).join("")}</select></label>
    <div class="section-nav-links">${units.map((unit) => `
      <div class="section-nav-unit">${escapeHTML(unit.number)} · ${escapeHTML(unit.title)}</div>
      ${unit.note ? `<div class="section-nav-note">${escapeHTML(unit.note)}</div>` : ""}
      ${unit.sections.map((section) => `<a href="#${escapeHTML(section.id)}" data-open-section="${escapeHTML(section.id)}" ${selectedSection === section.id ? 'aria-current="true"' : ""}>${escapeHTML(section.number)} ${escapeHTML(section.title)} ${completedSections.includes(section.id) ? "✓" : ""}</a>`).join("")}
    `).join("")}</div></aside>`;
}

function renderSectionPractice(section) {
  const currentProgress = subjectState();
  const practice = practiceBySection[section.id] || { open: [], multipleChoice: [] };
  const cards = allCards.filter((card) => card.sectionId === section.id);
  const stats = getPracticeStats(currentProgress.practice, practice);
  const reviewedCards = cards.filter((card) => currentProgress.cardHistory[card.id]).length;
  const done = stats.done + reviewedCards;
  const total = stats.total + cards.length;

  const cardIndex = cards.findIndex((card) => card.id === practiceCardId);
  const card = cards[cardIndex];
  const history = card ? currentProgress.cardHistory[card.id] : null;
  const roundDone = practiceRoundComplete && cards.length > 0 && cards.every((item) => currentProgress.cardHistory[item.id]);
  const ratingSummary = Object.entries(CARD_RATINGS)
    .map(([value, label]) => {
      const count = cards.filter((item) => currentProgress.cardHistory[item.id]?.rating === value).length;
      return count ? `${count} ${label.toLowerCase()}` : "";
    })
    .filter(Boolean)
    .join(" · ");

  return `<section class="section-practice" aria-labelledby="practice-${escapeHTML(section.id)}">
    <div class="practice-header">
      <div><p class="eyebrow">Práctica del apartado</p><h3 id="practice-${escapeHTML(section.id)}" class="practice-title">Poné a prueba lo leído</h3><p class="practice-subtitle">Actividades vinculadas a ${escapeHTML(section.number)} · ${done} de ${total} con resultado registrado en este dispositivo.</p></div>
      <span class="status-pill">${done}/${total}</span>
    </div>
    <div class="practice-block">
      <div class="practice-block-head"><div><h4>Flashcards</h4><p>Se reutilizan las tarjetas del mazo general, sin duplicarlas.</p></div><span class="practice-count">${reviewedCards}/${cards.length} repasadas</span></div>
      ${roundDone ? `<div class="practice-card practice-complete">
        <div class="practice-card-meta"><span class="practice-tag">Repaso completado</span><span>${reviewedCards}/${cards.length} con resultado</span></div>
        <p class="practice-question">Terminaste las ${cards.length} flashcard${cards.length === 1 ? "" : "s"} de este apartado.</p>
        <p class="muted" style="margin:0;font-size:12px">${ratingSummary ? `Tus resultados: ${ratingSummary}. ` : ""}Quedaron guardados para la próxima vez.</p>
        <div class="practice-card-actions"><button class="button secondary" type="button" data-practice-restart>Repasar de nuevo</button></div>
      </div>` : card ? `<div class="practice-card">
        <div class="practice-card-meta"><span class="practice-tag">Tarjeta ${cardIndex + 1} de ${cards.length}</span><span>${history ? `${history.reviews} repaso${history.reviews === 1 ? "" : "s"} · ${ratingLabel(history.rating)} · ${reviewDueLabel(history)}` : "Sin repasar"}</span>${renderFavoriteToggle(card.id)}</div>
        <p class="practice-question">${escapeHTML(card.question)}</p>
        ${practiceCardFlipped ? `<div class="practice-answer"><span class="practice-tag">Respuesta</span><p>${escapeHTML(card.answer)}</p></div>
          <div class="practice-rating">${Object.entries(CARD_RATINGS).map(([value, label]) => `<button class="button ${value === "bad" ? "danger" : value === "partial" ? "secondary" : "subtle"}" type="button" data-practice-rate="${escapeHTML(card.id)}" data-rating="${escapeHTML(value)}">${escapeHTML(label)}</button>`).join("")}</div>`
          : `<div class="practice-card-actions"><button class="button secondary" type="button" data-practice-flip>Mostrar respuesta</button></div>`}
        <div class="practice-nav"><button class="button secondary" type="button" data-practice-step="-1" ${cardIndex <= 0 ? "disabled" : ""}>← Anterior</button><span class="muted">${cardIndex + 1} / ${cards.length}</span><button class="button secondary" type="button" data-practice-step="1" ${cardIndex >= cards.length - 1 ? "disabled" : ""}>Siguiente →</button></div>
      </div>` : `<div class="practice-empty">No hay flashcards verificadas para este apartado.</div>`}
    </div>
    <div class="practice-block">
      <div class="practice-block-head"><div><h4>Preguntas abiertas</h4><p>Escribí tu respuesta, comparala con la referencia y autoevaluá. No hay corrección automática.</p></div><span class="practice-count">${stats.open.done}/${stats.open.total} autoevaluadas</span></div>
      ${practice.open.length ? practice.open.map((question, index) => {
        const attempt = currentProgress.practice.open[question.id];
        const savedDraft = attempt?.draft || "";
        const rated = attempt?.rating ? attempt : null;
        const revealed = revealedOpen.has(question.id) || Boolean(rated);
        return `<article class="practice-card">
          <div class="practice-card-meta"><span class="practice-tag">Abierta ${index + 1}</span><span>${rated ? `${escapeHTML(OPEN_RATINGS[rated.rating])} · ${rated.reviews} autoevaluación${rated.reviews === 1 ? "" : "es"}` : "Sin autoevaluar"}</span></div>
          <p class="practice-question">${escapeHTML(question.question)}</p>
          <label class="practice-draft"><span class="sr-only">Tu respuesta</span><textarea class="practice-textarea" data-open-draft="${escapeHTML(question.id)}" rows="3" placeholder="Escribí tu respuesta con tus palabras…">${escapeHTML(savedDraft)}</textarea></label>
          <div class="practice-card-actions"><button class="button secondary" type="button" data-reveal-open="${escapeHTML(question.id)}" aria-expanded="${revealed}" aria-controls="reference-${escapeHTML(question.id)}">${revealed ? "Ocultar referencia" : "Ver referencia"}</button></div>
          ${revealed ? `<div class="practice-reference" id="reference-${escapeHTML(question.id)}"><span class="practice-tag">Respuesta de referencia</span><p>${escapeHTML(question.reference)}</p><div class="practice-self-check"><span>¿Qué tan cerca estuvo tu respuesta?</span><div class="practice-rating">${Object.entries(OPEN_RATINGS).map(([value, label]) => `<button class="button ${rated?.rating === value ? "" : "secondary"}" type="button" data-open-rate="${escapeHTML(question.id)}" data-rating="${escapeHTML(value)}" aria-pressed="${rated?.rating === value}">${escapeHTML(label)}</button>`).join("")}</div></div></div>` : ""}
        </article>`;
      }).join("") : `<div class="practice-empty">No hay preguntas abiertas verificadas para este apartado en los resúmenes. No se inventan preguntas.</div>`}
    </div>
    <div class="practice-block">
      <div class="practice-block-head"><div><h4>Multiple choice</h4><p>Elegí una opción y leé la explicación de la respuesta.</p></div><span class="practice-count">${stats.multipleChoice.done}/${stats.multipleChoice.total} respondidas</span></div>
      ${practice.multipleChoice.length ? practice.multipleChoice.map((question, index) => {
        const retrying = choiceRetrying.has(question.id);
        const attempt = retrying ? null : currentProgress.practice.multipleChoice[question.id];
        return `<article class="practice-card">
          <div class="practice-card-meta"><span class="practice-tag">Multiple choice ${index + 1}</span><span>${attempt ? (attempt.correct ? "Correcta" : "Incorrecta") : (retrying ? "Reintentando" : "Sin responder")}</span></div>
          <p class="practice-question">${escapeHTML(question.question)}</p>
          <div class="practice-options" role="group" aria-label="Opciones de respuesta">${question.options.map((option, optionIndex) => {
            const isSelected = attempt?.selectedIndex === optionIndex;
            const isCorrect = optionIndex === question.correctIndex;
            const stateClass = attempt ? (isCorrect ? " is-correct" : (isSelected ? " is-wrong" : "")) : "";
            const marks = [attempt && isCorrect ? "Respuesta correcta" : "", attempt && isSelected ? "Tu elección" : ""].filter(Boolean);
            return `<button class="practice-option${stateClass}" type="button" data-choice="${escapeHTML(question.id)}" data-option="${optionIndex}" ${attempt ? "disabled" : ""}><span>${escapeHTML(option)}</span>${marks.length ? `<span class="practice-option-mark">${marks.map(escapeHTML).join(" · ")}</span>` : ""}</button>`;
          }).join("")}</div>
          ${attempt ? `<div class="practice-feedback ${attempt.correct ? "is-correct" : "is-wrong"}" role="status"><strong>${attempt.correct ? "Correcto." : "Incorrecto."}</strong><p>${escapeHTML(question.explanation)}</p><button class="text-button" type="button" data-retry-choice="${escapeHTML(question.id)}">Intentar de nuevo</button></div>` : ""}
        </article>`;
      }).join("") : `<div class="practice-empty">No hay preguntas multiple choice verificadas para este apartado en los resúmenes. No se inventan preguntas.</div>`}
    </div>
  </section>`;
}

function renderContent() {
  const { unit, section } = findSection(selectedSection);
  const sectionIndex = allSections.findIndex((entry) => entry.section.id === section.id);
  const previous = allSections[sectionIndex - 1]?.section;
  const next = allSections[sectionIndex + 1]?.section;
  const done = subjectState().completedSections.includes(section.id);
  const results = contentSearch ? searchSections(units, contentSearch) : [];
  return `<div class="content-wrap content-wrap-reading">
    <p class="eyebrow reading-eyebrow">Biblioteca de apuntes</p><h1 class="page-heading reading-heading">Leer y comprender</h1>
    <p class="page-intro reading-intro">Contenido organizado respetando títulos y numeración de los documentos fuente. El índice muestra explícitamente los apartados ausentes.</p>
    <div class="content-tools reading-tools">
      <label class="search-field"><span class="sr-only">Buscar en todas las unidades</span><input id="content-search" type="search" value="${escapeHTML(contentSearch)}" placeholder="Buscar conceptos, autores o temas…" autocomplete="off"></label>
      <label class="sr-only" for="unit-picker">Elegir unidad</label><select class="select" id="unit-picker">${units.map((item) => `<option value="${escapeHTML(item.id)}" ${item.id === unit.id ? "selected" : ""}>${escapeHTML(item.number)} · ${escapeHTML(item.title)}</option>`).join("")}</select>
    </div>
    ${contentSearch ? `<div class="search-results" aria-live="polite">${results.length ? `<span class="muted" style="font-size:11px">${results.length} apartados encontrados</span>${results.map(({ unit: resultUnit, section: resultSection }) => `<button class="search-result" data-open-section="${escapeHTML(resultSection.id)}"><span>${escapeHTML(resultUnit.number)} · ${escapeHTML(resultSection.number)}</span>${escapeHTML(resultSection.title)}</button>`).join("")}` : `<div class="empty-state">No se encontraron coincidencias para «${escapeHTML(contentSearch)}».</div>`}</div>` : ""}
    ${unit.note ? `<div class="article-note" role="note">${escapeHTML(unit.note)}</div>` : ""}
    <div class="split-layout">${renderSectionIndex()}
      <article class="content-article">
        <div class="article-kicker">${escapeHTML(unit.number)} · Apartado ${escapeHTML(section.number)}</div>
        <h2 class="article-title">${escapeHTML(section.title)}</h2>
        <div class="article-body"></div>
        ${renderSectionPractice(section)}
        <footer class="article-footer"><span class="muted" style="font-size:11px">${done ? "Apartado marcado como estudiado" : "Marcá el apartado cuando termines de estudiarlo."}</span><div class="button-row">
          ${previous ? `<button class="button secondary" data-open-section="${escapeHTML(previous.id)}">← Anterior</button>` : ""}
          <button class="button ${done ? "secondary" : ""}" data-toggle-section="${escapeHTML(section.id)}" aria-pressed="${done}">${done ? "✓ Estudiado" : "Marcar estudiado"}</button>
          ${next ? `<button class="button secondary" data-open-section="${escapeHTML(next.id)}">Siguiente →</button>` : ""}
        </div></footer>
      </article>
    </div>
  </div>`;
}

function renderFlashcards() {
  const currentProgress = subjectState();
  const deck = getDeck();
  const index = deck.findIndex((card) => card.id === currentCardId);
  const card = deck[index];
  const history = card ? currentProgress.cardHistory[card.id] : null;
  const roundDone = flashRoundComplete && deck.length > 0;
  return `<div class="content-wrap">
    <p class="eyebrow">Repaso activo</p><h1 class="page-heading">Flashcards</h1><p class="page-intro">Intentá responder antes de revelar. Calificá el recuerdo para identificar qué conviene volver a estudiar.</p>
    <div class="content-tools" style="margin-top:23px">
      <label class="field">Unidad<select class="select" id="flash-unit"><option value="all" ${flashUnit === "all" ? "selected" : ""}>Todas las unidades</option>${units.map((unit) => `<option value="${escapeHTML(unit.id)}" ${flashUnit === unit.id ? "selected" : ""}>${escapeHTML(unit.number)}</option>`).join("")}</select></label>
      <label class="field">Repaso<select class="select" id="flash-filter"><option value="all" ${flashFilter === "all" ? "selected" : ""}>Repaso general</option><option value="pending" ${flashFilter === "pending" ? "selected" : ""}>Pendientes (sin responder)</option><option value="difficult" ${flashFilter === "difficult" ? "selected" : ""}>Problemáticas</option><option value="favorites" ${flashFilter === "favorites" ? "selected" : ""}>Favoritas</option><option value="due" ${flashFilter === "due" ? "selected" : ""}>Para repasar</option></select></label>
      <button class="button secondary" data-shuffle>Mezclar tarjetas</button>
    </div>
    ${roundDone ? `<div class="empty-state"><strong>Terminaste este repaso.</strong> Recorriste las ${deck.length} tarjetas de este filtro y tus autoevaluaciones quedaron guardadas.<div class="button-row" style="justify-content:center;margin-top:14px"><button class="button secondary" type="button" data-restart-flash>Volver a empezar</button></div></div>` : card ? `<div class="panel-heading flashcard-session-meta" style="margin:0 0 10px"><span class="muted" style="font-size:12px">${index + 1} / ${deck.length} tarjetas en este filtro</span><div class="flashcard-meta-actions"><span class="muted" style="font-size:11px">${history ? `${history.reviews} repasos · ${ratingLabel(history.rating)} · ${reviewDueLabel(history)}` : "Aún no respondida"}</span>${renderFavoriteToggle(card.id)}</div></div>
      <div class="progress-track" style="margin-bottom:14px"><div class="progress-value" style="width:${((index + 1) / deck.length) * 100}%"></div></div>
      <div class="flashcard-shell"><div class="flashcard ${flashFlipped ? "is-flipped" : ""}" id="flashcard" tabindex="0" role="button" aria-label="${flashFlipped ? "Tarjeta revelada. Activá para volver al frente." : "Tarjeta. Activá para revelar la respuesta."}" aria-pressed="${flashFlipped}">
        <div class="flashcard-face"><span class="flashcard-label">Pregunta · ${escapeHTML(units.find((unit) => unit.id === card.unitId).number)} · ${escapeHTML(findSection(card.sectionId).section.number)}</span><div class="flashcard-question">${escapeHTML(card.question)}</div><div class="flashcard-footer"><span>${escapeHTML(findSection(card.sectionId).section.title)}</span><span>Activá la tarjeta para revelar</span></div></div>
        <div class="flashcard-face flashcard-back"><span class="flashcard-label">Respuesta</span><div class="flashcard-answer">${escapeHTML(card.answer)}</div><div class="flashcard-footer"><span>${escapeHTML(findSection(card.sectionId).section.title)}</span><span>Calificá cómo te fue</span></div></div>
      </div></div>
      <div class="rating-row" ${flashFlipped ? "" : 'hidden'}>
        <button class="button danger" data-rate="bad">Mal</button><button class="button secondary" data-rate="partial">Más o menos</button><button class="button subtle" data-rate="good">Bien</button>
      </div>
      <div class="button-row" style="justify-content:center;margin-top:16px"><button class="button secondary" data-card-step="-1" ${index <= 0 ? "disabled" : ""}>← Anterior</button><button class="button secondary" data-flip>${flashFlipped ? "Ver pregunta" : "Mostrar respuesta"}</button><button class="button secondary" data-card-step="1" ${index >= deck.length - 1 ? "disabled" : ""}>Siguiente →</button></div>
      <p class="muted" style="margin-top:15px;text-align:center;font-size:11px">Teclas: espacio para voltear · ← / → para navegar</p>
    ` : `<div class="empty-state">${flashFilter === "pending" ? "¡No quedan tarjetas pendientes en este filtro!" : flashFilter === "difficult" ? "Todavía no hay tarjetas calificadas como mal o más o menos." : "No hay tarjetas para este filtro."} Podés cambiar la unidad o el tipo de repaso.</div>`}
    <section class="panel" style="margin-top:24px"><p class="eyebrow">Recuerdo por unidad</p><div class="grid grid-2">${units.map((unit) => { const count = allCards.filter((item) => item.unitId === unit.id && currentProgress.cardHistory[item.id]).length; const total = allCards.filter((item) => item.unitId === unit.id).length; return `<div><div class="unit-card-top"><span class="unit-number">${escapeHTML(unit.number)}</span><span class="muted" style="font-size:11px">${count} / ${total} repasadas</span></div><div class="progress-track" style="margin-top:8px"><div class="progress-value" style="width:${count / total * 100}%"></div></div></div>`; }).join("")}</div></section>
  </div>`;
}

function renderPomodoro() {
  const snapshot = pomodoro.snapshot();
  const globalPomodoro = globalState().pomodoro;
  const subjectPomodoro = subjectState().pomodoro;
  const stats = calculatePomodoroStats(subjectPomodoro.history, {
    dailyGoalMinutes: globalPomodoro.dailyGoalMinutes,
    unitNames: Object.fromEntries(units.map((unit) => [unit.id, `${unit.number} · ${unit.title}`])),
  });
  const context = subjectPomodoro.context;
  const activeFocusSession = snapshot.phase === PHASE.FOCUS && Boolean(snapshot.sessionId);
  const activeForThisSubject = activeFocusSession && (!globalPomodoro.activeContext?.subjectId || globalPomodoro.activeContext.subjectId === currentSubjectId);
  const selectedContext = activeForThisSubject ? globalPomodoro.activeContext || context : context;
  const selectedUnit = units.find((unit) => unit.id === selectedContext.unitId) || units[0];
  const sessions = subjectPomodoro.history.slice(-8).reverse();
  const phaseProgress = Math.round(snapshot.progress * 100);
  const weekScale = Math.max(1, globalPomodoro.dailyGoalMinutes, ...stats.lastSevenDays.daily.map((day) => day.minutes));
  return `<div class="content-wrap">
    <p class="eyebrow">Ritmo de estudio</p><h1 class="page-heading">Pomodoro</h1><p class="page-intro">Concentrate en una tarea y descansá entre ciclos. El tiempo se calcula con marcas de tiempo y se recupera al volver a abrir la página.</p>
    <section class="panel timer-panel" style="margin-top:24px">
      <div class="timer-content">
        <div class="timer-phase">${phaseLabel(snapshot.phase)} · ciclo ${snapshot.cycleFocusCompleted + (snapshot.phase === PHASE.FOCUS ? 1 : 0)} de ${snapshot.sessionsBeforeLongBreak}</div>
        <div class="timer-ring" style="--timer-progress:${phaseProgress}%" role="timer" aria-label="${phaseLabel(snapshot.phase)}: ${formatTime(snapshot.remainingMs)}"><span id="timer-display" class="timer-digits" aria-live="off">${formatTime(snapshot.remainingMs)}</span></div>
        <p id="timer-status" class="muted timer-status">${snapshot.status === STATUS.RUNNING ? "Sesión en curso" : snapshot.runComplete ? "Bloque completado" : `${snapshot.runFocusCount} sesiones de enfoque completadas en este bloque`}</p>
        <div class="button-row timer-actions">
          <button id="timer-toggle" class="button">${snapshot.status === STATUS.RUNNING ? "Pausar" : snapshot.status === STATUS.PAUSED ? "Reanudar" : "Iniciar"}</button>
          ${snapshot.phase === PHASE.FOCUS && snapshot.status !== STATUS.IDLE ? '<button id="timer-finish" class="button secondary">Terminar enfoque</button>' : ""}
          ${snapshot.phase !== PHASE.FOCUS ? '<button id="timer-skip" class="button secondary">Saltar descanso</button>' : ""}
          <button id="timer-reset" class="button secondary">Reiniciar bloque</button>
          <button id="focus-mode-toggle" class="button subtle" aria-pressed="${globalPomodoro.focusMode}">${globalPomodoro.focusMode ? "Salir de concentración" : "Modo concentración"}</button>
        </div>
        <p class="muted timer-shortcuts">Atajos: espacio iniciar/pausar · R reiniciar · S saltar fase</p>
      </div>
    </section>
    <section class="grid grid-3 pomodoro-metrics" aria-label="Estadísticas Pomodoro">
      <div class="panel stat-panel"><span class="stat-label">Objetivo de hoy</span><strong class="stat-number">${stats.today.minutes}<span class="stat-label"> / ${stats.today.goalMinutes} min</span></strong><div class="progress-track" role="progressbar" aria-label="Objetivo diario de concentración" aria-valuenow="${stats.today.goalProgress}" aria-valuemin="0" aria-valuemax="100"><div class="progress-value" style="width:${stats.today.goalProgress}%"></div></div></div>
      <div class="panel stat-panel"><span class="stat-label">Últimos 7 días</span><strong class="stat-number">${stats.lastSevenDays.minutes}<span class="stat-label"> min</span></strong><span class="stat-label">${stats.lastSevenDays.sessions} sesiones registradas</span></div>
      <div class="panel stat-panel"><span class="stat-label">Racha de estudio</span><strong class="stat-number">${stats.streakDays}<span class="stat-label"> días</span></strong><span class="stat-label">${stats.total.sessions} enfoques completados · ${stats.total.interrupted} interrumpidos</span></div>
    </section>
    <section class="panel pomodoro-week" style="margin-top:16px"><div class="panel-heading"><div><p class="eyebrow">Últimos 7 días</p><h2 class="panel-title">Ritmo de concentración</h2></div></div>
      <div class="week-bars" role="img" aria-label="${stats.lastSevenDays.minutes} minutos de enfoque en los últimos siete días">${stats.lastSevenDays.daily.map((day) => `<div class="week-bar-column" aria-label="${escapeHTML(day.label)}: ${day.minutes} min"><div class="week-bar-rail"><div class="week-bar-fill" style="height:${Math.max(day.minutes ? 5 : 0, Math.round(day.minutes / weekScale * 100))}%"></div></div><span>${escapeHTML(day.label)}</span></div>`).join("")}</div>
    </section>
    <section class="panel pomodoro-context" style="margin-top:18px">
      <div class="panel-heading"><div><p class="eyebrow">${activeFocusSession ? "Contexto de esta sesión" : "Contexto de la próxima sesión"}</p><h2 class="panel-title">${escapeHTML(selectedContext.activity || "Lectura")}${selectedContext.task ? ` · ${escapeHTML(selectedContext.task)}` : ""}</h2></div><button class="text-button" data-view="settings">Configurar ciclos →</button></div>
      <div class="field-row">
        <label class="field">Unidad<select class="select" id="pomodoro-unit" ${activeFocusSession ? "disabled" : ""}>${units.map((unit) => `<option value="${escapeHTML(unit.id)}" ${selectedUnit.id === unit.id ? "selected" : ""}>${escapeHTML(unit.number)} · ${escapeHTML(unit.title)}</option>`).join("")}</select></label>
        <label class="field">Apartado<select class="select" id="pomodoro-section" ${activeFocusSession ? "disabled" : ""}>${selectedUnit.sections.map((section) => `<option value="${escapeHTML(section.id)}" ${selectedContext.sectionId === section.id ? "selected" : ""}>${escapeHTML(section.number)} · ${escapeHTML(section.title)}</option>`).join("")}</select></label>
        <label class="field">Actividad<select class="select" id="pomodoro-activity" ${activeFocusSession ? "disabled" : ""}>${["Lectura", "Flashcards", "Práctica", "Simulacro", "Otra"].map((item) => `<option ${selectedContext.activity === item ? "selected" : ""}>${escapeHTML(item)}</option>`).join("")}</select></label>
        <label class="field timer-task-field">Tarea<input class="input" id="pomodoro-task" maxlength="120" value="${escapeHTML(selectedContext.task || "")}" placeholder="Ej. repasar teorías clásicas" ${activeFocusSession ? "disabled" : ""}></label>
      </div>
    </section>
    <section class="panel" style="margin-top:18px"><div class="panel-heading"><div><p class="eyebrow">Por unidad</p><h2 class="panel-title">Tiempo de concentración</h2></div></div>
      ${stats.byUnit.length ? `<div class="unit-results">${stats.byUnit.map((item) => `<div class="unit-result"><div><strong>${escapeHTML(item.unitName)}</strong></div><p>${item.minutes} min</p></div>`).join("")}</div>` : '<p class="muted" style="margin:12px 0 0;font-size:12px">Las sesiones asociadas a una unidad aparecerán acá.</p>'}
    </section>
    <section class="panel" style="margin-top:18px"><div class="panel-heading"><div><p class="eyebrow">Historial local</p><h2 class="panel-title">Sesiones recientes</h2></div></div>
      ${sessions.length ? `<div class="exam-history">${sessions.map((session) => {
    const unitName = units.find((unit) => unit.id === session.unitId)?.number || "Sin unidad";
    const section = findSection(session.sectionId).section;
    return `<article class="exam-history-item"><div><strong>${session.completed ? "Completada" : "Interrumpida"} · ${Math.round(session.focusMs / 60_000)} min</strong><span>${new Date(session.endedAt).toLocaleString("es-AR")} · ${escapeHTML(session.activity || "Enfoque")} · ${escapeHTML(unitName)}${session.sectionId ? ` · ${escapeHTML(section.number)}` : ""}${session.task ? ` · ${escapeHTML(session.task)}` : ""}</span></div><span class="muted">${escapeHTML(session.profileName)}</span></article>`;
  }).join("")}</div>` : '<p class="muted" style="margin:12px 0 0;font-size:12px">Todavía no hay sesiones guardadas.</p>'}
    </section>
  </div>`;
}

function renderSettings() {
  const global = globalState();
  const globalPomodoro = global.pomodoro;
  return `<div class="content-wrap">
    <p class="eyebrow">Tu espacio</p><h1 class="page-heading">Configuración</h1><p class="page-intro">Preferencias y datos guardados exclusivamente en este navegador.</p>
    <section class="panel" style="margin-top:24px">
      <div class="settings-section"><h2>Pomodoro</h2><p>Elegí un perfil o configurá duraciones, descansos largos, automatización, avisos y tu objetivo diario. Aplicar una configuración reinicia solo el bloque actual.</p>
        <form id="pomodoro-config" class="pomodoro-config">
          <label class="field">Perfil<select class="select" id="pomodoro-profile-select" name="profileId">${allProfiles(globalPomodoro.savedProfiles).map((profile) => `<option value="${escapeHTML(profile.id)}" ${globalPomodoro.config.profileId === profile.id ? "selected" : ""}>${escapeHTML(profile.name)}${profile.builtIn ? " · integrado" : " · propio"}</option>`).join("")}<option value="custom" ${globalPomodoro.config.profileId === "custom" ? "selected" : ""}>Personalizado</option></select></label>
          <label class="field">Concentración (min)<input class="input" type="number" name="focusMinutes" min="1" max="180" required value="${globalPomodoro.config.focusMinutes}"></label>
          <label class="field">Descanso corto (min)<input class="input" type="number" name="shortBreakMinutes" min="1" max="60" required value="${globalPomodoro.config.shortBreakMinutes}"></label>
          <label class="field">Descanso largo (min)<input class="input" type="number" name="longBreakMinutes" min="1" max="180" required value="${globalPomodoro.config.longBreakMinutes}"></label>
          <label class="field">Sesiones por bloque<input class="input" type="number" name="sessionsBeforeLongBreak" min="1" max="12" required value="${globalPomodoro.config.sessionsBeforeLongBreak}"></label>
          <label class="field">Límite de ciclos (opcional)<input class="input" type="number" name="maxCycles" min="1" max="100" value="${globalPomodoro.config.maxCycles || ""}" placeholder="Sin límite"></label>
          <label class="field">Objetivo diario (min)<input class="input" type="number" name="dailyGoalMinutes" min="0" max="1440" required value="${globalPomodoro.dailyGoalMinutes}"></label>
          <label class="check-line"><input type="checkbox" name="autoStartBreak" ${globalPomodoro.config.autoStartBreak ? "checked" : ""}> Iniciar descansos automáticamente</label>
          <label class="check-line"><input type="checkbox" name="autoStartFocus" ${globalPomodoro.config.autoStartFocus ? "checked" : ""}> Iniciar enfoques automáticamente</label>
          <label class="check-line"><input type="checkbox" name="soundEnabled" ${globalPomodoro.soundEnabled ? "checked" : ""}> Aviso sonoro</label>
          <label class="check-line"><input type="checkbox" name="notificationsEnabled" ${globalPomodoro.notificationsEnabled ? "checked" : ""}> Notificaciones del navegador</label>
          <div class="button-row"><button class="button" type="submit">Aplicar configuración</button></div>
        </form>
        <form id="pomodoro-profile-save" class="field-row" style="margin-top:16px"><label class="field">Guardar configuración como perfil<input class="input" type="text" name="profileName" maxlength="60" required placeholder="Ej. Repaso breve"></label><button class="button secondary" type="submit">Guardar perfil</button>${globalPomodoro.config.profileId !== "classic" && globalPomodoro.config.profileId !== "extended" && globalPomodoro.config.profileId !== "custom" ? `<button class="button danger" type="button" data-delete-pomodoro-profile="${escapeHTML(globalPomodoro.config.profileId)}">Eliminar perfil actual</button>` : ""}</form>
      </div>
      <div class="settings-section"><h2>Lectura</h2><p>Ajustá el tamaño tipográfico de los apuntes.</p><label class="field">Tamaño de letra<select class="select" id="font-scale"><option value="90" ${global.fontScale === 90 ? "selected" : ""}>Pequeño</option><option value="100" ${global.fontScale === 100 ? "selected" : ""}>Normal</option><option value="110" ${global.fontScale === 110 ? "selected" : ""}>Grande</option><option value="120" ${global.fontScale === 120 ? "selected" : ""}>Muy grande</option></select></label></div>
      <div class="settings-section"><h2>Música de estudio</h2><p>Pegá una URL de playlist, álbum, canción, artista o episodio de Spotify (también funciona la URI <code>spotify:album:…</code>). Se usa el reproductor oficial; no se solicitan credenciales ni se retransmite audio. El navegador no lo inicia solo: pulsá ▶ dentro del reproductor.</p>
        <form id="spotify-form" class="field-row"><label class="field" style="flex:1;min-width:min(100%,300px)">URL de Spotify<input class="input" type="url" name="spotify" placeholder="https://open.spotify.com/album/…" value="${escapeHTML(global.playlistUrl)}"></label><button class="button" type="submit">Guardar enlace</button>${global.playlistUrl ? '<button class="button secondary" type="button" data-clear-music>Quitar</button>' : ""}</form><div id="spotify-error" class="article-note" hidden style="margin-top:12px"></div><p class="muted" style="margin:12px 0 0;font-size:11px">El reproductor aparece abajo a la derecha y sigue sonando mientras navegás. Si no se inicia solo, pulsá ▶ dentro del recuadro: los navegadores bloquean el autoplay.</p>
      </div>
      <div class="settings-section"><h2>Progreso local</h2><p>El progreso de ${escapeHTML(currentSubjectTitle())} (apartados completados, flashcards calificadas, favoritas, práctica, simulacros y sesiones Pomodoro de esta materia) se guarda separado de tus preferencias globales (tema, tamaño de letra, perfiles Pomodoro y enlace de Spotify) y del resto de materias en LocalStorage. No se envían datos a ningún servidor.</p><div class="button-row"><button class="button danger" type="button" data-reset-progress>Restablecer progreso de ${escapeHTML(currentSubjectTitle())}</button><button class="button secondary" type="button" data-reset-all>Restablecer todo (materias y preferencias)</button></div></div>
    </section>
    <p class="muted" style="margin-top:14px;font-size:11px">Material fuente: ${escapeHTML(subject?.source || `resúmenes de ${subject?.title || currentSubjectTitle()}`)}.</p>
  </div>`;
}


  return { renderDashboard, renderExam, renderContent, renderFlashcards, renderPomodoro, renderSettings };
}

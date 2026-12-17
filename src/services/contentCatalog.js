import { plainTextFromBlocks, validateBlocks } from "../data/contentBlocks.js";

export const CONTENT_SCHEMA_VERSION = 1;
export const DEFAULT_CATALOG_PATH = "content/catalog.json";
export const DEFAULT_SUBJECT_ID = "administracion";

export class ContentError extends Error {
  constructor(message, { path, cause } = {}) {
    super(message, { cause });
    this.name = "ContentError";
    this.path = path;
  }
}

export class ContentLoadError extends ContentError {
  constructor(message, options) {
    super(message, options);
    this.name = "ContentLoadError";
  }
}

export class ContentValidationError extends ContentError {
  constructor(message, options) {
    super(message, options);
    this.name = "ContentValidationError";
  }
}

function isObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function assertObject(value, label) {
  if (!isObject(value)) {
    throw new ContentValidationError(`${label} debe ser un objeto JSON.`);
  }
}

function assertArray(value, label) {
  if (!Array.isArray(value)) {
    throw new ContentValidationError(`${label} debe ser una lista JSON.`);
  }
}

function assertNonEmptyString(value, label) {
  if (typeof value !== "string" || !value.trim()) {
    throw new ContentValidationError(`${label} debe ser un texto no vacío.`);
  }
}

function assertSafeId(value, label) {
  assertNonEmptyString(value, label);
  if (!/^[A-Za-z0-9][A-Za-z0-9_-]{0,127}$/.test(value)) {
    throw new ContentValidationError(`${label} debe ser un identificador local válido.`);
  }
}

function assertUnique(values, label) {
  const seen = new Set();
  for (const value of values) {
    if (seen.has(value)) {
      throw new ContentValidationError(`${label} duplicado: ${value}.`);
    }
    seen.add(value);
  }
}

function assertLocalPath(value, label) {
  assertNonEmptyString(value, label);
  if (value.startsWith("/") || value.startsWith("\\") || /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(value)) {
    throw new ContentValidationError(`${label} debe ser una ruta local relativa: ${value}`);
  }
  if (value.split(/[\\/]+/).includes("..")) {
    throw new ContentValidationError(`${label} no puede salir del directorio de contenido: ${value}`);
  }
}

function resolveLocalUrl(value, baseUrl, label) {
  assertLocalPath(value, label);
  let base;
  try {
    base = new URL(baseUrl);
  } catch {
    throw new ContentValidationError(`La URL base no es válida: ${baseUrl}`);
  }
  const url = new URL(value, base);
  if ((base.protocol === "http:" || base.protocol === "https:") && url.origin !== base.origin) {
    throw new ContentValidationError(`${label} debe apuntar al mismo origen local: ${value}`);
  }
  return url.href;
}

export function validateSchemaVersion(data, label) {
  assertObject(data, label);
  if (data.schemaVersion !== CONTENT_SCHEMA_VERSION) {
    const version = data.schemaVersion === undefined ? "ausente" : JSON.stringify(data.schemaVersion);
    throw new ContentValidationError(`${label}: versión de esquema no admitida (${version}). Se esperaba ${CONTENT_SCHEMA_VERSION}.`);
  }
  return data;
}

export function validateCatalog(catalog, label = "El catálogo") {
  validateSchemaVersion(catalog, label);
  assertArray(catalog.subjects, `${label}.subjects`);
  if (!catalog.subjects.length) {
    throw new ContentValidationError(`${label} debe declarar al menos una materia.`);
  }
  const ids = [];
  catalog.subjects.forEach((subject, index) => {
    const itemLabel = `${label}.subjects[${index}]`;
    assertObject(subject, itemLabel);
    assertSafeId(subject.id, `${itemLabel}.id`);
    assertNonEmptyString(subject.title, `${itemLabel}.title`);
    assertNonEmptyString(subject.description, `${itemLabel}.description`);
    assertLocalPath(subject.metadata, `${itemLabel}.metadata`);
    ids.push(subject.id);
  });
  assertUnique(ids, `${label}.subjects.id`);
  return catalog;
}

export function validateSubject(subject, catalogEntry = null, label = "Los metadatos de la materia") {
  validateSchemaVersion(subject, label);
  assertSafeId(subject.id, `${label}.id`);
  if (catalogEntry && subject.id !== catalogEntry.id) {
    throw new ContentValidationError(`${label}.id (${subject.id}) no coincide con el catálogo (${catalogEntry.id}).`);
  }
  assertNonEmptyString(subject.title, `${label}.title`);
  assertNonEmptyString(subject.description, `${label}.description`);
  if (subject.source !== undefined) assertNonEmptyString(subject.source, `${label}.source`);
  assertArray(subject.units, `${label}.units`);
  if (!subject.units.length) {
    throw new ContentValidationError(`${label} debe declarar al menos una unidad.`);
  }
  const unitIds = [];
  subject.units.forEach((unit, index) => {
    const unitLabel = `${label}.units[${index}]`;
    assertObject(unit, unitLabel);
    assertSafeId(unit.id, `${unitLabel}.id`);
    assertNonEmptyString(unit.number, `${unitLabel}.number`);
    assertNonEmptyString(unit.title, `${unitLabel}.title`);
    assertNonEmptyString(unit.description, `${unitLabel}.description`);
    if (unit.note !== undefined) assertNonEmptyString(unit.note, `${unitLabel}.note`);
    assertLocalPath(unit.content, `${unitLabel}.content`);
    assertLocalPath(unit.flashcards, `${unitLabel}.flashcards`);
    assertLocalPath(unit.practice, `${unitLabel}.practice`);
    unitIds.push(unit.id);
  });
  assertUnique(unitIds, `${label}.units.id`);
  return subject;
}

export function validateUnitContent(content, unitMeta = null, label = "El contenido de la unidad") {
  validateSchemaVersion(content, label);
  assertSafeId(content.unitId, `${label}.unitId`);
  if (unitMeta && content.unitId !== unitMeta.id) {
    throw new ContentValidationError(`${label}.unitId (${content.unitId}) no coincide con la unidad (${unitMeta.id}).`);
  }
  assertArray(content.sections, `${label}.sections`);
  if (!content.sections.length) {
    throw new ContentValidationError(`${label} debe declarar al menos un apartado.`);
  }
  const sectionIds = [];
  content.sections.forEach((section, index) => {
    const sectionLabel = `${label}.sections[${index}]`;
    assertObject(section, sectionLabel);
    assertSafeId(section.id, `${sectionLabel}.id`);
    assertNonEmptyString(section.number, `${sectionLabel}.number`);
    assertNonEmptyString(section.title, `${sectionLabel}.title`);
    try {
      validateBlocks(section.blocks);
    } catch (error) {
      throw new ContentValidationError(`${sectionLabel}.blocks: ${error.message}`, { cause: error });
    }
    sectionIds.push(section.id);
  });
  assertUnique(sectionIds, `${label}.sections.id`);
  return content;
}

export function validateFlashcards(data, unitMeta, unitContent, label = "Las flashcards") {
  validateSchemaVersion(data, label);
  assertSafeId(data.unitId, `${label}.unitId`);
  if (data.unitId !== unitMeta.id) {
    throw new ContentValidationError(`${label}.unitId (${data.unitId}) no coincide con la unidad (${unitMeta.id}).`);
  }
  assertArray(data.cards, `${label}.cards`);
  const sectionIds = new Set(unitContent.sections.map((section) => section.id));
  const cardIds = [];
  data.cards.forEach((card, index) => {
    const cardLabel = `${label}.cards[${index}]`;
    assertObject(card, cardLabel);
    assertSafeId(card.id, `${cardLabel}.id`);
    assertSafeId(card.sectionId, `${cardLabel}.sectionId`);
    assertNonEmptyString(card.question, `${cardLabel}.question`);
    assertNonEmptyString(card.answer, `${cardLabel}.answer`);
    if (!sectionIds.has(card.sectionId)) {
      throw new ContentValidationError(`${cardLabel}.sectionId no existe en ${unitMeta.id}: ${card.sectionId}`);
    }
    cardIds.push(card.id);
  });
  assertUnique(cardIds, `${label}.cards.id`);
  return data;
}

export function validatePractice(data, unitMeta, unitContent, label = "La práctica") {
  validateSchemaVersion(data, label);
  assertSafeId(data.unitId, `${label}.unitId`);
  if (data.unitId !== unitMeta.id) {
    throw new ContentValidationError(`${label}.unitId (${data.unitId}) no coincide con la unidad (${unitMeta.id}).`);
  }
  assertObject(data.sections, `${label}.sections`);
  const sectionIds = new Set(unitContent.sections.map((section) => section.id));
  const practiceSectionIds = Object.keys(data.sections);
  assertUnique(practiceSectionIds, `${label}.sections`);
  for (const sectionId of practiceSectionIds) {
    if (!sectionIds.has(sectionId)) {
      throw new ContentValidationError(`${label}.sections contiene un apartado inexistente: ${sectionId}`);
    }
  }
  for (const sectionId of sectionIds) {
    if (!Object.hasOwn(data.sections, sectionId)) {
      throw new ContentValidationError(`${label} no cubre el apartado ${sectionId}.`);
    }
  }
  const questionIds = [];
  for (const [sectionId, practice] of Object.entries(data.sections)) {
    const practiceLabel = `${label}.sections.${sectionId}`;
    assertObject(practice, practiceLabel);
    assertArray(practice.open, `${practiceLabel}.open`);
    assertArray(practice.multipleChoice, `${practiceLabel}.multipleChoice`);
    practice.open.forEach((question, index) => {
      const questionLabel = `${practiceLabel}.open[${index}]`;
      assertObject(question, questionLabel);
      assertSafeId(question.id, `${questionLabel}.id`);
      assertNonEmptyString(question.question, `${questionLabel}.question`);
      assertNonEmptyString(question.reference, `${questionLabel}.reference`);
      questionIds.push(question.id);
    });
    practice.multipleChoice.forEach((question, index) => {
      const questionLabel = `${practiceLabel}.multipleChoice[${index}]`;
      assertObject(question, questionLabel);
      assertSafeId(question.id, `${questionLabel}.id`);
      assertNonEmptyString(question.question, `${questionLabel}.question`);
      assertNonEmptyString(question.explanation, `${questionLabel}.explanation`);
      assertArray(question.options, `${questionLabel}.options`);
      if (question.options.length < 3) {
        throw new ContentValidationError(`${questionLabel}.options debe tener al menos tres opciones.`);
      }
      question.options.forEach((option, optionIndex) => {
        assertNonEmptyString(option, `${questionLabel}.options[${optionIndex}]`);
      });
      assertUnique(question.options, `${questionLabel}.options`);
      if (!Number.isInteger(question.correctIndex) || question.correctIndex < 0 || question.correctIndex >= question.options.length) {
        throw new ContentValidationError(`${questionLabel}.correctIndex está fuera de rango.`);
      }
      questionIds.push(question.id);
    });
  }
  assertUnique(questionIds, `${label}.question.id`);
  return data;
}

export function validateSubjectContent({ units, flashcards, practiceBySection, sections }, label = "El contenido de la materia") {
  assertArray(units, `${label}.units`);
  assertArray(flashcards, `${label}.flashcards`);
  assertObject(practiceBySection, `${label}.practiceBySection`);
  assertArray(sections, `${label}.sections`);

  const sectionIds = [];
  for (const unit of units) {
    for (const section of unit.sections) sectionIds.push(section.id);
  }
  assertUnique(sectionIds, `${label}.section.id`);
  const sectionIdSet = new Set(sectionIds);

  const cardIds = [];
  for (const card of flashcards) {
    assertSafeId(card.id, `${label}.flashcards.id`);
    if (!sectionIdSet.has(card.sectionId)) {
      throw new ContentValidationError(`${label}: la flashcard ${card.id} refiere al apartado inexistente ${card.sectionId}.`);
    }
    cardIds.push(card.id);
  }
  assertUnique(cardIds, `${label}.flashcard.id`);

  const practiceSectionIds = Object.keys(practiceBySection);
  assertUnique(practiceSectionIds, `${label}.practiceBySection`);
  for (const sectionId of practiceSectionIds) {
    if (!sectionIdSet.has(sectionId)) {
      throw new ContentValidationError(`${label}: la práctica refiere al apartado inexistente ${sectionId}.`);
    }
  }
  for (const sectionId of sectionIdSet) {
    if (!Object.hasOwn(practiceBySection, sectionId)) {
      throw new ContentValidationError(`${label}: falta la práctica del apartado ${sectionId}.`);
    }
  }

  const questionIds = [];
  for (const [sectionId, practice] of Object.entries(practiceBySection)) {
    for (const question of [...practice.open, ...practice.multipleChoice]) {
      assertSafeId(question.id, `${label}.practice.${sectionId}.id`);
      questionIds.push(question.id);
    }
  }
  assertUnique(questionIds, `${label}.question.id`);

  const sectionPairs = sections.map(({ section }) => section.id);
  if (JSON.stringify(sectionPairs) !== JSON.stringify(sectionIds)) {
    throw new ContentValidationError(`${label}: el índice de apartados no coincide con las unidades.`);
  }

  return { units, flashcards, practiceBySection, sections };
}

async function fetchJson(url, fetchImpl, label) {
  let response;
  try {
    response = await fetchImpl(url, { cache: "no-cache" });
  } catch (cause) {
    throw new ContentLoadError(`No se pudo cargar ${label} (${url}).`, { path: url, cause });
  }
  if (!response || !response.ok) {
    const status = response ? `HTTP ${response.status}` : "sin respuesta";
    throw new ContentLoadError(`No se encontró ${label} (${url}): ${status}.`, { path: url });
  }
  try {
    return await response.json();
  } catch (cause) {
    throw new ContentLoadError(`${label} no contiene JSON válido (${url}).`, { path: url, cause });
  }
}

export async function loadSubjectContent({
  subjectId = DEFAULT_SUBJECT_ID,
  catalogPath = DEFAULT_CATALOG_PATH,
  baseUrl = globalThis.document?.baseURI,
  fetchImpl = globalThis.fetch,
} = {}) {
  if (!baseUrl) {
    throw new ContentValidationError("No se pudo determinar la URL base para cargar el contenido.");
  }
  if (typeof fetchImpl !== "function") {
    throw new ContentLoadError("Este navegador no permite cargar el contenido local.");
  }

  const catalogUrl = resolveLocalUrl(catalogPath, baseUrl, "La ruta del catálogo");
  const catalog = await fetchJson(catalogUrl, fetchImpl, "el catálogo");
  validateCatalog(catalog);
  const catalogEntry = catalog.subjects.find((subject) => subject.id === subjectId);
  if (!catalogEntry) {
    throw new ContentValidationError(`La materia "${subjectId}" no está declarada en el catálogo.`);
  }

  const subjectUrl = resolveLocalUrl(catalogEntry.metadata, catalogUrl, "La ruta de metadatos de la materia");
  const subject = await fetchJson(subjectUrl, fetchImpl, `los metadatos de ${catalogEntry.title}`);
  validateSubject(subject, catalogEntry);

  const files = await Promise.all(subject.units.map(async (unitMeta) => {
    const contentUrl = resolveLocalUrl(unitMeta.content, subjectUrl, `La ruta del contenido de ${unitMeta.id}`);
    const flashcardsUrl = resolveLocalUrl(unitMeta.flashcards, subjectUrl, `La ruta de flashcards de ${unitMeta.id}`);
    const practiceUrl = resolveLocalUrl(unitMeta.practice, subjectUrl, `La ruta de práctica de ${unitMeta.id}`);
    const [content, flashcards, practice] = await Promise.all([
      fetchJson(contentUrl, fetchImpl, `el contenido de ${unitMeta.id}`),
      fetchJson(flashcardsUrl, fetchImpl, `las flashcards de ${unitMeta.id}`),
      fetchJson(practiceUrl, fetchImpl, `la práctica de ${unitMeta.id}`),
    ]);
    validateUnitContent(content, unitMeta, `El contenido de ${unitMeta.id}`);
    validateFlashcards(flashcards, unitMeta, content, `Las flashcards de ${unitMeta.id}`);
    validatePractice(practice, unitMeta, content, `La práctica de ${unitMeta.id}`);
    return { unitMeta, content, flashcards, practice };
  }));

  const units = files.map(({ unitMeta, content }) => ({
    id: unitMeta.id,
    number: unitMeta.number,
    title: unitMeta.title,
    description: unitMeta.description,
    ...(unitMeta.note ? { note: unitMeta.note } : {}),
    sections: content.sections.map((section) => ({
      ...section,
      plainText: plainTextFromBlocks(section.blocks),
    })),
  }));

  const flashcards = files.flatMap(({ unitMeta, flashcards: file }) => (
    file.cards.map((card) => ({ ...card, unitId: unitMeta.id }))
  ));
  const practiceBySection = Object.fromEntries(
    files.flatMap(({ practice }) => Object.entries(practice.sections)),
  );
  const sections = units.flatMap((unit) => unit.sections.map((section) => ({ unit, section })));

  validateSubjectContent({ units, flashcards, practiceBySection, sections });
  return { catalog, subject, units, flashcards, practiceBySection, sections };
}

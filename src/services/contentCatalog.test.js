import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  ContentLoadError,
  ContentValidationError,
  loadSubjectContent,
  validateSchemaVersion,
} from "./contentCatalog.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const CONTENT = path.join(ROOT, "public", "content");
const BASE_URL = "https://example.test/piliestudios/";

function listFiles(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const fullPath = path.join(directory, entry.name);
    return entry.isDirectory() ? listFiles(fullPath) : [fullPath];
  });
}

function realContentFiles() {
  const files = new Map();
  for (const file of listFiles(CONTENT)) {
    const relative = `content/${path.relative(CONTENT, file).split(path.sep).join("/")}`;
    files.set(relative, readFileSync(file, "utf8"));
  }
  return files;
}

function cloneJson(value) {
  return JSON.parse(JSON.stringify(value));
}

function createFetch(files) {
  const requested = [];
  const fetchImpl = async (url) => {
    const relative = decodeURIComponent(new URL(url).pathname).replace(/^\/piliestudios\//, "");
    requested.push(relative);
    if (!files.has(relative)) {
      return { ok: false, status: 404, json: async () => ({}) };
    }
    const body = files.get(relative);
    return {
      ok: true,
      status: 200,
      json: async () => {
        if (typeof body !== "string") return cloneJson(body);
        return JSON.parse(body);
      },
    };
  };
  return { fetchImpl, requested };
}

function load(files = realContentFiles()) {
  const { fetchImpl, requested } = createFetch(files);
  return {
    requested,
    promise: loadSubjectContent({ subjectId: "administracion", baseUrl: BASE_URL, fetchImpl }),
  };
}

test("carga la materia completa desde el catálogo local", async () => {
  const { promise, requested } = load();
  const loaded = await promise;
  assert.equal(loaded.subject.id, "administracion");
  assert.equal(loaded.units.length, 4);
  assert.equal(loaded.sections.length, 22);
  assert.equal(loaded.flashcards.length, 52);
  assert.equal(Object.keys(loaded.practiceBySection).length, 22);
  const questions = Object.values(loaded.practiceBySection)
    .reduce((total, practice) => total + practice.open.length + practice.multipleChoice.length, 0);
  assert.equal(questions, 92);
  assert.ok(loaded.sections.every(({ section }) => section.plainText.length > 0));
  assert.deepEqual(
    requested.filter((file) => !file.startsWith("content/")),
    [],
    "no debe pedir archivos fuera del catálogo",
  );
  assert.ok(requested.every((file) => file.startsWith("content/")));
});

test("carga otra materia declarada sin requerir lógica específica por materia", async () => {
  const files = realContentFiles();
  const catalog = JSON.parse(files.get("content/catalog.json"));
  const initialSubjectCount = catalog.subjects.length;
  catalog.subjects.push({
    id: "materia-prueba",
    title: "Materia de prueba",
    description: "Fixture de integración para el cargador.",
    metadata: "materia-prueba/subject.json",
  });
  files.set("content/catalog.json", catalog);
  files.set("content/materia-prueba/subject.json", {
    schemaVersion: 1,
    id: "materia-prueba",
    title: "Materia de prueba",
    description: "Fixture de integración para el cargador.",
    units: [{
      id: "unidad-demo",
      number: "Unidad 1",
      title: "Conceptos de prueba",
      description: "Una unidad de fixture.",
      content: "units/unit-1.json",
      flashcards: "flashcards/unit-1.json",
      practice: "practice/unit-1.json",
    }],
  });
  files.set("content/materia-prueba/units/unit-1.json", {
    schemaVersion: 1,
    unitId: "unidad-demo",
    sections: [{
      id: "demo-1",
      number: "1.1",
      title: "Concepto de prueba",
      blocks: [{ type: "paragraph", text: "Contenido mínimo de una materia independiente." }],
    }],
  });
  files.set("content/materia-prueba/flashcards/unit-1.json", {
    schemaVersion: 1,
    unitId: "unidad-demo",
    cards: [{
      id: "demo-card-1",
      sectionId: "demo-1",
      question: "¿Qué valida esta prueba?",
      answer: "Que el cargador admite una materia independiente.",
    }],
  });
  files.set("content/materia-prueba/practice/unit-1.json", {
    schemaVersion: 1,
    unitId: "unidad-demo",
    sections: {
      "demo-1": {
        open: [],
        multipleChoice: [],
      },
    },
  });
  const { fetchImpl } = createFetch(files);
  const loaded = await loadSubjectContent({
    subjectId: "materia-prueba",
    baseUrl: BASE_URL,
    fetchImpl,
  });

  assert.equal(loaded.subject.id, "materia-prueba");
  assert.equal(loaded.units[0].id, "unidad-demo");
  assert.equal(loaded.sections[0].section.plainText, "Contenido mínimo de una materia independiente.");
  assert.equal(loaded.flashcards[0].id, "demo-card-1");
  assert.deepEqual(loaded.practiceBySection["demo-1"], { open: [], multipleChoice: [] });
  assert.equal(loaded.catalog.subjects.length, initialSubjectCount + 1);
});

test("carga las materias incorporadas con flashcards y prácticas completas", async () => {
  const files = realContentFiles();
  const { fetchImpl } = createFetch(files);
  for (const subjectId of ["logistica-y-transporte", "fundamentos-de-marketing"]) {
    const loaded = await loadSubjectContent({ subjectId, baseUrl: BASE_URL, fetchImpl });
    assert.equal(loaded.subject.id, subjectId);
    assert.ok(loaded.units.length > 0);
    assert.ok(loaded.flashcards.length > 0);
    assert.ok(loaded.flashcards.every((card) => card.id && card.sectionId && card.question && card.answer));
    assert.equal(Object.keys(loaded.practiceBySection).length, loaded.sections.length);
    assert.ok(loaded.sections.every(({ section }) => section.plainText.length > 0));
    for (const practice of Object.values(loaded.practiceBySection)) {
      assert.ok(Array.isArray(practice.open) && Array.isArray(practice.multipleChoice));
      assert.ok(practice.open.length > 0 && practice.multipleChoice.length > 0);
    }
  }
});

test("detecta referencias rotas en las materias incorporadas", async () => {
  const cases = [
    {
      label: "flashcard de Marketing a un apartado inexistente",
      subjectId: "fundamentos-de-marketing",
      file: "content/fundamentos-de-marketing/flashcards/unit-2.json",
      mutate(data) {
        data.cards[0].sectionId = "fm-99-99";
      },
      expected: /fm-99-99/,
    },
    {
      label: "práctica de Logística con un apartado inexistente",
      subjectId: "logistica-y-transporte",
      file: "content/logistica-y-transporte/practice/unit-4.json",
      mutate(data) {
        const [firstSection] = Object.keys(data.sections);
        data.sections["lt-99-99"] = data.sections[firstSection];
      },
      expected: /lt-99-99/,
    },
    {
      label: "práctica de Marketing que no cubre un apartado",
      subjectId: "fundamentos-de-marketing",
      file: "content/fundamentos-de-marketing/practice/unit-9.json",
      mutate(data) {
        delete data.sections[Object.keys(data.sections)[0]];
      },
      expected: /no cubre el apartado/,
    },
    {
      label: "contenido de Logística con unitId cruzado",
      subjectId: "logistica-y-transporte",
      file: "content/logistica-y-transporte/units/unit-7.json",
      mutate(data) {
        data.unitId = "unit-6";
      },
      expected: /no coincide con la unidad/,
    },
  ];

  for (const { label, subjectId, file, mutate, expected } of cases) {
    const files = realContentFiles();
    const data = JSON.parse(files.get(file));
    mutate(data);
    files.set(file, data);
    const { fetchImpl } = createFetch(files);
    await assert.rejects(
      loadSubjectContent({ subjectId, baseUrl: BASE_URL, fetchImpl }),
      (error) => {
        assert.ok(error instanceof ContentValidationError, label);
        assert.match(error.message, expected, label);
        return true;
      },
      label,
    );
  }
});

test("rechaza una fuente de materia vacía", async () => {
  const files = realContentFiles();
  const subject = JSON.parse(files.get("content/logistica-y-transporte/subject.json"));
  subject.source = "   ";
  files.set("content/logistica-y-transporte/subject.json", subject);
  const { fetchImpl } = createFetch(files);
  await assert.rejects(
    loadSubjectContent({ subjectId: "logistica-y-transporte", baseUrl: BASE_URL, fetchImpl }),
    (error) => {
      assert.ok(error instanceof ContentValidationError);
      assert.match(error.message, /source debe ser un texto no vacío/);
      return true;
    },
  );
});

test("un archivo ausente produce un error de carga explícito", async () => {
  const files = realContentFiles();
  files.delete("content/administracion/units/unit-2.json");
  const { promise } = load(files);
  await assert.rejects(promise, (error) => {
    assert.ok(error instanceof ContentLoadError);
    assert.match(error.message, /No se encontró/);
    assert.match(error.message, /unit-2\.json/);
    return true;
  });
});

test("un JSON inválido produce un error de carga explícito", async () => {
  const files = realContentFiles();
  files.set("content/catalog.json", "{ esto no es json");
  const { promise } = load(files);
  await assert.rejects(promise, (error) => {
    assert.ok(error instanceof ContentLoadError);
    assert.match(error.message, /JSON válido/);
    return true;
  });
});

test("una versión de esquema no admitida produce un error de validación", async () => {
  const files = realContentFiles();
  const catalog = JSON.parse(files.get("content/catalog.json"));
  catalog.schemaVersion = 99;
  files.set("content/catalog.json", catalog);
  const { promise } = load(files);
  await assert.rejects(promise, (error) => {
    assert.ok(error instanceof ContentValidationError);
    assert.match(error.message, /versión de esquema no admitida/);
    return true;
  });
});

test("rechaza identificadores de materia que no son seguros para templates", async () => {
  const files = realContentFiles();
  const catalog = JSON.parse(files.get("content/catalog.json"));
  catalog.subjects[0].id = 'administracion" onmouseover="alert(1)';
  files.set("content/catalog.json", catalog);
  const { promise } = load(files);
  await assert.rejects(promise, (error) => {
    assert.ok(error instanceof ContentValidationError);
    assert.match(error.message, /identificador local válido/);
    return true;
  });
});

test("la versión de esquema se valida también dentro de una unidad", async () => {
  const files = realContentFiles();
  const unit = JSON.parse(files.get("content/administracion/units/unit-3.json"));
  delete unit.schemaVersion;
  files.set("content/administracion/units/unit-3.json", unit);
  const { promise } = load(files);
  await assert.rejects(promise, (error) => {
    assert.ok(error instanceof ContentValidationError);
    assert.match(error.message, /versión de esquema/);
    assert.match(error.message, /unit-3/);
    return true;
  });
});

test("una referencia inexistente entre actividades y apartados se detecta", async () => {
  const files = realContentFiles();
  const cards = JSON.parse(files.get("content/administracion/flashcards/unit-1.json"));
  cards.cards[0].sectionId = "u1-9-9";
  files.set("content/administracion/flashcards/unit-1.json", cards);
  const { promise } = load(files);
  await assert.rejects(promise, (error) => {
    assert.ok(error instanceof ContentValidationError);
    assert.match(error.message, /u1-9-9/);
    return true;
  });
});

test("una práctica que no cubre todos los apartados se rechaza", async () => {
  const files = realContentFiles();
  const practice = JSON.parse(files.get("content/administracion/practice/unit-4.json"));
  delete practice.sections["u4-4-5"];
  files.set("content/administracion/practice/unit-4.json", practice);
  const { promise } = load(files);
  await assert.rejects(promise, (error) => {
    assert.ok(error instanceof ContentValidationError);
    assert.match(error.message, /u4-4-5/);
    return true;
  });
});

test("un tipo de bloque desconocido se rechaza", async () => {
  const files = realContentFiles();
  const unit = JSON.parse(files.get("content/administracion/units/unit-1.json"));
  unit.sections[0].blocks.push({ type: "html", text: "<script>alert(1)</script>" });
  files.set("content/administracion/units/unit-1.json", unit);
  const { promise } = load(files);
  await assert.rejects(promise, (error) => {
    assert.ok(error instanceof ContentValidationError);
    assert.match(error.message, /html/);
    return true;
  });
});

test("las rutas absolutas o remotas del catálogo se rechazan", async () => {
  const files = realContentFiles();
  const catalog = JSON.parse(files.get("content/catalog.json"));
  catalog.subjects[0].metadata = "https://evil.test/subject.json";
  files.set("content/catalog.json", catalog);
  const { promise } = load(files);
  await assert.rejects(promise, (error) => {
    assert.ok(error instanceof ContentValidationError);
    assert.match(error.message, /ruta local relativa/);
    return true;
  });
});

test("las rutas con .. no pueden salir del directorio de contenido", async () => {
  const files = realContentFiles();
  const subject = JSON.parse(files.get("content/administracion/subject.json"));
  subject.units[0].content = "../../secret.json";
  files.set("content/administracion/subject.json", subject);
  const { promise } = load(files);
  await assert.rejects(promise, (error) => {
    assert.ok(error instanceof ContentValidationError);
    assert.match(error.message, /no puede salir/);
    return true;
  });
});

test("validateSchemaVersion informa versiones ausentes y no numéricas", () => {
  assert.throws(() => validateSchemaVersion({}, "El archivo"), /ausente/);
  assert.throws(() => validateSchemaVersion({ schemaVersion: "1" }, "El archivo"), /no admitida/);
  assert.doesNotThrow(() => validateSchemaVersion({ schemaVersion: 1 }, "El archivo"));
});

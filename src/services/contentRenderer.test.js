import test from "node:test";
import assert from "node:assert/strict";
import { renderBlocks } from "./contentRenderer.js";

function createFakeDocument() {
  const elements = [];

  function createElement(tagName) {
    const element = {
      nodeType: 1,
      tagName: tagName.toUpperCase(),
      className: "",
      attributes: {},
      children: [],
      append(...children) {
        this.children.push(...children);
      },
      replaceChildren() {
        this.children = [];
      },
      setAttribute(name, value) {
        this.attributes[name] = value;
      },
      set innerHTML(value) {
        throw new Error("El renderizador no debe usar innerHTML.");
      },
      get textContent() {
        return this.children.map((child) => child.textContent).join("");
      },
    };
    elements.push(element);
    return element;
  }

  return {
    elements,
    documentRef: {
      createElement,
      createTextNode(text) {
        return { nodeType: 3, textContent: String(text) };
      },
    },
  };
}

test("renderiza los bloques con nodos de texto y no interpreta HTML como código", () => {
  const { elements, documentRef } = createFakeDocument();
  const container = documentRef.createElement("div");
  const blocks = [
    { type: "paragraph", lead: "<b>Autor:</b>", text: '<img src=x onerror="globalThis.__xss = true">' },
    { type: "definition", term: "<script>alert(1)</script>", text: "<em>texto</em>" },
    { type: "subtitle", text: "<svg onload=alert(1)>" },
    {
      type: "list",
      ordered: false,
      items: [{ term: "<a href=javascript:alert(1)>x</a>", text: "<iframe src=javascript:alert(1)></iframe>" }],
    },
    { type: "table", columns: ["<b>Columna</b>"], rows: [[{ text: "<img onerror=alert(1)>" }]] },
  ];

  renderBlocks(container, blocks, documentRef);

  const allowedTags = new Set([
    "DIV", "P", "STRONG", "H3", "UL", "OL", "LI", "TABLE", "THEAD", "TBODY", "TR", "TH", "TD",
  ]);
  assert.ok(elements.every((element) => allowedTags.has(element.tagName)));
  assert.ok(!elements.some((element) => ["IMG", "SCRIPT", "IFRAME", "SVG", "A", "EM", "B"].includes(element.tagName)));
  assert.ok(elements.every((element) => Object.keys(element.attributes).every((name) => name === "scope")));

  assert.ok(container.textContent.includes('<img src=x onerror="globalThis.__xss = true">'));
  assert.ok(container.textContent.includes("<script>alert(1)</script>"));
  assert.ok(container.textContent.includes("<svg onload=alert(1)>"));
  assert.ok(container.textContent.includes("<iframe src=javascript:alert(1)></iframe>"));
});

test("rechaza un tipo de bloque desconocido en lugar de omitirlo", () => {
  const { documentRef } = createFakeDocument();
  const container = documentRef.createElement("div");
  assert.throws(
    () => renderBlocks(container, [{ type: "video", text: "contenido" }], documentRef),
    /Tipo de bloque desconocido/,
  );
});

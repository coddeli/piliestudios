import { validateBlocks } from "../data/contentBlocks.js";

function createElement(documentRef, tagName, className) {
  const element = documentRef.createElement(tagName);
  if (className) element.className = className;
  return element;
}

function appendText(documentRef, parent, text) {
  const lines = String(text).split("\n");
  lines.forEach((line, index) => {
    if (index > 0) parent.append(documentRef.createElement("br"));
    if (line) parent.append(documentRef.createTextNode(line));
  });
}

function renderLead(documentRef, parent, lead) {
  const strong = createElement(documentRef, "strong");
  appendText(documentRef, strong, lead);
  parent.append(strong);
  appendText(documentRef, parent, " ");
}

function renderBlock(block, documentRef) {
  if (block.type === "paragraph") {
    const paragraph = createElement(documentRef, "p");
    if (block.lead) renderLead(documentRef, paragraph, block.lead);
    appendText(documentRef, paragraph, block.text);
    return paragraph;
  }

  if (block.type === "definition") {
    const definition = createElement(documentRef, "div", "definition");
    if (block.term) renderLead(documentRef, definition, block.term);
    appendText(documentRef, definition, block.text);
    return definition;
  }

  if (block.type === "subtitle") {
    const subtitle = createElement(documentRef, "h3");
    appendText(documentRef, subtitle, block.text);
    return subtitle;
  }

  if (block.type === "list") {
    const list = createElement(documentRef, block.ordered ? "ol" : "ul");
    for (const item of block.items) {
      const listItem = createElement(documentRef, "li");
      if (item.term) renderLead(documentRef, listItem, item.term);
      appendText(documentRef, listItem, item.text);
      list.append(listItem);
    }
    return list;
  }

  if (block.type === "table") {
    const wrapper = createElement(documentRef, "div", "table-wrap");
    const table = createElement(documentRef, "table");
    const head = createElement(documentRef, "thead");
    const headRow = createElement(documentRef, "tr");

    for (const column of block.columns) {
      const header = createElement(documentRef, "th");
      header.setAttribute("scope", "col");
      appendText(documentRef, header, column);
      headRow.append(header);
    }

    head.append(headRow);
    table.append(head);

    const body = createElement(documentRef, "tbody");
    for (const row of block.rows) {
      const rowElement = createElement(documentRef, "tr");
      for (const cell of row) {
        const cellElement = createElement(documentRef, cell.header ? "th" : "td");
        if (cell.header) cellElement.setAttribute("scope", "row");
        appendText(documentRef, cellElement, cell.text);
        rowElement.append(cellElement);
      }
      body.append(rowElement);
    }

    table.append(body);
    wrapper.append(table);
    return wrapper;
  }

  throw new Error(`Tipo de bloque desconocido: ${String(block.type)}.`);
}

export function renderBlocks(container, blocks, documentRef = globalThis.document) {
  if (!documentRef) {
    throw new Error("Se requiere un documento para renderizar los bloques.");
  }
  validateBlocks(blocks);
  container.replaceChildren();
  for (const block of blocks) {
    container.append(renderBlock(block, documentRef));
  }
  return container;
}

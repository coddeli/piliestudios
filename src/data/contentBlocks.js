const BLOCK_TYPES = new Set(["paragraph", "definition", "subtitle", "list", "table"]);

function assertText(value, label) {
  if (typeof value !== "string" || !value.trim()) {
    throw new TypeError(`${label} debe ser un texto no vacío.`);
  }
}

function assertString(value, label) {
  if (typeof value !== "string") {
    throw new TypeError(`${label} debe ser un texto.`);
  }
}

export function validateBlocks(blocks) {
  if (!Array.isArray(blocks) || blocks.length === 0) {
    throw new TypeError("El contenido en bloques debe ser una lista no vacía.");
  }

  blocks.forEach((block, index) => {
    if (!block || typeof block !== "object" || Array.isArray(block)) {
      throw new TypeError(`Bloque inválido en la posición ${index}.`);
    }
    if (!BLOCK_TYPES.has(block.type)) {
      throw new Error(`Tipo de bloque desconocido: ${String(block.type)} (posición ${index}).`);
    }

    if (block.type === "paragraph") {
      assertText(block.text, `El texto del párrafo ${index}`);
      if (block.lead !== undefined) assertText(block.lead, `La entrada del párrafo ${index}`);
    }

    if (block.type === "definition") {
      if (block.term !== undefined) assertText(block.term, `El término de la definición ${index}`);
      assertText(block.text, `El texto de la definición ${index}`);
    }

    if (block.type === "subtitle") {
      assertText(block.text, `El texto del subtítulo ${index}`);
    }

    if (block.type === "list") {
      if (typeof block.ordered !== "boolean") {
        throw new TypeError(`La lista ${index} debe indicar ordered como booleano.`);
      }
      if (!Array.isArray(block.items) || block.items.length === 0) {
        throw new TypeError(`La lista ${index} debe tener al menos un ítem.`);
      }
      block.items.forEach((item, itemIndex) => {
        if (!item || typeof item !== "object" || Array.isArray(item)) {
          throw new TypeError(`Ítem inválido en la lista ${index}, posición ${itemIndex}.`);
        }
        assertText(item.text, `El texto del ítem ${index}.${itemIndex}`);
        if (item.term !== undefined) assertText(item.term, `El término del ítem ${index}.${itemIndex}`);
      });
    }

    if (block.type === "table") {
      if (!Array.isArray(block.columns) || block.columns.length === 0) {
        throw new TypeError(`La tabla ${index} debe tener al menos una columna.`);
      }
      block.columns.forEach((column, columnIndex) => {
        assertString(column, `La columna ${index}.${columnIndex}`);
      });
      if (!Array.isArray(block.rows)) {
        throw new TypeError(`La tabla ${index} debe tener rows como lista.`);
      }
      block.rows.forEach((row, rowIndex) => {
        if (!Array.isArray(row) || row.length !== block.columns.length) {
          throw new TypeError(`La fila ${index}.${rowIndex} no coincide con las columnas.`);
        }
        row.forEach((cell, cellIndex) => {
          if (!cell || typeof cell !== "object" || Array.isArray(cell)) {
            throw new TypeError(`Celda inválida en la tabla ${index}, posición ${rowIndex}.${cellIndex}.`);
          }
          assertString(cell.text, `El texto de la celda ${index}.${rowIndex}.${cellIndex}`);
          if (cell.header !== undefined && typeof cell.header !== "boolean") {
            throw new TypeError(`La celda ${index}.${rowIndex}.${cellIndex} debe indicar header como booleano.`);
          }
        });
      });
    }
  });

  return blocks;
}

export function plainTextFromBlocks(blocks) {
  validateBlocks(blocks);
  const parts = [];

  for (const block of blocks) {
    if (block.type === "paragraph") {
      if (block.lead) parts.push(block.lead);
      parts.push(block.text);
    }

    if (block.type === "definition") {
      if (block.term) parts.push(block.term);
      parts.push(block.text);
    }

    if (block.type === "subtitle") {
      parts.push(block.text);
    }

    if (block.type === "list") {
      for (const item of block.items) {
        if (item.term) parts.push(item.term);
        parts.push(item.text);
      }
    }

    if (block.type === "table") {
      parts.push(...block.columns);
      for (const row of block.rows) {
        for (const cell of row) parts.push(cell.text);
      }
    }
  }

  return parts.join(" ").replace(/\s+/g, " ").trim();
}

// Constructor usado por el módulo piloto de referencia y las pruebas de conversión.
export function blockSection({ id, number, title, blocks }) {
  assertText(id, "El id del apartado");
  assertText(number, "La numeración del apartado");
  assertText(title, "El título del apartado");
  return { id, number, title, blocks: validateBlocks(blocks), plainText: plainTextFromBlocks(blocks) };
}

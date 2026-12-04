export function normalizeText(text) {
  return text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

export function searchSections(units, query) {
  const term = normalizeText(query.trim());
  if (!term) return [];
  return units.flatMap((unit) =>
    unit.sections
      .filter((section) => normalizeText(`${section.title} ${section.plainText}`).includes(term))
      .map((section) => ({ unit, section })),
  );
}

export function highlightText(root, query) {
  const term = normalizeText(query.trim());
  if (!term) return;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const nodes = [];
  while (walker.nextNode()) nodes.push(walker.currentNode);
  for (const node of nodes) {
    const original = node.nodeValue;
    const starts = [];
    const ends = [];
    let normalized = "";
    let offset = 0;
    for (const character of original) {
      const folded = normalizeText(character);
      normalized += folded;
      for (let index = 0; index < folded.length; index += 1) {
        starts.push(offset);
        ends.push(offset + character.length);
      }
      offset += character.length;
    }
    const ranges = [];
    let position = 0;
    while ((position = normalized.indexOf(term, position)) !== -1) {
      ranges.push([starts[position], ends[position + term.length - 1]]);
      position += term.length;
    }
    if (!ranges.length) continue;

    const fragment = document.createDocumentFragment();
    let cursor = 0;
    for (const [start, end] of ranges) {
      fragment.append(document.createTextNode(original.slice(cursor, start)));
      const mark = document.createElement("mark");
      mark.textContent = original.slice(start, end);
      fragment.append(mark);
      cursor = end;
    }
    fragment.append(document.createTextNode(original.slice(cursor)));
    node.replaceWith(fragment);
  }
}

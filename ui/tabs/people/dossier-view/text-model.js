// Turns a dossier field's text into the blocks the view draws. A field that came as an array is a list of those items (one item: its paragraphs), never re-split. A text is a list when a line has "; "-joined clauses that each have a label or have no sentence end inside them, else paragraphs (one per line, prose split when long). Each block has its label when it starts with one (unless labels are off). Pure: no DOM.
import { splitClauses, splitLines } from './text-clauses.js';
import { clauseLabel } from './text-label.js';
import { hasInnerSentenceEnd, proseParagraphs } from './text-prose.js';

const plain = text => ({ label: null, text });
const NO_LABEL = () => null;

/** Readers that depend on whether a leading "label:" counts: item, list-worthy test and paragraph builder. */
function readers(labels) {
  const read = labels ? clauseLabel : NO_LABEL;
  /** One clause as a list item: its label when it has one; a long clause's later paragraphs go in `more`. */
  const listItem = clause => {
    const labelled = read(clause);
    const [first = '', ...more] = proseParagraphs(labelled ? labelled.text : clause);
    return { label: labelled ? labelled.label : null, text: first, ...(more.length ? { more } : {}) };
  };
  /** A clause belongs in a list when it has a label or is a short clause with no sentence end inside it. */
  const listLike = clause => read(clause) !== null || !hasInnerSentenceEnd(clause);
  /** One line as paragraph blocks: a labelled line is one block; prose is split into paragraphs. */
  const paragraphsOf = line => {
    const labelled = read(line);
    return labelled ? [labelled] : proseParagraphs(line).map(plain);
  };
  return { listItem, listLike, paragraphsOf };
}

/**
 * The model for `text`: { as: 'list' | 'paragraphs', items: [{ label, text }] }, or null when the text is empty.
 * An array of two or more items is a list of them; an array of one is that item's paragraphs, never split at "; ". For a text, a list keeps the clauses in order (a line break alone does not make a list); paragraphs keep the lines in order. `labels: false` leaves a leading "word:" as plain text.
 */
export function textModel(text, { labels = true } = {}) {
  const { listItem, listLike, paragraphsOf } = readers(labels);
  if (Array.isArray(text)) {
    const parts = text.map(part => String(part ?? '').trim()).filter(Boolean);
    if (parts.length > 1) return { as: 'list', items: parts.map(listItem) };
    return parts.length ? { as: 'paragraphs', items: splitLines(parts[0]).flatMap(paragraphsOf) } : null;
  }
  const clauses = splitClauses(text);
  if (!clauses.length) return null;
  const lines = splitLines(text);
  if (clauses.length > lines.length && clauses.every(listLike)) return { as: 'list', items: clauses.map(listItem) };
  return { as: 'paragraphs', items: lines.flatMap(paragraphsOf) };
}

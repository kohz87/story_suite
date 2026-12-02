// Turns a dossier field's text into the blocks the view draws: a list when some line has two or more "; "-joined clauses, else paragraphs (one per line, prose split when long). Each block has its label when it starts with one. Pure: no DOM.
import { splitClauses, splitLines } from './text-clauses.js';
import { clauseLabel } from './text-label.js';
import { proseParagraphs } from './text-prose.js';

const plain = text => ({ label: null, text });

/** One clause as a list item: its label when it has one. */
const listItem = clause => clauseLabel(clause) ?? plain(clause);

/** One line as paragraph blocks: a labelled line is one block; prose is split into paragraphs. */
const paragraphsOf = line => {
  const labelled = clauseLabel(line);
  return labelled ? [labelled] : proseParagraphs(line).map(plain);
};

/**
 * The model for `text`: { as: 'list' | 'paragraphs', items: [{ label, text }] }, or null when the text is empty.
 * A list keeps the clauses in order (a line break alone does not make a list); paragraphs keep the lines in order.
 */
export function textModel(text) {
  const clauses = splitClauses(text);
  if (!clauses.length) return null;
  const lines = splitLines(text);
  if (clauses.length > lines.length) return { as: 'list', items: clauses.map(listItem) };
  return { as: 'paragraphs', items: lines.flatMap(paragraphsOf) };
}

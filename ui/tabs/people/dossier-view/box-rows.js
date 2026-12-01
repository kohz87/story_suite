// Lays the dossier's labelled boxes out in rows, in the order given: a wide box takes a whole row, two short boxes share one row, and a short box with no partner takes the whole row too, so no row has a gap and no box staggers. Boxes with no text are left out. Styles: ui/css/dossier-boxes.css (.dboxes, .drow; the ties grid keeps .dgrid).
import { h } from '../../../kit/dom.js';
import { isWideBox } from './box-width.js';
import { textBlock } from './box-clamp.js';

const empty = text => text === null || text === undefined || text === '' || (Array.isArray(text) && !text.length);

/** One labelled box: the label over its text (a paragraph, or a clamped text). */
function labelled({ label, text }, wide) {
  return h('div', { class: ['db1', wide ? 'wide' : 'short'] }, h('div', { class: 'bl' }, label), textBlock(text));
}

/**
 * The grid for `specs`, a list of { label, text } boxes. Returns null when no box has text.
 * A row with one box is class `one` (the whole row); a row with two is class `two`.
 */
export function boxRows(specs) {
  const items = (Array.isArray(specs) ? specs : [])
    .filter(spec => spec && !empty(spec.text))
    .map(spec => ({ spec, wide: isWideBox(spec.label, spec.text) }));
  if (!items.length) return null;
  const rows = [];
  let pair = [];
  const flush = () => {
    if (pair.length) rows.push(pair);
    pair = [];
  };
  for (const item of items) {
    if (item.wide) {
      flush();
      rows.push([item]);
    } else {
      pair.push(item);
      if (pair.length === 2) flush();
    }
  }
  flush();
  return h('div', { class: 'dboxes' }, rows.map(row => h('div', { class: ['drow', row.length === 1 ? 'one' : 'two'] },
    row.map(({ spec, wide }) => labelled(spec, wide)))));
}

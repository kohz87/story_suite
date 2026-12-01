// Builds the boxes and section heads the dossier sheet's sections share: a section head, one labelled box and a grid of boxes. An empty box is not drawn.
import { h } from '../../../kit/dom.js';

const empty = text => text === null || text === undefined || text === '' || (Array.isArray(text) && !text.length);

const WORDS = Object.freeze({
  female: { who: 'Who she is', looks: 'How she looks', can: 'What she can do' },
  male: { who: 'Who he is', looks: 'How he looks', can: 'What he can do' },
  none: { who: 'Who they are', looks: 'How they look', can: 'What they can do' },
});

/** The section titles for `d`, worded by the stated gender; "they" while none is stated. */
export function sectionTitles(d) {
  return WORDS[d.genderUnknown ? 'none' : String(d.profile?.gender ?? '').trim().toLocaleLowerCase()] ?? WORDS.none;
}

/** A section head ("Right now", "With you") with an optional small note after it. */
export function sectionHead(title, note = null) {
  return h('div', { class: 'dsh' }, title, note ? h('small', null, note) : null);
}

/** One labelled box: the label over its text (a string or a node). Null when there is no text, so an empty box never shows. */
export function factBox(label, text, { className = null } = {}) {
  if (empty(text)) return null;
  return h('div', { class: ['db1', className].filter(Boolean) }, h('div', { class: 'bl' }, label), h('p', null, text));
}

/** A grid of boxes; the null ones drop out, and a grid with none left is null. */
export function factGrid(boxes, { className = null } = {}) {
  const shown = boxes.filter(Boolean);
  return shown.length ? h('div', { class: ['dgrid', className].filter(Boolean) }, shown) : null;
}

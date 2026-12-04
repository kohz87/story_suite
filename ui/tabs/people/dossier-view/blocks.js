// Builds the boxes and section heads the dossier sheet's sections share: a section head, one labelled box and a grid of boxes (laid out by box-rows.js). An empty box is not drawn.
import { h } from '../../../kit/dom.js';
import { boxRows } from './box-rows.js';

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

/** One labelled box spec: the label and its text. Null when there is no text, so an empty box never shows. */
export function factBox(label, text) {
  return empty(text) ? null : { label, text };
}

/** The boxes laid out in rows (box-rows.js); the null ones drop out, and a grid with none left is null. */
export function factGrid(specs) {
  return boxRows(specs);
}

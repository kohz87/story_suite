// Builds the heading parts shared by the game screen's pages: a page heading with its buttons, and a section label with a small note.
import { h } from '../kit/dom.js';

/** Builds a page's heading: the title, then any controls on its right. */
export function pageHead(title, ...actions) {
  return h('div', { class: 'ghead' }, h('h3', { class: 'gh' }, title), actions);
}

/** Builds a section label, with an optional small note after it (for example "the code rolls; you set the numbers"). */
export function sectionLabel(text, note = '') {
  return h('div', { class: 'gsh' }, text, note ? h('small', { class: 'gsh-note' }, note) : null);
}

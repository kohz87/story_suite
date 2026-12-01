// Builds the heading parts shared by the game screen's pages: a page heading with a line under it, and a small section label.
import { h } from '../kit/dom.js';

/** Builds a page's heading: the title and an optional lede line (plain words, no ids). */
export function pageHead(title, lede = '') {
  return h('div', { class: 'ghead' }, h('h3', { class: 'gh' }, title), lede ? h('p', { class: 'lede' }, lede) : null);
}

/** Builds a section label, with an optional small note after it (for example "the code rolls; you set the numbers"). */
export function sectionLabel(text, note = '') {
  return h('div', { class: 'gsh' }, text, note ? h('small', { class: 'gsh-note' }, note) : null);
}

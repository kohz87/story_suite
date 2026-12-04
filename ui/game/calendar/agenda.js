// Builds the Calendar page's two boxed lists: Coming up (dated lines after today) and one day's record (its own lines, or a plain "nothing yet").
import { h } from '../../kit/dom.js';

// A line with nothing for its right-hand side (the journal keeps no clock times) draws no empty column.
const row = (text, side) => h('div', { class: 'gline' }, h('span', null, text), side ? h('span', { class: 'gside-note' }, side) : null);

/** Builds the Coming up box from rows ({ date, text }); an empty list says so. */
export function comingUpList(rows = []) {
  if (!rows.length) return h('div', { class: 'gbox', dataset: { list: 'coming-up' } }, h('p', { class: 'ghint' }, 'Nothing is due in the coming days.'));
  return h('div', { class: 'gbox gevl', dataset: { list: 'coming-up' } }, rows.map(item => row(item.text, item.date)));
}

/** Builds a day's record box from its lines ({ time, text }); with none it says nothing is recorded. */
export function dayRecord(lines = []) {
  if (!lines.length) return h('div', { class: 'gbox', dataset: { record: 'none' } }, h('p', { class: 'ghint' }, 'Nothing is recorded for this day yet.'));
  return h('div', { class: 'gbox gevl', dataset: { record: 'day' } }, lines.map(line => row(line.text, line.time)));
}

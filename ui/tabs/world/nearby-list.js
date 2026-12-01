// Builds the Nearby card: the places nearest to you, each row opening its place sheet (no travel actions here).
import { h } from '../../kit/dom.js';

/** Nearby rows [{ id, name, kind?, time? }]; a row shows its time when the view-model gives one. Null with no places. ctx = onOpen(id). */
export function nearbyBlock(rows = [], onOpen = () => {}) {
  if (!rows.length) return null;
  return h('section', { class: 'world-nearby card glass', dataset: { card: 'nearby' } },
    h('div', { class: 'ch' }, h('h3', null, 'Nearby'), h('span', { class: 'cnt' }, String(rows.length))),
    h('div', { class: 'world-near' }, rows.map(row => h('button', { type: 'button', class: 'world-nr', dataset: { place: row.id }, onClick: () => onOpen(row.id) },
      h('span', null, row.name),
      h('small', null, row.time ?? row.kind ?? '')))));
}

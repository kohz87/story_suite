// Builds the Nearby box: the places nearest to you with the time on foot, each row opening its place sheet (no travel actions here).
import { h } from '../../kit/dom.js';
import { foldBlock, savedFold } from '../../kit/fold-block.js';

/** The box from rows [{ id, name, time? }]; null with no places. ctx = { onOpen(id), prefs }. */
export function nearbyBlock(rows = [], { onOpen = () => {}, prefs = null } = {}) {
  if (!rows.length) return null;
  const box = foldBlock({
    title: 'Nearby', key: 'nearby', count: rows.length, ...savedFold(prefs, 'world.fold.nearby'),
    body: rows.map(row => h('button', { type: 'button', class: 'world-nr', dataset: { place: row.id }, onClick: () => onOpen(row.id) },
      h('span', null, row.name),
      h('small', null, row.time ?? ''))),
  });
  box.classList.add('world-nearby');
  return box;
}

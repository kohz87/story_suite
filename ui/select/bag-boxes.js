// What the Bag item sheet offers a stack of yours: the containers its Edit may put it in, and the people present it may be given to.

import { nestCheck } from '../../modules/inventory/container-nest.js';

const isRecord = value => value !== null && typeof value === 'object' && !Array.isArray(value);

/**
 * By stack, for each carried stack of yours: `{ inside: containerStack | '', boxes: [{ stack, name }] }`, the stacks the engine's own nesting
 * rule would let it go into (those that hold something already first). A worn piece other than a bag has none.
 */
export function boxChoices(rows, packs = {}) {
  const yours = rows.filter(row => isRecord(row) && row.owner === 'party' && row.place === undefined);
  const inv = { stacks: Object.fromEntries(yours.map(row => [row.stack, { id: row.stack, in: row.in }])) };
  const holds = id => yours.some(row => row.in === id);
  // (a worn piece takes no part, but a carried bag does: it is a container wherever it is filed)
  const loose = row => row.equipped === null || row.equipped === undefined || packs[row.stack]?.bag === true;
  const out = {};
  for (const row of yours) {
    if (!loose(row)) continue;
    const boxes = yours.filter(box => box.stack !== row.stack && box.def !== row.def && loose(box) && nestCheck(inv, row.stack, box.stack).ok)
      .sort((a, b) => holds(b.stack) - holds(a.stack))
      .map(box => ({ stack: String(box.stack), name: String(box.name) }));
    if (boxes.length || row.in) out[row.stack] = { inside: row.in ?? '', boxes };
  }
  return out;
}

/** The people present now, from `people.list`: `[{ id, name, portrait }]` (never someone who has died). */
export const giveTargets = people => (Array.isArray(people) ? people : [])
  .filter(row => isRecord(row) && row.present === true && row.lifeState !== 'deceased' && row.name)
  .map(row => ({ id: String(row.id), name: String(row.name), portrait: row.portrait ?? null }));

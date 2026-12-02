// The harness's Bag view-model: the mock's sample groups (bagView) plus a Spare dagger, and for each row an item for the Edit sheet (the old Bag fixture's
// piece with that row's name and stack, or the old fixture's own item where it has one).
import { bagFixture } from './bag.js';
import { bagGroupsAnswer } from './bag-groups.js';
import { bagView } from '../select/bag-groups.js';

const rowsOf = node => (Array.isArray(node) ? node.flatMap(rowsOf) : node && typeof node === 'object' ? [...(typeof node.stack === 'string' && typeof node.name === 'string' ? [node] : []), ...Object.values(node).flatMap(rowsOf)] : []);

/** `opts.rpg` as the other fixtures take it → { carried, equipment, left, items, rpg, givees }. */
export function bagTableFixture({ rpg } = {}) {
  const answer = bagGroupsAnswer();
  answer.carried.push({ type: 'kind', kind: 'equipment', rows: [{ stack: 'spare-dagger', name: 'Spare dagger', qty: 1, desc: '' }] });
  const old = bagFixture({ rpg });
  const spare = old.items[0];
  const items = rowsOf(answer).map(r => old.items.find(item => item.stack === r.stack) ?? { ...spare, stack: r.stack, name: r.name, qty: r.qty, pile: undefined });
  return { ...bagView(answer, { newStacks: ['oat'] }), items, rpg: old.rpg, givees: old.givees ?? [], edit: editModel(items) };
}

// The Edit window's model for the harness (the shape of inventory.bagEdit): every sample item, carried, each with its definition ID, category path and description.
function editModel(items) {
  const kinds = ['quest', 'equipment', 'consumable', 'supply', 'material', 'goods'];
  const names = { quest: 'Quest', equipment: 'Gear', consumable: 'Food', supply: 'Supplies', material: 'Materials', goods: 'Goods' };
  const rows = items.map((item, n) => ({
    stack: item.stack, def: `sample/${item.stack}`, name: item.name, qty: item.qty ?? 1, kind: kinds[n % kinds.length], group: kinds[n % kinds.length],
    defId: `sample/${item.stack}`, path: [names[kinds[n % kinds.length]]], desc: item.desc ?? '',
    inside: null, worn: null, place: null, slot: null, holds: item.stack === 'pack' ? 2 : 0,
    boxes: items.filter(box => box.stack === 'pack' && box.stack !== item.stack).map(box => ({ stack: box.stack, name: box.name })),
  }));
  return {
    items: rows, containers: rows.filter(row => row.holds > 0).map(row => ({ stack: row.stack, name: row.name, holds: row.holds })),
    categories: kinds.map(id => ({ id, name: names[id], custom: false })), places: ['Stray Oar'], people: [{ id: 'npc_sai', name: 'Sai' }],
  };
}

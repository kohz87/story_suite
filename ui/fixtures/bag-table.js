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
  return { ...bagView(answer, { newStacks: ['oat'] }), items, rpg: old.rpg, givees: old.givees ?? [], edit: editModel(), reader: 'Rav' };
}

// The Edit window's model for the harness (the shape of inventory.bagEdit): the approved mock's Bag (scratch/design/play-strip/bag-edit-text.html):
// Rav's worn gear, Ys's keepsake, supplies and arrows carried, goods in the leather pack, and spare bowstrings left at the inn.
function editModel() {
  const row = (stack, name, fields = {}) => ({
    stack, def: `sample/${stack}`, defId: `sample/${stack}`, name, qty: 1, kind: 'goods', group: 'goods', path: ['Goods'], desc: '',
    inside: null, worn: null, place: null, slot: null, holds: 0, boxes: [], ...fields,
  });
  const worn = (stack, name, desc, slot) => row(stack, name, { kind: 'equipment', path: ['Gear'], desc, worn: slot, slot });
  const items = [
    worn('woolens', 'Coarse dockworker woolens', 'worn', 'armor'), worn('boots', 'Hobnailed leather boots and split-hide gloves', 'worn', 'feet'),
    worn('bow', 'Horn-nocked yew bow', 'on the back', 'weapon'), worn('knife', 'Skinning knife', 'belt', 'accessory-1'),
    row('salt', 'Crock of salt and spices', { kind: 'supply', path: ['Supplies'] }), row('meat', 'Fresh boar meat', { kind: 'supply', path: ['Supplies'], desc: 'wrapped in dock leaves' }),
    row('pack', 'Leather pack', { kind: 'equipment', worn: 'bag', holds: 3 }),
    row('field', 'Field arrows', { qty: 13, path: ['Gear', 'Ammunition'] }), row('steel', 'Steel hunting arrows', { qty: 20, path: ['Gear', 'Ammunition'], desc: 'in the quiver' }),
    row('shears', 'Brass shears and sewing roll', { inside: 'pack' }), row('cowls', 'Children\'s wool cowls', { qty: 2, inside: 'pack', desc: 'for the Mire orphans' }),
    row('badge', 'E-rank Guild tin badge', { inside: 'pack' }), row('strings', 'Spare bowstrings', { qty: 3, place: 'North-Mire inn', desc: 'with the innkeeper' }),
  ];
  return {
    items, containers: [{ stack: 'pack', name: 'Leather pack', holds: 3 }], places: ['North-Mire inn'],
    people: [{ id: 'npc_ys', name: 'Ys', keepsakes: [{ name: 'Herb satchel', description: 'lent for the trip' }] }],
  };
}

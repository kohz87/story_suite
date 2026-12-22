// The harness's Bag view-model: the mock's sample groups (bagView) plus a Spare dagger, and for each row an item for the Edit sheet (the old Bag fixture's
// piece with that row's name and stack, or the old fixture's own item where it has one).
import { bagFixture } from './bag.js';
import { bagGroupsAnswer } from './bag-groups.js';
import { bagView } from '../select/bag-groups.js';
import { bagTabTree } from '../select/bag-tree-view.js';
import { bagText } from '../../modules/inventory/bag-text-serialize.js';
import { parseBagText } from '../../modules/inventory/bag-text-parse.js';
import { textLoads } from '../../modules/inventory/bag-tree-loads.js';

const rowsOf = node => (Array.isArray(node) ? node.flatMap(rowsOf) : node && typeof node === 'object' ? [...(typeof node.stack === 'string' && typeof node.name === 'string' ? [node] : []), ...Object.values(node).flatMap(rowsOf)] : []);

/** `opts.rpg` as the other fixtures take it → { carried, equipment, left, items, rpg, givees }. */
export function bagTableFixture({ rpg } = {}) {
  const answer = bagGroupsAnswer();
  answer.carried.push({ type: 'kind', kind: 'equipment', rows: [{ stack: 'spare-dagger', name: 'Spare dagger', qty: 1, desc: '' }] });
  const old = bagFixture({ rpg });
  const spare = old.items.find(item => item.name === 'Spare dagger') ?? old.items[0];
  const edit = editModel();
  const items = [...rowsOf(answer), ...edit.items].map(r => old.items.find(item => item.stack === r.stack) ?? { ...spare, stack: r.stack, name: r.name, qty: r.qty, pile: undefined });
  const tree = bagTabTree(edit, { reader: 'Rav', newStacks: ['oat'] });
  const parsed = parseBagText(bagText(edit, { reader: 'Rav' }).text, { reader: 'Rav', people: edit.people });
  return { ...bagView(answer, { newStacks: ['oat'] }), items, rpg: old.rpg, givees: old.givees ?? [], edit, reader: 'Rav', tree, loads: textLoads(parsed, edit, 'Rav') };
}

// The Edit window's model for the harness (the shape of inventory.bagEdit): the approved v4 mock's Bag (scratch/design/play-strip/bag-edit-text.html):
// loose supplies and a leather pack with food in it, Rav's worn gear (the no-slots mock's, H26), Ys's keepsake and her brown mare with its load, things at Bluewatch
// cottage and a grey mule stabled at North-Mire stable, where the scene is; the purse (H25) as the card fixture shows it, 1 g 2 s.
function editModel() {
  const row = (stack, name, fields = {}) => ({
    stack, def: `sample/${stack}`, defId: `sample/${stack}`, name, qty: 1, kind: 'goods', owner: 'party', path: ['Goods'], ownPath: [], desc: '',
    inside: null, worn: null, place: null, slot: null, holds: 0, boxes: [], carrier: null, weight: 1, ...fields,
  });
  const worn = (stack, name, desc, slot) => row(stack, name, { kind: 'equipment', path: ['Gear'], desc, worn: slot, slot, weight: slot === 'body' ? 5 : 3 });
  const items = [
    row('salt', 'Crock of salt and spices', { kind: 'supply', weight: 3 }), row('meat', 'Fresh boar meat', { kind: 'supply', desc: 'wrapped in dock leaves', weight: 3 }),
    row('pack', 'Leather pack', { carrier: { kind: 'bag', carry: 10 }, holds: 3, weight: 3 }),
    row('shears', 'Brass shears and sewing roll', { inside: 'pack', weight: 2 }), row('cowls', 'Children\'s wool cowls', { qty: 2, inside: 'pack', desc: 'for the Mire orphans' }),
    row('oat', 'Oatcake rations', { qty: 4, inside: 'pack', ownPath: ['Food'], weight: 2 }),
    // (H26, the no-slots mock's Equipment: clothes and shoes worn with no slot, an uncommon bow, armour read by its name)
    row('clothes', 'Worn Linen Clothes', { worn: 'worn', desc: 'Old, tattered', weight: 1 }), row('shoes', 'Tattered Linen Shoes', { worn: 'worn', desc: 'Old, tattered', weight: 1 }),
    { ...worn('bow', 'Horn-nocked yew bow', 'on the back', 'weapon'), rarity: 'uncommon' }, row('armour', 'Boiled leather armour', { worn: 'worn', desc: 'scuffed', weight: 5 }),
    worn('knife', 'Skinning knife', 'belt', 'accessory-1'),
    row('mare', 'Brown mare', { owner: 'npc_ys', carrier: { kind: 'mount', carry: 120 }, holds: 2, weight: 10 }),
    row('bags', 'Saddlebags', { owner: 'npc_ys', inside: 'mare', weight: 5 }), row('arrows', 'Steel hunting arrows', { owner: 'npc_ys', qty: 20, inside: 'mare', desc: 'in the saddle quiver', weight: 1 }),
    row('strings', 'Spare bowstrings', { qty: 3, place: 'Bluewatch cottage' }), row('cloak', 'Winter cloak', { place: 'Bluewatch cottage', desc: 'on the peg' }),
    row('mule', 'Grey mule', { place: 'North-Mire stable', carrier: { kind: 'mount', carry: 50 }, holds: 1 }), row('net', 'Fishing net', { place: 'North-Mire stable', inside: 'mule' }),
  ];
  return {
    items, containers: [{ stack: 'pack', name: 'Leather pack', holds: 3 }], places: ['Bluewatch cottage', 'North-Mire stable'],
    people: [{ id: 'npc_ys', name: 'Ys', keepsakes: [{ name: 'Herb satchel', description: 'her own' }] }],
    limits: {}, caps: {}, here: 'North-Mire stable', loadLimit: 30,
    purse: 120, starting: false,
    currency: { name: 'gold', plural: 'gold', short: 'g', coins: [{ name: 'copper', plural: 'copper', value: 1 }, { name: 'silver', plural: 'silver', value: 10 }, { name: 'gold', plural: 'gold', value: 100 }] },
  };
}

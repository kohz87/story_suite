// Shared for the Bag text tests (H20; H22 Bag v4): the approved v4 mock's Bag (loose supplies, a leather pack with food in it, Rav's worn
// gear, Ys's keepsake and her brown mare with its load, things at Bluewatch cottage, a grey mule stabled at North-Mire stable), a Bag with
// categories (richModel) and the reading context.

const item = (stack, name, fields = {}) => ({
  stack, def: `story/${stack}`, defId: `story/${stack}`, name, qty: 1, kind: 'goods', owner: 'party', inside: null, worn: null, place: null, slot: null,
  holds: 0, boxes: [], path: ['Goods'], ownPath: [], desc: '', carrier: null, weight: 1, ...fields,
});

/** The v4 mock's Bag, as inventory.bagEdit answers it. */
export function mockModel() {
  return {
    items: [
      item('salt', 'Crock of salt and spices'), item('meat', 'Fresh boar meat', { desc: 'wrapped in dock leaves' }),
      item('pack', 'Leather pack', { carrier: { kind: 'bag', carry: 10 }, holds: 3 }),
      item('shears', 'Brass shears and sewing roll', { inside: 'pack' }), item('cowls', 'Children\'s wool cowls', { qty: 2, inside: 'pack', desc: 'for the Mire orphans' }),
      item('oat', 'Oatcake rations', { qty: 4, inside: 'pack', ownPath: ['Food'] }),
      item('wool', 'Coarse dockworker woolens', { kind: 'equipment', worn: 'body', desc: 'worn', weight: 5 }),
      item('bow', 'Horn-nocked yew bow', { kind: 'equipment', worn: 'weapon', desc: 'on the back', weight: 3 }),
      item('knife', 'Skinning knife', { kind: 'equipment', worn: 'accessory-1', desc: 'belt', weight: 0 }),
      item('mare', 'Brown mare', { owner: 'npc_ys', carrier: { kind: 'mount', carry: 120 }, holds: 2 }),
      item('bags', 'Saddlebags', { owner: 'npc_ys', inside: 'mare' }),
      item('arrows', 'Steel hunting arrows', { owner: 'npc_ys', qty: 20, inside: 'mare', desc: 'in the saddle quiver' }),
      item('strings', 'Spare bowstrings', { qty: 3, place: 'Bluewatch cottage' }), item('cloak', 'Winter cloak', { place: 'Bluewatch cottage', desc: 'on the peg' }),
      item('mule', 'Grey mule', { place: 'North-Mire stable', carrier: { kind: 'mount', carry: 50 }, holds: 1 }),
      item('net', 'Fishing net', { place: 'North-Mire stable', inside: 'mule' }),
    ],
    containers: [{ stack: 'pack', name: 'Leather pack', holds: 3 }],
    places: ['Bluewatch cottage', 'North-Mire stable'],
    people: [{ id: 'npc_ys', name: 'Ys', keepsakes: [{ name: 'Herb satchel', description: 'her own' }] }],
    limits: {}, caps: {}, here: 'North-Mire stable', loadLimit: 30,
  };
}

export const ctxOf = model => ({ reader: 'Rav', people: model.people });

/** The text bagText writes for mockModel with the reader Rav: the mock's own lines. */
export const MOCK_TEXT = [
  '[Inventory > Rav]', 'Crock of salt and spices | 1 |', 'Fresh boar meat | 1 | wrapped in dock leaves', '',
  '[Inventory > Rav > Equipment]', 'Coarse dockworker woolens | 1 | worn', 'Horn-nocked yew bow | 1 | on the back', 'Skinning knife | 1 | belt', '',
  '[Inventory > Rav > Leather pack | 10]', 'Brass shears and sewing roll | 1 |', 'Children\'s wool cowls | 2 | for the Mire orphans', '',
  '[Inventory > Rav > Leather pack > Food]', 'Oatcake rations | 4 |', '',
  '[Inventory > Ys | 30]', '',
  '[Inventory > Ys > Equipment]', 'Herb satchel | 1 | her own', '',
  '[Inventory > Ys > Brown mare | 120]', 'Saddlebags | 1 |', 'Steel hunting arrows | 20 | in the saddle quiver', '',
  '[Assets > Bluewatch cottage]', 'Spare bowstrings | 3 |', 'Winter cloak | 1 | on the peg', '',
  '[Assets > North-Mire stable > Grey mule | 50]', 'Fishing net | 1 |',
].join('\n');

/** A Bag with categories: arrows under Gear, supplies under Supplies, the pack's shears under Goods, bowstrings left at the inn. */
export function richModel() {
  return {
    items: [
      item('bow', 'Horn-nocked yew bow', { kind: 'equipment', worn: 'weapon', desc: 'on the back' }),
      item('salt', 'Crock of salt and spices', { ownPath: ['Supplies'] }),
      item('meat', 'Fresh boar meat', { ownPath: ['Supplies'], desc: 'wrapped in dock leaves' }),
      item('arrows', 'Field arrows', { qty: 13, ownPath: ['Gear'] }),
      item('pack', 'Leather pack', { carrier: { kind: 'bag', carry: 10 }, holds: 1 }),
      item('shears', 'Brass shears and sewing roll', { inside: 'pack', ownPath: ['Goods'] }),
      item('strings', 'Spare bowstrings', { qty: 3, place: 'North-Mire inn', desc: 'with the innkeeper', ownPath: ['Goods'] }),
    ],
    containers: [{ stack: 'pack', name: 'Leather pack', holds: 1 }],
    places: ['North-Mire inn'],
    people: [{ id: 'npc_ys', name: 'Ys', keepsakes: [{ name: 'Herb satchel', description: 'lent for the trip' }] }],
    limits: {}, caps: {}, here: '', loadLimit: 30,
  };
}

/** The text bagText writes for richModel with the reader Rav. */
export const RICH_TEXT = [
  '[Inventory > Rav]', '', '[Inventory > Rav > Gear]', 'Field arrows | 13 |', '',
  '[Inventory > Rav > Supplies]', 'Crock of salt and spices | 1 |', 'Fresh boar meat | 1 | wrapped in dock leaves', '',
  '[Inventory > Rav > Equipment]', 'Horn-nocked yew bow | 1 | on the back', '',
  '[Inventory > Rav > Leather pack | 10]', '',
  '[Inventory > Rav > Leather pack > Goods]', 'Brass shears and sewing roll | 1 |', '',
  '[Inventory > Ys | 30]', '',
  '[Inventory > Ys > Equipment]', 'Herb satchel | 1 | lent for the trip', '',
  '[Assets > North-Mire inn > Goods]', 'Spare bowstrings | 3 | with the innkeeper',
].join('\n');

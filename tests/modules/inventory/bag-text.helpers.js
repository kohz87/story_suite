// Shared for the Bag text tests (H20): a Bag Edit model like the mock's (Rav wears a bow, Ys keeps a satchel, a leather pack holds shears,
// bowstrings left at the inn) and the reading context.

const item = (stack, name, fields = {}) => ({
  stack, def: `story/${stack}`, defId: `story/${stack}`, name, qty: 1, kind: 'goods', inside: null, worn: null, place: null, slot: null,
  holds: 0, boxes: [], path: ['Goods'], desc: '', ...fields,
});

/** The model the tests read. */
export function mockModel() {
  return {
    items: [
      item('bow', 'Horn-nocked yew bow', { kind: 'equipment', worn: 'weapon', desc: 'on the back', path: ['Gear'] }),
      item('salt', 'Crock of salt and spices', { path: ['Supplies'] }),
      item('meat', 'Fresh boar meat', { path: ['Supplies'], desc: 'wrapped in dock leaves' }),
      item('arrows', 'Field arrows', { qty: 13, path: ['Gear'] }),
      item('pack', 'Leather pack', { path: ['Gear'], holds: 1 }),
      item('shears', 'Brass shears and sewing roll', { inside: 'pack' }),
      item('strings', 'Spare bowstrings', { qty: 3, place: 'North-Mire inn', desc: 'with the innkeeper' }),
    ],
    containers: [{ stack: 'pack', name: 'Leather pack', holds: 1 }],
    places: ['North-Mire inn'],
    people: [{ id: 'npc_ys', name: 'Ys', keepsakes: [{ name: 'Herb satchel', description: 'lent for the trip' }] }],
  };
}

export const ctxOf = model => ({ reader: 'Rav', people: model.people });

/** The text bagText writes for mockModel with the reader Rav. */
export const MOCK_TEXT = [
  '[Equipment > Rav]',
  'Horn-nocked yew bow | 1 | on the back',
  '',
  '[Equipment > Ys]',
  'Herb satchel | 1 | lent for the trip',
  '',
  '[Carried > Gear]',
  'Field arrows | 13 |',
  'Leather pack | 1 |',
  '',
  '[Carried > Supplies]',
  'Crock of salt and spices | 1 |',
  'Fresh boar meat | 1 | wrapped in dock leaves',
  '',
  '[In Leather pack > Goods]',
  'Brass shears and sewing roll | 1 |',
  '',
  '[Left at > North-Mire inn > Goods]',
  'Spare bowstrings | 3 | with the innkeeper',
].join('\n');

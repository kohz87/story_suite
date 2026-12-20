// The inventory tail the narrator sees (H22, Bag v4): Carried with each person's load and what is in each carrier, Equipped, a companion's
// line with their keepsakes and their mount's load, the wallet, who is overloaded; what is at each place (here or not) is optional, first.
import test from 'node:test';
import assert from 'node:assert/strict';
import { inventoryTail } from '../../../modules/inventory/index.js';
import { personLoad } from '../../../modules/inventory/load-people.js';
import { createHost } from '../../../testkit/index.js';

const CURRENCY = { name: 'gold', plural: 'gold', short: 'g' };
let n = 0;
const ids = new Map();
const id = name => { if (!ids.has(name)) ids.set(name, `it_t${String(n += 1).padStart(6, '0')}`); return ids.get(name); };

function mockState() {
  const defs = {};
  const stacks = {};
  const put = (name, fields = {}) => {
    const def = `story/${name.toLowerCase().replace(/[^a-z]+/g, '-')}`;
    defs[def] = { id: def, name, kind: fields.kind ?? 'goods', rarity: 'common', value: 0, stack: true, slot: fields.slot ?? null, stats: {}, effect: {}, tags: [], note: '', ...(fields.weight !== undefined ? { weight: fields.weight } : {}) };
    stacks[id(name)] = { id: id(name), def, qty: fields.qty ?? 1, owner: fields.owner ?? 'party', equipped: fields.equipped ?? null, note: '', from: '',
      ...(fields.in ? { in: id(fields.in) } : {}), ...(fields.place ? { place: fields.place } : {}), ...(fields.carry !== undefined ? { carry: fields.carry } : {}), ...(fields.mount ? { mount: true } : {}) };
  };
  put('Crock of salt and spices', { kind: 'consumable', weight: 3 }); put('Fresh boar meat', { kind: 'consumable', weight: 3 });
  put('Leather pack', { carry: 10, weight: 3 });
  put('Brass shears and sewing roll', { in: 'Leather pack', weight: 2 }); put('Children\'s wool cowls', { qty: 2, in: 'Leather pack' }); put('Oatcake rations', { qty: 4, in: 'Leather pack', weight: 2 });
  put('Coarse dockworker woolens', { kind: 'equipment', slot: 'body', equipped: 'body' }); put('Horn-nocked yew bow', { kind: 'equipment', slot: 'back', equipped: 'back', weight: 3 });
  put('Skinning knife', { kind: 'equipment', slot: 'belt', equipped: 'belt', weight: 3 });
  put('Brown mare', { owner: 'npc_ys', carry: 120, mount: true, weight: 10 }); put('Saddlebags', { owner: 'npc_ys', in: 'Brown mare', weight: 5 });
  put('Steel hunting arrows', { owner: 'npc_ys', qty: 20, in: 'Brown mare' });
  put('Spare bowstrings', { qty: 3, place: 'Bluewatch cottage' }); put('Winter cloak', { place: 'Bluewatch cottage' });
  put('Grey mule', { place: 'North-Mire stable', carry: 50, mount: true }); put('Fishing net', { place: 'North-Mire stable', in: 'Grey mule' });
  return {
    domains: {
      inventory: { defs, stacks, wallets: { party: { cp: 1656 } }, aliases: {} },
      people: { order: ['npc_ys'], npcs: { npc_ys: { name: 'Ys', gender: 'female', keepsakes: [{ name: 'Herb satchel', description: 'her own' }] } } },
      scene: { place: { name: 'North-Mire stable' } },
    },
  };
}

const loadsOf = state => [
  { ...personLoad(state.domains.inventory, 'party', { fixed: 30 }), name: 'Rav', gender: '' },
  { ...personLoad(state.domains.inventory, 'npc_ys', { keepsakes: 1 }), name: 'Ys', gender: 'female' },
];

test('the tail in the approved shape: Carried with the pack\'s part, Equipped, Ys and her mare, the wallet; the places optional, first', () => {
  const state = mockState();
  const { lines, optional } = inventoryTail(state, { currency: CURRENCY, chars: 2000, optionalChars: 800, loads: loadsOf(state) });
  assert.deepEqual(lines.slice(0, 4), [
    'Supplies: in Leather pack: Oatcake rations ×4',
    'Carried (Rav, 32 of 40): Crock of salt and spices, Fresh boar meat; in Leather pack: Brass shears and sewing roll, Children\'s wool cowls ×2',
    'Equipped: Coarse dockworker woolens, Horn-nocked yew bow, Skinning knife',
    'Ys (36 of 150): Herb satchel [her own]; on Brown mare: Saddlebags, Steel hunting arrows ×20',
  ]);
  assert.match(lines[4], /^Wallet \(before this reply\): /);
  assert.equal(lines.length, 5, 'nobody is overloaded');
  assert.deepEqual(optional, ['At North-Mire stable (here): Grey mule, carrying Fishing net'], 'a cottage elsewhere is not told');
  assert.equal(inventoryTail(state, { currency: CURRENCY, chars: 2000, optionalChars: 800, loads: loadsOf(state) }).optionalBefore, lines[4], 'told before the wallet');
});

test('the narrator sees them in the example\'s order: Carried, what is at each place, the wallet, who is overloaded', async t => {
  t.mock.method(console, 'warn', () => {});
  const host = await createHost({ modules: [] });
  t.after(() => host.close());
  const reply = (text, lines) => `${text}\n\n<Changes>\n${lines.join('\n')}\n</Changes>`;
  await host.send('Kit.', reply('Packed.', ['~ place Mill Road', '+ item Winter cloak', '+ item Brick | qty: 40']));
  await host.send('Drop.', reply('Dropped.', ['- item Winter cloak | left at: Mill Road']));
  const { request } = await host.send('On.', reply('Walked.', ['+ coin 1']));
  const told = request.chat.map(message => String(message.content)).join('\n').split('\n');
  const at = label => told.findIndex(line => line.startsWith(label));
  assert.ok(at('Carried') >= 0 && at('Carried') < at('At Mill Road (here)'), told.join('\n'));
  assert.ok(at('At Mill Road (here)') < at('Wallet (before this reply)'), told.join('\n'));
  assert.ok(at('Wallet (before this reply)') < at('Overloaded'), told.join('\n'));
});

test('someone at or over their limit is told: "Overloaded: Rav (44 of 40)."; a person with no gender keeps "their own"', () => {
  const state = mockState();
  state.domains.inventory.stacks[id('Fresh boar meat')].qty = 5;
  state.domains.people.npcs.npc_ys.gender = '';
  const loads = loadsOf(state).map(row => (row.owner === 'npc_ys' ? { ...row, gender: '' } : row));
  const { lines } = inventoryTail(state, { currency: CURRENCY, chars: 2000, optionalChars: 800, loads });
  assert.equal(lines.at(-1), 'Overloaded: Rav (44 of 40).');
  assert.match(lines.find(line => line.startsWith('Ys')), /Herb satchel \[their own\]/);
});

test('with little room the places go first from the optional lines, then what did not fit in Carried, and the total says the rest is still there when some is in neither', () => {
  const state = mockState();
  const { lines, optional } = inventoryTail(state, { currency: CURRENCY, chars: 360, optionalChars: 800, loads: loadsOf(state) });
  assert.ok(lines[0].startsWith('Supplies: ') && !lines.some(line => line.startsWith('In all')), lines.join('\n'));
  const small = inventoryTail(state, { currency: CURRENCY, chars: 300, optionalChars: 10, loads: loadsOf(state) }).lines;
  assert.ok(small.some(line => line.startsWith('In all: 1 supply and 6 other things with the party')), small.join('\n'));
  assert.ok(optional[0].startsWith('At North-Mire stable (here)'), optional.join('\n'));
  assert.ok(optional.some(line => line.startsWith('Also carried: ')), optional.join('\n'));
});

test('one Supplies line before Carried tells a supply wherever it lies, with its bag; the same thing is not told again under Carried', () => {
  const state = mockState();
  state.domains.inventory.defs[state.domains.inventory.stacks[id('Fresh boar meat')].def].kind = 'supply';
  const { lines } = inventoryTail(state, { currency: CURRENCY, chars: 2000, optionalChars: 800, loads: loadsOf(state) });
  assert.equal(lines[0], 'Supplies: Fresh boar meat; in Leather pack: Oatcake rations ×4');
  assert.match(lines[1], /^Carried \(Rav, 32 of 40\): Crock of salt and spices; in Leather pack: Brass shears and sewing roll, Children's wool cowls ×2$/);
});

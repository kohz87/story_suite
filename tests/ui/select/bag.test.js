import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { selectBag } from '../../../ui/select/bag.js';
import { BAG_SHAPE } from '../../../ui/contract/bag.js';
import { checkShape } from '../../../ui/contract/shapes.js';

// inventory.items rows: packages/story-block/src/v2/domains/inventory/queries.js:42-63.
const row = (o) => ({ stack: 's', def: 'd', name: 'Thing', kind: 'goods', rarity: 'common', value: 5, slot: null, qty: 1, owner: 'party', equipped: null, note: '', from: '', ...o });
const ITEMS = [
  row({ stack: 'sw', name: 'Steel longsword', kind: 'equipment', rarity: 'rare', value: 120, equipped: 'weapon', owner: 'astra', from: 'Saltmarsh ruin' }),
  row({ stack: 'sh', name: 'Oak round shield', kind: 'equipment', rarity: 'uncommon', value: 1, equipped: 'off-hand', owner: 'party' }),
  row({ stack: 'dg', name: 'Spare dagger', kind: 'equipment', value: 8 }),
  row({ stack: 'hd', name: 'Healing draught', kind: 'consumable', qty: 3, value: 2 }),
  row({ stack: 'fish', name: 'Salted fish', kind: 'goods', qty: 6 }),
  row({ stack: 'ore', name: 'Iron ore', kind: 'material', rarity: 'legendary' }),
  row({ stack: 'lt', name: 'Sealed letter', kind: 'quest', value: 0 }),
  row({ stack: 'coin', name: 'Marks', kind: 'money', qty: 40 }),
];
// gear.view: views.js:93-110 (rows by stack with condition word) and :133-139 (carry; level normal | heavy | over).
const GEAR = {
  rows: { sw: { word: 'good' }, sh: { word: 'torn' }, dg: { word: 'worn' }, hd: { word: 'good' } },
  carry: { load: 31, capacity: 70, pct: 44, level: 'normal', lose: 2, breakdown: 'Strength 25 · Horse +40', away: [] },
};
// inventory.wallet answers.js:63 ({ coin: n }); inventory.currency :32 ({ name, plural, short }); mounts.list mounts.js:83-91; mounts.pace :98-105.
const BASE = {
  rpg: true, items: ITEMS, gear: GEAR, wallet: { coin: 40 }, currency: { name: 'mark', plural: 'marks', short: 'm' },
  mounts: [{ name: 'Dappled mare', kind: 'horse', count: 1, pace: 35, condition: 'rested', where: '' }, { name: 'Covered cart', kind: 'cart', count: 1, pace: 15, condition: '', where: 'Parked at the stables' }],
  pace: { pace: 15, mounts: 2, riders: 4, short: 2, slowest: 'Covered cart' }, pcId: 'astra',
};

describe('selectBag', () => {
  const vm = selectBag(BASE);

  it('maps kinds, drops money, folds legendary to epic and keeps stacks in order', () => {
    assert.deepEqual(vm.items.map(i => [i.stack, i.kind]), [['sw', 'gear'], ['sh', 'gear'], ['dg', 'gear'], ['hd', 'use'], ['fish', 'goods'], ['ore', 'material'], ['lt', 'quest']]);
    assert.equal(vm.items.find(i => i.stack === 'ore').rarity, 'epic');
    assert.equal(vm.items.find(i => i.stack === 'hd').qty, 3);
  });

  it('takes what one unit weighs, the soak the piece has of its own and its slot\'s cap from gear.view\'s row for the Edit form; null when the row has none', () => {
    const withRows = selectBag({ ...BASE, gear: { ...GEAR, rows: { ...GEAR.rows, sh: { word: 'torn', weight: 4, soakOwn: 1, soakMax: 2 }, hd: { word: 'good', weight: 1, soakOwn: 0, soakMax: 0 } } } });
    const of = stack => withRows.items.find(i => i.stack === stack);
    assert.deepEqual([of('sh').weight, of('sh').soak, of('sh').soakMax, of('hd').weight], [4, 1, 2, 1]);
    assert.deepEqual([of('sw').weight, of('sw').soak, 'soakMax' in of('sw')], [null, null, false]);
  });

  it('names the wearer by id, and the party-owned worn piece by the pc', () => {
    const by = Object.fromEntries(vm.items.map(i => [i.stack, i.wornBy]));
    assert.equal(by.sw, 'astra');
    assert.equal(by.sh, 'astra');
    assert.equal(by.dg, null);
    assert.equal(by.hd, null);
  });

  it('keeps no From text for a record id, and keeps the words a story gave', () => {
    const made = selectBag({ ...BASE, items: [row({ stack: 'a', name: 'A', from: 'rc_3ek5oxik' }), row({ stack: 'b', name: 'B', from: 'the Guild Hall' })] });
    assert.deepEqual(made.items.map(i => i.from), ['', 'the Guild Hall']);
  });

  it('turns the condition word into good or torn, only for gear', () => {
    const by = Object.fromEntries(vm.items.map(i => [i.stack, i.wear]));
    assert.deepEqual([by.sw, by.sh, by.dg, by.hd, by.fish], ['good', 'torn', 'good', null, null]);
  });

  it('writes worth in the chat currency with the right plural', () => {
    const by = Object.fromEntries(vm.items.map(i => [i.stack, i.worth]));
    assert.equal(by.sw, '120 marks');
    assert.equal(by.sh, '1 mark');
    assert.equal(selectBag({ ...BASE, currency: undefined }).items[0].worth, '120 coins');
  });

  it('counts In bag and the kind chips over the unworn items the grid shows, and Worn over the worn ones', () => {
    assert.deepEqual(Object.fromEntries(vm.filters.map(f => [f.key, f.count])), { all: 5, worn: 2, gear: 1, use: 1, supply: 0, goods: 1, material: 1, quest: 1 });
  });

  it('gives an unworn piece the glyph of the slot its def names, so the Party slot sheet finds it; a worn one the place it is worn at', () => {
    const made = selectBag({ ...BASE, items: [
      row({ stack: 'ms', name: 'Mail shirt', kind: 'equipment', slot: 'body' }), row({ stack: 'oh', name: 'Buckler', kind: 'equipment', slot: 'off-hand' }),
      row({ stack: 'rg', name: 'Ring', kind: 'equipment', slot: 'accessory' }), row({ stack: 'x', name: 'Odd', kind: 'equipment' }),
      row({ stack: 'wn', name: 'Worn helm', kind: 'equipment', slot: 'head', equipped: 'head', owner: 'astra' }),
    ] });
    assert.deepEqual(made.items.map(i => i.glyph), ['armor', 'offhand', 'accessory', 'gear', 'head']);
  });

  it('carries the stat bonus words of gear.view\'s row, and \'\' when it has none', () => {
    const made = selectBag({ ...BASE, gear: { ...GEAR, rows: { ...GEAR.rows, dg: { word: 'good', bonus: '+1 STR +1 DEX' } } } });
    assert.deepEqual([made.items.find(i => i.stack === 'dg').bonus, made.items.find(i => i.stack === 'hd').bonus], ['+1 STR +1 DEX', '']);
  });

  it('an item\'s description is the sheet\'s paragraph and its note stays its own; no description gives null', () => {
    const made = selectBag({ ...BASE, items: [row({ stack: 'n1', desc: 'A worn brass compass.', note: 'from Mira' }), row({ stack: 'n2', desc: '' })] });
    assert.deepEqual(made.items.map(i => [i.desc, i.note]), [['A worn brass compass.', 'from Mira'], [null, '']]);
  });

  it('same-named unworn non-gear stacks share a pile key and count once on the chips; gear and other owners do not (29 Nov)', () => {
    const made = selectBag({ ...BASE, items: [row({ stack: 'm1', name: 'Wolf-Meat', note: 'lean' }), row({ stack: 'm2', name: 'Wolf-Meat', note: 'fat' }), row({ stack: 'm3', name: 'Wolf-Meat', owner: 'torka' }), row({ stack: 'r1', name: 'Rope' })] });
    const pile = stack => made.items.find(i => i.stack === stack).pile;
    assert.equal(pile('m1'), pile('m2'));
    assert.notEqual(pile('m1'), pile('m3'));
    assert.equal(made.filters.find(f => f.key === 'all').count, 3);
    assert.equal(made.filters.find(f => f.key === 'goods').count, 3);
    const gear = selectBag({ ...BASE, items: [row({ stack: 'g1', name: 'Dagger', kind: 'equipment', slot: 'weapon' })] });
    assert.equal(gear.items[0].pile, undefined);
  });

  it('returns weight, desc, isNew, soak as null (gaps) and the purse split as null', () => {
    assert.deepEqual([vm.items[0].weight, vm.items[0].desc, vm.items[0].isNew, vm.items[0].soak], [null, null, null, null]);
    assert.equal(vm.purse.coins, null);
    assert.equal(vm.purse.words, '40 marks');
    assert.equal(vm.purse.rates, null);
    assert.deepEqual(vm.purse.thisTurn, []);
  });

  it('builds load from the carry answer, light for normal, and null without one', () => {
    assert.deepEqual(vm.load, { value: 31, limit: 70, level: 'light', breakdown: [] });
    assert.equal(selectBag({ ...BASE, gear: { rows: {} } }).load, null);
    assert.equal(selectBag({ ...BASE, gear: null }).load, null);
    assert.equal(selectBag({ ...BASE, gear: { carry: { ...GEAR.carry, level: 'over' } } }).load.level, 'over');
  });

  it('builds pace and transport from the mount answers; property stays empty', () => {
    assert.deepEqual(vm.pace, { kmDay: 15, by: 'Covered cart', slowed: true, why: '', alt: '' });
    assert.deepEqual(vm.assets.transport.map(a => [a.id, a.glyph, a.withParty, a.seats, a.condition]), [['dappled-mare', 'mount', true, null, 'rested'], ['covered-cart', 'cart', null, null, null]]);
    assert.deepEqual(vm.assets.property, []);
    const none = selectBag({ ...BASE, mounts: null, pace: null });
    assert.equal(none.pace, null);
    assert.deepEqual(none.assets.transport, []);
  });

  it('matches BAG_SHAPE except the named gaps', () => {
    const errors = checkShape(vm, BAG_SHAPE);
    const allowed = /(weight|soak|desc|isNew|seats|withParty|coins|rates)\b|purse\.coins|purse\.rates|got null/;
    assert.ok(errors.every(e => allowed.test(e)), errors.join('\n'));
  });

  it('returns null with no inventory answer, and reports rpg off', () => {
    assert.equal(selectBag({}), null);
    assert.equal(selectBag({ items: null }), null);
    assert.equal(selectBag({ ...BASE, rpg: false }).rpg, false);
    assert.deepEqual(selectBag({ items: [] }).items, []);
  });
});

// "weight: 6" at the end of an item's line in the Bag text: read and written back whole, written out only for an item with a weight of its own, what a
// Save sends for one typed, changed or taken off, and the lines that may not have one or do not agree, each said in plain words.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readBagLine, itemText } from '../../../modules/inventory/bag-text-line.js';
import { bagText } from '../../../modules/inventory/bag-text-serialize.js';
import { planBagText } from '../../../modules/inventory/bag-text-plan.js';
import { textLoads } from '../../../modules/inventory/bag-tree-loads.js';
import { mockModel, ctxOf } from './bag-text.helpers.js';

function open(change = () => {}) {
  const model = mockModel();
  const by = name => model.items.find(item => item.name === name);
  Object.assign(by('Oatcake rations'), { weight: 6, ownWeight: 6, baseWeight: 1 });
  change(model, by);
  const start = bagText(model, { reader: 'Rav' });
  const plan = (from, to) => {
    assert.ok(start.text.includes(from), from);
    return planBagText(model, start, start.text.replace(from, to), ctxOf(model));
  };
  return { model, start, plan, load: done => textLoads(done.parsed, model, 'Rav')[0].load };
}
const messages = plan => plan.errors.map(error => error.message);

test('a line reads back as it was written: with and without a note, a weight and a rarity', () => {
  for (const note of ['', 'tin', 'weight: 3', 'weight: heavy']) for (const weight of [null, 0, 6, 99]) for (const rarity of [null, 'rare']) {
    const row = { name: 'Bathtub', qty: 2, note, rarity, weight };
    assert.deepEqual(readBagLine(itemText(row), { roomy: true }), { kind: 'item', ...row }, itemText(row));
  }
  assert.equal(itemText({ name: 'Rope', qty: 2, note: '', weight: 6 }), 'Rope | 2 | | weight: 6');
  assert.deepEqual([readBagLine('Rope | weight: 3').qty, readBagLine('Rope | weight: 3').weight], [1, 3]);
  assert.deepEqual([readBagLine('Rope | 2 | Weight:4').note, readBagLine('Rope | 2 | Weight:4').weight], ['', 4]);
  for (const early of ['Rope | 2 | weight: 6 |', 'Rope | 2 | weight: 6 | old', 'Rope | weight: 6 | 2']) assert.equal(readBagLine(early).message, 'the weight goes at the end of the line, like Rope | 1 | old | weight: 6.');
  for (const bad of ['100', '6.5', '-1', '6 kg', '']) assert.equal(readBagLine(`Rope | 2 | old | weight: ${bad}`).message, 'the weight is a whole number from 0 to 99, like Rope | 1 | | weight: 6.');
});

test('only an item with a weight of its own says it; an untouched Save changes nothing', () => {
  const { start, plan } = open();
  assert.deepEqual(start.text.split('\n').filter(line => line.includes('weight:')), ['Oatcake rations | 4 | | weight: 6']);
  assert.equal(plan('Oatcake', 'Oatcake').payload, null);
});

test('typed, changed, taken off and on a new line: what the Save sends, and the preview\'s load follows', () => {
  const { plan, load } = open();
  const was = load(plan('Oatcake', 'Oatcake'));
  const edits = (from, to) => { const done = plan(from, to); assert.deepEqual(messages(done), []); return [done.payload.table.edit, load(done) - was]; };
  assert.deepEqual(edits('Crock of salt and spices | 1 |', 'Crock of salt and spices | 1 | | weight: 4'), [[{ stack: 'salt', weight: 4 }], 3]);
  assert.deepEqual(edits('4 | | weight: 6', '4 | | weight: 0'), [[{ stack: 'oat', weight: 0 }], -24]);
  assert.deepEqual(edits('4 | | weight: 6', '4 |'), [[{ stack: 'oat', weight: null }], -20]);
  const made = plan('Crock of salt', 'Bathtub | 1 | tin | weight: 30\nCrock of salt');
  assert.deepEqual([made.payload.table.add[0].weight, load(made) - was], [30, 30]);
});

test('lines of one thing agree on its weight; a further line with none has the weight it has', () => {
  const twins = open((model, by) => { Object.assign(by('Spare bowstrings'), { def: 'story/salt', defId: 'story/salt', name: 'Crock of salt and spices' }); });
  assert.deepEqual(messages(twins.plan('spices | 1 |', 'spices | 1 | | weight: 4')), ['Line 2: Crock of salt and spices is also on line 27; one item has one weight, so give both lines the same weight.']);
  const { plan, load } = open();
  assert.match(messages(plan('Winter cloak | 1', 'Oatcake rations | 2 | | weight: 5\nWinter cloak | 1'))[0], /one item has one weight/);
  const more = plan('Fresh boar meat | 1', 'Oatcake rations | 2 |\nFresh boar meat | 1');
  assert.deepEqual([messages(more), more.payload.table.add[0].weight, load(more)], [[], undefined, load(plan('Oatcake', 'Oatcake')) + 12]);
  const fresh = (one, two) => messages(plan('Winter cloak | 1', `Bell | 1 |${one}\n\n[Inventory > Ys]\nBell | 1 |${two}\n\n[Place > Bluewatch cottage]\nWinter cloak | 1`));
  assert.match(fresh(' | weight: 2', ' | weight: 3')[0], /^Line \d+: Bell is also on line \d+; one item has one weight/);
  assert.deepEqual(fresh(' | weight: 2', ''), []);
});

test('a note the Bag wrote that reads as a weight stays; one typed so is an error', () => {
  const { plan, start } = open((model, by) => { by('Fresh boar meat').desc = 'weight: 3'; });
  assert.ok(start.text.includes('Fresh boar meat | 1 | weight: 3 |'));
  assert.equal(plan('Oatcake', 'Oatcake').payload, null);
  assert.deepEqual(messages(plan('spices | 1 |', 'spices | 1 | weight: 6 |')), ['Line 2: the weight goes at the end of the line, like Crock of salt and spices | 1 | old | weight: 6.']);
});

test('coins, mounts, carts and keepsakes take none', () => {
  const { plan } = open((model, by) => { by('Fresh boar meat').kind = 'money'; });
  const said = (from, to) => messages(plan(from, to)).map(text => text.replace(/^Line \d+: /, ''));
  assert.deepEqual(said('wrapped in dock leaves', 'wrapped in dock leaves | weight: 2'), ['coins weigh nothing.']);
  assert.deepEqual(said('Crock of salt', 'Reed handcart | 1 | | weight: 9\nCrock of salt'), ['Reed handcart is a mount or cart, which has no weight to set: take its weight off.']);
  for (const name of ['Packhorse', 'Wheelbarrow']) assert.match(said('Crock of salt', `${name} | 1 | | weight: 9\nCrock of salt`)[0], /is a mount or cart/);
  assert.match(said('her own', 'her own | weight: 2')[0], /keeps this as it is/);
  assert.match(said('Herb satchel', 'Tin whistle | 1 | | weight: 2\nHerb satchel')[0], /is a keepsake there/);
});

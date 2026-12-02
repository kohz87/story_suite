// The Bag text's reader and writer (H20): headers and item lines, the four roots, the lines it cannot read (with their line numbers), and the
// text the Bag writes read back to the same Bag.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readBagLine, headerText, itemText } from '../../../modules/inventory/bag-text-line.js';
import { parseBagText } from '../../../modules/inventory/bag-text-parse.js';
import { bagText } from '../../../modules/inventory/bag-text-serialize.js';
import { mockModel, ctxOf, MOCK_TEXT } from './bag-text.helpers.js';

const ctx = ctxOf(mockModel());

test('a line is a header, an item, a blank, or a line it cannot read', () => {
  assert.deepEqual(readBagLine('  [Carried >Gear>  Ammunition ]'), { kind: 'header', levels: ['Carried', 'Gear', 'Ammunition'] });
  assert.deepEqual(readBagLine('Rope|2|  coiled '), { kind: 'item', name: 'Rope', qty: 2, note: 'coiled' });
  assert.deepEqual(readBagLine('Rope |'), { kind: 'item', name: 'Rope', qty: 1, note: '' });
  assert.deepEqual(readBagLine('Rope | | a | b'), { kind: 'item', name: 'Rope', qty: 1, note: 'a | b' });
  assert.deepEqual(readBagLine('   '), { kind: 'blank' });
  assert.match(readBagLine('Fresh boar meat, wrapped').message, /bar after its name, like Fresh boar meat \| 1 \| wrapped/);
  assert.match(readBagLine('Rope | two').message, /whole number/);
  assert.match(readBagLine('Rope | 0').message, /whole number/);
  assert.match(readBagLine('[Carried > Gear').message, /ends with "\]"/);
  assert.equal(headerText(['Carried', 'Gear']), '[Carried > Gear]');
  assert.equal(itemText({ name: 'Rope', qty: 2, note: '' }), 'Rope | 2 |');
});

test('the roots: Carried, In a bag you carry, Equipment of you or a traveller, Left at a place', () => {
  const read = parseBagText(MOCK_TEXT, ctx);
  assert.deepEqual(read.errors, []);
  assert.deepEqual(read.groups.map(group => [group.root.kind, group.path]), [
    ['worn', []], ['keep', []], ['carried', ['Gear']], ['carried', ['Supplies']], ['in', ['Goods']], ['left', ['Goods']],
  ]);
  assert.deepEqual(read.groups[1].root.person, { id: 'npc_ys', name: 'Ys' });
  assert.equal(read.groups[4].root.bag, 'Leather pack');
  assert.equal(read.groups[5].root.place, 'North-Mire inn');
  assert.equal(read.items.length, 8);
  assert.deepEqual(read.items.map(item => item.line), [2, 5, 8, 9, 12, 13, 16, 19]);
  assert.equal(parseBagText('[Equipment > You]\nBow | 1', ctx).errors.length, 0, 'You is the reader too');
});

test('more than three levels fold into the third', () => {
  const read = parseBagText('[Carried > Gear > Weapons > Bows > Long]\nBow | 1', ctx);
  assert.deepEqual(read.groups[0].path, ['Gear', 'Weapons', 'Bows / Long']);
});

test('a line it cannot read is an error on that line, and is left out', () => {
  const text = ['Rope | 1', '[Equipment > Mira]', 'Bow | 1', '[In Saddlebag]', 'Comb | 1', '[Stuff]', '[Carried]', 'Oats, a sack', 'Oats | 2'].join('\n');
  const read = parseBagText(text, ctx);
  assert.deepEqual(read.errors.map(error => error.message), [
    'Line 1: put a group header above this item, like [Carried > Gear].',
    'Line 2: No one called Mira travels with you.',
    'Line 4: Nothing you carry is called Saddlebag.',
    'Line 6: A group starts with Carried, In <bag>, Equipment > <person> or Left at > <place>.',
    'Line 8: an item needs a bar after its name, like Oats | 1 | a sack.',
  ]);
  assert.deepEqual(read.items.map(item => item.name), ['Oats']);
});

test('a bag is any item you carry, worn ones included; two of the same name make the header unclear', () => {
  const ok = parseBagText('[Carried]\nSaddlebag | 1\n[In Saddlebag]\nComb | 1', ctx);
  assert.deepEqual(ok.errors, []);
  const two = parseBagText('[Carried]\nPouch | 1\n[Carried > Gear]\nPouch | 1\n[In Pouch]\nComb | 1', ctx);
  assert.match(two.errors[0].message, /^Line 5: More than one thing you carry is called Pouch/);
});

test('the Bag written as text, in the mock\'s order, reads back to every item where it is', () => {
  const model = mockModel();
  const { text, refs } = bagText(model, { reader: 'Rav' });
  assert.equal(text, MOCK_TEXT);
  const read = parseBagText(text, ctx);
  const at = line => refs[line - 1];
  assert.deepEqual(read.items.map(item => at(item.line)), [
    { stack: 'bow' }, { keep: { person: 'npc_ys', name: 'Herb satchel' } }, { stack: 'arrows' }, { stack: 'pack' },
    { stack: 'salt' }, { stack: 'meat' }, { stack: 'shears' }, { stack: 'strings' },
  ]);
  for (const item of read.items) {
    const stack = at(item.line).stack;
    const from = model.items.find(row => row.stack === stack);
    if (from) assert.deepEqual([item.name, item.qty, item.note], [from.name, from.qty, from.desc]);
  }
  assert.equal(bagText({ items: [], containers: [], people: [] }).text, '');
});

test('a bar in a name and ">" in a group are written so the text still reads', () => {
  const model = mockModel();
  model.items[1] = { ...model.items[1], name: 'Salt | pepper', path: ['Spices > herbs'] };
  const { text } = bagText(model, { reader: 'Rav' });
  assert.match(text, /\[Carried > Spices › herbs\]\nSalt \/ pepper \| 1 \|/);
  assert.deepEqual(parseBagText(text, ctx).errors, []);
});

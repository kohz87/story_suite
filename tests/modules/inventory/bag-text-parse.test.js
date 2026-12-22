// The Bag text's reader and writer (H20; H22 Bag v4): headers with a number, item lines, the three roots (and the old ones refused with what
// to write now), carriers and categories, limits and caps, the lines it cannot read (with their line numbers), and the text the Bag writes
// read back to the same Bag.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readBagLine, headerText, itemText } from '../../../modules/inventory/bag-text-line.js';
import { parseBagText } from '../../../modules/inventory/bag-text-parse.js';
import { bagText } from '../../../modules/inventory/bag-text-serialize.js';
import { mockModel, ctxOf, MOCK_TEXT } from './bag-text.helpers.js';

const ctx = ctxOf(mockModel());
const messages = text => parseBagText(text, ctx).errors.map(error => error.message);

test('a line is a header (with a number after a bar), an item, a blank, or a line it cannot read', () => {
  assert.deepEqual(readBagLine('  [Inventory >Rav>  Ammunition ]'), { kind: 'header', levels: ['Inventory', 'Rav', 'Ammunition'], number: null });
  assert.deepEqual(readBagLine('[Inventory > Rav > Leather pack|10]'), { kind: 'header', levels: ['Inventory', 'Rav', 'Leather pack'], number: 10 });
  assert.deepEqual(readBagLine('[Inventory > Ys | 0]').number, 0);
  assert.match(readBagLine('[Inventory > You > Pack | ten]').message, /the number after the bar is a whole number from 0 to 1000, like \[Inventory > You > Pack \| 10\]/);
  assert.match(readBagLine('[Inventory > You > Pack | 1001]').message, /whole number from 0 to 1000/);
  assert.deepEqual(readBagLine('Rope|2|  coiled '), { kind: 'item', name: 'Rope', qty: 2, note: 'coiled', rarity: null, weight: null });
  assert.deepEqual(readBagLine('Rope |'), { kind: 'item', name: 'Rope', qty: 1, note: '', rarity: null, weight: null });
  assert.deepEqual(readBagLine('   '), { kind: 'blank' });
  assert.match(readBagLine('Fresh boar meat, wrapped').message, /bar after its name, like Fresh boar meat \| 1 \| wrapped/);
  assert.match(readBagLine('Rope | 0').message, /whole number/);
  assert.equal(headerText(['Inventory', 'Rav', 'Gear']), '[Inventory > Rav > Gear]');
  assert.equal(headerText(['Inventory', 'Rav', 'Leather pack'], 10), '[Inventory > Rav > Leather pack | 10]');
  assert.equal(itemText({ name: 'Rope', qty: 2, note: '' }), 'Rope | 2 |');
});

test('the roots: Inventory of you or a traveller (its Equipment under it), Assets at a place; the old Carried, Equipment and Belongings still read', () => {
  const read = parseBagText(MOCK_TEXT, ctx);
  assert.deepEqual(read.errors, []);
  assert.deepEqual(read.groups.map(group => [group.root.kind, group.chain.length, group.path]), [
    ['carried', 0, []], ['worn', 0, []], ['carried', 1, []], ['carried', 1, ['Food']], ['keep', 0, []], ['keep', 0, []], ['keep', 1, []], ['asset', 0, []], ['asset', 1, []],
  ]);
  assert.deepEqual(read.groups.map(group => [group.root.inventory ?? false, group.root.sub ?? false]).slice(3, 6), [[false, false], [true, false], [false, true]], 'a companion\'s Inventory, then their Equipment');
  assert.deepEqual(read.groups[5].root.person, { id: 'npc_ys', name: 'Ys' });
  assert.equal(read.groups[7].root.place, 'Bluewatch cottage');
  assert.equal(read.items.length, 14);
  assert.equal(parseBagText('[Belongings > Ys]\nRope | 1', ctx).groups[0].root.kind, 'keep', 'Belongings is Equipment');
  assert.equal(parseBagText('[Equipment > You]\nBow | 1', ctx).errors.length, 0, 'You is the reader too');
  assert.equal(parseBagText('[Inventory > You > Equipment]\nBow | 1', ctx).groups[0].root.kind, 'worn');
  assert.equal(parseBagText('[Inventory > Rav]\nBow | 1', ctx).groups[0].root.kind, 'carried', 'the reader\'s own name');
  assert.deepEqual(parseBagText('[Carried]\nBow | 1\n\n[Equipment > Rav]\nRope | 1', ctx).groups.map(group => group.root.kind), ['carried', 'worn'], 'the old roots');
  assert.equal(parseBagText('[Carried]\nBow | 1', ctx).groups[0].key, parseBagText('[Inventory > Rav]\nBow | 1', ctx).groups[0].key, 'the old Carried is the same group');
});

test('the old roots are refused with what to write now; a root it does not know shows a mount\'s example', () => {
  assert.deepEqual(messages('[In Leather pack > Food]\nComb | 1'), ['Line 1: "In Leather pack" is gone: a bag is a group under whoever carries it now, like [Inventory > You > Leather pack | 10] and [Inventory > You > Leather pack > Food].']);
  assert.deepEqual(messages('[Left at > Stray Oar]\nComb | 1'), ['Line 1: "Left at" is Place now: write [Place > Stray Oar].']);
  assert.deepEqual(messages('[Mounts > Grey mule | 50]\nNet | 1'), ['Line 1: roots: Inventory > person (> Equipment: what they wear or wield), Place > place. A mount goes under whoever has it, like [Inventory > Ys > Grey mule | 50].']);
  assert.deepEqual(messages('[Stuff]'), ['Line 1: roots: Inventory > person (> Equipment: what they wear or wield), Place > place.']);
});

test('a sub-group with a number is a carrier; a known name is one without; anything else is a category', () => {
  const read = parseBagText(MOCK_TEXT, ctx);
  const carriers = [...read.carriers.values()].map(row => [row.name, row.owner, row.carry, row.explicit, row.kind, row.parent === null]);
  assert.deepEqual(carriers, [['Leather pack', 'party', 10, true, 'bag', true], ['Brown mare', 'npc_ys', 120, true, 'mount', true], ['Grey mule', 'asset:north-mire stable', 50, true, 'mount', true]]);
  assert.equal(read.groups[3].carrier, read.groups[2].carrier, 'a later header names the same pack without its number');
  const known = parseBagText('[Inventory > Rav > Belt pouch]\nFlint | 1\n\n[Inventory > Ys > Old pony > Feed]\nOats | 2\n\n[Inventory > Rav > Food]\nBread | 1', ctx);
  assert.deepEqual([...known.carriers.values()].map(row => [row.name, row.carry, row.explicit, row.kind]), [['Belt pouch', 2, false, 'bag'], ['Old pony', 30, false, 'mount']]);
  assert.deepEqual(known.groups[1].path, ['Feed']);
  assert.deepEqual([known.groups[2].chain, known.groups[2].path], [[], ['Food']]);
  const named = parseBagText('[Inventory > Ys > Old Bess | 40]\n[Inventory > Rav > Strongbox | 0]\n[Inventory > Rav > Strongbox > Quiver | 2]', ctx);
  assert.deepEqual([...named.carriers.values()].map(row => [row.name, row.kind, row.carry]), [['Old Bess', 'bag', 40], ['Strongbox', 'bag', 0], ['Quiver', 'bag', 2]]);
});

test('a number on a person\'s Inventory is their base limit and on a place its cap; it may not go on Carried, Equipment under an Inventory or a category', () => {
  const read = parseBagText('[Inventory > Rav | 45]\n[Inventory > Ys | 30]\n[Place > Warehouse | 500]\nCrates | 4', ctx);
  assert.deepEqual([...read.limits].map(([owner, row]) => [owner, row.value]), [['party', 45], ['npc_ys', 30]]);
  assert.deepEqual([...parseBagText('[Equipment > Rav | 45]\n[Belongings > Ys | 30]', ctx).limits].map(([owner, row]) => [owner, row.value]), [['party', 45], ['npc_ys', 30]], 'the old Equipment header is the limit too');
  assert.deepEqual(messages('[Inventory > Ys > Equipment | 10]'), ['Line 1: Equipment is what Ys wears or wields; it has no number.']);
  assert.deepEqual(messages('[Inventory > You > Equipment | 10]'), ['Line 1: Equipment is what you wear or wield; it has no number.']);
  assert.deepEqual([...read.caps].map(([key, row]) => [key, row.place, row.value]), [['warehouse', 'Warehouse', 500]]);
  assert.deepEqual(messages('[Carried | 30]'), ['Line 1: Carried takes no number: a person\'s limit goes on their Inventory, like [Inventory > Rav | 30].']);
  assert.deepEqual(messages('[Inventory > You > Food > Tin | 2]'), ['Line 1: a number goes on a bag or mount, right under its owner or in another bag: not under a group like Food.']);
  assert.deepEqual(messages('[Inventory > Ys | 0]'), ['Line 1: a person\'s limit is a whole number from 1, like 30.']);
  assert.deepEqual(messages('[Inventory > You > Leather pack | 10]\n[Inventory > You > Leather pack | 12]'), ['Line 2: Leather pack already has 10 on line 1: give it one number.']);
  assert.deepEqual(messages('[Inventory > You > Pack | 10]\n[Inventory > You > Pack > Pouch | 2]\n[Inventory > You > Pack > Pouch > Tin box | 1]'), ['Line 3: bags sit at most 2 deep, like [Inventory > Rav > Leather pack > Pouch | 2].']);
});

test('more than three category levels fold into the third', () => {
  const read = parseBagText('[Inventory > You > Gear > Weapons > Bows > Long]\nBow | 1', ctx);
  assert.deepEqual(read.groups[0].path, ['Gear', 'Weapons', 'Bows / Long']);
});

test('a line it cannot read is an error on that line, and is left out', () => {
  const text = ['Rope | 1', '[Inventory > Mira]', 'Bow | 1', '[Inventory > You]', 'Oats, a sack', 'Oats | 2'].join('\n');
  assert.deepEqual(messages(text), [
    'Line 1: put a group header above this item, like [Inventory > You].',
    'Line 2: no one called Mira travels with you.',
    'Line 5: an item needs a bar after its name, like Oats | 1 | a sack.',
  ]);
  assert.deepEqual(parseBagText(text, ctx).items.map(item => item.name), ['Oats']);
});

test('the Bag written as text is the mock\'s, and reads back to every item and carrier where it is', () => {
  const model = mockModel();
  const { text, refs } = bagText(model, { reader: 'Rav' });
  assert.equal(text, MOCK_TEXT);
  const read = parseBagText(text, ctx);
  const at = line => refs[line - 1];
  assert.deepEqual(read.items.map(item => at(item.line).stack ?? at(item.line).keep.name), ['salt', 'meat', 'wool', 'bow', 'knife', 'shears', 'cowls', 'oat', 'Herb satchel', 'bags', 'arrows', 'strings', 'cloak', 'net']);
  assert.deepEqual([...read.carriers.values()].map(row => at(row.line).carrier), ['pack', 'mare', 'mule']);
  for (const item of read.items) {
    const from = model.items.find(row => row.stack === at(item.line).stack);
    if (from) assert.deepEqual([item.name, item.qty, item.note], [from.name, from.qty, from.desc]);
  }
  assert.equal(bagText({ items: [], people: [] }, { reader: 'Rav' }).text, '[Inventory > Rav]\n\n[Inventory > Rav > Equipment]');
});

test('a limit the chat holds is written; a place with a cap is written even when only a carrier is there; a bar and ">" still read', () => {
  const model = mockModel();
  Object.assign(model, { limits: { party: 45, npc_ys: 40 }, caps: { 'North-Mire stable': 200 } });
  model.items[0] = { ...model.items[0], name: 'Salt | pepper', ownPath: ['Spices > herbs'] };
  const { text } = bagText(model, { reader: 'Rav' });
  assert.match(text, /\[Inventory > Rav \| 45\]/);
  assert.match(text, /\[Inventory > Ys \| 40\]/);
  assert.match(text, /\[Place > North-Mire stable \| 200\]\n\n\[Place > North-Mire stable > Grey mule \| 50\]/);
  assert.match(text, /\[Inventory > Rav > Spices › herbs\]\nSalt \/ pepper \| 1 \|/);
  assert.deepEqual(parseBagText(text, ctx).errors, []);
});

// The edited Bag text as one Bag Edit (H20; H22 Bag v4): each change of the text and the payload part it makes: names, counts, notes and
// groups; moves between your Inventory, a carrier, your Equipment, a companion's, and Assets; carriers made, moved with their load, renamed, given a
// number and deleted; limits and caps; keepsakes; and the checks that stop a Save.
import test from 'node:test';
import assert from 'node:assert/strict';
import { bagText } from '../../../modules/inventory/bag-text-serialize.js';
import { planBagText } from '../../../modules/inventory/bag-text-plan.js';
import { parseBagText } from '../../../modules/inventory/bag-text-parse.js';
import { mockModel, ctxOf } from './bag-text.helpers.js';

function plan(change, model = mockModel()) {
  const start = bagText(model, { reader: 'Rav' });
  return planBagText(model, start, change(start.text), ctxOf(model));
}
const without = (text, line) => text.replace(`${line}\n`, '');

test('the text as it opened changes nothing', () => {
  const same = plan(text => text);
  assert.deepEqual([same.payload, same.errors, same.fresh.size], [null, [], 0]);
  assert.equal(plan(text => text.replace('Fresh boar meat | 1 |', '  Fresh boar meat|1|')).payload, null, 'spaces do not matter');
  assert.equal(plan(text => text.replace('[Inventory > Rav > Leather pack > Food]', '[Inventory>Rav>Leather pack>Food]')).payload, null);
});

test('a name, a count and a note edited in place are a rename, a count and a description; a new header is a group', () => {
  const { payload } = plan(text => text.replace('Crock of salt and spices | 1 |', 'Salt crock | 2 | half full'));
  assert.deepEqual(payload, { table: { add: [], edit: [{ stack: 'salt', name: 'Salt crock', qty: 2, desc: 'half full' }], delete: [] } });
  const grouped = plan(text => text.replace('[Inventory > Rav > Leather pack > Food]', '[Inventory > Rav > Leather pack > Food > Dry]'));
  assert.deepEqual([grouped.payload, grouped.fresh.size], [{ table: { add: [], edit: [{ stack: 'oat', path: ['Food', 'Dry'] }], delete: [] } }, 1]);
});

test('a line moved into a carrier, to a companion\'s mount, to your Equipment and to an asset: a pack, a load, a wear, a store', () => {
  const into = plan(text => without(text, 'Crock of salt and spices | 1 |').replace('Brass shears and sewing roll | 1 |', 'Brass shears and sewing roll | 1 |\nCrock of salt and spices | 1 |'));
  assert.deepEqual(into.payload.moves, [{ stack: 'salt', to: 'carried', container: 'pack' }]);
  const loaded = plan(text => without(text, 'Crock of salt and spices | 1 |').replace('Saddlebags | 1 |', 'Saddlebags | 1 |\nCrock of salt and spices | 1 |'));
  assert.deepEqual(loaded.payload.moves, [{ stack: 'salt', to: 'carried', container: 'mare' }]);
  const off = plan(text => without(text, 'Saddlebags | 1 |').replace('Fresh boar meat | 1 | wrapped in dock leaves', 'Fresh boar meat | 1 | wrapped in dock leaves\nSaddlebags | 1 |'));
  assert.deepEqual(off.payload.moves, [{ stack: 'bags', to: 'carried', container: '' }], 'off the mare: yours, carried loose');
  const stored = plan(text => without(text, 'Crock of salt and spices | 1 |').replace('Winter cloak | 1 | on the peg', 'Winter cloak | 1 | on the peg\nCrock of salt and spices | 1 |'));
  assert.deepEqual(stored.payload.moves, [{ stack: 'salt', to: 'left', place: 'Bluewatch cottage' }]);
  const onMule = plan(text => `${without(text, 'Crock of salt and spices | 1 |')}\nCrock of salt and spices | 1 |`);
  assert.deepEqual(onMule.payload.moves, [{ stack: 'salt', to: 'left', place: 'North-Mire stable', container: 'mule' }]);
  const taken = plan(text => without(text, 'Spare bowstrings | 3 |').replace('Fresh boar meat | 1 | wrapped in dock leaves', 'Fresh boar meat | 1 | wrapped in dock leaves\nSpare bowstrings | 3 |'));
  assert.deepEqual(taken.payload.moves, [{ stack: 'strings', to: 'carried', container: '' }]);
  const given = plan(text => without(text, 'Crock of salt and spices | 1 |').replace('Herb satchel | 1 | her own', 'Herb satchel | 1 | her own\nCrock of salt and spices | 1 |'));
  assert.deepEqual(given.payload.moves, [{ stack: 'salt', to: 'give', person: 'npc_ys' }]);
});

test('a new carrier header makes the carrier, and what is written under it goes in it', () => {
  const { payload, errors } = plan(text => `${without(text, 'Crock of salt and spices | 1 |')}\n\n[Inventory > Rav > Belt pouch]\nCrock of salt and spices | 1 |\nFlint | 1`);
  assert.deepEqual(errors, []);
  assert.deepEqual(payload.containers, { add: [{ ref: 'c1', name: 'Belt pouch', carry: 2, mount: false }] });
  assert.deepEqual(payload.table.add, [{ ref: 'r1', name: 'Flint', qty: 1, desc: '', path: [] }]);
  assert.deepEqual(payload.moves, [{ stack: 'salt', to: 'carried', container: 'new:c1' }, { stack: 'new:r1', to: 'carried', container: 'new:c1' }]);
  const mount = plan(text => `${text}\n\n[Inventory > Ys > Old Bess | 40]\nTent | 1`);
  assert.deepEqual(mount.payload.containers, { add: [{ ref: 'c1', name: 'Old Bess', carry: 40, mount: false }] }, 'no mount word: a bag');
  assert.equal(plan(text => `${text}\n\n[Inventory > Ys > Old mule | 40]\nTent | 1`).payload.containers.add[0].mount, true);
  assert.deepEqual(mount.payload.moves, [{ stack: 'new:c1', to: 'carried', container: '', owner: 'npc_ys' }, { stack: 'new:r1', to: 'carried', container: 'new:c1' }]);
});

test('a carrier\'s header moved moves it with its load; renamed it is renamed; a new number is its number', () => {
  const stabled = plan(text => text.replace('[Inventory > Ys > Brown mare | 120]', '[Place > North-Mire stable > Brown mare | 120]'));
  assert.deepEqual(stabled.payload, { moves: [{ stack: 'mare', to: 'left', place: 'North-Mire stable' }] }, 'its saddlebags and arrows go with it');
  const yours = plan(text => text.replace('[Place > North-Mire stable > Grey mule | 50]', '[Inventory > Rav > Grey mule | 50]'));
  assert.deepEqual(yours.payload, { moves: [{ stack: 'mule', to: 'carried', container: '' }] });
  const lent = plan(text => text.replace('[Inventory > Rav > Leather pack | 10]', '[Inventory > Ys > Leather pack | 10]').replace('[Inventory > Rav > Leather pack > Food]', '[Inventory > Ys > Leather pack > Food]'));
  assert.deepEqual(lent.payload, { moves: [{ stack: 'pack', to: 'carried', container: '', owner: 'npc_ys' }] });
  const renamed = plan(text => text.replace('[Inventory > Rav > Leather pack | 10]', '[Inventory > Rav > Rucksack | 10]').replace('[Inventory > Rav > Leather pack > Food]', '[Inventory > Rav > Rucksack > Food]'));
  assert.deepEqual(renamed.payload, { table: { add: [], edit: [{ stack: 'pack', name: 'Rucksack' }], delete: [] } });
  const bigger = plan(text => text.replace('[Inventory > Rav > Leather pack | 10]', '[Inventory > Rav > Leather pack | 12]'));
  assert.deepEqual(bigger.payload, { carriers: { set: [{ stack: 'pack', carry: 12 }] } });
  assert.equal(plan(text => text.replace('[Inventory > Rav > Leather pack | 10]', '[Inventory > Rav > Leather pack]')).payload, null, 'no number: it keeps its own');
});

test('a carrier\'s header deleted with what it holds deletes it all; deleted while its lines stay, it says to move them first', () => {
  const all = plan(text => text.replace(/\[Inventory > Rav > Leather pack \| 10\][^[]*\[Inventory > Rav > Leather pack > Food\]\nOatcake rations \| 4 \|\n\n/, ''));
  assert.deepEqual(all.payload, { table: { add: [], edit: [], delete: ['shears', 'cowls', 'oat', 'pack'] } });
  const header = plan(text => without(without(text, '[Inventory > Rav > Leather pack | 10]'), '[Inventory > Rav > Leather pack > Food]'));
  assert.deepEqual(header.errors.map(error => error.message), ['Line 10: Leather pack\'s header is gone but Brass shears and sewing roll was in it: move what is in it first.']);
  assert.equal(header.payload, null);
  const emptied = plan(text => without(without(without(text, '[Inventory > Rav > Leather pack | 10]'), '[Inventory > Rav > Leather pack > Food]'), 'Brass shears and sewing roll | 1 |').replace('Children\'s wool cowls | 2 | for the Mire orphans\n', '').replace('Oatcake rations | 4 |', '') + '\n\n[Inventory > Rav > Food]\nBrass shears and sewing roll | 1 |\nChildren\'s wool cowls | 2 | for the Mire orphans\nOatcake rations | 4 |');
  assert.deepEqual(emptied.errors, []);
  assert.deepEqual(emptied.payload.table.delete, ['pack'], 'moved out to another group, the pack can go');
});

test('a number on a person sets their base, on a place its cap; written without it goes back to the default', () => {
  assert.deepEqual(plan(text => text.replace('[Inventory > Ys | 30]', '[Inventory > Ys | 40]')).payload, { limits: [{ owner: 'npc_ys', value: 40 }] });
  assert.deepEqual(plan(text => text.replace('[Inventory > Rav]', '[Inventory > Rav | 45]')).payload, { limits: [{ owner: 'party', value: 45 }] });
  assert.deepEqual(plan(text => text.replace('[Place > Bluewatch cottage]', '[Place > Bluewatch cottage | 500]')).payload, { caps: [{ place: 'Bluewatch cottage', value: 500 }] });
  const model = mockModel();
  Object.assign(model, { limits: { npc_ys: 40, party: 45 }, caps: { 'Bluewatch cottage': 500 } });
  const back = plan(text => text.replace('[Inventory > Ys | 40]', '[Inventory > Ys]').replace('[Inventory > Rav | 45]', '[Inventory > Rav]').replace('[Place > Bluewatch cottage | 500]', '[Place > Bluewatch cottage]'), model);
  assert.deepEqual(back.payload, { limits: [{ owner: 'party', value: null }, { owner: 'npc_ys', value: null }], caps: [{ place: 'Bluewatch cottage', value: null }] });
  assert.equal(plan(text => text.replace('[Inventory > Ys | 30]', '[Inventory > Ys]')).payload, null, 'the default as it was');
});

test('a keepsake moved out of Equipment is taken back (onto the mare too), deleted it is let go, and it keeps as it is while they hold it', () => {
  const back = plan(text => without(text, 'Herb satchel | 1 | her own').replace('Fresh boar meat | 1 | wrapped in dock leaves', 'Fresh boar meat | 1 | wrapped in dock leaves\nHerb satchel | 1 | her own'));
  assert.deepEqual(back.payload, { takeBack: [{ ref: 't1', person: 'npc_ys', name: 'Herb satchel' }] });
  const loaded = plan(text => without(text, 'Herb satchel | 1 | her own').replace('Saddlebags | 1 |', 'Saddlebags | 1 |\nHerb satchel | 1 | her own'));
  assert.deepEqual([loaded.payload.takeBack, loaded.payload.moves], [[{ ref: 't1', person: 'npc_ys', name: 'Herb satchel', alone: true, owner: 'npc_ys' }], [{ stack: 'new:t1', to: 'carried', container: 'mare' }]]);
  assert.deepEqual(plan(text => without(text, 'Herb satchel | 1 | her own')).payload, { takeBack: [{ ref: 't1', person: 'npc_ys', name: 'Herb satchel', remove: true }] });
  assert.match(plan(text => text.replace('Herb satchel | 1 |', 'Herb bag | 1 |')).errors[0].message, /^Line 20: Ys keeps this as it is/);
  const rare = plan(text => text.replace('Herb satchel | 1 |', 'Herb satchel (rare) | 1 |'));
  assert.deepEqual([rare.payload, rare.errors.map(error => error.line)], [null, [20]], 'a rarity on a keepsake she keeps is a line error, not dropped');
  assert.match(rare.errors[0].message, /^Line 20: Ys keeps this as it is/);
  assert.deepEqual(plan(text => text.replace('Herb satchel | 1 |', 'Herb satchel (common) | 1 |')).errors, [], '(common) is what it is');
});

test('lines of one item must agree; a new line may not take a name already written; a keepsake is one item, a load is not', () => {
  const other = plan(text => `${text}\nCrock of salt and spices | 4`);
  assert.deepEqual([other.errors, other.payload.table.add[0].more], [[], true], 'in another group it is more of it (bag-again.test.js)');
  const twice = plan(text => text.replace(/^(Crock of salt and spices \|.*)$/m, '$1\nCrock of salt and spices | 4'));
  assert.match(twice.errors[0].message, /Crock of salt and spices is already on line 2; one line per item/);
  const many = plan(text => text.replace('Herb satchel | 1 | her own', 'Herb satchel | 1 | her own\nRope | 3'));
  assert.match(many.errors[0].message, /^Line 21: a keepsake is one item/);
  assert.deepEqual(plan(text => text.replace('Saddlebags | 1 |', 'Saddlebags | 1 |\nRope | 3')).errors, [], 'three ropes on her mare');
  const { payload, errors } = plan(text => text.replace('Fresh boar meat | 1 | wrapped in dock leaves', 'Fresh boar meat, wrapped'));
  assert.deepEqual([payload, errors.map(error => error.line)], [null, [3]]);
});

test('a keepsake with a note longer than the Bag lets you write is read whole: kept, let go or moved as the Bag wrote it', () => {
  const long = 'Pair of cured black hornbeam batons banded along the spine with tempered spring-steel straps and swivel side-grips for close work, uncommon';
  const model = mockModel();
  model.people[0].keepsakes.push({ name: 'Hornbeam tonfa', description: long }, { name: 'Banded hornbeam tonfa', description: long });
  const start = bagText(model, { reader: 'Rav' });
  const run = change => planBagText(model, start, change(start.text), ctxOf(model));
  assert.deepEqual([run(text => text).payload, run(text => text).errors], [null, []], 'the text as it opened saves as it is');
  assert.deepEqual(run(text => without(text, `Banded hornbeam tonfa | 1 | ${long}`)).payload, { takeBack: [{ ref: 't1', person: 'npc_ys', name: 'Banded hornbeam tonfa', remove: true }] }, 'a second of it let go');
  assert.match(run(text => text.replace(`Hornbeam tonfa | 1 | ${long}`, 'Hornbeam tonfa | 1 | short')).errors[0].message, /Ys keeps this as it is/, 'changed in place it is the same keepsake, never a new one');
  const moved = run(text => without(text, `Hornbeam tonfa | 1 | ${long}`).replace('Fresh boar meat | 1 | wrapped in dock leaves', `Fresh boar meat | 1 | wrapped in dock leaves\nHornbeam tonfa | 1 | ${long}`));
  assert.deepEqual([moved.errors, moved.payload.takeBack], [[], [{ ref: 't1', person: 'npc_ys', name: 'Hornbeam tonfa' }]]);
  assert.match(run(text => `${text}\nRope | 1 | ${'x'.repeat(310)}`).errors[0].message, /a note is at most 300 characters/, 'a line the reader writes keeps the limit');
  const tree = parseBagText(start.text, { ...ctxOf(model), roomy: true });
  assert.ok(tree.items.some(item => item.name === 'Hornbeam tonfa'), 'the Bag tab shows it');
});

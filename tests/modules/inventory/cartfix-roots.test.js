// The Bag grouped by person, fix round (made-up names): Place is the root of a place ("Assets" still read), a companion's own things at a place are
// [Place > place > Ys], the same bag name under two owners is two carriers, old-layout text never deletes what it could not have written, "Equipment (2)" is
// the name Equipment, and a keepsake moved into a companion's own bag is not held to your limit.
import test from 'node:test';
import assert from 'node:assert/strict';
import { bagText } from '../../../modules/inventory/bag-text-serialize.js';
import { planBagText } from '../../../modules/inventory/bag-text-plan.js';
import { parseBagText } from '../../../modules/inventory/bag-text-parse.js';
import { bagTree } from '../../../modules/inventory/bag-tree.js';
import { textLoads } from '../../../modules/inventory/bag-tree-loads.js';
import { mockModel, ctxOf } from './bag-text.helpers.js';
import { OLD_MOCK_TEXT } from './bag-text-old.helpers.js';

const piece = (stack, name, fields = {}) => ({
  stack, def: `story/${stack}`, defId: `story/${stack}`, name, qty: 1, kind: 'goods', owner: 'party', inside: null, worn: null, place: null, slot: null,
  holds: 0, boxes: [], path: ['Goods'], ownPath: [], desc: '', carrier: null, weight: 1, ...fields,
});
// the mock's Bag plus what the old layout never wrote: Ys's loose pot, her worn smock (two), her lamp at the cottage, and her own pack there
function fuller() {
  const model = mockModel();
  model.items.push(
    piece('pot', 'Tin pot', { owner: 'npc_ys' }),
    piece('smock', 'Hooded smock', { owner: 'npc_ys', qty: 2, worn: 'body', kind: 'equipment' }),
    piece('lamp', 'Tin lamp', { owner: 'npc_ys', place: 'Bluewatch cottage' }),
    piece('ypack', 'Ys pack', { owner: 'npc_ys', place: 'Bluewatch cottage', carrier: { kind: 'bag', carry: 10 }, holds: 1 }),
    piece('twine', 'Twine', { owner: 'npc_ys', place: 'Bluewatch cottage', inside: 'ypack' }),
  );
  return model;
}
const planOf = (model, change = text => text, base = null) => {
  const start = bagText(model, { reader: 'Rav' });
  return planBagText(model, start, change(base ?? start.text), ctxOf(model));
};

test('a place is written Place; Assets is still read as the same place', () => {
  const model = mockModel();
  const { text } = bagText(model, { reader: 'Rav' });
  assert.match(text, /\[Place > Bluewatch cottage\]/);
  assert.ok(!text.includes('Assets'));
  assert.equal(planOf(model, t => t.replace('[Place > Bluewatch cottage]', '[Assets > Bluewatch cottage]')).payload, null);
  assert.match(planOf(model, () => '[Left at > Stray Oar]').errors[0].message, /Place now: write \[Place > Stray Oar\]/);
});

test('a companion\'s own things at a place are [Place > place > Ys], written only when she has something there; the reader\'s are right under the place', () => {
  const { text } = bagText(fuller(), { reader: 'Rav' });
  assert.match(text, /\[Place > Bluewatch cottage\]\nSpare bowstrings \| 3 \|\nWinter cloak \| 1 \| on the peg\n\n\[Place > Bluewatch cottage > Ys\]\nTin lamp \| 1 \|\n\n\[Place > Bluewatch cottage > Ys > Ys pack \| 10\]\nTwine \| 1 \|/);
  assert.ok(!text.includes('[Place > North-Mire stable > Ys]'), 'none there: no group');
  const read = parseBagText(text, ctxOf(fuller()));
  assert.deepEqual(read.errors, []);
  assert.equal(planOf(fuller()).payload, null, 'unchanged: no ops');
});

test('moving a line between the place and her group there changes whose it is, not where', () => {
  const model = fuller();
  const give = planOf(model, t => t.replace('Winter cloak | 1 | on the peg\n', '').replace('Tin lamp | 1 |', 'Tin lamp | 1 |\nWinter cloak | 1 | on the peg'));
  assert.deepEqual(give.payload.moves, [{ stack: 'cloak', to: 'left', place: 'Bluewatch cottage', owner: 'npc_ys' }]);
  const back = planOf(model, t => t.replace('Tin lamp | 1 |\n', '').replace('Spare bowstrings | 3 |', 'Spare bowstrings | 3 |\nTin lamp | 1 |'));
  assert.deepEqual(back.payload.moves, [{ stack: 'lamp', to: 'left', place: 'Bluewatch cottage' }]);
  const pick = planOf(model, t => t.replace('Tin lamp | 1 |\n', '').replace('[Inventory > Ys | 30]', '[Inventory > Ys | 30]\nTin lamp | 1 |'));
  assert.deepEqual(pick.payload.moves, [{ stack: 'lamp', to: 'carried', container: '', owner: 'npc_ys' }]);
  assert.match(planOf(model, t => t.replace('[Place > Bluewatch cottage > Ys]', '[Place > Bluewatch cottage > Ys | 4]')).errors[0].message, /have no number/);
});

test('a bag, category or mount at a place named like a companion is written "Ys (2)" and read back as Ys', () => {
  const model = mockModel();
  model.items.push(piece('ybox', 'Ys', { place: 'Bluewatch cottage', carrier: { kind: 'bag', carry: 3 }, holds: 1 }), piece('hat', 'Straw hat', { place: 'Bluewatch cottage', inside: 'ybox' }));
  const { text } = bagText(model, { reader: 'Rav' });
  assert.match(text, /\[Place > Bluewatch cottage > Ys \(2\) \| 3\]\nStraw hat/);
  assert.equal(planOf(model).payload, null);
  const read = parseBagText('[Place > Bluewatch cottage > Ys (2) | 3]\nStraw hat | 1 |', ctxOf(model));
  assert.deepEqual([...read.carriers.values()].map(row => [row.name, row.plain, row.root.person]), [['Ys (2)', 'Ys', undefined]]);
});

test('the same bag name under two owners is two carriers written plain; "(2)" only within one owner', () => {
  const model = mockModel();
  model.items.push(piece('rpack', 'Ys pack', { carrier: { kind: 'bag', carry: 10 } }), piece('ypk', 'Ys pack', { owner: 'npc_ys', carrier: { kind: 'bag', carry: 10 } }), piece('ypk2', 'Ys pack', { owner: 'npc_ys', carrier: { kind: 'bag', carry: 10 } }));
  const { text } = bagText(model, { reader: 'Rav' });
  assert.match(text, /\[Inventory > Rav > Ys pack \| 10\]/);
  assert.match(text, /\[Inventory > Ys > Ys pack \| 10\]/);
  assert.match(text, /\[Inventory > Ys > Ys pack \(2\) \| 10\]/);
  assert.equal(planOf(model).payload, null);
  // a header found only once elsewhere is that carrier moved; with one under each owner the one under the same owner is it
  const moved = planOf(model, t => t.replace('[Inventory > Rav > Ys pack | 10]', '[Inventory > Rav > Ys pack | 12]'));
  assert.deepEqual(moved.payload, { carriers: { set: [{ stack: 'rpack', carry: 12 }] } });
  // a header moved to a place, with the same name under another owner: the one name found only once there is that carrier moved, nothing made or deleted
  const away = planOf(model, t => t.replace('[Inventory > Rav > Ys pack | 10]', '[Place > Bluewatch cottage > Ys pack | 10]'));
  assert.deepEqual(away.errors, []);
  assert.deepEqual(away.payload, { moves: [{ stack: 'rpack', to: 'left', place: 'Bluewatch cottage' }] }, 'one move of the reader\'s pack, no containers.add, no delete, hers untouched');
  const lent = planOf(mockModel(), t => t.replace('[Inventory > Rav > Leather pack | 10]', '[Inventory > Ys > Leather pack | 10]').replace('[Inventory > Rav > Leather pack > Food]', '[Inventory > Ys > Leather pack > Food]'));
  assert.deepEqual(lent.payload, { moves: [{ stack: 'pack', to: 'carried', container: '', owner: 'npc_ys' }] });
});

test('old-layout text of a Bag with a companion\'s loose, worn and left things saves no ops; new-layout text can delete them', () => {
  const model = fuller();
  assert.deepEqual(planOf(model, t => t, OLD_MOCK_TEXT).payload, null);
  assert.deepEqual(planOf(model, t => t, OLD_MOCK_TEXT).errors, []);
  const { text } = bagText(model, { reader: 'Rav' });
  const gone = planOf(model, t => t.replace('Tin pot | 1 |\n', ''));
  assert.deepEqual(gone.payload.table.delete, ['pot']);
  const withoutLamp = planOf(model, t => t.replace('Tin lamp | 1 |\n', ''));
  assert.deepEqual(withoutLamp.payload.table.delete, ['lamp']);
  assert.ok(text.includes('Hooded smock | 2 |'));
  // old text that does edit something else still keeps hers
  const edit = planOf(model, t => t.replace('Fresh boar meat | 1 |', 'Fresh boar meat | 2 |'), OLD_MOCK_TEXT);
  assert.deepEqual(edit.payload, { table: { add: [], edit: [{ stack: 'meat', qty: 2 }], delete: [] } });
});

test('Equipment (2) is read back as Equipment: unchanged old text over a category or a bag named Equipment makes no op', () => {
  const model = mockModel();
  model.items.push(piece('twine', 'Twine', { ownPath: ['Equipment'] }), piece('ebox', 'Equipment', { owner: 'npc_ys', carrier: { kind: 'bag', carry: 6 } }));
  const { text } = bagText(model, { reader: 'Rav' });
  assert.match(text, /\[Inventory > Rav > Equipment \(2\)\]\nTwine \| 1 \|/);
  assert.match(text, /\[Inventory > Ys > Equipment \(2\) \| 6\]/);
  assert.equal(planOf(model).payload, null, 'new text as it opened');
  const old = OLD_MOCK_TEXT.replace('[Carried > Leather pack | 10]', '[Carried > Equipment]\nTwine | 1 |\n\n[Carried > Leather pack | 10]').replace('[Equipment > Ys > Brown mare | 120]', '[Equipment > Ys > Equipment | 6]\n\n[Equipment > Ys > Brown mare | 120]');
  const same = planOf(model, t => t, old);
  assert.deepEqual([same.errors, same.payload], [[], null], 'old text unchanged');
  const moved = planOf(model, t => t.replace('Fresh boar meat | 1 | wrapped in dock leaves', '').replace('[Inventory > Rav > Equipment (2)]', '[Inventory > Rav > Equipment (2)]\nFresh boar meat | 1 | wrapped in dock leaves'));
  assert.deepEqual(moved.payload.table.edit, [{ stack: 'meat', path: ['Equipment'] }], 'stored as Equipment, never "Equipment (2)"');
  const made = planOf(model, t => `${t}\n\n[Inventory > Rav > Equipment (2) | 3]\n`);
  assert.equal(made.payload.containers.add[0].name, 'Equipment');
});

test('a keepsake moved into a companion\'s own bag or her place group goes to her, not to your limit', () => {
  const model = fuller();
  const into = planOf(model, t => t.replace('Herb satchel | 1 | her own\n', '').replace('Twine | 1 |', 'Twine | 1 |\nHerb satchel | 1 | her own'));
  assert.deepEqual(into.payload.takeBack, [{ ref: 't1', person: 'npc_ys', name: 'Herb satchel', alone: true, owner: 'npc_ys' }]);
  const there = planOf(model, t => t.replace('Herb satchel | 1 | her own\n', '').replace('Tin lamp | 1 |', 'Tin lamp | 1 |\nHerb satchel | 1 | her own'));
  assert.equal(there.payload.takeBack[0].owner, 'npc_ys');
  assert.deepEqual(there.payload.moves, [{ stack: 'new:t1', to: 'left', place: 'Bluewatch cottage', owner: 'npc_ys' }]);
  const yours = planOf(model, t => t.replace('Herb satchel | 1 | her own\n', '').replace('[Inventory > Rav]', '[Inventory > Rav]\nHerb satchel | 1 | her own'));
  assert.equal(yours.payload.takeBack[0].owner, undefined, 'to you: held to your limit as before');
});

test('N5: renaming a companion\'s category header and a line under it is a rename of that stack, as for the reader', () => {
  const model = mockModel();
  model.items.push(piece('pot', 'Tin pot', { owner: 'npc_ys', ownPath: ['Camp'] }));
  const { text } = bagText(model, { reader: 'Rav' });
  assert.match(text, /\[Inventory > Ys > Camp\]\nTin pot/);
  const plan = planOf(model, t => t.replace('[Inventory > Ys > Camp]\nTin pot | 1 |', '[Inventory > Ys > Camping]\nTin kettle | 1 |'));
  assert.deepEqual(plan.errors, []);
  assert.deepEqual(plan.payload, { table: { add: [], edit: [{ stack: 'pot', name: 'Tin kettle', path: ['Camping'] }], delete: [] } });
});

test('N3: the chips weigh a companion\'s worn stack by weight, a keepsake as one', () => {
  const model = fuller();
  model.items.find(row => row.stack === 'smock').weight = 3;
  const { text } = bagText(model, { reader: 'Rav' });
  const parsed = parseBagText(text, ctxOf(model));
  const ys = textLoads(parsed, model, 'Rav').find(row => row.owner === 'npc_ys');
  // Ys: the pot (1), the smock x2 (3 each), the Herb satchel keepsake (1), the brown mare (1), the saddlebags (1) and the arrows (x20, 1 each); the lamp and pack are at a place
  assert.equal(ys.load, 1 + 6 + 1 + 1 + 1 + 20);
});

test('N2: the preview of old text is the same groups as the new text, none marked new', () => {
  const model = fuller();
  const start = bagText(model, { reader: 'Rav' });
  const read = planBagText(model, start, OLD_MOCK_TEXT, ctxOf(model));
  assert.equal(read.fresh.size, 0, [...read.fresh].join(' | '));
  const tops = bagTree(read.parsed, { reader: 'Rav', people: model.people, fresh: read.fresh });
  const ys = tops.find(top => top.title === 'Ys');
  assert.deepEqual(ys.subs.map(sub => sub.title), ['Equipment', 'Brown mare']);
  const rav = bagTree(parseBagText('[Carried > Equipment]\nTwine | 1 |\n\n[Equipment > Rav]\nBow | 1 |', ctxOf(model)), { reader: 'Rav', people: model.people });
  assert.deepEqual(rav.find(top => top.title === 'Rav').subs.map(sub => [sub.title, sub.rows.map(row => row.name)]), [['Equipment', ['Twine']], ['Equipment', ['Bow']]], 'a category named Equipment is no bar of the worn things');
});

test('under the old word Assets a level named like a companion is still a category of yours; under Place it is their group', async () => {
  const { rootOf } = await import('../../../modules/inventory/bag-text-roots.js');
  const people = [{ id: 'npc_fen', name: 'Fen' }];
  assert.equal(rootOf(['Assets', 'Reed Barn', 'Fen'], { reader: 'Rav', people }).root.person, undefined);
  assert.deepEqual(rootOf(['Assets', 'Reed Barn', 'Fen'], { reader: 'Rav', people }).below, ['Fen']);
  assert.equal(rootOf(['Place', 'Reed Barn', 'Fen'], { reader: 'Rav', people }).root.person.id, 'npc_fen');
});

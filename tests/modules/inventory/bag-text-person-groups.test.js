// The Bag grouped by person (bag-text-roots.js): the text of a Bag with a reader, a companion with keepsakes and stacks of their own, a bag, a
// mount, a story mount and an asset place saves no ops unedited; "Equipment" directly under a person is reserved; moves between a companion's
// Inventory and Equipment and between people; the old roots still read to the same groups.
import test from 'node:test';
import assert from 'node:assert/strict';
import { bagText } from '../../../modules/inventory/bag-text-serialize.js';
import { planBagText } from '../../../modules/inventory/bag-text-plan.js';
import { parseBagText } from '../../../modules/inventory/bag-text-parse.js';
import { mockModel, ctxOf } from './bag-text.helpers.js';

const item = (stack, name, fields = {}) => ({
  stack, def: `story/${stack}`, defId: `story/${stack}`, name, qty: 1, kind: 'goods', owner: 'party', inside: null, worn: null, place: null, slot: null,
  holds: 0, boxes: [], path: ['Goods'], ownPath: [], desc: '', carrier: null, weight: 1, ...fields,
});

// The mock Bag with Ys owning a bedroll and a worn smock (two of them), and a satchel of her own.
function withOwned() {
  const model = mockModel();
  model.items.push(item('roll', 'Wool bedroll', { owner: 'npc_ys', ownPath: ['Camp'] }), item('smock', 'Hooded brown smock', { owner: 'npc_ys', qty: 2, worn: 'body', kind: 'equipment' }),
    item('satchel', 'Canvas satchel', { owner: 'npc_ys', carrier: { kind: 'bag', carry: 5 }, holds: 1 }), item('flint', 'Flint and steel', { owner: 'npc_ys', inside: 'satchel' }));
  return model;
}
function plan(change, model = withOwned()) {
  const start = bagText(model, { reader: 'Rav' });
  return { start, ...planBagText(model, start, change(start.text), ctxOf(model)) };
}

test('a person\'s Inventory holds what they own that is not worn; their Equipment what they wear and their keepsakes; then their bags and mounts', () => {
  const { text } = bagText(withOwned(), { reader: 'Rav' });
  const ys = text.slice(text.indexOf('[Inventory > Ys'), text.indexOf('[Place')).trimEnd();
  assert.equal(ys, [
    '[Inventory > Ys | 30]', '', '[Inventory > Ys > Camp]', 'Wool bedroll | 1 |', '',
    '[Inventory > Ys > Equipment]', 'Hooded brown smock | 2 |', 'Herb satchel | 1 | her own', '',
    '[Inventory > Ys > Canvas satchel | 5]', 'Flint and steel | 1 |', '',
    '[Inventory > Ys > Brown mare | 120]', 'Saddlebags | 1 |', 'Steel hunting arrows | 20 | in the saddle quiver'].join('\n'));
});

test('the text of a Bag with no edits saves no ops: a reader, a companion with keepsakes and stacks of her own, a bag, a mount, a place', () => {
  const same = plan(text => text);
  assert.deepEqual([same.errors, same.payload, same.mounts, same.fresh.size], [[], null, [], 0]);
  const model = withOwned();
  Object.assign(model, { limits: { party: 45, npc_ys: 40 }, caps: { 'Bluewatch cottage': 500 } });
  model.storyMounts = [{ name: 'Dun ox', carry: 60, owner: 'npc_ys', place: null, where: 'led by Ys' }, { name: 'Peat handcart', carry: 60, owner: 'party', place: null, where: '' }];
  const { text } = bagText(model, { reader: 'Rav' });
  assert.match(text, /\[Inventory > Ys > Dun ox \| 60\]/);
  const again = plan(edited => edited, model);
  assert.deepEqual([again.errors, again.payload, again.mounts], [[], null, []]);
});

test('Equipment right under a person is what they wear: a bag, mount or category of that name is written "Equipment (2)", and a number on it is refused', () => {
  const model = mockModel();
  model.items.push(item('chest', 'Equipment', { carrier: { kind: 'bag', carry: 8 }, holds: 1 }), item('spare', 'Spare rope', { inside: 'chest' }), item('twine', 'Twine', { ownPath: ['Equipment'] }));
  const { text } = bagText(model, { reader: 'Rav' });
  assert.match(text, /\[Inventory > Rav > Equipment \(2\) \| 8\]\nSpare rope \| 1 \|/);
  assert.match(text, /\[Inventory > Rav > Equipment \(2\)\]\nTwine \| 1 \|/);
  assert.equal(text.split('\n').filter(line => line === '[Inventory > Rav > Equipment]').length, 1);
  const same = planBagText(model, bagText(model, { reader: 'Rav' }), text, ctxOf(model));
  assert.deepEqual([same.errors, same.payload], [[], null]);
  const number = parseBagText('[Inventory > Ys > Equipment | 10]\nRope | 1', ctxOf(model));
  assert.deepEqual(number.errors.map(error => error.message), ['Line 1: Equipment is what Ys wears or wields; it has no number.']);
});

test('a companion\'s Inventory to their Equipment is a gift as a keepsake; their Equipment to their Inventory is a stack of theirs, not yours', () => {
  const toKeepsake = plan(text => text.replace('Wool bedroll | 1 |\n', '').replace('Herb satchel | 1 | her own', 'Herb satchel | 1 | her own\nWool bedroll | 1 |'));
  assert.deepEqual([toKeepsake.errors, toKeepsake.payload.moves], [[], [{ stack: 'roll', to: 'give', person: 'npc_ys' }]]);
  const toStack = plan(text => text.replace('Herb satchel | 1 | her own\n', '').replace('Wool bedroll | 1 |', 'Wool bedroll | 1 |\nHerb satchel | 1 | her own'));
  assert.deepEqual(toStack.errors, []);
  assert.deepEqual(toStack.payload.takeBack, [{ ref: 't1', person: 'npc_ys', name: 'Herb satchel', alone: true, owner: 'npc_ys' }]);
  assert.deepEqual(toStack.payload.moves, [{ stack: 'new:t1', to: 'carried', container: '', owner: 'npc_ys' }]);
  const two = plan(text => text.replace('Wool bedroll | 1 |', 'Wool bedroll | 2 |\nHerb satchel | 1 | her own').replace('Herb satchel | 1 | her own\n\n', '\n\n'));
  assert.deepEqual(two.errors, [], 'a stack of two of theirs stays a stack');
  const many = plan(text => text.replace('Wool bedroll | 1 |\n', '').replace('Herb satchel | 1 | her own', 'Herb satchel | 1 | her own\nWool bedroll | 2 |'));
  assert.match(many.errors[0].message, /a keepsake is one item/);
});

test('a stack of theirs worn stays under their Equipment with its count; moving lines between you and them hands them over', () => {
  assert.equal(plan(text => text.replace('Hooded brown smock | 2 |', 'Hooded brown smock | 2 | mended')).payload.table.edit[0].desc, 'mended');
  const lend = plan(text => text.replace('Crock of salt and spices | 1 |\n', '').replace('Wool bedroll | 1 |', 'Wool bedroll | 1 |\nCrock of salt and spices | 1 |'));
  assert.deepEqual(lend.payload.moves, [{ stack: 'salt', to: 'carried', container: '', owner: 'npc_ys' }]);
  const back = plan(text => text.replace('Wool bedroll | 1 |\n', '').replace('Fresh boar meat | 1 | wrapped in dock leaves', 'Fresh boar meat | 1 | wrapped in dock leaves\nWool bedroll | 1 |'));
  assert.deepEqual(back.payload.moves, [{ stack: 'roll', to: 'carried', container: '' }]);
});

test('the old roots read to the same groups and the same limits: Carried, Equipment and Belongings of the reader and of a companion', () => {
  const old = ['[Carried]', 'Rope | 1', '', '[Equipment > Rav | 40]', 'Bow | 1', '', '[Belongings > Ys | 35]', 'Herb satchel | 1'].join('\n');
  const read = parseBagText(old, ctxOf(mockModel()));
  assert.deepEqual(read.errors, []);
  assert.deepEqual(read.groups.map(group => [group.root.kind, group.owner]), [['carried', 'party'], ['worn', 'party'], ['keep', 'npc_ys']]);
  assert.deepEqual([...read.limits].map(([owner, row]) => [owner, row.value]), [['party', 40], ['npc_ys', 35]]);
  assert.deepEqual(parseBagText('[Inventory > You]\nRope | 1\n\n[Inventory > Rav > Equipment]\nBow | 1\n\n[Inventory > Ys > Equipment]\nHerb satchel | 1', ctxOf(mockModel())).groups.map(group => group.key),
    parseBagText('[Carried]\nRope | 1\n\n[Equipment > Rav]\nBow | 1\n\n[Equipment > Ys]\nHerb satchel | 1', ctxOf(mockModel())).groups.map(group => group.key));
});

test('a new carrier under a person is a bag unless its name is a mount, a cart or an animal word; under the old Carried too', () => {
  const read = parseBagText('[Inventory > Rav > Hide box | 3]\n[Inventory > Rav > Old Bess | 40]\n[Carried > Rag roll | 2]\n[Inventory > Ys > Bundle | 10]\n[Inventory > Ys > Dun mule | 50]\n[Place > Low Ford > Peat handcart | 60]\n[Place > Low Ford > Sling | 2]', ctxOf(mockModel()));
  assert.deepEqual([...read.carriers.values()].map(row => [row.name, row.kind]), [['Hide box', 'bag'], ['Old Bess', 'bag'], ['Rag roll', 'bag'], ['Bundle', 'bag'], ['Dun mule', 'mount'], ['Peat handcart', 'mount'], ['Sling', 'bag']]);
});

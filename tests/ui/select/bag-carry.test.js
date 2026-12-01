// selectBag's carry fields from a real host: your load against the limit, which items can be carried as a bag and which one is (carriers.packs), and Transport's + Add switch and the Edit form's mount values.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHost } from '../../../testkit/index.js';
import { selectBag } from '../../../ui/select/bag.js';
import { checkShape } from '../../../ui/contract/shapes.js';
import { BAG_SHAPE } from '../../../ui/contract/bag.js';

// (the selector leaves its known gaps null: isNew, desc, and weight, soak and pace while their switches are off)
const shapeErrors = bag => checkShape(bag, BAG_SHAPE).filter(error => !/\.(isNew|desc|weight|soak): expected \w+, got null$|^pace: expected object, got null$/.test(error));
const reply = (text, lines) => `${text}\n\n<Changes>\n${lines.join('\n')}\n</Changes>`;
const read = host => {
  const view = host.sdk.query('gear.view', { owner: 'party' });
  return selectBag({ rpg: true, items: host.sdk.query('inventory.items'), gear: view, carriers: view?.carriers, mounts: host.sdk.query('mounts.list'), pace: host.sdk.query('mounts.pace'), pcId: 'you' });
};

test('your load against the limit and the mount with you; bag-like and carried-as-bag; the mounts\' Edit values and + Add', async t => {
  t.mock.method(console, 'warn', () => {});
  const host = await createHost({ settings: { features: { 'story-block.rpg': true } } });
  t.after(() => host.close());
  await host.send('Hello.', reply('The road.', ['+ item Old Sack', '+ item Rope', '+ item Iron Sword | kind: equipment | slot: weapon', '+ mount Burr | kind: mule']));
  const sack = host.sdk.query('inventory.items').find(item => item.name === 'Old Sack').stack;
  assert.equal((await host.sdk.command('mounts.edit', { mount: 'Burr', carry: 55 })).ok, true);
  assert.equal((await host.sdk.command('inventory.bag', { owner: 'party', stack: sack })).ok, true);
  const bag = read(host);
  assert.deepEqual(shapeErrors(bag), []);
  assert.deepEqual([bag.load.value, bag.load.limit], [5, 85], 'sack 1, rope 1, sword 3; 30 and the mule');
  assert.deepEqual(bag.load.breakdown.map(part => part.text), ['Carries 30', 'Burr +55 (with the party)']);
  const item = name => bag.items.find(entry => entry.name === name);
  assert.deepEqual([item('Old Sack').bagLike, item('Old Sack').isBag], [true, true]);
  assert.equal(item('Rope').bagLike, undefined);
  assert.equal(item('Iron Sword').bagLike, undefined, 'a slotted piece is never a bag');
  assert.equal(bag.assets.canAdd, true);
  assert.deepEqual(['count', 'pace', 'carry'].map(key => bag.assets.transport[0][key]), [1, 25, 55]);
});

test('the mounts switch off: no + Add, and the load limit is yours alone', async t => {
  t.mock.method(console, 'warn', () => {});
  const host = await createHost({ settings: { features: { 'story-block.mounts': false } } });
  t.after(() => host.close());
  await host.send('Hello.', reply('The road.', ['+ item Old Sack']));
  const bag = read(host);
  assert.equal(bag.assets.canAdd, false);
  assert.equal(bag.load.limit, 30);
  assert.deepEqual(shapeErrors(bag), []);
});

test('Encumbered off (inventory.encumbrance answers null) marks the load untold; on, or not asked, it does not', () => {
  const gear = { on: true, carry: { load: 40, capacity: 30, level: 'over' } };
  const untold = extra => selectBag({ items: [], gear, ...extra }).load.untold;
  assert.deepEqual([untold({ encumbrance: null }), untold({ encumbrance: { on: true, encumbered: true } }), untold({})], [true, undefined, undefined]);
});

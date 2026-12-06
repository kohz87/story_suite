// A full Bag through the real pipeline (cartfix-fullbag.helpers.js): an unchanged Save makes no ops, old-layout text of the same Bag makes none, and a
// run of edits (a companion's things at another place, gifts, loads on a mount, a keepsake into her bag) equals a rebuild and a reload at each step.
import test from 'node:test';
import assert from 'node:assert/strict';
import { fullBag, textOf, planOf, saveOf, same, SAI } from './cartfix-fullbag.helpers.js';
import { stacksNamed, kept } from './bag-flow.helpers.js';

const OLD = [
  'Purse: 0 gold', '',
  '[Carried]', 'Brass whistle | 1 |', 'Rope | 3 |', '',
  '[Carried > Leather pack | 10]', 'Dried plums | 3 |', 'Flint | 1 |', '',
  '[Equipment > Rav]', 'Wool tunic | 1 |', '',
  '[Equipment > Rav > Grey mule | 50]', '', '[Equipment > Rav > Grey mule > Pannier | 5]', 'Oats | 2 |', '',
  '[Equipment > Sai | 30]', 'Iron sword | 1 |', '',
  '[Equipment > Sai > Canvas satchel | 5]', 'Chalk | 1 |', 'Hinged slate | 1 |', '',
  '[Assets > Fern Hollow]', 'Fishing line | 1 |', 'Spare boots | 1 |', '',
  '[Assets > Reed Barn > Peat handcart | 60]', 'Barley | 4 |', 'Tin lantern | 1 |',
].join('\n');

test('the full Bag: an unchanged Save and the old-layout text of it make no ops', async t => {
  const host = await fullBag(t);
  const text = textOf(host).text;
  for (const part of ['[Inventory > Rav]', '[Inventory > Rav > Equipment]', '[Inventory > Rav > Leather pack | 10]', '[Inventory > Rav > Grey mule | 50]', '[Inventory > Rav > Grey mule > Pannier | 5]', '[Inventory > Sai | 30]', '[Inventory > Sai > Equipment]', '[Inventory > Sai > Canvas satchel | 5]', '[Place > Fern Hollow]', '[Place > Reed Barn > Peat handcart | 60]']) assert.ok(text.includes(part), part);
  const now = planOf(host);
  assert.deepEqual([now.errors, now.payload, now.mounts], [[], null, []]);
  const old = planOf(host, () => OLD);
  assert.deepEqual([old.errors, old.payload, old.mounts], [[], null, []], 'old layout: nothing deleted, nothing sent');
  assert.deepEqual(kept(host, 'Sai').map(row => row[0]), ['Iron sword']);
  assert.equal(stacksNamed(host, 'Linen shirt')[0].owner, SAI.id, 'her own clothes loose, theirs');
});

test('edits: her things at another place, gifts, a keepsake into her bag, loads on the mule and the cart; equal to a rebuild and a reload each time', async t => {
  const host = await fullBag(t);
  await saveOf(host, text => text.replace('Linen shirt | 1 |\n', '').replace('[Place > Fern Hollow]', '[Place > Fern Hollow > Sai]\nLinen shirt | 1 |\n\n[Place > Fern Hollow]'));
  assert.deepEqual([stacksNamed(host, 'Linen shirt')[0].place, stacksNamed(host, 'Linen shirt')[0].owner], ['Fern Hollow', SAI.id]);
  assert.match(textOf(host).text, /\[Place > Fern Hollow\]\nFishing line \| 1 \|\nSpare boots \| 1 \|\n\n\[Place > Fern Hollow > Sai\]\nLinen shirt \| 1 \|/);
  assert.equal(planOf(host).payload, null, 'the place group saves no ops');
  assert.deepEqual(planOf(host, () => OLD).payload, null, 'old text keeps her shirt at the hollow');
  await same(t, host, 'her things at a place');
  await saveOf(host, text => text.replace('Rope | 3 |\n', '').replace('[Inventory > Sai | 30]', '[Inventory > Sai | 30]\nRope | 3 |'));
  assert.equal(stacksNamed(host, 'Rope')[0].owner, SAI.id);
  await same(t, host, 'a gift');
  await saveOf(host, text => text.replace('Iron sword | 1 |\n', '').replace('Chalk | 1 |', 'Chalk | 1 |\nIron sword | 1 |'));
  assert.deepEqual([kept(host, 'Sai').length, stacksNamed(host, 'Iron sword')[0].owner, stacksNamed(host, 'Iron sword')[0].in], [0, SAI.id, stacksNamed(host, 'Canvas satchel')[0].id]);
  await same(t, host, 'a keepsake into her bag: hers');
  await saveOf(host, text => text.replace('Oats | 2 |\n', '').replace('Barley | 4 |', 'Barley | 4 |\nOats | 2 |'));
  assert.equal(stacksNamed(host, 'Oats')[0].on, 'm:peat handcart', 'on the stabled cart now');
  await same(t, host, 'oats to the cart');
  await saveOf(host, text => text.replace('Brass whistle | 1 |\n', '').replace('[Inventory > Rav > Grey mule | 50]', '[Inventory > Rav > Spotted mule | 50]\nBrass whistle | 1 |').replace('Grey mule > Pannier', 'Spotted mule > Pannier'));
  assert.equal(host.sdk.query('mounts.list').some(row => row.name === 'Spotted mule'), true);
  assert.equal(stacksNamed(host, 'Brass whistle')[0].on, 'm:grey mule', 'a line added under the renamed header is on the mule');
  await same(t, host, 'the mule renamed with a line added');
  const now = planOf(host);
  assert.deepEqual([now.errors, now.payload], [[], null]);
});

test('N4: a take-back owner must be the party or someone travelling with you', async t => {
  const host = await fullBag(t);
  const sword = stacksNamed(host, 'Brass whistle')[0];
  const row = owner => ({ takeBack: [{ ref: 't1', person: SAI.id, name: 'Iron sword', alone: true, owner }], moves: [{ stack: 'new:t1', to: 'carried', container: '', owner: 'npc_nobody' }] });
  assert.ok(sword);
  const refused = await host.sdk.command('inventory.bagEdit', row('npc_nobody'), { cause: 'ui' });
  assert.equal(refused.ok, false);
  assert.deepEqual(kept(host, 'Sai').map(entry => entry[0]), ['Iron sword'], 'nothing changed');
});

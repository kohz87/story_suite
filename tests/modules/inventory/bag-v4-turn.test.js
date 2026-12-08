// A thing you already have turned into a carrier in the Bag text (H22 check A): a group header named as one of your item lines whose line is
// deleted makes that item the bag or mount (its number set, its kind a mount's under a person), and the lines written under the header go
// into it; its line still written is a line error (counted once), a renamed header naming a thing you have asks which is meant (check r2); the
// Save equals a rebuild and a reload after a swipe back and a Re-read.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHost } from '../../../testkit/index.js';
import { reload, clone } from '../../core/helpers/timeline.js';
import { fresh, reply, indexOf, stacksNamed } from './bag-flow.helpers.js';
import { bagText } from '../../../modules/inventory/bag-text-serialize.js';
import { planBagText } from '../../../modules/inventory/bag-text-plan.js';
import { textLoads } from '../../../modules/inventory/bag-tree-loads.js';

const picture = host => JSON.stringify([host.head().domains.inventory, host.sdk.query('inventory.loads')]);

async function same(t, host, label) {
  const live = picture(host);
  host.store.rebuild();
  assert.equal(picture(host), live, `${label}: a rebuild equals live`);
  const cold = await reload(createHost, { chat: clone(host.ctx.chat), metadata: clone(host.ctx.chatMetadata) }, [], {});
  t.after(() => cold.close());
  assert.equal(picture(cold), live, `${label}: a reload equals live`);
  return live;
}

async function story(t, more = []) {
  const host = await fresh(t);
  await host.send('Kit.', reply('Packed.', ['+ item Leather pack', '+ item Rope x3', '+ item Brown mare', ...more]));
  return host;
}

function plan(host, change) {
  const model = host.sdk.query('inventory.bagEdit', { people: [] });
  const start = bagText(model, { reader: 'Rav' });
  return planBagText(model, start, change(start.text), { reader: 'Rav', people: model.people });
}

async function save(host, change) {
  const made = plan(host, change);
  assert.deepEqual(made.errors, []);
  const result = await host.sdk.command('inventory.bagEdit', made.payload);
  assert.equal(result.ok, true, result.message);
}

const packed = host => {
  const [pack] = stacksNamed(host, 'Leather pack');
  assert.equal(pack.carry, 10, 'the pack is a carrier worth 10');
  assert.deepEqual(stacksNamed(host, 'Rope').map(stack => [stack.in, stack.qty]), [[pack.id, 3]]);
  assert.equal(stacksNamed(host, 'Leather pack').length, 1, 'the same thing, not a new one');
  return pack;
};

test('the item line deleted and a header of its name written: the pack is the one you had, now a carrier with the rope in it', async t => {
  const host = await story(t);
  const [before] = stacksNamed(host, 'Leather pack');
  await save(host, text => `${text.replace(/Leather pack \| 1 \|[^\n]*\n/, '').replace(/Rope \| 3 \|[^\n]*\n/, '')}\n\n[Inventory > Rav > Leather pack]\nRope | 3`);
  assert.equal(packed(host).id, before.id);
  // (30, the pack's 10, and the Brown mare's 40: a gain named as a mount is one, owner 3 Dec)
  assert.equal(host.sdk.query('items.carry').capacity, 80);
  assert.match(bagText(host.sdk.query('inventory.bagEdit', { people: [] }), { reader: 'Rav' }).text, /\[Inventory > Rav > Leather pack \| 10\]\nRope \| 3 \|/);
});

test('the item line kept and the header written: a line error on the kept line, and the preview and the loads count the pack once', async t => {
  const host = await story(t);
  const header = '\n\n[Inventory > Rav > Leather pack]\nRope | 3';
  const deleted = plan(host, text => `${text.replace(/Leather pack \| 1 \|[^\n]*\n/, '').replace(/Rope \| 3 \|[^\n]*\n/, '')}${header}`);
  assert.deepEqual(deleted.errors, []);
  const model = host.sdk.query('inventory.bagEdit', { people: [] });
  const loads = made => textLoads(made.parsed, model, 'Rav').map(row => [row.load, row.limit]);
  for (const kept of ['Leather pack | 1 |', 'Leather pack | 1 | worn old pack', 'Leather pack | 2 |']) {
    const made = plan(host, text => `${text.replace(/Leather pack \| 1 \|[^\n]*/, kept).replace(/Rope \| 3 \|[^\n]*\n/, '')}${header}`);
    assert.equal(made.payload, null, `${kept}: nothing is saved while the line is there`);
    assert.equal(made.errors.length, 1);
    assert.match(made.errors[0].message, /^Line \d+: Leather pack is the bag on line \d+ now: delete this line, or change the header\.$/);
    assert.equal(made.parsed.items.filter(item => item.name === 'Leather pack').length, 0, `${kept}: the preview shows the pack as its header only`);
    assert.deepEqual(loads(made), loads(deleted), `${kept}: the loads count the pack once`);
  }
  await save(host, text => `${text.replace(/Leather pack \| 1 \|[^\n]*\n/, '').replace(/Brown mare \| 1 \|[^\n]*\n/, '')}\n\n[Inventory > Rav > Brown mare | 40]`);
  assert.deepEqual(['carry', 'mount'].map(key => stacksNamed(host, 'Brown mare')[0][key]), [40, true]);
  assert.equal(stacksNamed(host, 'Leather pack').length, 0, 'the line deleted without a header deletes the pack');
});

test('a carrier header renamed to the name of a thing you have asks which is meant, and nothing is deleted on a guess', async t => {
  const host = await fresh(t);
  await host.send('Kit.', reply('Packed.', ['+ item Satchel | carry: 5', '+ item Rope | in: Satchel', '+ item Leather pack']));
  const renamed = plan(host, text => text.replace('[Inventory > Rav > Satchel | 5]', '[Inventory > Rav > Leather pack | 5]'));
  assert.equal(renamed.payload, null);
  // (the purse line and a blank line come first: H25)
  assert.deepEqual(renamed.errors.map(error => error.line), [8]);
  assert.match(renamed.errors[0].message, /is this Satchel renamed, or your Leather pack \(line 4\) made the bag or mount\? Rename that Leather pack and Save first, or delete its line/);
  assert.equal(renamed.parsed.items.filter(item => item.name === 'Leather pack').length, 1, 'both things stay shown');
  const both = plan(host, text => text.replace('Leather pack | 1 |', 'Old pack | 1 |').replace('[Inventory > Rav > Satchel | 5]', '[Inventory > Rav > Leather pack | 5]'));
  assert.equal(both.payload, null, 'renamed in the same Save: still asked, never guessed');
  // (the other thing renamed first: the header is a rename, and both things stay)
  await save(host, text => text.replace('Leather pack | 1 |', 'Old pack | 1 |'));
  await save(host, text => text.replace('[Inventory > Rav > Satchel | 5]', '[Inventory > Rav > Leather pack | 5]'));
  assert.deepEqual([stacksNamed(host, 'Satchel').length, stacksNamed(host, 'Old pack').length], [0, 1]);
  assert.equal(stacksNamed(host, 'Rope')[0].in, stacksNamed(host, 'Leather pack')[0].id);
  assert.match(bagText(host.sdk.query('inventory.bagEdit', { people: [] }), { reader: 'Rav' }).text, /\[Inventory > Rav > Leather pack \| \d+\]\nRope \| 1 \|/);
});

test('a carrier header renamed to a thing you have whose line is deleted makes that thing the bag', async t => {
  const host = await fresh(t);
  await host.send('Kit.', reply('Packed.', ['+ item Satchel | carry: 5', '+ item Rope | in: Satchel', '+ item Leather pack']));
  const [pack] = stacksNamed(host, 'Leather pack');
  await save(host, text => text.replace('Leather pack | 1 |\n', '').replace('[Inventory > Rav > Satchel | 5]', '[Inventory > Rav > Leather pack | 5]'));
  const [bag] = stacksNamed(host, 'Leather pack');
  assert.deepEqual([bag.id, bag.carry, stacksNamed(host, 'Rope')[0].in, stacksNamed(host, 'Satchel').length], [pack.id, 5, pack.id, 0]);
  assert.equal(host.sdk.query('items.carry').capacity, 35);
});

test('a mount you already have becomes one under your Equipment, and a stack of two is refused on the header line', async t => {
  const host = await story(t, ['+ item Sack x2']);
  await save(host, text => `${text.replace(/Brown mare \| 1 \|[^\n]*\n/, '')}\n\n[Inventory > Rav > Brown mare | 40]`);
  const [mare] = stacksNamed(host, 'Brown mare');
  assert.deepEqual([mare.carry, mare.mount], [40, true]);
  assert.equal(host.sdk.query('items.carry').capacity, 70);
  const two = plan(host, text => `${text}\n\n[Inventory > Rav > Sack]`);
  assert.equal(two.payload, null);
  assert.match(two.errors[0].message, /Sack is 2 things/);
});

test('turning a line into a carrier is replayed exactly: swipe back, Re-read, rebuild and reload', async t => {
  const host = await story(t);
  await host.send('Walk.', reply('Walked.', ['+ coin 1']));
  await save(host, text => `${text.replace(/Leather pack \| 1 \|[^\n]*\n/, '').replace(/Rope \| 3 \|[^\n]*\n/, '')}\n\n[Inventory > Rav > Leather pack]\nRope | 3`);
  packed(host);
  const saved = await same(t, host, 'saved');
  const last = host.ctx.chat.length - 1;
  await host.swipe(reply('Other.', ['+ coin 2']));
  assert.equal(stacksNamed(host, 'Leather pack')[0].carry, undefined, 'the Save went with the reply it was made on');
  await host.st.swipeTo(last, 0);
  assert.equal(await same(t, host, 'swiped back'), saved);
  assert.equal((await host.turn.reread(indexOf(host, 'Packed.'))).ok, true);
  assert.equal(await same(t, host, 're-read'), saved);
});

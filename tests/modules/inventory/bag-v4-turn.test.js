// A thing you already have turned into a carrier in the Bag text (H22 check A): a group header named as one of your item lines makes that
// item the bag or mount (its number set, its kind a mount's under a person), whether its line is deleted or kept, and the lines written under
// the header go into it; the Save equals a rebuild and a reload after a swipe back and a Re-read.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHost } from '../../../testkit/index.js';
import { reload, clone } from '../../core/helpers/timeline.js';
import { fresh, reply, indexOf, stacksNamed } from './bag-flow.helpers.js';
import { bagText } from '../../../modules/inventory/bag-text-serialize.js';
import { planBagText } from '../../../modules/inventory/bag-text-plan.js';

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
  await save(host, text => `${text.replace(/Leather pack \| 1 \|[^\n]*\n/, '').replace(/Rope \| 3 \|[^\n]*\n/, '')}\n\n[Carried > Leather pack]\nRope | 3`);
  assert.equal(packed(host).id, before.id);
  assert.equal(host.sdk.query('items.carry').capacity, 40);
  assert.match(bagText(host.sdk.query('inventory.bagEdit', { people: [] }), { reader: 'Rav' }).text, /\[Carried > Leather pack \| 10\]\nRope \| 3 \|/);
});

test('the item line kept and the header written: the line is the header now (an empty header or one with a number)', async t => {
  const host = await story(t);
  await save(host, text => `${text.replace(/Rope \| 3 \|[^\n]*\n/, '')}\n\n[Carried > Leather pack | 12]\nRope | 3`);
  const [pack] = stacksNamed(host, 'Leather pack');
  assert.equal(pack.carry, 12);
  assert.deepEqual(stacksNamed(host, 'Rope').map(stack => stack.in), [pack.id]);
  const other = await story(t);
  await save(other, text => `${text}\n\n[Carried > Leather pack]\n\n[Carried > Brown mare | 40]`);
  assert.equal(stacksNamed(other, 'Leather pack')[0].carry, 10);
  assert.deepEqual(['carry', 'mount'].map(key => stacksNamed(other, 'Brown mare')[0][key]), [40, true]);
  assert.equal(other.sdk.query('items.carry').capacity, 30 + 10 + 40);
});

test('a mount you already have becomes one under your Equipment, and a stack of two is refused on the header line', async t => {
  const host = await story(t, ['+ item Sack x2']);
  await save(host, text => `${text.replace(/Brown mare \| 1 \|[^\n]*\n/, '')}\n\n[Equipment > Rav > Brown mare | 40]`);
  const [mare] = stacksNamed(host, 'Brown mare');
  assert.deepEqual([mare.carry, mare.mount], [40, true]);
  assert.equal(host.sdk.query('items.carry').capacity, 70);
  const two = plan(host, text => `${text}\n\n[Carried > Sack]`);
  assert.equal(two.payload, null);
  assert.match(two.errors[0].message, /Sack is 2 things/);
});

test('turning a line into a carrier is replayed exactly: swipe back, Re-read, rebuild and reload', async t => {
  const host = await story(t);
  await host.send('Walk.', reply('Walked.', ['+ coin 1']));
  await save(host, text => `${text.replace(/Rope \| 3 \|[^\n]*\n/, '')}\n\n[Carried > Leather pack]\nRope | 3`);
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

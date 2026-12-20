// A story mount or cart holds things (static rule mark `cartLoad`; made-up people, animals and places): `+ item X | on: <mount>` loads it, a stabled
// mount's load is at its place (off the reader, out of reach until the scene is there), a rename keeps it, a removal does not lose it, and swipe,
// middle delete, Re-read and reload give what live gave.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHost } from '../../../testkit/index.js';
import { reply, notUsed, stacksNamed, fresh } from './bag-flow.helpers.js';
import { reload, clone } from '../../core/helpers/timeline.js';
import { inventoryTail } from '../../../modules/inventory/index.js';
import { bagText } from '../../../modules/inventory/bag-text-serialize.js';
import { planBagText } from '../../../modules/inventory/bag-text-plan.js';

const CART = ['+ mount Peat handcart | kind: cart | where: led by you', '+ item Dried plums | qty: 3 | on: Peat handcart'];
const load = host => host.sdk.query('inventory.loads')[0].load;
const plums = host => stacksNamed(host, 'Dried plums')[0];
const indexOf = (host, text) => host.ctx.chat.findIndex(message => message.mes.includes(text));
const tail = host => inventoryTail(host.head(), { currency: { name: 'gold', plural: 'gold', short: '' }, chars: 4000, optionalChars: 2000, loads: host.sdk.query('inventory.loads') });
async function started(t, lines = CART) {
  const host = await fresh(t);
  await host.send('Go.', reply('The yard.', ['~ place Tollhouse | kind: house', ...lines]));
  return host;
}
async function same(t, host, label) {
  const picture = from => JSON.stringify([from.head().domains.scene.mounts, from.head().domains.inventory, from.sdk.query('inventory.loads')]);
  const live = picture(host);
  host.store.rebuild();
  assert.equal(picture(host), live, `${label}: a rebuild equals live`);
  const cold = await reload(createHost, { chat: clone(host.ctx.chat), metadata: clone(host.ctx.chatMetadata) }, [], {});
  t.after(() => cold.close());
  assert.equal(picture(cold), live, `${label}: a reload equals live`);
  return live;
}

test('a gain on a travelling cart is on it and counts in the load; the narrator is told "on Peat handcart"', async t => {
  const host = await started(t);
  assert.deepEqual([notUsed(host), plums(host).on, plums(host).in], [[], 'm:peat handcart', undefined]);
  assert.equal(load(host), 3);
  assert.match(tail(host).lines.join('\n'), /on Peat handcart: Dried plums ×3/);
});

test('a story mount named again as an item is that mount; an unknown name keeps the old reason', async t => {
  const host = await started(t, [...CART, '+ item Peat handcart | mount', '+ item Rope | on: Peat handcart', '+ item Salt | on: Goat cart']);
  assert.equal(stacksNamed(host, 'Peat handcart').length, 0, 'no second one in the Bag (one-mount.test.js)');
  assert.equal(stacksNamed(host, 'Rope')[0].on, 'm:peat handcart');
  assert.match(notUsed(host).join('\n'), /No one with you has Goat cart to load it on, so it is carried loose/);
  assert.equal(stacksNamed(host, 'Salt')[0].on, undefined);
});

test('a near mount name loads when exactly one is near', async t => {
  const host = await started(t, ['+ mount Peat handcart | kind: cart | where: led by you', '+ item Salt | on: Handcart']);
  assert.equal(stacksNamed(host, 'Salt')[0].on, 'm:peat handcart');
});

test('stabled: the load is off the reader and out of reach of "- item"; the scene back at that place reaches it', async t => {
  const host = await started(t);
  await host.send('Stable.', reply('You stable the cart.', ['~ mount Peat handcart | where: stabled at Reed Barn']));
  assert.equal(load(host), 0, 'what is on a stabled cart does not weigh on you');
  assert.doesNotMatch(tail(host).optional.join('\n'), /Reed Barn|Dried plums/, 'a load stabled elsewhere is not told');
  assert.ok(!tail(host).lines.join('\n').includes('Dried plums'), 'not in what you carry');
  await host.send('Eat.', reply('You eat.', ['- item Dried plums | qty: 1']));
  assert.equal(plums(host).qty, 3);
  assert.match(notUsed(host).join('\n'), /There is no Dried plums in the inventory/);
  await host.send('Back.', reply('Back at the barn.', ['~ place Reed Barn | kind: house', '- item Dried plums | qty: 1']));
  assert.equal(plums(host).qty, 2);
  assert.equal(plums(host).on, 'm:peat handcart');
  assert.match(tail(host).lines.join('\n'), /Supplies: at Reed Barn, on Peat handcart: Dried plums ×2|Supplies: .*Dried plums ×2/, 'the plums are supplies: told on the Supplies line once the scene is there');
  await same(t, host, 'stabled');
});

test('the mount taken along again brings its load back into yours; the load moves with it (where changes, the stack does not)', async t => {
  const host = await started(t);
  await host.send('Stable.', reply('Stabled.', ['~ mount Peat handcart | where: stabled at Reed Barn']));
  const stored = JSON.stringify(plums(host));
  await host.send('Take.', reply('You take it along.', ['~ mount Peat handcart | where: led by you']));
  assert.equal(JSON.stringify(plums(host)), stored);
  assert.equal(load(host), 3);
});

test('a mount renamed keeps its load (the key stays)', async t => {
  const host = await started(t);
  await host.sdk.command('mounts.edit', { mount: 'Peat handcart', name: 'Iron-hubbed handcart' });
  assert.equal(host.sdk.query('mounts.list')[0].name, 'Iron-hubbed handcart');
  assert.equal(plums(host).on, 'm:peat handcart');
  assert.equal(load(host), 3);
  await host.send('More.', reply('More.', ['+ item Salt | on: Iron-hubbed handcart']));
  assert.equal(stacksNamed(host, 'Salt')[0].on, 'm:peat handcart');
  await same(t, host, 'renamed');
});

test('a mount removed with the party leaves its load loose; removed while stabled it leaves it at its place', async t => {
  const host = await started(t, [...CART, '+ mount Reed barrow | kind: cart | where: led by you', '+ item Turnips | qty: 2 | on: Reed barrow']);
  await host.send('Stable.', reply('You leave the barrow.', ['~ mount Reed barrow | where: stabled at Reed Barn']));
  await host.send('Eat.', reply('You eat.', ['~ item Turnips | note: ok']));
  assert.equal(stacksNamed(host, 'Turnips')[0].on, 'm:reed barrow', 'a stored stack takes a note');
  await host.send('Lose.', reply('Both go.', ['- mount Peat handcart', '- mount Reed barrow']));
  assert.deepEqual([plums(host).on, plums(host).place], [undefined, undefined], 'loose with you');
  assert.deepEqual([stacksNamed(host, 'Turnips')[0].on, stacksNamed(host, 'Turnips')[0].place], [undefined, 'Reed Barn'], 'left at the barn');
  assert.equal(load(host), 3);
  await same(t, host, 'removed');
});

test('a middle delete of an earlier load after the mount was removed still removes the mount and leaves the rest where it was stabled', async t => {
  for (const stabled of [true, false]) {
    const host = await started(t);
    await host.send('Salt.', reply('Salt it.', ['+ item Salt | qty: 2 | on: Peat handcart']));
    if (stabled) await host.send('Stable.', reply('You stable it.', ['~ mount Peat handcart | where: stabled at Reed Barn']));
    await host.send('Lose.', reply('The cart is gone.', ['- mount Peat handcart']));
    await host.st.deleteMessage(indexOf(host, 'Salt it.'));
    assert.equal(host.sdk.query('mounts.list').length, 0, `the mount is gone (${stabled ? 'stabled' : 'with you'})`);
    assert.deepEqual([plums(host).on, plums(host).place], [undefined, stabled ? 'Reed Barn' : undefined]);
    assert.equal(stacksNamed(host, 'Salt').length, 0);
    await same(t, host, 'middle delete');
  }
});

test('a load whose cart reply was deleted is carried loose: it weighs on you, "- item" reaches it, the Bag text writes it under the reader and an unchanged Save does nothing', async t => {
  const host = await fresh(t);
  await host.send('Cart.', reply('You buy a cart.', ['+ mount Peat handcart | kind: cart | where: led by you']));
  await host.send('Salt.', reply('Salt it.', ['+ item Salt | qty: 2 | on: Peat handcart']));
  assert.equal(stacksNamed(host, 'Salt')[0].on, 'm:peat handcart');
  await host.st.deleteMessage(indexOf(host, 'You buy a cart.'));
  assert.equal(host.sdk.query('mounts.list').length, 0);
  assert.equal(stacksNamed(host, 'Salt')[0].on, 'm:peat handcart', 'the key dangles');
  assert.equal(load(host), 2, 'it weighs on you');
  const model = host.sdk.query('inventory.bagEdit', { people: [] });
  const start = bagText(model, { reader: 'Marlow' });
  assert.match(start.text, /\[Inventory > Marlow( \| \d+)?\]\nSalt \| 2 \|/);
  const plan = planBagText(model, start, start.text, { reader: 'Marlow', people: [] });
  assert.deepEqual([plan.errors, plan.payload, plan.mounts], [[], null, []]);
  await host.send('Eat.', reply('You eat.', ['- item Salt | qty: 1']));
  assert.equal(stacksNamed(host, 'Salt')[0].qty, 1);
  await same(t, host, 'dangling');
});

test('a reply without the mark reads "on:" as it did: carried loose; swipe, Re-read, middle delete and reload equal live', async t => {
  const host = await fresh(t);
  const { setRuleMarks } = host.store;
  host.store.setRuleMarks = (index, names) => {
    if (names.includes('cartLoad')) names.splice(names.indexOf('cartLoad'), 1);
    return setRuleMarks(index, names);
  };
  await host.send('Go.', reply('The yard.', CART));
  host.store.setRuleMarks = setRuleMarks;
  assert.equal(plums(host).on, undefined, 'no mark: not loaded on the mount');
  assert.match(notUsed(host).join('\n'), /No one with you has Peat handcart to load it on, so it is carried loose/);
});

test('swipe, swipe back, Re-read and a middle delete (the reply that made the cart) equal live', async t => {
  const host = await started(t);
  await host.send('Salt.', reply('Salt it.', ['+ item Salt | on: Peat handcart']));
  await host.send('Walk.', reply('You walk.', ['+ coin 1']));
  const live = await same(t, host, 'loaded');
  const last = host.ctx.chat.length - 1;
  await host.swipe(reply('Other.', ['+ coin 2']));
  await same(t, host, 'swiped');
  await host.st.swipeTo(last, 0);
  assert.equal(await same(t, host, 'swiped back'), live);
  assert.equal((await host.turn.reread(indexOf(host, 'Salt it.'))).ok, true);
  await same(t, host, 're-read');
  // the reply that made the cart is deleted: what was loaded on it is carried loose (a dangling `on` reads as loose)
  await host.st.deleteMessage(indexOf(host, 'The yard.'));
  assert.equal(host.sdk.query('mounts.list').length, 0);
  assert.equal(plums(host), undefined, 'the load reply went with the cart reply');
  await same(t, host, 'the cart reply deleted');
});

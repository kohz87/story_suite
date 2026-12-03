// Packing up and moving on in one reply (owner, 3 Dec: the cart and the camp's things stayed at the cave when the party left with them): the
// reply's place line runs first, yet `+ item X | from: <the place it began at>` still takes from there, and the cart you own there, named again
// with "| mount", is that cart (with what is on it), not a second. A place you were never at in this reply stays out of reach. Rebuild and reload equal live.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHost } from '../../../testkit/index.js';
import { reload, clone } from '../../core/helpers/timeline.js';
import { fresh, reply } from './bag-flow.helpers.js';

const stacks = (host, name) => {
  const inv = host.head().domains.inventory;
  return Object.values(inv.stacks).filter(each => inv.defs[each.def].name === name).map(each => ({ place: each.place ?? '', in: each.in ? inv.defs[inv.stacks[each.in].def].name : '', qty: each.qty }));
};

test('a reply that moves on takes the camp\'s things and its own cart along', async t => {
  const host = await fresh(t);
  await host.send('Camp.', reply('You camp.', ['~ place Hill Cave | kind: cave | region: Downs', '+ item Handcart | mount', '+ item Lantern | on: Handcart', '- item Handcart | left at: Hill Cave', '+ item Camp Kit | left at: Hill Cave', '+ item Bear Trap | left at: Hill Cave', '+ item Nest Jar | left at: Hill Cave']));
  assert.deepEqual(stacks(host, 'Lantern'), [{ place: 'Hill Cave', in: 'Handcart', qty: 1 }], 'on the cart, at the cave');
  assert.deepEqual(stacks(host, 'Handcart'), [{ place: 'Hill Cave', in: '', qty: 1 }]);
  await host.send('We leave.', reply('You haul west.', ['~ place Willow Ford | kind: wild | region: Downs', '+ item Handcart | mount', '+ item Camp Kit | from: Hill Cave | on: Handcart', '+ item Bear Trap | from: Hill Cave', '+ item Old Lamp | from: Stone Mill', '+ item Lantern | from: Hill Cave', '- item Nest Jar']));
  assert.deepEqual(stacks(host, 'Handcart'), [{ place: '', in: '', qty: 1 }], 'the one cart, taken along, not a second');
  assert.deepEqual(stacks(host, 'Camp Kit'), [{ place: '', in: 'Handcart', qty: 1 }], 'taken from where the reply began, onto the cart');
  assert.deepEqual(stacks(host, 'Bear Trap'), [{ place: '', in: '', qty: 1 }]);
  assert.deepEqual(stacks(host, 'Lantern'), [{ place: '', in: 'Handcart', qty: 1 }], 'came along on the cart: already with you, not a second');
  assert.deepEqual(stacks(host, 'Nest Jar'), [], 'used up from where the reply began');
  const live = JSON.stringify(host.head().domains);
  host.store.rebuild();
  assert.equal(JSON.stringify(host.head().domains), live, 'a rebuild equals live');
  const cold = await reload(createHost, { chat: clone(host.ctx.chat), metadata: clone(host.ctx.chatMetadata) }, [], {});
  t.after(() => cold.close());
  assert.equal(JSON.stringify(cold.head().domains), live, 'a reload equals live');
});

test('a place the reply did not begin at stays out of reach after a move', async t => {
  const host = await fresh(t);
  await host.send('Camp.', reply('You camp.', ['~ place Hill Cave | kind: cave | region: Downs', '+ item Bear Trap | left at: Hill Cave']));
  await host.send('Go.', reply('You go.', ['~ place Willow Ford | kind: wild | region: Downs']));
  await host.send('Go on.', reply('You go on.', ['~ place Stone Mill | kind: mill | region: Downs', '+ item Bear Trap | from: Hill Cave']));
  assert.deepEqual(stacks(host, 'Bear Trap'), [{ place: 'Hill Cave', in: '', qty: 1 }], 'still at the cave');
});

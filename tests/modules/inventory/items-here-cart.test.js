// A cart left at camp (owner, 3 Dec: the handcart at the cave was mended and never showed it, and added nothing to the carry limit): a gain named
// as a cart is one, a repair line mends it where it is, "left at" for a thing already there keeps it, taking it along raises the limit, and
// "~ item X | mount" makes a thing you have a cart. A rebuild and a reload equal live.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHost } from '../../../testkit/index.js';
import { reload, clone } from '../../core/helpers/timeline.js';
import { fresh, reply } from './bag-flow.helpers.js';

const cart = (host, name) => {
  const inv = host.head().domains.inventory;
  const stack = Object.values(inv.stacks).find(each => inv.defs[each.def].name === name);
  return stack && { note: stack.note ?? '', place: stack.place ?? '', mount: stack.mount === true, carry: stack.carry ?? null };
};
const limit = host => host.sdk.query('inventory.encumbrance', {}).capacity;

test('a handcart left at camp is a cart, mended there, kept there, and adds to the limit once taken along', async t => {
  const host = await fresh(t);
  await host.send('Camp.', reply('You camp.', ['~ place Hill Cave | kind: cave | region: Downs', '+ item Damaged Handcart | note: cracked wheel | left at: Hill Cave']));
  assert.deepEqual(cart(host, 'Damaged Handcart'), { note: 'cracked wheel', place: 'Hill Cave', mount: true, carry: 60 });
  const base = limit(host);
  await host.send('Mend it.', reply('You mend it.', ['~ item Damaged Handcart | repair: mend | note: new spokes, rolls sound', '- item Damaged Handcart | left at: Hill Cave']));
  assert.deepEqual(cart(host, 'Damaged Handcart'), { note: 'new spokes, rolls sound', place: 'Hill Cave', mount: true, carry: 60 }, 'mended where it is, and kept there');
  await host.send('Go.', reply('You roll out.', ['+ item Damaged Handcart | from: Hill Cave', '+ item Old Barrow', '~ item Old Barrow | mount']));
  assert.equal(cart(host, 'Damaged Handcart').place, '', 'taken along');
  assert.equal(cart(host, 'Old Barrow').mount, true, 'made a cart by its line');
  assert.equal(limit(host), base + 60 + cart(host, 'Old Barrow').carry, 'both carts add to the limit');
  const live = JSON.stringify(host.head().domains);
  host.store.rebuild();
  assert.equal(JSON.stringify(host.head().domains), live, 'a rebuild equals live');
  const cold = await reload(createHost, { chat: clone(host.ctx.chat), metadata: clone(host.ctx.chatMetadata) }, [], {});
  t.after(() => cold.close());
  assert.equal(JSON.stringify(cold.head().domains), live, 'a reload equals live');
});

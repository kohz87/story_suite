// The item lines under the `cartLoad` rule mark (made-up things and places): `in:` and `on:` find a container by a near name; `~ item` finds what is stored at a
// place; ammunition is one stacking row of goods; `kind: bag` makes a bag. Each is also shown unchanged for a reply without the mark.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHost } from '../../../testkit/index.js';
import { reload, clone } from '../../core/helpers/timeline.js';
import { reply, fresh, notUsed, stacksNamed } from './bag-flow.helpers.js';

const without = host => {
  const { setRuleMarks } = host.store;
  host.store.setRuleMarks = (index, names) => {
    if (names.includes('cartLoad')) names.splice(names.indexOf('cartLoad'), 1);
    return setRuleMarks(index, names);
  };
};
async function same(t, host, label) {
  const picture = from => JSON.stringify([from.head().domains.inventory, from.sdk.query('inventory.loads')]);
  const live = picture(host);
  host.store.rebuild();
  assert.equal(picture(host), live, `${label}: a rebuild equals live`);
  const cold = await reload(createHost, { chat: clone(host.ctx.chat), metadata: clone(host.ctx.chatMetadata) }, [], {});
  t.after(() => cold.close());
  assert.equal(picture(cold), live, `${label}: a reload equals live`);
}

test('2. in: Quiver finds "Patched leather quiver"; two near ones are named in the reason; an older reply keeps the old reason', async t => {
  const host = await fresh(t);
  await host.send('Kit.', reply('Kit.', ['+ item Patched leather quiver', '+ item Iron arrows | qty: 5 | in: Quiver']));
  assert.deepEqual(notUsed(host), []);
  assert.equal(stacksNamed(host, 'Iron arrows')[0].in, stacksNamed(host, 'Patched leather quiver')[0].id);
  await host.send('Spare.', reply('Spare.', ['+ item Spare quiver', '+ item Reed arrows | qty: 3 | in: Quiver']));
  assert.match(notUsed(host).join('\n'), /could be Patched leather quiver or Spare quiver, so it is carried loose/);
  assert.equal(stacksNamed(host, 'Reed arrows')[0].in, undefined);
  await host.send('Move.', reply('Move.', ['~ item Reed arrows | in: Spare quiver', '~ item Reed arrows | in: Quiver']));
  assert.equal(stacksNamed(host, 'Reed arrows')[0].in, stacksNamed(host, 'Spare quiver')[0].id);
  const old = await fresh(t);
  without(old);
  await old.send('Kit.', reply('Kit.', ['+ item Patched leather quiver', '+ item Iron arrows | qty: 5 | in: Quiver']));
  assert.match(notUsed(old).join('\n'), /You carry no Quiver to put it in, so it is carried loose/);
  await same(t, host, 'near');
});

test('2. on: Mule finds the one carrier whose name is near', async t => {
  const host = await fresh(t);
  await host.send('Buy.', reply('Buy.', ['+ item Brown mule | mount', '+ item Saddle roll | on: Mule']));
  assert.deepEqual(notUsed(host), []);
  assert.equal(stacksNamed(host, 'Saddle roll')[0].in, stacksNamed(host, 'Brown mule')[0].id);
});

test('3. ~ item | note | left at: updates the stack stored at that place; one stack anywhere is that one; two places need left at; it does not move', async t => {
  const host = await fresh(t);
  await host.send('Camp.', reply('Camp.', ['~ place Hill Cave | kind: cave | region: Downs', '+ item Crushed oat fodder | qty: 2 | note: 9 days', '- item Crushed oat fodder | left at: Hill Cave']));
  await host.send('Walk.', reply('Walk.', ['~ place Long Road | kind: wild | region: Downs']));
  await host.send('Walk.', reply('Walk.', ['~ place Far Ford | kind: wild | region: Downs']));
  await host.send('Count.', reply('Days pass.', ['~ item Crushed oat fodder | note: 8 days | left at: Hill Cave']));
  assert.deepEqual(notUsed(host), []);
  const [fodder] = stacksNamed(host, 'Crushed oat fodder');
  assert.deepEqual([fodder.note, fodder.place, fodder.qty], ['8 days', 'Hill Cave', 2], 'the stored stack changed where it is');
  await host.send('Again.', reply('Again.', ['~ item Crushed oat fodder | note: 7 days']));
  assert.equal(stacksNamed(host, 'Crushed oat fodder')[0].note, '7 days', 'the one stack anywhere');
  await host.send('Buy.', reply('Buy.', ['+ item Crushed oat fodder | qty: 1', '- item Crushed oat fodder | left at: Far Ford']));
  await host.send('Away.', reply('Away.', ['~ place Long Road | kind: wild | region: Downs']));
  await host.send('Two.', reply('Two.', ['~ item Crushed oat fodder | note: 6 days']));
  assert.match(notUsed(host).join('\n'), /stored at Far Ford and Hill Cave: say which with "left at:"/);
  await host.send('Which.', reply('Which.', ['~ item Crushed oat fodder | note: 5 days | left at: Far Ford']));
  assert.deepEqual(stacksNamed(host, 'Crushed oat fodder').map(stack => [stack.place, stack.note]).sort(), [['Far Ford', '5 days'], ['Hill Cave', '7 days']]);
  await same(t, host, 'stored');
});

test('3. an older reply does not find what is stored elsewhere', async t => {
  const host = await fresh(t);
  await host.send('Camp.', reply('Camp.', ['~ place Hill Cave | kind: cave | region: Downs', '+ item Crushed oat fodder', '- item Crushed oat fodder | left at: Hill Cave', '~ place Far Ford | kind: wild | region: Downs']));
  without(host);
  await host.send('Count.', reply('Days pass.', ['~ item Crushed oat fodder | note: 8 days | left at: Hill Cave']));
  assert.match(notUsed(host).join('\n'), /There is no Crushed oat fodder in the inventory/);
});

test('4. ammunition: "Crossbow bolts | qty: 12" is one row of 12 goods with no slot; a def an older reply made as a weapon is mended', async t => {
  const host = await fresh(t);
  await host.send('Buy.', reply('Buy.', ['+ item Crossbow bolts | qty: 12', '+ item Sling stones | qty: 20', '+ item Iron arrows | qty: 16']));
  for (const [name, qty] of [['Crossbow bolts', 12], ['Sling stones', 20], ['Iron arrows', 16]]) {
    const rows = stacksNamed(host, name);
    const def = host.head().domains.inventory.defs[rows[0].def];
    assert.deepEqual([rows.length, rows[0].qty, def.kind, def.slot, def.stack], [1, qty, 'goods', null, true], name);
  }
  await host.send('More.', reply('More.', ['+ item Crossbow bolts | qty: 4']));
  assert.deepEqual(stacksNamed(host, 'Crossbow bolts').map(stack => stack.qty), [16]);
  // a def made as weapon equipment by a reply without the mark: the next gain makes one row of it
  const old = await fresh(t);
  without(old);
  await old.send('Buy.', reply('Buy.', ['+ item Crossbow bolts | qty: 3']));
  assert.equal(stacksNamed(old, 'Crossbow bolts').length, 3, 'an older reply: a row each');
  assert.equal(old.head().domains.inventory.defs[stacksNamed(old, 'Crossbow bolts')[0].def].slot, 'weapon');
  await same(t, host, 'ammunition');
});

test('5. + item X | kind: bag makes a bag carrier: the number of the name\'s last word (a hyphenated one by its last part), else 5', async t => {
  const host = await fresh(t);
  await host.send('Buy.', reply('Buy.', ['+ item Canvas shoulder-satchel | kind: bag', '+ item Reed basket | kind: bag', '+ item Leather pack | kind: bag']));
  assert.deepEqual(['Canvas shoulder-satchel', 'Reed basket', 'Leather pack'].map(name => stacksNamed(host, name)[0].carry), [5, 5, 10]);
  assert.equal(host.sdk.query('items.carry').capacity, 30 + 5 + 5 + 10);
  const old = await fresh(t);
  without(old);
  await old.send('Buy.', reply('Buy.', ['+ item Canvas shoulder-satchel | kind: bag']));
  assert.equal(stacksNamed(old, 'Canvas shoulder-satchel')[0].carry, undefined, 'an older reply: plain goods');
  await same(t, host, 'bags');
});

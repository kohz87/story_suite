// The `itemNear` rule mark (static: set on a reply's first live capture): a `- item` / `~ item` line whose name is no item's takes the one item in its
// reach whose name holds every word of it, or whose every word it holds, and the receipt says which. Several near items or none are refused as before;
// `+ item` is never near; an older reply refuses as before, live and on Re-read; swipe, Re-read, rebuild and reload equal live.
import test from 'node:test';
import assert from 'node:assert/strict';
import { fresh, reply, notUsed, same, stacksNamed } from './bag-flow.helpers.js';
import { nearNames } from '../../../modules/inventory/story-parts/item-near.js';

const rows = host => {
  const inv = host.head().domains.inventory;
  return Object.values(inv.stacks).map(stack => [inv.defs[stack.def].name, stack.qty, stack.note ?? '', stack.place ?? '']).sort((a, b) => a[0].localeCompare(b[0]));
};
const receipts = host => host.store.receipts().map(item => item.receipt?.summary ?? '').join('\n');
// An older reply: every rule mark it would get except `itemNear` (the live capture reads the same list).
function older(host) {
  const { setRuleMarks } = host.store;
  host.store.setRuleMarks = (index, names) => {
    if (names.includes('itemNear')) names.splice(names.indexOf('itemNear'), 1);
    return setRuleMarks(index, names);
  };
  return () => { host.store.setRuleMarks = setRuleMarks; };
}
async function stocked(t) {
  const host = await fresh(t);
  await host.send('Pack.', reply('You pack.', ['+ item Oiled-Linen Bedroll | qty: 1', '+ item Pewter Sample-Flask | qty: 1', '+ item Smoked Eel | qty: 2', '+ item Smoked Trout | qty: 2']));
  return host;
}

test('near names: every word of one in the other, without case, hyphens, punctuation or a plural s', () => {
  assert.equal(nearNames('Bedroll', 'Oiled-Linen Bedroll'), true);
  assert.equal(nearNames('oiled linen bedrolls', 'Oiled-Linen Bedroll'), true);
  assert.equal(nearNames('Soldered Pewter Flask', 'Pewter Sample-Flask'), false, 'a word of each is missing from the other');
  assert.equal(nearNames('Bedroll cord', 'Oiled-Linen Bedroll'), false);
});

test('a new reply: the one near item is taken and the receipt names it; swipe, Re-read, rebuild and reload equal live', async t => {
  const host = await stocked(t);
  await host.send('Rain.', reply('It rains.', ['~ item Linen Bedroll | note: damp']));
  assert.deepEqual(notUsed(host), []);
  assert.equal(stacksNamed(host, 'Oiled-Linen Bedroll')[0]?.note, 'damp');
  assert.match(receipts(host), /Linen Bedroll → Oiled-Linen Bedroll: Oiled-Linen Bedroll: damp/);
  await host.swipe(reply('You leave the bedroll.', ['- item Bedrolls | qty: 1']));
  assert.deepEqual(stacksNamed(host, 'Oiled-Linen Bedroll'), [], 'the swipe decides anew');
  assert.match(receipts(host), /Bedrolls → Oiled-Linen Bedroll: Lost Oiled-Linen Bedroll/);
  assert.equal((await host.sdk.reread(host.store.headIndex())).ok, true);
  assert.deepEqual(stacksNamed(host, 'Oiled-Linen Bedroll'), [], 'the Re-read');
  await same(t, host, 'near');
});

test('a new reply: several near items, or none, are refused as today; + item is never near', async t => {
  const host = await stocked(t);
  const before = rows(host);
  await host.send('Eat.', reply('You eat.', ['- item Smoked Fish | qty: 1', '- item Smoked | qty: 1', '~ item Sample Canister | note: sealed']));
  const why = notUsed(host).join('\n');
  assert.match(why, /There is no Smoked in the inventory; it could be Smoked Eel or Smoked Trout/);
  assert.match(why, /There is no Smoked Fish in the inventory/);
  assert.match(why, /There is no Sample Canister in the inventory/);
  await host.send('Buy.', reply('You buy one.', ['+ item Bedroll | qty: 1']));
  assert.deepEqual(rows(host), [...before, ['Bedroll', 1, '', '']].sort((a, b) => a[0].localeCompare(b[0])), 'a gain is a new item');
});

test('an item out of reach is never the near one: left at another place', async t => {
  const host = await stocked(t);
  await host.send('Camp.', reply('You camp.', ['~ place Hill Cave | kind: cave | region: Downs', '- item Pewter Sample-Flask | left at: Hill Cave']));
  await host.send('Walk.', reply('You walk.', ['~ place Long Road | kind: wild | region: Downs']));
  await host.send('Later.', reply('Later.', ['~ place Far Ford | kind: wild | region: Downs']));
  await host.send('Drink.', reply('You drink.', ['- item Sample Flask | qty: 1']));
  assert.match(notUsed(host).join('\n'), /There is no Sample Flask in the inventory/);
  assert.equal(stacksNamed(host, 'Pewter Sample-Flask').length, 1);
});

test('an old reply without the mark refuses a near name as before, live and on Re-read', async t => {
  const host = await stocked(t);
  const restore = older(host);
  await host.send('Leave it.', reply('You leave the bedroll.', ['- item Bedroll | qty: 1']));
  restore();
  assert.match(notUsed(host).join('\n'), /There is no Bedroll in the inventory/);
  assert.equal(stacksNamed(host, 'Oiled-Linen Bedroll').length, 1);
  await host.sdk.reread(host.store.headIndex());
  assert.equal(stacksNamed(host, 'Oiled-Linen Bedroll').length, 1, 'the Re-read keeps it refused');
  await same(t, host, 'old');
});

// The `itemLots` rule mark (made-up things): an item in several lots. `~ item` changes the lots that lie together as one; `- item` and `~ item` take the lots
// the line names first, then yours, then loose; `- item … | from: <place>` takes what is stored there; a load on a mount standing at the scene's place is in
// reach; a companion's keepsake can be lost. An older reply is refused as before; swipe, Re-read, rebuild and reload equal live.
import test from 'node:test';
import assert from 'node:assert/strict';
import { fresh, reply, notUsed, same, stacksNamed, kept, writePeople } from './bag-flow.helpers.js';

// An older reply: every rule mark it would get except `itemLots`.
function older(host) {
  const { setRuleMarks } = host.store;
  host.store.setRuleMarks = (index, names) => {
    if (names.includes('itemLots')) names.splice(names.indexOf('itemLots'), 1);
    return setRuleMarks(index, names);
  };
}
const where = (host, stack) => {
  const { defs, stacks } = host.head().domains.inventory;
  return stack.in ? defs[stacks[stack.in].def].name : stack.on ?? stack.place ?? (stack.owner === 'party' ? 'loose' : stack.owner);
};
const lots = (host, name) => stacksNamed(host, name).map(stack => [where(host, stack), stack.qty, stack.note]).sort((a, b) => (a.join() < b.join() ? -1 : 1));
const PEOPLE = [{ id: 'npc_wren0001', name: 'Wren', withYou: true }, { id: 'npc_brock001', name: 'Brock' }];

// Oats bought twice for one cart, each with its own note: two lots the prompt tells as one thing.
const CART = ['+ mount Pony-wagon | kind: wagon | where: with the party', '+ item Crushed oats | kind: supply | note: 6 days of fodder | on: Pony-wagon'];
const TOPPED = ['+ item Crushed oats | kind: supply | note: 9 days of fodder left | on: Pony-wagon'];

test('two lots on one cart take a new note as one; swipe, Re-read, rebuild and reload equal live', async t => {
  const host = await fresh(t);
  await host.send('Buy.', reply('You buy oats.', CART));
  await host.send('More.', reply('You top them up.', TOPPED));
  assert.equal(stacksNamed(host, 'Crushed oats').length, 2);
  await host.send('Ride.', reply('A day passes.', ['~ item Crushed oats | note: 8 days of fodder left']));
  assert.deepEqual(notUsed(host), []);
  assert.deepEqual(lots(host, 'Crushed oats').map(([, qty, note]) => [qty, note]), [[2, '8 days of fodder left']]);
  await host.swipe(reply('Two days pass.', ['~ item Crushed oats | qty: 1']));
  assert.deepEqual(lots(host, 'Crushed oats').map(([, qty]) => qty), [1], 'the swipe decides anew');
  assert.match(lots(host, 'Crushed oats')[0][2], /6 days of fodder/);
  assert.match(lots(host, 'Crushed oats')[0][2], /9 days of fodder left/, 'a count alone keeps both notes');
  assert.equal((await host.sdk.reread(host.store.headIndex())).ok, true);
  assert.deepEqual(lots(host, 'Crushed oats').map(([, qty]) => qty), [1], 'the Re-read');
  await same(t, host, 'one cart');
});

test('an older reply is refused as before, and stays so', async t => {
  const host = await fresh(t);
  await host.send('Buy.', reply('You buy oats.', CART));
  await host.send('More.', reply('You top them up.', TOPPED));
  older(host);
  await host.send('Ride.', reply('A day passes.', ['~ item Crushed oats | note: 8 days of fodder left']));
  assert.match(notUsed(host).join(), /several lots of Crushed oats/);
  await same(t, host, 'older');
});

test('lots apart stay apart: the named one, else yours and loose first', async t => {
  const host = await fresh(t);
  await host.send('Pack.', reply('You pack.', ['+ item Hemp sack | kind: bag', '+ item Salt block | qty: 2 | in: Hemp sack', '+ item Salt block | qty: 2']));
  await writePeople(host, PEOPLE);
  await host.send('Share.', reply('Wren takes some.', ['+ item Salt block | qty: 2 | to: Wren']));
  await host.send('Use.', reply('You use some.', ['- item Salt block | in: Hemp sack', '- item Salt block | from: Wren | qty: 2', '~ item Salt block | note: damp']));
  assert.deepEqual(notUsed(host), []);
  assert.deepEqual(lots(host, 'Salt block'), [['Hemp sack', 1, ''], ['loose', 2, 'damp']]);
  await host.send('More.', reply('More than is loose.', ['- item Salt block | qty: 3']));
  assert.deepEqual(lots(host, 'Salt block'), [], 'a loss goes on across the lots');
  await same(t, host, 'apart');
});

test('pieces that do not stack are still refused', async t => {
  const host = await fresh(t);
  await host.send('Arm.', reply('You arm.', ['+ item Iron dagger | kind: weapon', '+ item Iron dagger | kind: weapon']));
  await host.send('Chip.', reply('One chips.', ['~ item Iron dagger | note: chipped']));
  assert.match(notUsed(host).join(), /several lots of Iron dagger/);
});

test('- item from: a place takes what is stored there, from afar; without from: it stays out of reach', async t => {
  const host = await fresh(t);
  await host.send('Camp.', reply('Camp.', ['~ place Hill Cave | kind: cave | region: Downs', '+ item Wolf pelt | qty: 5', '- item Wolf pelt | qty: 4 | left at: Hill Cave']));
  await host.send('Walk.', reply('You walk.', ['~ place Long Road | kind: wild | region: Downs']));
  await host.send('Town.', reply('Town.', ['~ place Far Ford | kind: village | region: Downs']));
  await host.send('Sell.', reply('The factor sends for them.', ['- item Wolf pelt | qty: 3 | from: Hill Cave']));
  assert.deepEqual(notUsed(host), []);
  assert.deepEqual(lots(host, 'Wolf pelt'), [['Hill Cave', 1, ''], ['loose', 1, '']]);
  await host.send('Sell.', reply('Both.', ['- item Wolf pelt', '- item Wolf pelt']));
  assert.match(notUsed(host).join(), /no Wolf pelt in the inventory/);
  assert.deepEqual(lots(host, 'Wolf pelt'), [['Hill Cave', 1, '']]);
  await same(t, host, 'from a place');
});

test('a load on a mount halted at the scene\'s place in free words can be sold; one stabled elsewhere cannot', async t => {
  const host = await fresh(t);
  await host.send('Load.', reply('You load.', ['+ mount Dun ponies | kind: pony | where: with the party', '+ item Beast pelt | qty: 2 | on: Dun ponies']));
  await host.send('Halt.', reply('You halt.', ['~ place Oxbow Court / Outer Green | kind: yard | region: Downs', '~ mount Dun ponies | where: halted beside the hay-shed on Oxbow Court\'s outer green, unharnessed']));
  await host.send('Sell.', reply('You sell one.', ['- item Beast pelt']));
  assert.deepEqual(notUsed(host), []);
  assert.equal(stacksNamed(host, 'Beast pelt')[0].qty, 1);
  await host.send('Walk.', reply('You walk on.', ['~ place Far Ford | kind: village | region: Downs']));
  await host.send('Sell.', reply('You sell one.', ['- item Beast pelt']));
  assert.match(notUsed(host).join(), /no Beast pelt/);
  assert.equal(stacksNamed(host, 'Beast pelt')[0].qty, 1);
  await same(t, host, 'mount');
});

test('a companion\'s keepsake is lost by an item line: the one who travels with you, or the one named', async t => {
  const host = await fresh(t);
  await writePeople(host, [{ ...PEOPLE[0], keepsakes: [{ name: 'Ash bow', description: 'her own' }, { name: 'Bone comb', description: '' }] }, { ...PEOPLE[1], keepsakes: [{ name: 'Tin whistle', description: '' }] }]);
  await host.send('Break.', reply('The bow breaks.', ['- item Ash bow', '- item Tin whistle']));
  assert.deepEqual(kept(host, 'Wren').map(([name]) => name), ['Bone comb']);
  assert.match(notUsed(host).join(), /no Tin whistle/, 'someone who is not with you is named');
  assert.equal(kept(host, 'Brock').length, 1);
  await host.send('Lose.', reply('He loses it.', ['- item Tin whistle | from: Brock']));
  assert.deepEqual(kept(host, 'Brock'), []);
  await same(t, host, 'keepsake');
});

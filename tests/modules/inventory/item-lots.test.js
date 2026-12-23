// The `itemLots` rule mark (made-up things): an item in several lots. `~ item` changes the lots that lie together as one; `- item` and `~ item` take the lots
// the line names first, then yours, then loose; `- item … | from: <place>` takes what is stored there; a load on a mount standing at the scene's place is in
// reach; a companion's keepsake can be lost. An older reply is refused as before; swipe, Re-read, rebuild and reload equal live.
import test from 'node:test';
import assert from 'node:assert/strict';
import { fresh, reply, notUsed, same, stacksNamed, kept, writePeople, indexOf } from './bag-flow.helpers.js';
import { namesPlace } from '../../../modules/inventory/reach.js';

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
  assert.deepEqual(lots(host, 'Crushed oats').map(([, qty, note]) => [qty, note]), [[1, '8 days of fodder left'], [1, '8 days of fodder left']]);
  await host.swipe(reply('Two days pass.', ['~ item Crushed oats | qty: 1']));
  assert.deepEqual(lots(host, 'Crushed oats').map(([, qty]) => qty), [1], 'the swipe decides anew');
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

test('a count or note with in: or on: names the lot there and moves nothing; a higher one takes your loose ones in', async t => {
  const host = await fresh(t);
  await host.send('Pack.', reply('You pack.', ['+ item Hemp sack | kind: bag', '+ item Salt block | qty: 2 | in: Hemp sack', '+ item Salt block | qty: 2']));
  await host.send('Use.', reply('You use some.', ['~ item Salt block | qty: 1 | in: Hemp sack']));
  assert.deepEqual(lots(host, 'Salt block'), [['Hemp sack', 1, ''], ['loose', 2, '']]);
  await host.send('Pack.', reply('All in.', ['~ item Salt block | qty: 3 | in: Hemp sack']));
  assert.deepEqual(notUsed(host), []);
  assert.deepEqual(lots(host, 'Salt block').map(([at]) => at).filter(at => at !== 'Hemp sack'), []);
  assert.equal(lots(host, 'Salt block').reduce((sum, [, qty]) => sum + qty, 0), 3);
  await same(t, host, 'in a sack');
});

test('an exact bag name wins over a near one; "on: Wren" is who it was used on', async t => {
  const host = await fresh(t);
  await writePeople(host, PEOPLE);
  await host.send('Pack.', reply('You pack.', ['+ item Pack | kind: bag', '+ item Leather pack | kind: bag', '+ item Salt block | qty: 2 | in: Pack', '+ item Salt block | qty: 2 | in: Leather pack', '+ item Linen strip | qty: 2', '+ item Linen strip | qty: 2 | to: Wren']));
  await host.send('Use.', reply('You use some.', ['- item Salt block | in: Pack', '- item Salt block | in: Pack', '- item Linen strip | on: Wren']));
  assert.deepEqual(lots(host, 'Salt block'), [['Leather pack', 2, '']]);
  assert.deepEqual(lots(host, 'Linen strip'), [['loose', 1, ''], ['npc_wren0001', 2, '']]);
});

test('two mounts halted here: the named one, also before a loose piece; a generic word or a place a day off is not here', async t => {
  const host = await fresh(t);
  await host.send('Load.', reply('You load.', ['+ mount Dun ponies | kind: pony | where: with the party', '+ mount Grey mule | kind: mule | where: with the party', '+ item Beast pelt | qty: 4 | on: Dun ponies', '+ item Beast pelt | qty: 2 | on: Grey mule', '+ item Beast pelt']));
  await host.send('Halt.', reply('You halt.', ['~ place Oxbow Court / Stable | kind: yard | region: Downs', '~ mount Dun ponies | where: halted on Oxbow Court\'s outer green', '~ mount Grey mule | where: halted on Oxbow Court\'s outer green']));
  await host.send('Sell.', reply('You sell.', ['- item Beast pelt | from: Grey mule', '- item Beast pelt | qty: 3 | from: Dun ponies']));
  assert.deepEqual(notUsed(host), []);
  assert.deepEqual(stacksNamed(host, 'Beast pelt').map(stack => stack.qty), [1, 1, 1]);
  await host.send('Sell.', reply('You sell the loose one.', ['- item Beast pelt']));
  await host.send('Sell.', reply('Not these.', ['- item Beast pelt | from: the white ox']));
  assert.match(notUsed(host).at(-1), /no Beast pelt/, 'another mount named');
  for (const where of ['in the stable at Hill Cave', 'left a day north of Oxbow Court']) {
    await host.send('Move.', reply('They are led off.', [`~ mount Dun ponies | where: ${where}`, `~ mount Grey mule | where: ${where}`]));
    await host.send('Sell.', reply('You try.', ['- item Beast pelt']));
    assert.match(notUsed(host).at(-1), /no Beast pelt/, where);
  }
  assert.equal(stacksNamed(host, 'Beast pelt').length, 2);
  await same(t, host, 'two mounts');
});

test('a loss from someone unknown or a place never takes a companion\'s keepsake; a locked one gives way to yours; a far store does not hide it', async t => {
  const host = await fresh(t);
  await writePeople(host, [{ ...PEOPLE[0], keepsakes: [{ name: 'Iron dagger', description: '' }, { name: 'Hemp rope', description: '' }] }]);
  await host.send('Fight.', reply('The bandit drops his.', ['- item Iron dagger | from: the bandit', '- item Iron dagger | from: Hill Cave']));
  assert.equal(kept(host, 'Wren').length, 2);
  await host.send('Cave.', reply('You leave yours.', ['~ place Hill Cave | kind: cave | region: Downs', '+ item Iron dagger | kind: weapon', '- item Iron dagger | left at: Hill Cave']));
  await host.send('Walk.', reply('Walk.', ['~ place Long Road | kind: wild | region: Downs']));
  await host.send('Break.', reply('Hers breaks.', ['- item Iron dagger']));
  assert.deepEqual(kept(host, 'Wren').map(([name]) => name), ['Hemp rope']);
  assert.equal(stacksNamed(host, 'Iron dagger').length, 1);
  await same(t, host, 'keepers');
});

test('deleting a note-only reply leaves a later loss as it was', async t => {
  const host = await fresh(t);
  await host.send('Buy.', reply('Buy.', ['+ item Crushed oats | qty: 2 | note: a']));
  await host.send('More.', reply('More.', ['+ item Crushed oats | qty: 3 | note: b']));
  await host.send('Note.', reply('Noted here.', ['~ item Crushed oats | note: damp']));
  await host.send('Feed.', reply('Fed.', ['- item Crushed oats | qty: 4']));
  const count = () => stacksNamed(host, 'Crushed oats').reduce((sum, stack) => sum + stack.qty, 0);
  assert.equal(count(), 1);
  await host.st.deleteMessage(indexOf(host, 'Noted here.'));
  assert.equal(count(), 1);
  await same(t, host, 'deleted');
});

test('a far mount named by on: has its own load changed there and never yours (mountWhole); a higher count in a bag moves loose ones, none are made', async t => {
  const host = await fresh(t);
  await host.send('Load.', reply('You load.', ['+ mount Dun ponies | kind: pony | where: with the party', '+ item Beast pelt | qty: 5 | on: Dun ponies', '+ item Beast pelt | qty: 2', '+ item Quiver | kind: bag', '+ item Reed arrows | qty: 2 | in: Quiver', '+ item Reed arrows | qty: 5']));
  await host.send('Go.', reply('You go.', ['~ place Far Ford | kind: village | region: Downs', '~ mount Dun ponies | where: stabled at Highmark']));
  const [loose] = lots(host, 'Beast pelt').filter(([at]) => at === 'loose');
  await host.send('Count.', reply('You count.', ['~ item Beast pelt | qty: 1 | on: Dun ponies', '~ item Beast pelt | note: damp | on: Dun ponies', '~ item Reed arrows | qty: 6 | in: Quiver']));
  assert.deepEqual(notUsed(host), []);
  assert.deepEqual(lots(host, 'Beast pelt'), [loose, ['m:dun ponies', 1, 'damp']]);
  assert.deepEqual(lots(host, 'Reed arrows'), [['Quiver', 6, ''], ['loose', 1, '']]);
  await same(t, host, 'far mount');
});

test('from: the last part of a far store is not that store while you carry some; in: a bag of that very name is a move', async t => {
  const host = await fresh(t);
  await host.send('Camp.', reply('Camp.', ['~ place Hill Cave / Camp | kind: camp | region: Downs', '+ item Wolf pelt | qty: 5', '- item Wolf pelt | qty: 3 | left at: Hill Cave / Camp', '+ item Leather pack | kind: bag', '+ item Pack | kind: bag', '+ item Salt block | in: Leather pack']));
  await host.send('Walk.', reply('Walk.', ['~ place Long Road | kind: wild | region: Downs']));
  await host.send('Use.', reply('Use.', ['- item Wolf pelt | from: the camp', '~ item Salt block | note: dry | in: Pack']));
  assert.deepEqual(lots(host, 'Wolf pelt').map(([at, qty]) => [at, qty]), [['Hill Cave / Camp', 3], ['loose', 1]]);
  assert.deepEqual(lots(host, 'Salt block'), [['Pack', 1, 'dry']]);
});

test('where a mount stands in free words', () => {
  const here = [['tied to the rail on Oxbow Court\'s green', 'Oxbow Court / Green'], ['tethered to a post at Oxbow Court', 'Oxbow Court / Green'], ['by the east gate of Far Ford', 'Far Ford'],
    ['halted near the trough on Oxbow Court\'s green', 'Oxbow Court'], ['Oxbow Court, beside the well', 'Oxbow Court']];
  const away = [['left at Hill Cave on the Far Ford road', 'Far Ford / Inn'], ['halted at Oxbow Mill', 'Oxbow / Inn'], ['left a day north of Oxbow Court', 'Oxbow Court'], ['halfway between Highmark and Oxbow Court', 'Oxbow Court'],
    ['in the stable at Hill Cave', 'Far Ford / Stable'], ['on the way to Far Ford', 'Far Ford'], ['an hour upstream of Far Ford', 'Far Ford'], ['within two days of Far Ford', 'Far Ford'], ['two hours out of Far Ford', 'Far Ford'], ['left an hour from the gates of Far Ford', 'Far Ford'], ['half a mile southwest of Far Ford', 'Far Ford'], ['in Oxbowton', 'Oxbow']];
  for (const [where, scene] of here) assert.equal(namesPlace(where, scene), true, where);
  for (const [where, scene] of away) assert.equal(namesPlace(where, scene), false, where);
});

test('a count never makes or loses things: unnamed it is all you have, named it is that lot, and where it cannot say it is refused as before', async t => {
  const host = await fresh(t);
  await writePeople(host, PEOPLE);
  await host.send('Pack.', reply('You pack.', ['+ item Hemp sack | kind: bag', '+ item Pack | kind: bag', '+ item Quiver | kind: bag', '+ item Salt block | qty: 2 | in: Hemp sack', '+ item Salt block | qty: 2 | in: Pack',
    '+ item Lamp oil | qty: 4 | in: Hemp sack', '+ item Lamp oil | qty: 2', '+ item Reed arrows | qty: 3 | note: fine', '+ item Reed arrows | qty: 4 | note: rough']));
  const before = name => lots(host, name);
  const salt = before('Salt block');
  const arrows = before('Reed arrows');
  await host.send('Count.', reply('You count.', ['~ item Salt block | qty: 4 | in: Hemp sack', '~ item Reed arrows | qty: 2 | in: Quiver', '~ item Salt block | qty: 0 | in: Brock\'s pack', '~ item Lamp oil | qty: 6']));
  assert.equal(notUsed(host).length, 3, notUsed(host).join());
  assert.deepEqual(lots(host, 'Salt block'), salt);
  assert.deepEqual(lots(host, 'Reed arrows'), arrows);
  assert.deepEqual(lots(host, 'Lamp oil'), [['Hemp sack', 4, ''], ['loose', 2, '']]);
  await host.send('Burn.', reply('You burn some.', ['~ item Lamp oil | qty: 3']));
  assert.deepEqual(lots(host, 'Lamp oil'), [['Hemp sack', 3, '']]);
  await host.send('Out.', reply('All gone.', ['~ item Lamp oil | qty: 0', '~ item Salt block | qty: 0']));
  assert.deepEqual([...lots(host, 'Lamp oil'), ...lots(host, 'Salt block')], []);
  await same(t, host, 'counts');
});

test('a companion\'s count, a from: that fits no lot, and worn ones', async t => {
  const host = await fresh(t);
  await writePeople(host, PEOPLE);
  await host.send('Share.', reply('You share.', ['+ item Quiver | kind: bag | to: Wren', '+ item Reed arrows | qty: 2 | to: Wren', '+ item Quiver | kind: bag', '+ item Reed arrows | qty: 5', '+ item Hemp sack | kind: bag', '+ item Wolf pelt | qty: 2', '+ item Wolf pelt | qty: 3 | in: Hemp sack']));
  const before = [...lots(host, 'Reed arrows'), ...lots(host, 'Wolf pelt')];
  await host.send('Count.', reply('Count.', ['~ item Reed arrows | qty: 4 | from: Wren', '~ item Reed arrows | qty: 1 | in: Quiver', '~ item Wolf pelt | qty: 0 | from: Dun ponies', '~ item Wolf pelt | note: damp | from: the tanner']));
  assert.equal(notUsed(host).length, 4, notUsed(host).join());
  assert.deepEqual([...lots(host, 'Reed arrows'), ...lots(host, 'Wolf pelt')], before);
  await host.send('Use.', reply('Wren shoots one.', ['~ item Reed arrows | qty: 1 | from: Wren']));
  assert.deepEqual(stacksNamed(host, 'Reed arrows').map(stack => [stack.owner, stack.qty]).sort(), [['npc_wren0001', 1], ['party', 5]]);
  await host.send('Torches.', reply('One lit.', ['+ item Pitch torch | qty: 2 | equipped: hand', '+ item Pitch torch | qty: 5']));
  const torches = () => stacksNamed(host, 'Pitch torch').reduce((sum, stack) => sum + stack.qty, 0);
  assert.equal(torches(), 7);
  await host.send('Count.', reply('Count.', ['~ item Pitch torch | qty: 7']));
  assert.equal(torches(), 7);
  await host.send('Wren.', reply('Wren packs spares; you light two lamps.', ['+ item Tin lamp | qty: 3 | to: Wren', '+ item Tin lamp | qty: 2 | equipped: hand']));
  const lamps = () => stacksNamed(host, 'Tin lamp').map(stack => [stack.owner, stack.qty, stack.note]).sort();
  await host.send('Dim.', reply('One goes out.', ['~ item Tin lamp | qty: 1', '~ item Tin lamp | note: guttering']));
  assert.deepEqual(lamps(), [['npc_wren0001', 3, ''], ['party', 1, 'guttering']], 'yours though worn, never the companion\'s');
  await same(t, host, 'whose');
});

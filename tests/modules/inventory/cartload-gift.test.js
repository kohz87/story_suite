// Gifts to a companion (static rule mark `cartLoad`; made-up people and things): a bag given is theirs with its carry, what they use is a keepsake, anything
// else goes in a bag of theirs with room; no bag or no room is a keepsake as before; taking back finds it in their bag; replay equals live.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHost } from '../../../testkit/index.js';
import { reload, clone } from '../../core/helpers/timeline.js';
import { reply, fresh, notUsed, stacksNamed, kept, writePeople } from './bag-flow.helpers.js';

const SAI = { id: 'npc_sai00001', name: 'Sai', withYou: true };
const receipts = host => host.store.receipts().map(item => item.receipt?.summary ?? '').join('\n');
const indexOf = (host, text) => host.ctx.chat.findIndex(message => message.mes.includes(text));
async function story(t) {
  const host = await fresh(t);
  await writePeople(host, [SAI]);
  return host;
}
async function same(t, host, label) {
  const picture = from => JSON.stringify([from.head().domains.inventory, from.head().domains.people?.npcs ?? null, from.sdk.query('inventory.loads')]);
  const live = picture(host);
  host.store.rebuild();
  assert.equal(picture(host), live, `${label}: a rebuild equals live`);
  const cold = await reload(createHost, { chat: clone(host.ctx.chat), metadata: clone(host.ctx.chatMetadata) }, [], {});
  t.after(() => cold.close());
  assert.equal(picture(cold), live, `${label}: a reload equals live`);
  return live;
}

test('a satchel then a slate to the same companion in one reply: the satchel is theirs with its carry, the slate is in it, the breastplate is a keepsake, the cloak is in the satchel too', async t => {
  const host = await story(t);
  await host.send('Gifts.', reply('You give gifts.', ['+ item Canvas shoulder-satchel | kind: bag | to: Sai', '+ item Hinged slate | to: Sai', '+ item Iron breastplate | to: Sai', '+ item Wool cloak | to: Sai']));
  const [satchel] = stacksNamed(host, 'Canvas shoulder-satchel');
  assert.deepEqual([satchel.owner, satchel.carry, satchel.in], [SAI.id, 5, undefined], 'their bag, with its carry');
  const [slate] = stacksNamed(host, 'Hinged slate');
  assert.deepEqual([slate.owner, slate.in], [SAI.id, satchel.id], 'the slate is in their satchel');
  assert.deepEqual(kept(host, 'Sai').map(row => row[0]), ['Iron breastplate'], 'only the armour is a keepsake');
  assert.deepEqual([stacksNamed(host, 'Wool cloak')[0].owner, stacksNamed(host, 'Wool cloak')[0].in], [SAI.id, satchel.id], 'clothes are not a keepsake: into the bag');
  assert.match(receipts(host), /Sai carries the Canvas shoulder-satchel as their bag\./);
  assert.match(receipts(host), /Sai puts the Hinged slate in the Canvas shoulder-satchel\./);
  assert.equal(host.sdk.query('inventory.loads')[1].limit, 35, 'their limit has the satchel');
  await same(t, host, 'gifts');
});

test('no bag, a bag with no room: a loose stack of theirs, never a keepsake; weapons and armour are keepsakes; "- item | to:" routes the same way', async t => {
  const host = await story(t);
  await host.send('Gifts.', reply('Gifts.', ['+ item Hinged slate | to: Sai', '+ item Iron sword | to: Sai', '+ item Wool cloak | to: Sai']));
  assert.deepEqual(kept(host, 'Sai').map(row => row[0]), ['Iron sword'], 'only the weapon is a keepsake');
  assert.deepEqual(['Hinged slate', 'Wool cloak'].map(name => [stacksNamed(host, name)[0].owner, stacksNamed(host, name)[0].in]), [[SAI.id, undefined], [SAI.id, undefined]], 'no bag: loose, theirs');
  assert.match(receipts(host), /Sai carries the Hinged slate\./);
  await host.send('Bag.', reply('A bag.', ['+ item Small pouch | kind: bag | to: Sai', '+ item Pebbles | qty: 4 | to: Sai']));
  assert.equal(stacksNamed(host, 'Small pouch')[0].carry, 2);
  assert.deepEqual([stacksNamed(host, 'Pebbles')[0].owner, stacksNamed(host, 'Pebbles')[0].qty, stacksNamed(host, 'Pebbles')[0].in], [SAI.id, 4, undefined], 'four pebbles weigh more than the pouch holds: loose, theirs');
  assert.deepEqual(kept(host, 'Sai').map(row => row[0]), ['Iron sword']);
  await host.send('Pass.', reply('You pass a thing.', ['+ item Tin whistle', '- item Tin whistle | to: Sai']));
  assert.equal(stacksNamed(host, 'Tin whistle')[0].in, stacksNamed(host, 'Small pouch')[0].id, 'it fits the pouch');
  assert.match(receipts(host), /Sai puts the Tin whistle in the Small pouch\./);
  await same(t, host, 'gifts');
});

test('a person not travelling with you gets a keepsake exactly as before, a bag included', async t => {
  const host = await fresh(t);
  await writePeople(host, [{ ...SAI, withYou: false }]);
  await host.send('Gifts.', reply('Gifts.', ['+ item Canvas satchel | to: Sai', '+ item Hinged slate | to: Sai', '+ item Wool cloak | to: Sai']));
  assert.deepEqual(kept(host, 'Sai').map(row => row[0]), ['Canvas satchel', 'Hinged slate', 'Wool cloak']);
  assert.equal(stacksNamed(host, 'Canvas satchel').length + stacksNamed(host, 'Hinged slate').length + stacksNamed(host, 'Wool cloak').length, 0);
  await same(t, host, 'not travelling');
});

test('the keepsake cap stays 12: a thirteenth weapon is refused as before; clothes are no keepsake so no cap', async t => {
  const host = await story(t);
  const names = Array.from({ length: 12 }, (_, n) => `Iron sword ${String.fromCharCode(97 + n)}`);
  await host.send('Gifts.', reply('Gifts.', names.map(name => `+ item ${name} | to: Sai`)));
  assert.equal(kept(host, 'Sai').length, 12);
  await host.send('More.', reply('More.', ['+ item Iron sword z | to: Sai']));
  assert.equal(kept(host, 'Sai').length, 12);
  assert.deepEqual(notUsed(host), ['Sai already keeps as many keepsakes as they can'], 'refused as today');
  await host.send('Clothes.', reply('Clothes.', ['+ item Wool cloak | to: Sai']));
  assert.equal(stacksNamed(host, 'Wool cloak')[0].owner, SAI.id, 'clothes: theirs, loose');
  assert.equal(kept(host, 'Sai').length, 12);
});

test('+ item | from: takes it back from their bag; the bag itself comes back with what is in it', async t => {
  const host = await story(t);
  await host.send('Gifts.', reply('Gifts.', ['+ item Canvas satchel | to: Sai', '+ item Hinged slate | to: Sai']));
  await host.send('Back.', reply('You take it back.', ['+ item Hinged slate | from: Sai']));
  assert.deepEqual(notUsed(host), []);
  assert.deepEqual([stacksNamed(host, 'Hinged slate')[0].owner, stacksNamed(host, 'Hinged slate')[0].in], ['party', undefined]);
  await host.send('Slate.', reply('Again.', ['- item Hinged slate | to: Sai']));
  assert.equal(stacksNamed(host, 'Hinged slate')[0].owner, SAI.id);
  await host.send('Bag back.', reply('The satchel too.', ['+ item Canvas satchel | from: Sai']));
  const [satchel] = stacksNamed(host, 'Canvas satchel');
  assert.deepEqual([satchel.owner, stacksNamed(host, 'Hinged slate')[0].owner], ['party', 'party'], 'with what it holds');
  await same(t, host, 'taken back');
});

test('swipe, Re-read and a middle delete keep a gift equal to a rebuild and a reload', async t => {
  const host = await story(t);
  await host.send('Gifts.', reply('You give gifts.', ['+ item Canvas satchel | to: Sai', '+ item Hinged slate | to: Sai']));
  await host.send('Walk.', reply('You walk.', ['+ coin 1']));
  const live = await same(t, host, 'gifts');
  const last = host.ctx.chat.length - 1;
  await host.swipe(reply('Other.', ['+ coin 2']));
  await same(t, host, 'swiped');
  await host.st.swipeTo(last, 0);
  assert.equal(await same(t, host, 'swiped back'), live);
  assert.equal((await host.turn.reread(indexOf(host, 'You give gifts.'))).ok, true);
  await same(t, host, 're-read');
  await host.st.deleteMessage(indexOf(host, 'You give gifts.'));
  assert.equal(stacksNamed(host, 'Canvas satchel').length, 0);
  await same(t, host, 'the gift reply deleted');
});

test('a reply without the mark gives a keepsake as before', async t => {
  const host = await story(t);
  const { setRuleMarks } = host.store;
  host.store.setRuleMarks = (index, names) => {
    if (names.includes('cartLoad')) names.splice(names.indexOf('cartLoad'), 1);
    return setRuleMarks(index, names);
  };
  await host.send('Gifts.', reply('Gifts.', ['+ item Canvas satchel | to: Sai']));
  assert.deepEqual(kept(host, 'Sai').map(row => row[0]), ['Canvas satchel']);
  assert.equal(stacksNamed(host, 'Canvas satchel').length, 0);
});

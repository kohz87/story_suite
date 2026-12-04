// The `itemNear2` rule mark (static, owner 4 Dec): when neither the exact name nor itemNear's word rule finds an item, a `- item` / `~ item` line takes
// the one item in its reach whose words hold the written name's head noun and one more of its words ("Soldered Pewter Flask" → "Pewter Sample-Flask"),
// and the receipt says which. Several or none are refused; `+ item` never; an older reply refuses as before; swipe, Re-read, rebuild and reload equal live.
import test from 'node:test';
import assert from 'node:assert/strict';
import { fresh, reply, notUsed, same, stacksNamed } from './bag-flow.helpers.js';
import { looserNames } from '../../../modules/inventory/story-parts/item-near.js';

const receipts = host => host.store.receipts().map(item => item.receipt?.summary ?? '').join('\n');
// An older reply: every rule mark it would get except `itemNear2`.
function older(host) {
  const { setRuleMarks } = host.store;
  host.store.setRuleMarks = (index, names) => {
    if (names.includes('itemNear2')) names.splice(names.indexOf('itemNear2'), 1);
    return setRuleMarks(index, names);
  };
  return () => { host.store.setRuleMarks = setRuleMarks; };
}
async function stocked(t) {
  const host = await fresh(t);
  await host.send('Pack.', reply('You pack.', ['+ item Pewter Sample-Flask | qty: 1', '+ item Elk Antlers, Hides & Venison | qty: 1', '+ item Hill-Fox Pelts | qty: 2', '+ item Hill-Fox Carcass | qty: 1']));
  return host;
}

test('looser names: the written head noun in the other name and one more shared word; most words shared without it is not enough', () => {
  assert.equal(looserNames('Soldered Pewter Flask', 'Pewter Sample-Flask'), true);
  assert.equal(looserNames('Pewter Sample-Flask', 'Soldered Pewter Flask'), true);
  assert.equal(looserNames('Grey-Elk Hides', 'Elk Antlers, Hides & Venison'), true);
  assert.equal(looserNames('Hill-Fox Teeth', 'Hill-Fox Carcass'), false, 'the head noun is missing');
  assert.equal(looserNames('Smoked Venison', 'Elk Antlers, Hides & Venison'), false, 'the head noun alone');
  assert.equal(looserNames('Flask', 'Pewter Sample-Flask'), false, 'one word');
});

test('a new reply: the one looser near item is taken and the receipt names it; swipe, Re-read, rebuild and reload equal live', async t => {
  const host = await stocked(t);
  await host.send('Fill.', reply('You fill it.', ['~ item Soldered Pewter Flask | note: river water']));
  assert.deepEqual(notUsed(host), []);
  assert.equal(stacksNamed(host, 'Pewter Sample-Flask')[0]?.note, 'river water');
  assert.match(receipts(host), /Soldered Pewter Flask → Pewter Sample-Flask: /);
  await host.swipe(reply('You sell the hides.', ['- item Grey-Elk Hides | qty: 1']));
  assert.deepEqual(stacksNamed(host, 'Elk Antlers, Hides & Venison'), [], 'the swipe decides anew');
  assert.match(receipts(host), /Grey-Elk Hides → Elk Antlers, Hides & Venison: /);
  assert.equal((await host.sdk.reread(host.store.headIndex())).ok, true);
  assert.deepEqual(stacksNamed(host, 'Elk Antlers, Hides & Venison'), [], 'the Re-read');
  await same(t, host, 'near2');
});

test('a new reply: several looser items or none are refused; itemNear\'s word rule wins; + item is never near', async t => {
  const host = await stocked(t);
  await host.send('Bundle.', reply('You bundle more.', ['+ item Elk Hides Wrap | qty: 1']));
  await host.send('Trade.', reply('You trade.', ['- item Hill-Fox Teeth | qty: 1', '- item Red Hill-Fox Thing | qty: 1', '- item Hill-Fox Pelt | qty: 1', '- item Grey-Elk Hides | qty: 1']));
  const why = notUsed(host).join('\n');
  assert.match(why, /There is no Grey-Elk Hides in the inventory; it could be Elk Antlers, Hides & Venison or Elk Hides Wrap/);
  assert.match(why, /There is no Hill-Fox Teeth in the inventory/);
  assert.match(why, /There is no Red Hill-Fox Thing in the inventory/);
  assert.equal(stacksNamed(host, 'Hill-Fox Pelts')[0]?.qty, 1, 'the exact name, singular, is the pelts');
  await host.send('Buy.', reply('You buy one.', ['+ item Soldered Pewter Flask | qty: 1']));
  assert.equal(stacksNamed(host, 'Soldered Pewter Flask').length, 1, 'a gain is a new item');
});

test('an old reply without the mark refuses a looser name as before, live and on Re-read', async t => {
  const host = await stocked(t);
  const restore = older(host);
  await host.send('Fill.', reply('You fill it.', ['- item Soldered Pewter Flask | qty: 1']));
  restore();
  assert.match(notUsed(host).join('\n'), /There is no Soldered Pewter Flask in the inventory/);
  assert.equal(stacksNamed(host, 'Pewter Sample-Flask').length, 1);
  await host.sdk.reread(host.store.headIndex());
  assert.equal(stacksNamed(host, 'Pewter Sample-Flask').length, 1, 'the Re-read keeps it refused');
  await same(t, host, 'old2');
});

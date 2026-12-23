// `+ item X | from: <a mount of the party's>` takes it off the mount, and `~ item <a mount> | note:` is the mount's own (rule mark `townLoad`).
import test from 'node:test';
import assert from 'node:assert/strict';
import { say, refused, park, mountRow, lots, story, same } from './town-load.helpers.js';

test('a gain from: the wagon takes it off the wagon, wherever that stands: loose, in a bag, on the cart, or put down', async t => {
  for (const where of ['with the party', 'parked behind the tannery', 'stabled at Farrowgate']) {
    const host = await story(t);
    await say(host, '+ item Hemp pack | kind: bag');
    await park(host, where);
    assert.deepEqual(await refused(host, '+ item Rations | qty: 5 | from: Ash wagon', '+ item Rations | qty: 4 | from: Ash wagon | in: Hemp pack', '+ item Rations | qty: 3 | from: Ash wagon | on: Dun cart', '+ item Rations | qty: 2 | from: Ash wagon | left at: Tarn / Loft'), []);
    assert.deepEqual(lots(host, 'Rations'), [['Hemp pack', 4], ['Tarn / Loft', 2], ['cart', 3], ['loose', 5], ['wagon', 10]], where);
    await same(t, host);
  }
});

test('more than the wagon holds: only what is there, and the line says so; told again, nothing is made', async t => {
  const host = await story(t);
  await park(host, 'parked behind the tannery');
  assert.deepEqual(await refused(host, '+ item Oat sack | qty: 5 | from: Ash wagon'), ['There is only Oat sack ×3 on Ash wagon']);
  assert.deepEqual(lots(host, 'Oat sack'), [['loose', 3]]);
  await same(t, host);
  const all = '+ item Rations | qty: 24 | from: Ash wagon';
  assert.deepEqual(await refused(host, all, all), []);
  assert.deepEqual(lots(host, 'Rations'), [['loose', 24]]);
  await same(t, host);
});

test('what the wagon never held, or somebody else\'s mule has, is a gain as ever', async t => {
  const host = await story(t);
  await say(host, '+ present Brock', '+ mount Brock\'s mule | kind: mule | where: tied behind the tannery', '+ item Lantern | from: Ash wagon', '+ item Rations | qty: 2 | from: Brock\'s mule');
  assert.deepEqual([lots(host, 'Lantern'), lots(host, 'Rations')], [[['loose', 1]], [['loose', 2], ['wagon', 24]]]);
});

test('taking a thing off the wagon beside you adds nothing to your load', async t => {
  const host = await story(t);
  const load = () => host.sdk.query('inventory.loads').find(row => row.owner === 'party').load;
  const before = load();
  await say(host, '+ item Rations | qty: 24 | from: Ash wagon');
  assert.equal(load(), before);
});

test('a note on a mount as an item: how it is or where it stands is the mount\'s, any other is left and the reason says what to write', async t => {
  const host = await story(t);
  assert.deepEqual(await refused(host, '~ item Ash wagon | note: greased and sound', '~ item Dun cart | note: parked behind the tannery'), []);
  assert.deepEqual([mountRow(host).condition, mountRow(host, 'Dun cart').where], ['greased and sound', 'parked behind the tannery']);
  await same(t, host);
  const [reason] = await refused(host, '~ item Ash wagon | note: fitted with a new ash brake-block and an iron pin for the steep stone grades');
  assert.match(reason, /Ash wagon is a mount or cart, not an item, so the note was not kept/);
  assert.deepEqual([mountRow(host).condition, mountRow(host).desc], ['greased and sound', undefined]);
});

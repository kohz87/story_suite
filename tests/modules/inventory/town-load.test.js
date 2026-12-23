// The `townLoad` rule mark (the review of `mountTown`, 23 Dec): a wagon left in another town or no longer the party's is out of reach; a line that wants more than is in
// reach takes the rest from the town's mounts; `from:` a wagon is `on:` it; an unloading told twice is no fault; an older reply does as it did.
import test from 'node:test';
import assert from 'node:assert/strict';
import { isGone, onTheMove } from '../../../modules/inventory/mount-words.js';
import { validateMounts } from '../../../modules/scene/mounts-parts/validate.js';
import { stacksNamed } from './bag-flow.helpers.js';
import { say, refused, park, mountRow, lots, story, same } from './town-load.helpers.js';

test('a wagon left in another town is out of reach there, unless `on:` names it; back in that town it is not', async t => {
  for (const where of ['parked behind the tannery', 'left with the ostler at Bramblecote']) {
    const host = await story(t);
    await say(host, '~ place Farrowgate', `~ mount Ash wagon | where: ${where}`);
    assert.equal(mountRow(host).wroteAt, 'Farrowgate');
    await say(host, 'Days pass.');
    await say(host, '~ place Tarn / Eel Quay');
    assert.equal((await refused(host, '- item Rations | qty: 4', '- item Rations | qty: 4 | left at: Tarn / Loft')).length, 2, where);
    await same(t, host);
    assert.deepEqual(await refused(host, '- item Rations | qty: 4 | on: Ash wagon'), []);
    await say(host, '~ place Farrowgate');
    assert.deepEqual(await refused(host, '- item Rations | qty: 1'), []);
    assert.deepEqual(lots(host, 'Rations'), [['wagon', 19]]);
  }
});

test('on the move with the party a missing update does not matter', async t => {
  for (const where of ['a mare hitched to the pole', 'rolling out of Farrowgate', 'Oz pulling it at a walk', 'halted, the team harnessed at Farrowgate']) {
    const host = await story(t);
    await say(host, '~ place Farrowgate', `~ mount Ash wagon | where: ${where}`);
    await say(host, '~ place Tarn / Eel Quay');
    assert.deepEqual(await refused(host, '- item Rations | qty: 4'), [], where);
    await same(t, host);
  }
});

test('the reader\'s own where, and an older reply\'s, keep no place; the same words told in another town mean that town', async t => {
  const host = await story(t);
  await say(host, '~ place Farrowgate', '~ mount Ash wagon | where: parked behind the tannery');
  await say(host, '~ place Tarn / Eel Quay', '~ mount Ash wagon | where: parked behind the tannery');
  assert.equal(mountRow(host).wroteAt, 'Tarn / Eel Quay');
  assert.deepEqual(await refused(host, '- item Rations | qty: 4'), []);
  assert.equal((await host.sdk.command('mounts.edit', { mount: 'Ash wagon', where: 'behind the smithy' })).ok, true);
  assert.equal('wroteAt' in mountRow(host), false);
  const old = await story(t, { old: true });
  await say(old, '~ place Farrowgate', '~ mount Ash wagon | where: parked behind the tannery');
  assert.equal('wroteAt' in mountRow(old), false);
  await say(old, '~ place Tarn / Eel Quay');
  assert.deepEqual(await refused(old, '- item Rations | qty: 4'), []);
  await same(t, old);
});

test('a mount told before the reply\'s place line stands where the reply arrives', async t => {
  const host = await story(t);
  await say(host, '~ place Farrowgate');
  await say(host, '~ mount Ash wagon | where: parked behind the tannery', '~ place Tarn / Kiln Row');
  assert.deepEqual([mountRow(host).wroteAt, host.head().domains.scene.place.name], ['Tarn / Kiln Row', 'Tarn / Kiln Row']);
  await say(host, '~ place Tarn / Eel Quay');
  assert.deepEqual(await refused(host, '- item Rations | qty: 4'), []);
  await same(t, host);
  await say(host, '~ place Farrowgate');
  assert.equal((await refused(host, '- item Rations | qty: 4')).length, 1);
});

test('the check of the stored place', () => {
  const row = { name: 'Ash wagon', kind: 'cart', count: 1, pace: 25, condition: '', where: 'behind the tannery' };
  const errors = wroteAt => validateMounts({ mounts: { 'm:ash wagon': { ...row, wroteAt } } });
  assert.deepEqual([errors('Tarn / Eel Quay'), errors(undefined)], [[], []]);
  for (const bad of ['', ' ', 4, ['Tarn'], 'x'.repeat(500)]) assert.equal(errors(bad).length, 1, String(bad));
});

test('more than is in reach: the rest comes off the wagon in town; unloaded somewhere, the wagon\'s go first', async t => {
  const host = await story(t);
  await say(host, '+ item Rations | qty: 2');
  await park(host, 'parked behind the tannery');
  assert.equal((await refused(host, '- item Rations | qty: 27')).length, 1, 'more than there is at all');
  assert.deepEqual(await refused(host, '- item Rations | qty: 20 | left at: Tarn / Loft'), []);
  assert.deepEqual(lots(host, 'Rations'), [['Tarn / Loft', 20], ['loose', 2], ['wagon', 4]]);
  assert.deepEqual(await refused(host, '- item Rations | qty: 3'), []);
  assert.deepEqual(lots(host, 'Rations'), [['Tarn / Loft', 20], ['wagon', 3]]);
  await same(t, host);
  // (what a cart beside you holds counts as in reach)
  await say(host, '+ item Oat sack | qty: 5 | on: Dun cart');
  assert.deepEqual(await refused(host, '- item Oat sack | qty: 7'), []);
  assert.deepEqual(lots(host, 'Oat sack'), [['wagon', 1]]);
  // (a line that names where it comes from means that alone)
  await say(host, '+ item Hemp pack | kind: bag', '+ item Rations | qty: 2 | in: Hemp pack');
  assert.equal((await refused(host, '- item Rations | qty: 4 | from: Hemp pack')).length, 1);
});

test('from: a wagon is on: it, in town, away and with the party', async t => {
  for (const where of ['parked behind the tannery', 'stabled at Farrowgate', 'with the party']) {
    const host = await story(t);
    await say(host, '+ item Rations | qty: 6');
    await park(host, where);
    assert.deepEqual(await refused(host, '- item Rations | qty: 5 | from: Ash wagon', '- item Rations | qty: 4 | from: Ash wagon | left at: Tarn / Loft'), []);
    assert.deepEqual(lots(host, 'Rations'), [['Tarn / Loft', 4], ['loose', 6], ['wagon', 15]], where);
    await same(t, host);
  }
});

test('a wagon that is gone gives nothing; words of a place\'s name or of the party\'s own doing do not make it gone', async t => {
  const gone = ['taken by bandits', 'stolen in the night', 'lost in the river', 'sent ahead with the drover', 'confiscated at the gate', 'impounded by the reeve', 'abandoned in the pass', 'ridden off by Brock', 'driven off by wolves'];
  for (const where of gone) assert.equal(isGone(where), true, where);
  for (const where of ['parked by the abandoned mill', 'behind the lost shrine', 'halted, it lost a wheel', 'driven off the road', 'recovered, no longer impounded', 'behind the tannery']) assert.equal(isGone(where), false, where);
  for (const where of ['hitched and rolling', 'in harness by the gate', 'driven hard north']) assert.equal(onTheMove(where), true, where);
  for (const where of ['unhitched by the well', 'hitched to a post', 'beside the rolling mill', 'drawn up by the wall', 'driven by Brock', 'driven off by wolves']) assert.equal(onTheMove(where), false, where);
  const host = await story(t);
  assert.deepEqual([isGone('ridden off by Rav', ['Rav']), isGone('stolen from Rav', ['Rav'])], [false, true]);
  for (const where of [...gone, 'impounded at Tarn / Eel Quay']) {
    await park(host, where);
    assert.equal((await refused(host, '- item Rations | qty: 4')).length, 1, where);
  }
  assert.deepEqual(lots(host, 'Rations'), [['wagon', 24]]);
});

test('an unloading told twice changes nothing and is not refused', async t => {
  const host = await story(t);
  await say(host, '+ item Rations | qty: 2');
  await park(host, 'parked behind the tannery');
  const set = '~ item Rations | qty: 20 | on: Ash wagon | left at: Tarn / Loft';
  assert.deepEqual(await refused(host, set, set), []);
  assert.deepEqual(lots(host, 'Rations'), [['Tarn / Loft', 20], ['loose', 2]]);
  await same(t, host);
  const sacks = '- item Oat sack | qty: 3 | on: Ash wagon | left at: Tarn / Loft';
  await say(host, '+ item Oat sack | qty: 5');
  assert.deepEqual(await refused(host, sacks, sacks), []);
  assert.deepEqual(lots(host, 'Oat sack'), [['Tarn / Loft', 3], ['loose', 5]]);
  await same(t, host);
});

test('an older reply does as it did, live and on Re-read', async t => {
  const host = await story(t, { old: true });
  await say(host, '+ item Rations | qty: 2');
  await park(host, 'taken by bandits');
  assert.equal((await refused(host, '- item Rations | qty: 24 | left at: Tarn', '- item Rations | qty: 1 | from: Ash wagon')).length, 1);
  assert.deepEqual(lots(host, 'Rations'), [['loose', 1], ['wagon', 24]]);
  await say(host, '+ item Oat sack | from: Ash wagon');
  assert.equal(stacksNamed(host, 'Oat sack').reduce((sum, stack) => sum + stack.qty, 0), 4);
  assert.equal((await refused(host, '~ item Ash wagon | note: greased')).length, 1);
  assert.equal(mountRow(host).condition, '');
  await same(t, host);
});

// The Changes list under a reply agrees with the Bag when a thing lies in several places: "now N" is what you carry, or what lies at the place or on the mount a count is for.
import test from 'node:test';
import assert from 'node:assert/strict';
import { say, park, changes, story } from './town-load.helpers.js';

test('a new count tells what you carry, not what is on a wagon in another town', async t => {
  const host = await story(t);
  await say(host, '+ item Rations | qty: 3');
  await park(host, 'stabled at Farrowgate');
  await say(host, '~ item Rations | qty: 1');
  assert.deepEqual(changes(host), ['−2 Rations · now 1']);
  await say(host, '~ item Rations | qty: 20 | on: Ash wagon');
  assert.deepEqual(changes(host), ['−4 Rations · now 20 on Ash wagon']);
});

test('after a count, what is gained at a place or taken from one leaves what you carry', async t => {
  const host = await story(t);
  await say(host, '- item Rations | qty: 24', '+ item Rations | qty: 9');
  await say(host, '~ item Rations | qty: 5', '+ item Rations | qty: 4 | left at: Tarn / Loft');
  assert.deepEqual(changes(host), [], 'four fewer and four more: nothing changed in all');
  await say(host, '~ item Rations | qty: 7', '- item Rations | qty: 1 | from: Tarn / Loft');
  assert.deepEqual(changes(host), ['+1 Rations · now 7']);
  await say(host, '~ item Rations | qty: 8', '- item Rations | qty: 2 | left at: Tarn / Loft');
  assert.deepEqual(changes(host), ['−1 Rations · now 6']);
});

test('a count changed at a place shows there, apart from what you carry', async t => {
  const host = await story(t);
  await say(host, '- item Rations | qty: 18 | left at: Tarn / Loft', '- item Rations | qty: 6');
  await say(host, '~ item Rations | qty: 15 | left at: Tarn / Loft');
  assert.deepEqual(changes(host), ['−3 Rations · now 15 at Loft']);
  await say(host, '+ item Rations | qty: 9');
  await say(host, '~ item Rations | qty: 12 | from: Tarn / Loft', '~ item Rations | qty: 7');
  assert.deepEqual(changes(host), ['−3 Rations · now 12 at Loft', '−2 Rations · now 7']);
});

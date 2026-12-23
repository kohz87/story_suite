// The narrator's note tells what a wagon parked elsewhere in the scene's town carries, in one short line and only in the room there is.
import test from 'node:test';
import assert from 'node:assert/strict';
import { inventoryTail } from '../../../modules/inventory/index.js';
import { say, park, story } from './town-load.helpers.js';

const CURRENCY = { name: 'gold', plural: 'gold', short: 'g' };
const tail = (host, room = {}) => inventoryTail(host.head(), { currency: CURRENCY, chars: 2000, optionalChars: 800, ...room, query: (name, args) => host.sdk.query(name, args) });
const parked = lines => lines.filter(line => line.startsWith('On '));

test('a wagon elsewhere in town: names and counts, supplies first; not in another town, not when it is gone', async t => {
  const host = await story(t);
  await say(host, '+ item Banner | on: Ash wagon');
  await park(host, 'stabled at Tarn / Kiln Row');
  assert.deepEqual(parked(tail(host).lines), ['On Ash wagon at Tarn / Kiln Row (same town): Rations ×24, Banner, Oat sack ×3']);
  assert.equal(tail(host).optional.some(line => line.includes('Rations')), false, 'told once');
  await park(host, 'parked behind the tannery');
  assert.match(parked(tail(host).lines)[0], /^On Ash wagon \(same town\): Rations ×24, /);
  for (const where of ['stabled at Farrowgate', 'stolen in the night', 'with the party']) {
    await park(host, where);
    assert.deepEqual([...parked(tail(host).lines), ...parked(tail(host).optional)], [], where);
  }
});

test('it takes only the room the other lines leave, and is cut with "…" or left out', async t => {
  const host = await story(t);
  await park(host, 'parked behind the tannery');
  const size = lines => lines.reduce((sum, line) => sum + line.length + 1, 0);
  const others = tail(host).lines.filter(line => !line.startsWith('On '));
  const none = tail(host, { chars: size(others), optionalChars: 0 });
  assert.deepEqual([none.lines, none.optional], [others, []]);
  const some = tail(host, { chars: size(others) + 46, optionalChars: 0 });
  assert.deepEqual(some.lines.filter(line => !line.startsWith('On ')), others);
  assert.deepEqual(parked(some.lines), ['On Ash wagon (same town): Rations ×24, …']);
  assert.ok(size(some.lines) <= size(others) + 46);
  assert.equal(parked(tail(host, { chars: size(others) }).optional).length, 1, 'else with the optional lines');
});

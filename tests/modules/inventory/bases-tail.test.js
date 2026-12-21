// "My base" in the narrator's note: a base away from here (and not in the scene's town) is one short line after the here-lines, cut first when room
// is short; a base in the same town keeps the names line; at a base the full lines; with no base the note is as it was, byte for byte.
import test from 'node:test';
import assert from 'node:assert/strict';
import { inventoryTail } from '../../../modules/inventory/index.js';

const CURRENCY = { name: 'gold', plural: 'gold', short: '' };
const def = (id, name) => ({ id, name, kind: 'goods', stack: true });
const NAMES = ['Rope', 'Cloak', 'Lamp', 'Spade', 'Flint', 'Tarp'];
const defs = Object.fromEntries(NAMES.map(name => [name, def(name, name)]));
const at = (name, place, extra = {}) => ({ id: `${name}@${place}`, def: name, owner: 'party', qty: 1, equipped: null, note: '', place, ...extra });
const stacksOf = placeList => Object.fromEntries(placeList.flatMap(([place, count]) => NAMES.slice(0, count).map(name => at(name, place))).map(row => [row.id, row]));
const tail = (scene, stacks, bases, optionalChars = 800) => inventoryTail({ domains: { scene: { place: { name: scene } }, inventory: { wallets: {}, defs, stacks, aliases: {}, ...(bases ? { bases } : {}) } } },
    { currency: CURRENCY, chars: 2000, optionalChars });

const STACKS = stacksOf([['Hollin Mill', 6], ['Thousand Sails / Cellar', 2], ['Gull Steps', 3]]);

test('a base away from here and its town is one line: the count and up to four names', () => {
  const { optional } = tail('Auvoth / Square', STACKS, ['Hollin Mill']);
  assert.deepEqual(optional, ['Your base at Hollin Mill: 6 things kept there (Cloak, Flint, Lamp, Rope, ...).']);
  assert.deepEqual(tail('Auvoth / Square', STACKS, ['Gull Steps']).optional, ['Your base at Gull Steps: 3 things kept there (Cloak, Lamp, Rope).']);
  assert.deepEqual(tail('Auvoth / Square', stacksOf([['Gull Steps', 1]]), ['Gull Steps']).optional, ['Your base at Gull Steps: 1 thing kept there (Rope).']);
});

test('at the base the lines are today\'s full ones; in the same town the names line; a place that is not a base stays untold', () => {
  assert.deepEqual(tail('Hollin Mill', STACKS, ['Hollin Mill']).optional, tail('Hollin Mill', STACKS, null).optional);
  assert.match(tail('Hollin Mill', STACKS, ['Hollin Mill']).optional[0], /^At Hollin Mill \(here\): Cloak, Flint/);
  const town = tail('Thousand Sails / Square', STACKS, ['Thousand Sails / Cellar']).optional;
  assert.deepEqual(town, ['At Thousand Sails / Cellar (same town, out of reach from here): Cloak, Rope']);
  assert.deepEqual(tail('Auvoth / Square', STACKS, ['Nowhere Yet']).optional, [], 'a base with nothing left at it: no line');
  assert.deepEqual(tail('Auvoth / Square', STACKS, []).optional, []);
});

test('with no base the note is byte-identical to what it was', () => {
  for (const scene of ['Hollin Mill', 'Thousand Sails / Square', 'Auvoth / Square', '']) {
    assert.deepEqual(tail(scene, STACKS, undefined), tail(scene, STACKS, null));
    assert.equal(JSON.stringify(tail(scene, STACKS, undefined)).includes('Your base'), false);
  }
});

test('a base line goes after the here-lines and is the first cut when the room is short', () => {
  const stacks = stacksOf([['Auvoth / Square', 2], ['Hollin Mill', 6]]);
  const full = tail('Auvoth / Square', stacks, ['Hollin Mill']);
  assert.deepEqual(full.optional.map(line => line.slice(0, 22)), ['At Auvoth / Square (he', 'Your base at Hollin Mi']);
  const here = full.optional[0].length + 1;
  assert.deepEqual(tail('Auvoth / Square', stacks, ['Hollin Mill'], here + 20).optional, [full.optional[0]], 'no room left: the base line is cut, the here-line stays');
});

test('what three bases cost the note, in characters', () => {
  const stacks = stacksOf([['Hollin Mill', 6], ['Cistern-Steps Close', 6], ['Gull Steps', 6]]);
  const bare = tail('Auvoth / Square', stacks, null).optional.join('\n').length;
  const three = tail('Auvoth / Square', stacks, ['Hollin Mill', 'Cistern-Steps Close', 'Gull Steps']);
  const cost = three.optional.join('\n').length - bare;
  console.log(`three bases cost ${cost} characters:\n${three.optional.join('\n')}`);
  assert.ok(cost > 0 && cost < 260, `cost ${cost}`);
});

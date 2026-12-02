// A pack's carriers (H22, Bag v4): an item may say what it adds to its owner's limit (`carry`) and what kind of carrier it is (`carrier`:
// "bag" or "mount"); the def the inventory takes marks it, a bad kind is refused, and an item with neither reads as before.
import test from 'node:test';
import assert from 'node:assert/strict';
import { itemDef } from '../../packs/content.js';
import { validatePack } from '../../packs/validate.js';
import { pack } from './helpers/fixtures.js';

const items = list => validatePack(pack({ content: { items: list } }));

test('a mount or cart and a bag with their numbers are kept, and their defs say what they are', () => {
  const result = items([{ name: 'Draft horse', kind: 'goods', carry: 120, carrier: 'mount' }, { name: 'Sea chest', kind: 'goods', carry: 40, carrier: 'bag' }, { name: 'Rope', kind: 'goods' }]);
  assert.equal(result.ok, true, JSON.stringify(result.errors));
  const [horse, chest, rope] = result.pack.content.items;
  assert.deepEqual([horse.carry, horse.carrier, chest.carrier, rope.carrier], [120, 'mount', 'bag', undefined]);
  assert.deepEqual([itemDef(horse).carry, itemDef(horse).mount, itemDef(horse).box], [120, true, undefined]);
  assert.deepEqual([itemDef(chest).box, itemDef(chest).mount], [true, undefined]);
  assert.deepEqual([itemDef(rope).mount, itemDef(rope).box], [undefined, undefined]);
});

test('a carrier kind that is neither "bag" nor "mount" is refused, naming the field', () => {
  const result = items([{ name: 'Cart', kind: 'goods', carry: 60, carrier: 'wagon' }]);
  assert.equal(result.ok, false);
  assert.match(JSON.stringify(result.errors), /carrier must be \\"bag\\" or \\"mount\\"/);
});

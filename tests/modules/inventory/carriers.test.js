// Carriers and per-person limits (H22, Bag v4): a known name's default number, which stacks are carriers and of what kind, each person's load
// and limit (base + carriers; a stabled mount adds to nobody; coins free; keepsakes one each), place caps, the state checks, and reach.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mountCarry, bagCarry, knownCarrier } from '../../../modules/inventory/carrier-names.js';
import { headNoun } from '../../../modules/inventory/mount-name.js';
import { carrierOf } from '../../../modules/inventory/carrier-of.js';
import { personLoad, baseOf, capOf, PERSON_BASE } from '../../../modules/inventory/load-people.js';
import { samePlace } from '../../../modules/inventory/reach.js';
import { validateInventory } from '../../../modules/inventory/index.js';
import { inventoryOf, def, stack } from './bag-edit.helpers.js';

test('a known name gives the default: pouch 2, satchel 5, pack 10; pony 30, horse 40, mule 50, cart 60, carriage 80, boat 100, wagon 150', () => {
  assert.equal(headNoun('Pack of cards'), 'pack');
  assert.equal(headNoun('Brown mare (lame)'), 'mare');
  assert.deepEqual(['Belt pouch', 'Herb satchel', 'Leather pack', 'Backpack', 'Grain sack'].map(bagCarry), [2, 5, 10, 10, 10]);
  assert.deepEqual(['Shaggy pony', 'Brown mare', 'Grey mule', 'Old donkey', 'Hand cart', 'Carriage', 'Skiff boat', 'Ox wagon', 'Barge'].map(mountCarry), [30, 40, 50, 50, 60, 80, 100, 150, 150]);
  assert.equal(mountCarry('Horse feed'), null, 'only the head noun counts');
  assert.deepEqual([knownCarrier('Leather pack'), knownCarrier('Grey mule'), knownCarrier('Food')], [{ kind: 'bag', carry: 10 }, { kind: 'mount', carry: 50 }, null]);
});

test('a carrier: its own number, a pack\'s, a made container or mount, the bag slot, or one that holds something; a name alone never; its kind', () => {
  const inv = inventoryOf({
    defs: [def('story/pack', 'Leather pack'), def('story/mare', 'Brown mare'), def('story/bess', 'Old Bess'), def('story/box', 'Chest', { box: true }),
      def('story/rope', 'Rope'), def('pack.x/cart', 'Wain', { carry: 90, mount: true }), def('story/pouch', 'Belt pouch', { kind: 'equipment', slot: 'accessory', stack: false }),
      def('story/sack', 'Sack of flour'), def('story/toy', 'Carved wooden horse'), def('story/boat', 'Toy boat'), def('story/wagon', 'Ox wagon')],
    stacks: [stack('s-pack', 'story/pack', 1), stack('s-packs', 'story/pack', 3), stack('s-mare', 'story/mare', 1), stack('s-bess', 'story/bess', 1, { mount: true, carry: 45 }),
      stack('s-box', 'story/box', 1), stack('s-rope', 'story/rope', 2), stack('s-in', 'story/rope', 1, { in: 's-rope2' }), stack('s-rope2', 'story/rope', 1, { carry: 0 }),
      stack('s-cart', 'pack.x/cart', 1), stack('s-pouch', 'story/pouch', 1, { equipped: 'accessory-1' }), stack('s-sack', 'story/sack', 1), stack('s-toy', 'story/toy', 1),
      stack('s-boat', 'story/boat', 1), stack('s-full', 'story/pack', 1), stack('s-bread', 'story/rope', 2, { in: 's-full' }), stack('s-slot', 'story/pack', 1, { equipped: 'bag' }),
      stack('s-wagon', 'story/wagon', 1), stack('s-hay', 'story/rope', 1, { in: 's-wagon' })],
  });
  const of = id => carrierOf(inv, inv.stacks[id]);
  // (a name alone makes nothing a carrier: a pack, a mare, a sack, a toy horse or boat stays a thing until it holds something or is made one)
  for (const id of ['s-pack', 's-packs', 's-mare', 's-rope', 's-sack', 's-toy', 's-boat']) assert.equal(of(id), null, id);
  assert.deepEqual(of('s-full'), { kind: 'bag', carry: 10 }, 'a pack with something in it (| in: Pack): its name\'s default');
  assert.deepEqual(of('s-slot'), { kind: 'bag', carry: 10 }, 'carried as the bag (the Bag slot)');
  assert.deepEqual(of('s-wagon'), { kind: 'mount', carry: 150 }, 'a wagon with something on it');
  assert.deepEqual(of('s-bess'), { kind: 'mount', carry: 45 });
  assert.deepEqual(of('s-box'), { kind: 'bag', carry: 0 });
  assert.deepEqual(of('s-rope2'), { kind: 'bag', carry: 0 });
  assert.deepEqual(of('s-cart'), { kind: 'mount', carry: 90 });
  assert.equal(of('s-pouch'), null, 'a piece of gear worn in a slot of its own');
});

test('one limit per person: base + their carriers; load is everything they carry and wear, carriers too; at it they are encumbered', () => {
  const inv = inventoryOf({
    defs: [def('story/pack', 'Leather pack'), def('story/mare', 'Brown mare'), def('story/rope', 'Rope'), def('story/coin', 'Coin purse', { kind: 'money' }),
      def('story/sword', 'Sword', { kind: 'equipment', slot: 'weapon', stack: false }), def('story/mule', 'Grey mule')],
    stacks: [stack('s-pack', 'story/pack', 1), stack('s-rope', 'story/rope', 5, { in: 's-pack' }), stack('s-sword', 'story/sword', 1, { equipped: 'weapon' }),
      stack('s-coin', 'story/coin', 9), stack('s-mare', 'story/mare', 1, { owner: 'npc_ys', carry: 120 }), stack('s-ys', 'story/rope', 20, { owner: 'npc_ys', in: 's-mare' }),
      stack('s-mule', 'story/mule', 1, { place: 'North-Mire stable' }), stack('s-net', 'story/rope', 4, { place: 'North-Mire stable', in: 's-mule' })],
  });
  const you = personLoad(inv, 'party', { fixed: 30 });
  assert.deepEqual([you.base, you.limit, you.load, you.encumbered], [30, 40, 1 + 5 + 3, false]);
  assert.deepEqual(you.carriers.map(row => [row.name, row.kind, row.carry]), [['Leather pack', 'bag', 10]]);
  const ys = personLoad(inv, 'npc_ys', { keepsakes: 2 });
  assert.deepEqual([ys.base, ys.limit, ys.load], [PERSON_BASE, 150, 1 + 20 + 2]);
  inv.limits = { party: 8, npc_ys: 40 };
  inv.stacks['s-rope'].qty = 14;
  assert.deepEqual([baseOf(inv, 'party', 30), personLoad(inv, 'party', { fixed: 30 }).load, personLoad(inv, 'party', { fixed: 30 }).encumbered, baseOf(inv, 'npc_ys')], [8, 18, true, 40], '18 of 18');
  assert.equal(capOf(inv, 'Warehouse'), null);
  inv.caps = { Warehouse: 500 };
  assert.equal(capOf(inv, 'Warehouse'), 500);
  // (the test's stack IDs are short: only the limits' and carriers' checks are read here)
  const checks = () => validateInventory(inv).filter(error => !/well-formed|not an item stack ID/.test(error));
  assert.deepEqual(checks(), []);
  inv.limits.party = 0;
  inv.caps.Warehouse = -1;
  inv.stacks['s-pack'].carry = 1001;
  inv.stacks['s-pack'].mount = 'yes';
  assert.equal(checks().length, 4, checks().join('\n'));
});

test('reach compares places as the scene does: the same place, one inside the other, a leading "the" left out', () => {
  assert.equal(samePlace('the Stray Oar', 'stray oar'), true);
  assert.equal(samePlace('Highmark / Crown Keep', 'Highmark'), true);
  assert.equal(samePlace('Mill Road', 'Stray Oar'), false);
  assert.equal(samePlace('', 'Stray Oar'), false);
});

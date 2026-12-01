import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { BAG, bagFixture } from '../../../ui/fixtures/bag.js';

describe('BAG fixture', () => {
  it('has the worn items of the party and the carried ones', () => {
    assert.equal(BAG.items.filter(i => i.wornBy).length, 22);
    assert.equal(BAG.items.filter(i => !i.wornBy).length, 12);
  });

  it('gives every item a unique stack id (the two Hob boots differ)', () => {
    const stacks = BAG.items.map(i => i.stack);
    assert.equal(new Set(stacks).size, stacks.length);
    assert.ok(stacks.includes('hob-boots-brann') && stacks.includes('hob-boots-torka'));
  });

  it('marks new items and the torn shield, and carries only soak as a gear bonus', () => {
    assert.deepEqual(BAG.items.filter(i => i.isNew).map(i => i.name), ['Healing draught', 'Sealed letter']);
    assert.equal(BAG.items.find(i => i.stack === 'oak-round-shield').wear, 'torn');
    assert.equal(BAG.items.find(i => i.stack === 'chain-shirt').soak, 2);
    assert.equal(BAG.items.find(i => i.stack === 'healing-draught').wear, null);
  });

  it('lists four transports (cart parked, not with the party) and two properties', () => {
    assert.deepEqual(BAG.assets.transport.map(a => a.id), ['dappled-mare', 'grey-pony', 'covered-cart', 'rowboat']);
    assert.deepEqual(BAG.assets.transport.map(a => a.withParty), [true, true, false, false]);
    assert.equal(BAG.assets.transport[2].seats, 2);
    assert.equal(BAG.assets.property.length, 2);
    assert.equal(BAG.assets.property[0].seats, null);
  });

  it('over variant adds the anvil', () => {
    const over = bagFixture({ over: true });
    assert.equal(over.items.length, BAG.items.length + 1);
    assert.equal(bagFixture().items.length, BAG.items.length);
  });

  it('story-only variant has no rarity, wear or weight', () => {
    const off = bagFixture({ rpg: false });
    assert.equal(off.rpg, false);
    assert.ok(off.items.every(i => i.rarity === 'common' && i.wear === null && i.weight === 0 && i.soak === 0));
    assert.ok(off.assets.transport.every(a => a.condition === null));
  });
});

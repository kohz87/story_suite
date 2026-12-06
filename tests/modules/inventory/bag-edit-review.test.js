// Bag Edit review fixes (H10): Worn follows the game's Wear path, a made container is its own non-stacking item, and an empty one can be listed.
import test from 'node:test';
import assert from 'node:assert/strict';
import { bagHarness, standardInventory, def, stack } from './bag-edit.helpers.js';
import { bagEditModel } from '../../../modules/inventory/bag-edit-model.js';

test('two rings worn in one Save take accessory-1 and accessory-2', () => {
    const inv = standardInventory();
    inv.defs['story/ring-a'] = def('story/ring-a', 'Ring of oak', { kind: 'equipment', slot: 'accessory', stack: false });
    inv.defs['story/ring-b'] = def('story/ring-b', 'Ring of ash', { kind: 'equipment', slot: 'accessory', stack: false });
    inv.aliases['ring of oak'] = 'story/ring-a';
    inv.aliases['ring of ash'] = 'story/ring-b';
    inv.stacks['r1'] = stack('r1', 'story/ring-a', 1);
    inv.stacks['r2'] = stack('r2', 'story/ring-b', 1);
    const bag = bagHarness(inv);
    const result = bag.run({ moves: [{ stack: 'r1', to: 'worn' }, { stack: 'r2', to: 'worn' }] });
    assert.equal(result.ok, true, result.message);
    assert.deepEqual([bag.inv().stacks.r1.equipped, bag.inv().stacks.r2.equipped], ['accessory-1', 'accessory-2']);
});

test('a made container never stacks: the same name twice is a second one (owner 6 Dec), and a held stack of that name is not joined', () => {
    const bag = bagHarness(standardInventory());
    assert.equal(bag.run({ containers: { add: [{ ref: 'k1', name: 'Sack' }] } }).ok, true);
    const again = bag.run({ containers: { add: [{ ref: 'k1', name: 'Sack' }] } });
    assert.equal(again.ok, true);
    assert.deepEqual(Object.values(bag.inv().stacks).filter(item => item.def === 'story/sack').map(item => item.qty), [1, 1]);
    const rope = bag.run({ containers: { add: [{ ref: 'k1', name: 'Rope' }] }, moves: [{ stack: 's-lantern', to: 'carried', container: 'new:k1' }] });
    assert.equal(rope.ok, false, 'Rope is an item you hold already');
    assert.equal(bag.inv().stacks['s-rope'].qty, 2);
});

test('an empty container made in one Save is listed on reopening, and can be renamed or removed', () => {
    const bag = bagHarness(standardInventory());
    assert.equal(bag.run({ containers: { add: [{ ref: 'k1', name: 'Sack of oddments' }] } }).ok, true);
    const model = bagEditModel(bag.inv());
    const sack = model.containers.find(box => box.name === 'Sack of oddments');
    assert.ok(sack, 'listed');
    assert.equal(bag.run({ containers: { rename: [{ stack: sack.stack, name: 'Satchel of oddments' }] } }).ok, true);
    assert.equal(bag.run({ containers: { remove: [sack.stack] } }).ok, true);
});

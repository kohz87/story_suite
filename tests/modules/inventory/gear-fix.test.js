// Gear review fix: an item line's kind word names the inventory kind.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHost, hostAvailable } from '../../../testkit/index.js';
import { reply } from '../data-modules/helpers.js';

const available = await hostAvailable();
const skip = available.ok ? false : available.reason;

test('an item line\'s kind word names the inventory kind: consumable (potion, draught, food), material, quest; a plain item stays goods', { skip }, async t => {
    const host = await createHost();
    t.after(() => host.close());
    await host.send('Begin.', 'Opening.');
    await host.send('Loot.', reply('+ item Healing Draught | kind: consumable', '+ item Red Potion | kind: potion', '+ item Pine Resin | kind: material', '+ item Brass Key | kind: quest', '+ item Odd Stone'));
    const kind = name => host.sdk.query('inventory.definitions').find(def => def.name === name).kind;
    assert.deepEqual(['Healing Draught', 'Red Potion', 'Pine Resin', 'Brass Key', 'Odd Stone'].map(kind), ['consumable', 'consumable', 'material', 'quest', 'goods']);
    host.store.rebuild();
    assert.equal(kind('Healing Draught'), 'consumable');
});

// Gear, inventory side (docs/v2/GEAR.md): replay, condition words and value, mounts and carts, equipped.
import test from 'node:test';
import assert from 'node:assert/strict';
import { CONDITION, KIND_CARRY, condMark, condWord, kindCarry, travelsWith, valueByCond } from '../../../modules/inventory/gear.js';
import { validateInventory } from '../../../modules/inventory/index.js';
import { createHost } from '../../../testkit/index.js';
import { createHarness, line } from './helpers/fake-ctx.js';
import { core, stocked } from './fixtures.js';
import { FIGHT, ON, defNamed, equip, fresh, reply, tail, wear } from './gear-inventory.helpers.js';

test('replay equals live after a swipe, a Re-read, a delete, a rebuild and a reload', async t => {
    const host = await fresh(t);
    await host.send('Loot.', reply('Gear.', ['+ item Iron Sword | rarity: rare', '+ item Stone | qty: 10']));
    await equip(host, 'Iron Sword');
    await host.send('Fight.', reply('A blow.', ['~ hit weapon 1']));
    await host.send('Haul.', reply('A load.', ['+ item Brick | qty: 25']));
    const stable = inv => ({ ...inv, stacks: Object.fromEntries(Object.entries(inv.stacks).map(([id, item]) => [id, { ...item, from: undefined }])) });
    const view = () => JSON.stringify([stable(host.head().domains.inventory), host.sdk.query('inventory.gear', { owner: 'party' }), host.sdk.query('inventory.encumbrance')]);
    const live = view();
    assert.equal(host.sdk.query('inventory.encumbrance').encumbered, true);
    host.store.rebuild();
    assert.equal(view(), live, 'a rebuild equals live');
    const loaded = await createHost({ modules: [FIGHT], st: { chat: structuredClone(host.ctx.chat), extensionSettings: structuredClone(host.ctx.extensionSettings) } });
    t.after(() => loaded.close());
    assert.equal(JSON.stringify([stable(loaded.head().domains.inventory), loaded.sdk.query('inventory.gear', { owner: 'party' })]), JSON.stringify([stable(host.head().domains.inventory), host.sdk.query('inventory.gear', { owner: 'party' })]), 'a reload equals live');
    // A Re-read of the head reply as it stands changes nothing.
    const at = host.ctx.chat.length - 1;
    assert.equal((await host.turn.reread(at)).ok, true);
    assert.equal(view(), live, 'a Re-read equals live');
    // A swipe takes the heavy load away (and with it the encumbrance); the wear of the earlier reply stays.
    await host.swipe(reply('Nothing after all.', ['+ coin 1']));
    assert.equal(host.sdk.query('inventory.encumbrance').encumbered, false);
    assert.equal(host.sdk.query('inventory.gear', { owner: 'party' }).slots.weapon.cond, 69);
    // Deleting the fight's reply takes its wear back; a rebuild agrees.
    await host.st.deleteMessage(host.ctx.chat.findIndex(message => /A blow/.test(message.mes)));
    assert.equal(host.sdk.query('inventory.gear', { owner: 'party' }).slots.weapon.cond, 100);
    assert.deepEqual(host.store.problems(), []);
    const after = view();
    host.store.rebuild();
    assert.equal(view(), after, 'a rebuild equals live after the delete');
});

test('condition words: Good is unmarked, Worn, Torn and Broken show after the name in the Equipped line and the Carried list ', async t => {
    assert.deepEqual([100, 70, 69, 40, 39, 1, 0].map(condWord), ['good', 'good', 'worn', 'worn', 'torn', 'torn', 'broken']);
    assert.deepEqual([100, 50, 10, 0].map(condMark), ['', 'worn', 'torn', 'broken']);
    const host = await fresh(t);
    await host.send('Loot.', reply('Gear.', ['+ item Cane Sword | rarity: fine', '+ item Oak Buckler', '+ item Spare Axe']));
    await equip(host, 'Cane Sword');
    await equip(host, 'Oak Buckler');
    await host.send('Go.', reply('On.', ['+ coin 1']));
    assert.match(tail(host), /^Equipped: Cane Sword \[weapon\], Oak Buckler \[off-hand\]$/m, 'Good: unmarked');
    await host.send('Hit.', reply('Blow.', ['~ hit weapon 1']));
    await host.send('Go.', reply('On.', ['+ coin 1']));
    assert.match(tail(host), /^Equipped: Cane Sword \(worn\) \[weapon\], Oak Buckler \[off-hand\]$/m);
    await host.send('Hit.', reply('Blow.', ['~ hit weapon 1', '~ hit off-hand 2']));
    await host.send('Go.', reply('On.', ['+ coin 1']));
    assert.match(tail(host), /^Equipped: Cane Sword \(torn\) \[weapon\], Oak Buckler \(torn\) \[off-hand\]$/m);
    await host.send('Hit.', reply('Blow.', ['~ hit weapon 1']));
    await host.send('Go.', reply('On.', ['+ coin 1']));
    assert.match(tail(host), /Cane Sword \(broken\) \[weapon\]/);
    // A carried piece shows it too (the pieces in the pack are worn out of the way first).
    await host.sdk.command('inventory.unequip', { stack: wear(host, 'Cane Sword').stack });
    await host.send('Go.', reply('On.', ['+ coin 1']));
    assert.match(tail(host), /^Carried \(You, \d+ of 30\): Cane Sword \(broken\), Spare Axe$/m);
});

test('value by condition: Good 100%, Worn 75%, Torn 50%, Broken 20% on the price inventory.items gives', () => {
    assert.deepEqual(CONDITION.good.factor, 1);
    assert.deepEqual([100, 60, 20, 0].map(cond => valueByCond(50, cond)), [50, 38, 25, 10]);
    const module = core();
    const state = stocked(module);
    const h = createHarness([module], { state });
    const price = () => h.query('inventory.items', {}).find(item => item.stack === 'it_sword001');
    assert.deepEqual([price().value, price().baseValue], [50, 50]);
    h.run('inventory.wear', { stack: 'it_sword001', amount: 40 }, { caller: 'zz', cause: 'story' });
    assert.deepEqual([price().value, price().baseValue], [38, 50], 'Worn');
    h.run('inventory.wear', { stack: 'it_sword001', amount: 30 }, { caller: 'zz', cause: 'story' });
    assert.equal(price().value, 25, 'Torn');
    h.run('inventory.wear', { stack: 'it_sword001', amount: 30 }, { caller: 'zz', cause: 'story' });
    assert.equal(price().value, 10, 'Broken');
    assert.equal(h.query('inventory.find', { name: 'Iron Sword' }).stacks[0].value, 10, 'inventory.find reads the same');
});

test('mounts and carts on the scene\'s list add their carry to the reader\'s limit while they travel with the party (H22: they are the reader\'s)', () => {
    assert.deepEqual(['horse', 'Pony', 'mule', 'donkey', 'pack animal', 'cart', 'barrow', 'hand-cart', 'Hand Cart', 'wagon', 'boat', 'ox', ''].map(kindCarry), [40, 30, 50, 50, 50, 60, 60, 60, 60, 150, 100, 20, 20]);
    assert.deepEqual(KIND_CARRY, { pony: 30, horse: 40, mule: 50, donkey: 50, cart: 60, barrow: 60, sledge: 60, carriage: 80, coach: 80, boat: 100, barge: 150, wagon: 150 });
    assert.equal(travelsWith('', 'Stray Oar'), true);
    assert.equal(travelsWith('ridden by Wessel', 'Stray Oar'), true);
    assert.equal(travelsWith('at the Stray Oar', 'Stray Oar'), true);
    assert.equal(travelsWith('stabled at the Stray Oar', 'Mill Road'), false);
    const module = core();
    const state = stocked(module);
    state.domains.scene.place = { name: 'Mill Road', kind: '', region: '' };
    const mount = (name, kind, extra = {}) => ({ name, kind, count: 1, pace: 30, condition: '', where: '', ...extra });
    state.domains.scene.mounts = {
        'm:grey': mount('Grey', 'horse'), 'm:burr': mount('Burr', 'mule', { count: 2 }), 'm:cart': mount('Old Cart', 'cart', { carry: 90 }),
        'm:left': mount('Skiff', 'boat', { where: 'moored at Eel Wharf' }),
    };
    const rows = () => Object.values(state.domains.scene.mounts ?? {});
    const h = createHarness([module, { id: 'zz-mounts', name: 'mounts', version: '0.0.0', queries: { 'mounts.list': rows } }], { state });
    const capacity = () => h.query('items.carry', {}).capacity;
    // The reader (30) + Grey 40 + Burr 2 × 50 + the cart's own 90; the boat was left elsewhere.
    assert.equal(capacity(), 30 + 40 + 100 + 90);
    assert.equal(h.query('inventory.gear', { owner: 'party' }).carry.capacity, 260);
    state.domains.scene.mounts['m:left'].where = '';
    h.state = state;
    assert.equal(capacity(), 260 + 100, 'the boat joined the party');
    delete state.domains.scene.mounts;
    h.state = state;
    assert.equal(capacity(), 30);
});

test('a mount row\'s own carry is the reader\'s pencil: 1…1000, empty clears it', async t => {
    const host = await fresh(t);
    await host.send('Saddle.', reply('Yard.', ['+ mount Grey | kind: horse']));
    const row = () => host.sdk.query('mounts.list')[0];
    const edit = carry => host.sdk.command('mounts.edit', { mount: 'Grey', carry });
    assert.equal(row().carry, undefined);
    assert.equal(host.sdk.query('inventory.gear', { owner: 'party' }).carry.capacity, 70, 'the reader 30 + a horse 40');
    assert.equal((await edit('45')).ok, true);
    assert.equal(row().carry, 45);
    assert.equal(host.sdk.query('inventory.gear', { owner: 'party' }).carry.capacity, 75);
    assert.equal((await edit('1001')).ok, false);
    assert.equal((await edit('x')).ok, false);
    assert.equal((await edit('')).ok, true);
    assert.equal(row().carry, undefined, 'cleared: the kind\'s usual again');
    assert.equal(host.sdk.query('inventory.gear', { owner: 'party' }).carry.capacity, 70);
    host.store.rebuild();
    assert.equal(host.sdk.query('inventory.gear', { owner: 'party' }).carry.capacity, 70);
});

test('a cart the story names as an item adds no load room (H22: a name alone makes no carrier): only the mounts and carts on the list do', () => {
    const h = createHarness([core()]);
    assert.equal(h.capture(line('+', 'item', 'Rented Hand Cart', {}), ON).ok, true);
    assert.equal(Object.values(h.state.domains.inventory.defs)[0].carry, undefined);
    assert.deepEqual(validateInventory(h.state.domains.inventory), []);
    assert.equal(h.query('items.carry', {}).capacity, 30);
});

test('gear works with the RPG off', async t => {
    t.mock.method(console, 'warn', () => {});
    const host = await createHost();
    t.after(() => host.close());
    await host.send('Hello.', 'The road.');
    await host.send('Loot.', reply('Gear.', ['+ item Iron Sword | rarity: rare | equipped: weapon', '+ item Stone | qty: 60']));
    assert.equal(defNamed(host, 'Iron Sword').slot, 'weapon');
    assert.equal(host.sdk.query('inventory.encumbrance').encumbered, true);
    assert.equal(host.sdk.query('inventory.gear', { owner: 'party' }).slots.weapon.name, 'Iron Sword');
});

test('the narrator\'s equipped: word puts a new item on, rarity: and slot: words take effect, one item per slot per owner', async t => {
    const host = await fresh(t);
    await host.send('Loot.', reply('Gear.', ['+ item Iron Sword | rarity: rare | equipped: weapon', '+ item Hunting Knife | slot: weapon | equipped: weapon', '+ item Wool Cap | equipped: head', '+ item Jade Ring | equipped: accessory', '+ item Onyx Ring | equipped: accessory', '+ item Amber Ring | equipped: accessory', '+ item Rope | equipped: yes', '+ item Oak Shield | equipped: sword']));
    const rows = host.sdk.query('inventory.items');
    const on = name => rows.find(item => item.name === name);
    assert.deepEqual([on('Iron Sword').equipped, on('Iron Sword').rarity], [null, 'rare'], 'put away by the knife: one item per slot');
    assert.deepEqual([on('Hunting Knife').equipped, on('Hunting Knife').equippedBy, on('Hunting Knife').slot], ['weapon', 'party', 'weapon']);
    assert.equal(on('Wool Cap').equipped, 'head');
    assert.deepEqual([on('Jade Ring').equipped, on('Onyx Ring').equipped, on('Amber Ring').equipped], [null, 'accessory-2', 'accessory-1'], 'two accessory places; the third took the first');
    assert.equal(on('Rope').equipped, null, 'goods are not worn');
    assert.equal(on('Oak Shield').equipped, null, 'a word that is no slot, or does not fit, is passed over');
    assert.equal(Object.hasOwn(on('Rope'), 'equippedBy'), false, 'only what is worn');
    const gear = host.sdk.query('inventory.gear', { owner: 'party' });
    assert.deepEqual(gear.slots.weapon, { name: 'Hunting Knife', rarity: 'common', soak: 0, cond: 100, broken: false });
    assert.deepEqual(gear.slots.head, { name: 'Wool Cap', rarity: 'common', soak: 0, cond: 100, broken: false });   // rarity gives no soak: only an item's own soak does
    assert.equal(gear.slots['accessory-1'].name, 'Amber Ring');
    assert.equal(gear.slots['accessory-2'].name, 'Onyx Ring');
    assert.equal(gear.slots.cloak, null);
    // The reader's command: item.equip { stack, owner, slot }.
    const sword = on('Iron Sword').stack;
    assert.equal((await host.sdk.command('item.equip', { stack: sword, owner: 'party', slot: 'weapon' })).ok, true);
    assert.equal(host.sdk.query('inventory.items').find(item => item.name === 'Hunting Knife').equipped, null, 'the knife is put away');
    assert.equal(host.sdk.query('inventory.gear', { owner: 'party' }).slots.weapon.name, 'Iron Sword');
    const refuse = async payload => (await host.sdk.command('item.equip', payload)).ok;
    assert.equal(await refuse({ stack: sword, slot: 'head' }), false, 'a sword does not fit the head');
    assert.equal(await refuse({ stack: sword, owner: 'ac_other001', slot: 'weapon' }), false, 'not that owner\'s');
    assert.equal(await refuse({ stack: sword, slot: 'nowhere' }), false);
    assert.equal((await host.sdk.command('item.equip', { stack: on('Jade Ring').stack, slot: 'accessory-2' })).ok, true);
    assert.equal(host.sdk.query('inventory.items').find(item => item.name === 'Onyx Ring').equipped, null);
    // Replay: a rebuild keeps all of it.
    const live = JSON.stringify(host.sdk.query('inventory.items').map(({ stack, ...row }) => row));
    host.store.rebuild();
    assert.equal(JSON.stringify(host.sdk.query('inventory.items').map(({ stack, ...row }) => row)), live);
});

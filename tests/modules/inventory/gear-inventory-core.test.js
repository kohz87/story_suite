// Gear, inventory side (docs/v2/GEAR.md): slots, rarity, wear and the load limit.
import test from 'node:test';
import assert from 'node:assert/strict';
import { gearRarityOf, gearSlotOf, slotWordOf, stepDown } from '../../../modules/inventory/gear.js';
import { validateInventory } from '../../../modules/inventory/index.js';
import { validatePack } from '../../../packs/validate.js';
import { itemDef } from '../../../packs/content.js';
import { createHost } from '../../../testkit/index.js';
import { createCoreModule } from '../../../modules/scene/domains/index.js';
import { createHarness, line } from './helpers/fake-ctx.js';
import { core, def, stack, stocked } from './fixtures.js';
import { pack } from '../../packs/helpers/fixtures.js';
import { ON, defNamed, equip, fresh, reply, tail, wear } from './gear-inventory.helpers.js';

test('a pack item\'s old stat bonus still loads and is not used', () => {
    const ok = validatePack(pack({ content: { items: [{ name: 'Sunblade', kind: 'equipment', slot: 'weapon', rarity: 'rare', bonus: 5 }] } }));
    assert.equal(ok.ok, true, JSON.stringify(ok.errors));
    assert.equal(ok.pack.content.items[0].bonus, undefined);
    assert.equal(itemDef({ ...ok.pack.content.items[0], id: 'pack.x/sunblade' }).bonus, undefined);
});

test('the slot comes from the line\'s kind word, else the name; the rarity from rarity: or quality: words', () => {
    const slot = (kind, name) => gearSlotOf(kind, name);
    for (const [name, want] of [['Iron Sword', 'weapon'], ['Hand Axe', 'weapon'], ['Short Bow', 'weapon'], ['Dagger', 'weapon'], ['Boar Spear', 'weapon'], ['Oak Staff', 'weapon'],
        ['Chain Mail', 'body'], ['Leather Jerkin', 'body'], ['Plate', 'body'], ['Bronze Cuirass', 'body'], ['Grey Robe', 'body'],
        ['Oak Shield', 'off-hand'], ['Buckler', 'off-hand'], ['Iron Helmet', 'head'], ['Wool Cap', 'head'], ['Rain Hood', 'head'], ['Green Cloak', 'cloak'], ['Short Cape', 'cloak'],
        ['Old Mantle', 'cloak'], ['Walking Boots', 'feet'], ['Sandals', 'feet'], ['Jade Ring', 'accessory'], ['Silver Amulet', 'accessory'], ['Pendant', 'accessory'], ['Leather Belt', 'accessory'], ['Travel Pack', null], ['Leather Satchel', null], ['Sack Bag', null], ['Two Swords', 'weapon'], ['Steel Blade', 'weapon'], ['War Hammer', 'weapon'], ['Oak Wand', 'weapon']]) {
        assert.equal(slot(null, name), want, name);
    }
    assert.equal(slot(null, 'Rope'), null);
    assert.equal(slot(null, 'Swordfish stew'), null, 'whole words only');
    assert.equal(slot('weapon', 'Rope'), 'weapon', 'the kind word wins');
    assert.equal(slot('Armor', 'Iron Sword'), 'body', 'US spelling, and over the name');
    assert.equal(slot('off-hand', 'Rope'), 'off-hand');
    assert.equal(slot('accessory-2', 'Rope'), 'accessory-2');
    assert.equal(slotWordOf('Shield'), 'off-hand');
    assert.equal(slot('potion', 'Iron Sword'), 'weapon', 'a kind that is no slot is passed over');
    const rarity = word => gearRarityOf(word);
    assert.deepEqual(['crude', 'common', 'fine', 'sturdy', 'rare', 'masterwork', 'epic', 'heroic', 'legendary', 'fabled'].map(rarity),
        ['common', 'common', 'uncommon', 'uncommon', 'rare', 'rare', 'epic', 'epic', 'legendary', 'legendary']);
    assert.equal(rarity('a fine blade'), 'uncommon');
    assert.equal(rarity('shiny'), null);
    assert.equal(rarity('+3'), null);
});

test('a story + item line gets its slot and rarity from words only; numbers are ignored; legendary is held to epic', () => {
    const h = createHarness([core()]);
    const add = (name, labels, opts = ON) => {
        const out = h.capture(line('+', 'item', name, labels), opts);
        assert.equal(out.ok, true, out.message);
        return Object.values(h.state.domains.inventory.defs).find(item => item.name === name);
    };
    const sword = add('Iron Sword', { rarity: 'rare', atk: '9', bonus: '6', carry: '99', value: '500' });
    assert.deepEqual([sword.slot, sword.kind, sword.rarity, sword.stack, sword.bonus, sword.carry, sword.atk], ['weapon', 'equipment', 'rare', false, undefined, undefined, undefined]);
    assert.deepEqual(sword.stats, {}, 'gear gives no stats');
    const shield = add('Oak Shield', { quality: 'fine' });
    assert.deepEqual([shield.slot, shield.rarity], ['off-hand', 'uncommon']);
    const mail = add('Chain Mail', { rarity: 'legendary' });
    assert.deepEqual([mail.slot, mail.rarity], ['body', 'epic'], 'held to epic: the story alone does not make a legend');
    const kind = add('Heirloom', { kind: 'armor', rarity: 'crude' });
    assert.deepEqual([kind.slot, kind.rarity], ['body', 'common']);
    const plain = add('Rope', { rarity: 'rare' });
    assert.deepEqual([plain.slot, plain.kind, plain.rarity], [null, 'goods', 'rare'], 'a rarity without a slot is still a rarity');
    const bag = add('Travel Pack', {});
    assert.deepEqual([bag.slot, bag.kind, bag.carry], [null, 'goods', undefined], 'a bag is no slot, and the story never gives it a capacity');
    assert.deepEqual(h.query('inventory.definitions', { ids: [sword.id] })[0].rarity, 'rare');
    // A module's own grant keeps the rarity it gives (a quest reward may be legendary).
    const granted = h.run('inventory.grant', { def: { name: 'Sun Crown', rarity: 'legendary' }, qty: 1 }, { caller: 'zz-quest', cause: 'story', ...ON });
    assert.equal(granted.ok, true, granted.message);
    assert.equal(Object.values(h.state.domains.inventory.defs).find(item => item.name === 'Sun Crown').rarity, 'legendary');
});

test('inventory.gear: the worn pieces with their rarity and condition; a broken piece gives nothing; wear goes down the condition words', async t => {
    const host = await fresh(t);
    await host.send('Loot.', reply('Gear.', ['+ item Iron Sword | rarity: rare', '+ item Oak Shield | quality: fine', '+ item Chain Mail | rarity: epic', '+ item Rope']));
    const empty = Object.fromEntries(['weapon', 'body', 'off-hand', 'head', 'cloak', 'feet', 'accessory-1', 'accessory-2'].map(place => [place, null]));
    // load 13: Iron Sword 3 (weapon) + Oak Shield 4 (off-hand) + Chain Mail 5 (body) + Rope 1, by the default weight of each slot
    assert.deepEqual(host.sdk.query('inventory.gear', { owner: 'party' }), { on: true, owner: 'party', slots: empty, soak: { total: 0, pieces: [] }, carry: { load: 13, capacity: 30, encumbered: false, penalty: 0 } });
    for (const name of ['Iron Sword', 'Oak Shield', 'Chain Mail']) await equip(host, name);
    const gear = () => host.sdk.query('inventory.gear', { owner: 'party' });
    const slot = place => gear().slots[place];
    assert.deepEqual([slot('weapon'), slot('off-hand'), slot('body')], [
        { name: 'Iron Sword', rarity: 'rare', soak: 0, cond: 100, broken: false }, { name: 'Oak Shield', rarity: 'uncommon', soak: 0, cond: 100, broken: false }, { name: 'Chain Mail', rarity: 'epic', soak: 0, cond: 100, broken: false }]);
    await host.send('Fight.', reply('A hard blow.', ['~ hit weapon 1']));
    assert.deepEqual(slot('weapon'), { name: 'Iron Sword', rarity: 'rare', soak: 0, cond: 69, broken: false });
    assert.equal(host.sdk.receipts().at(-1).receipt.summary, 'Iron Sword wears (100 → 69).');
    assert.equal(host.sdk.receipts().at(-1).receipt.data.steps, 1);
    const stackId = wear(host, 'Iron Sword').stack;
    assert.equal(host.sdk.query('inventory.condition', { stack: stackId }).cond, 69, 'the same condition events inventory.wear writes');
    await host.send('More.', reply('Again.', ['~ hit weapon 1']));
    assert.equal(slot('weapon').cond, 39, 'worn → torn');
    await host.send('Last.', reply('It snaps.', ['~ hit weapon 1']));
    assert.deepEqual(slot('weapon'), { name: 'Iron Sword', rarity: 'rare', soak: 0, cond: 0, broken: true });
    assert.equal(host.sdk.receipts().at(-1).receipt.summary, 'Iron Sword breaks.');
    await host.send('Again.', reply('Splinters.', ['~ hit weapon 1']));
    assert.equal(host.sdk.receipts().at(-1).receipt.summary, 'Iron Sword is already broken.');
    // Two steps at once; the defence slot is the body armour, else the off-hand.
    await host.send('Smash.', reply('Crack.', ['~ hit defence 2']));
    assert.deepEqual([slot('body').cond, slot('off-hand').cond], [39, 100], 'good → worn → torn');
    await host.sdk.command('inventory.unequip', { stack: wear(host, 'Chain Mail').stack });
    await host.send('Bash.', reply('Dent.', ['~ hit defence 1']));
    assert.equal(slot('off-hand').cond, 69, 'no body armour: the off-hand');
    // A wrong steps or slot is refused (the line fails, nothing moves).
    for (const bad of ['~ hit weapon 9', '~ hit helm 1']) {
        const before = JSON.stringify(gear());
        await host.send('Bad.', reply('No.', [bad]));
        assert.equal(JSON.stringify(gear()), before, bad);
        assert.ok(host.turn.problems().length > 0, bad);
    }
    // Not from a button or a story line of its own.
    assert.equal((await host.sdk.command('gear.wear', { owner: 'party', slot: 'off-hand', steps: 1 })).ok, false);
    assert.equal(slot('off-hand').cond, 69);
    assert.deepEqual([100, 69, 39, 0].map(cond => stepDown(cond)), [69, 39, 0, 0]);
});

test('gear.wear is the system\'s or a module\'s call, and only for a piece worn in the slot', () => {
    const module = core();
    const state = stocked(module);
    state.domains.inventory.defs['pack.fantasy/iron-sword'].slot = 'weapon';
    state.domains.inventory.stacks.it_sword001.equipped = 'weapon';
    const h = createHarness([module], { state });
    const ask = { owner: 'party', slot: 'weapon', steps: 1 };
    for (const cause of ['ui', 'story']) assert.equal(h.run('gear.wear', ask, { cause, ...ON }).code, 'REFUSED', cause);
    assert.equal(h.run('gear.wear', { ...ask, slot: 'off-hand' }, { cause: 'system', ...ON }).code, 'NOT_FOUND');
    assert.equal(h.run('gear.wear', { ...ask, slot: 'ring' }, { cause: 'system', ...ON }).code, 'INVALID');
    assert.equal(h.run('gear.wear', { ...ask, steps: 0 }, { cause: 'system', ...ON }).code, 'INVALID');
    const out = h.run('gear.wear', ask, { cause: 'system', ...ON });
    assert.equal(out.ok, true, out.message);
    assert.deepEqual(out.result.data, { owner: 'party', slot: 'weapon', stack: 'it_sword001', def: 'pack.fantasy/iron-sword', steps: 1, amount: 31, before: 100, now: 69, broken: false });
    assert.equal(h.run('gear.wear', { ...ask, steps: 2 }, { caller: 'zz-fight', cause: 'story', ...ON }).ok, true, 'a module\'s call');
    assert.equal(h.query('inventory.condition', { stack: 'it_sword001' }).cond, 0);
    assert.equal(h.run('gear.wear', { ...ask, slot: 'armour' }, { cause: 'system', ...ON }).code, 'NOT_FOUND', 'armour is the body slot');
});

test('carry: the fixed load limit; at or over it the reader is encumbered, and only the reader\'s own things count', async t => {
    const host = await fresh(t);
    await host.send('Stones.', reply('Heavy.', ['+ item Stone | qty: 30']));
    // (From 100 % the reader is encumbered: load at or over the capacity; one under it is not.)
    assert.deepEqual(host.sdk.query('inventory.encumbrance'), { on: true, encumbered: true, load: 30, capacity: 30, penalty: -2, stats: ['AGI', 'DEX'] });
    await host.send('One more.', reply('Too much.', ['+ item Brick | qty: 2']));
    const last = host.sdk.receipts().at(-1).receipt;
    assert.match(last.summary, /^The party gains Brick ×2\. That is past what you can carry: you are encumbered/);
    assert.equal(last.data.encumbered, true);
    assert.deepEqual(host.sdk.query('inventory.encumbrance'), { on: true, encumbered: true, load: 32, capacity: 30, penalty: -2, stats: ['AGI', 'DEX'] });
    assert.deepEqual(host.sdk.query('inventory.gear', { owner: 'party' }).carry, { load: 32, capacity: 30, encumbered: true, penalty: -2 });
    await host.send('On.', reply('The road.', ['+ coin 1']));
    assert.match(tail(host), /^Encumbered \(carrying more than they can\): .+ \(32\/30\); AGI and DEX checks -2 until something is put down\.$/m);
    await host.send('Drop.', reply('Lighter.', ['- item Stone | qty: 3']));
    assert.equal(host.sdk.query('inventory.encumbrance').encumbered, false, '29 of 30 is under the limit (30 of 30 is encumbered)');
});

test('carry: the load limit setting moves the capacity; a take over it is refused; a carry module that answers items.carry is the one asked', () => {
    const settings = { loadLimit: 12 };
    const module = createCoreModule({ hooks: () => [], settings: () => settings });
    const state = stocked(module);
    const inv = state.domains.inventory;
    inv.defs['story/ducats'] = def('story/ducats', 'Ducats', { kind: 'money' });
    inv.stacks.it_ren00001 = stack('it_ren00001', 'story/rope', 40, { owner: 'ac_ren00001' });
    const h = createHarness([module], { state });
    const carry = () => h.query('items.carry', {});
    assert.deepEqual([carry().fixed, carry().capacity], [12, 12]);
    settings.loadLimit = 200;
    assert.equal(carry().capacity, 200);
    const fits = (owner, qty) => h.query('items.carry', { owner, add: [{ defId: 'story/rope', qty }] });
    const room = carry().capacity - carry().load;
    assert.deepEqual([fits('party', room).ok, fits('party', room + 1).ok], [true, false]);
    assert.match(fits('party', room + 1).message, /^You cannot carry that: \d+ of 200 carried\.$/);
    assert.equal(fits('ac_ren00001', 5000).ok, true, 'nobody else has a load limit');
    assert.equal(h.query('items.carry', { owner: 'party', add: [{ defId: 'story/ducats', qty: 5000 }] }).ok, true);
});

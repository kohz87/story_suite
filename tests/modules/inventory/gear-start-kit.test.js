// Hand-set gear, the starting kit (docs/v2/GEAR.md "Your own gear"): kit open and closed, rarity, equip, kind and edit.
import test from 'node:test';
import assert from 'node:assert/strict';
import { READER, add, defOf, kit, refused, reply, rowOf, skip, world } from './gear-start.helpers.js';

test('the starting kit is open while the chat has no message from the reader, and gear.view says so', { skip }, async t => {
    const host = await world(t);
    assert.deepEqual(kit(host), { open: true });
    await host.send('Hello.', 'The road.');
    assert.deepEqual(kit(host), { open: false });
});

test('kit open: Kind, Slot and Rarity are kept on the new piece, which is marked as the reader\'s', { skip }, async t => {
    const host = await world(t);
    const out = await add(host, { name: 'Wolfskin Cap', kind: 'equipment', slot: 'head', rarity: 'rare' });
    assert.equal(out.ok, true, out.message);
    const def = defOf(host, 'Wolfskin Cap');
    assert.deepEqual([def.kind, def.slot, def.rarity, def.hand, def.stack], ['equipment', 'head', 'rare', true, false]);
    const view = host.sdk.query('gear.view');
    assert.equal(view.rows[rowOf(host, 'Wolfskin Cap').stack].hand, true);
});

test('after the first message Rarity above Common is refused by the command; Kind, Slot and Equip on still work', { skip }, async t => {
    const host = await world(t);
    await host.send('Hello.', 'The road.');
    await refused(add(host, { name: 'Late Cap', kind: 'equipment', slot: 'head', rarity: 'rare' }), /^Rarity comes from the story after the first message\.$/);
    assert.equal(defOf(host, 'Late Cap'), undefined);
    const out = await add(host, { name: 'Forgotten Coat', kind: 'equipment', slot: 'body', rarity: 'common', equip: READER });
    assert.equal(out.ok, true, out.message);
    assert.deepEqual(defOf(host, 'Forgotten Coat').rarity, 'common');
    assert.equal(rowOf(host, 'Forgotten Coat').equipped, 'body');
});

test('a greeting swipe keeps the kit open; the first message from the reader closes it', { skip }, async t => {
    const host = await world(t);
    await host.swipe('Another greeting.');
    assert.deepEqual(kit(host), { open: true });
    assert.equal((await add(host, { name: 'Wolfskin Cap', kind: 'equipment', slot: 'head', rarity: 'epic' })).ok, true);
    await host.send('Hello.', 'The road.');
    assert.deepEqual(kit(host), { open: false });
    await refused(add(host, { name: 'Other Cap', kind: 'equipment', slot: 'head', rarity: 'epic' }), /after the first message/);
});

test('deleting every message from the reader on reopens the kit (a restart); a piece set up before stays as it was', { skip }, async t => {
    const host = await world(t);
    assert.equal((await add(host, { name: 'Wolfskin Cap', kind: 'equipment', slot: 'head', rarity: 'rare' })).ok, true);
    await host.send('Hello.', 'The road.');
    await host.send('Onward.', 'The hills.');
    assert.deepEqual(kit(host), { open: false });
    const length = host.ctx.chat.length;
    for (let at = length - 1; at >= 1; at -= 1) await host.st.deleteMessage(at);
    assert.equal(host.ctx.chat.length, 1);
    assert.deepEqual(kit(host), { open: true });
    assert.equal(defOf(host, 'Wolfskin Cap').rarity, 'rare');
    assert.equal((await add(host, { name: 'Second Cap', kind: 'equipment', slot: 'head', rarity: 'rare' })).ok, true);
});

test('the kit stays shut while the story has moved on: deleting only the reader\'s message keeps a reply, a speaking narrator or member closes it, deleting the reply too opens it', { skip }, async t => {
    const host = await world(t);
    await host.send('Hello.', reply('+ item Ash-grey Longsword | kind: equipment | rarity: rare | slot: weapon | STR +2'));
    assert.deepEqual(kit(host), { open: false });
    await host.st.deleteMessage(1);
    assert.equal(host.ctx.chat.length, 2);
    assert.deepEqual(kit(host), { open: false });
    await refused(add(host, { name: 'Crown of Deletion', kind: 'equipment', slot: 'head', rarity: 'legendary' }), /after the first message/);
    assert.equal(defOf(host, 'Crown of Deletion'), undefined);
    await host.st.deleteMessage(1);
    assert.equal(host.ctx.chat.length, 1);
    assert.deepEqual(kit(host), { open: true });
    assert.equal((await add(host, { name: 'Crown of Deletion', kind: 'equipment', slot: 'head', rarity: 'legendary' })).ok, true);
    // a narrator or member that speaks with no message from the reader (group auto mode) also ends the kit
    const group = await world(t);
    await group.st.generate('normal', { reply: 'A second voice speaks.' });
    assert.deepEqual(kit(group), { open: false });
    await refused(add(group, { name: 'Late Crown', kind: 'equipment', slot: 'head', rarity: 'legendary' }), /after the first message/);
});

test('Equip on: the reader or a party member wears it in the slot; a second accessory goes to Accessory 2', { skip }, async t => {
    const host = await world(t);
    assert.equal((await add(host, { name: 'Lucky Bone Ring', kind: 'equipment', slot: 'accessory-1', equip: READER })).ok, true);
    assert.equal(rowOf(host, 'Lucky Bone Ring').equipped, 'accessory-1');
    const second = await add(host, { name: 'Silver Band', kind: 'equipment', slot: 'accessory-1', equip: READER });
    assert.equal(second.ok, true, second.message);
    assert.equal(rowOf(host, 'Silver Band').equipped, 'accessory-2', 'the first place is taken');
    assert.equal(rowOf(host, 'Lucky Bone Ring').equipped, 'accessory-1', 'the first piece stays');
    const harrak = await add(host, { name: 'Harrak\'s Cloak', kind: 'equipment', slot: 'cloak', equip: 'npc_harrak' });
    assert.equal(harrak.ok, true, harrak.message);
    const cloak = rowOf(host, 'Harrak\'s Cloak');
    assert.deepEqual([cloak.owner, cloak.equipped], ['npc_harrak', 'cloak']);
});

test('Equip on needs equipment, not a slot (H26); a refusal adds nothing', { skip }, async t => {
    const host = await world(t);
    await refused(add(host, { name: 'Bread', kind: 'goods', equip: READER }), /equipment/);
    await refused(add(host, { name: 'Odd Hat', kind: 'equipment', slot: 'crown', equip: READER }), /The slot is one of/);
    await refused(add(host, { name: 'Ghost Hat', kind: 'equipment', slot: 'head', equip: 'ac_nobody01' }), /not in the party/);
    for (const name of ['Bread', 'Odd Hat', 'Ghost Hat']) assert.equal(defOf(host, name), undefined, name);
    assert.equal((await add(host, { name: 'Shapeless Thing', kind: 'equipment', equip: READER })).ok, true, 'no slot is needed');
    assert.equal(rowOf(host, 'Shapeless Thing').equipped, 'worn');
});

test('Kind other than Equipment carries no slot, whatever the name says (a "Ring" chosen as Goods is goods)', { skip }, async t => {
    const host = await world(t);
    assert.equal((await add(host, { name: 'Lucky Bone Ring', kind: 'goods' })).ok, true);
    const def = defOf(host, 'Lucky Bone Ring');
    assert.deepEqual([def.kind, def.slot, def.stack], ['goods', null, true]);
    await refused(add(host, { name: 'Salve', kind: 'consumable', slot: 'head' }), /for equipment/);
});

test('a pack item keeps its own kind, slot and rarity; it can still be equipped from the add', { skip }, async t => {
    const host = await world(t, { packs: true });
    const out = await add(host, { name: 'Rain-Veil Hood', kind: 'goods', equip: READER });
    assert.equal(out.ok, true, out.message);
    const def = Object.values(host.head().domains.inventory.defs).find(item => item.name === 'Rain-Veil Hood');
    assert.deepEqual([def.kind, def.rarity, def.hand], ['equipment', 'rare', undefined]);
    assert.equal(rowOf(host, 'Rain-Veil Hood').equipped, 'head');
});

test('Edit: Kind, Slot and Rarity of a piece the reader added change while the kit is open', { skip }, async t => {
    const host = await world(t);
    await add(host, { name: 'Lucky Bone Ring', kind: 'equipment', slot: 'accessory-1', equip: READER });
    const stack = rowOf(host, 'Lucky Bone Ring').stack;
    const out = await host.sdk.command('inventory.edit', { stack, group: true, rarity: 'rare', slot: 'accessory-2' });
    assert.equal(out.ok, true, out.message);
    const def = defOf(host, 'Lucky Bone Ring');
    assert.deepEqual([def.rarity, def.slot], ['rare', 'accessory']);
});

test('Edit after the first message: Rarity is read-only on a hand-added piece; Kind, Slot, name, count and note still change', { skip }, async t => {
    const host = await world(t);
    await add(host, { name: 'Wolfskin Cap', kind: 'equipment', slot: 'head', rarity: 'rare' });
    await host.send('Hello.', 'The road.');
    const stack = rowOf(host, 'Wolfskin Cap').stack;
    await refused(host.sdk.command('inventory.edit', { stack, group: true, rarity: 'epic' }), /after the first message/);
    await refused(host.sdk.command('inventory.edit', { stack, group: true, rarity: 'common' }), /after the first message/);
    assert.equal(defOf(host, 'Wolfskin Cap').rarity, 'rare');
    // (the same words as they stand are no change)
    assert.equal((await host.sdk.command('inventory.edit', { stack, group: true, rarity: 'rare', note: 'wolf hide' })).ok, true);
    assert.equal((await host.sdk.command('inventory.edit', { stack, group: true, slot: 'cloak' })).ok, true);
    assert.equal(defOf(host, 'Wolfskin Cap').slot, 'cloak');
});

test('kind can change on a hand-added piece; Equipment later is Common, and leaving Equipment takes it off', { skip }, async t => {
    const host = await world(t);
    await add(host, { name: 'Wolfskin Cap', kind: 'equipment', slot: 'head', rarity: 'rare', equip: READER });
    await add(host, { name: 'Trinket', kind: 'goods', qty: 3 });
    await host.send('Hello.', 'The road.');
    // equipment -> goods: slot and the worn place go; the rarity word stays
    const cap = rowOf(host, 'Wolfskin Cap').stack;
    assert.equal((await host.sdk.command('inventory.edit', { stack: cap, group: true, kind: 'goods' })).ok, true);
    assert.deepEqual([defOf(host, 'Wolfskin Cap').kind, defOf(host, 'Wolfskin Cap').slot, defOf(host, 'Wolfskin Cap').stack], ['goods', null, true]);
    assert.equal(rowOf(host, 'Wolfskin Cap').equipped, null);
    // goods -> equipment later: Common; a Count above 1 becomes separate pieces
    const trinket = rowOf(host, 'Trinket').stack;
    const out = await host.sdk.command('inventory.edit', { stack: trinket, group: true, kind: 'equipment', slot: 'accessory-1' });
    assert.equal(out.ok, true, out.message);
    assert.deepEqual([defOf(host, 'Trinket').kind, defOf(host, 'Trinket').rarity, defOf(host, 'Trinket').stack], ['equipment', 'common', false]);
    assert.equal(host.sdk.query('inventory.items').filter(item => item.name === 'Trinket').length, 3);
    // ... and a rare one is refused after the first message
    await refused(host.sdk.command('inventory.edit', { stack: cap, group: true, kind: 'equipment', rarity: 'rare' }), /after the first message/);
});

test('kind becoming Equipment while the kit is open may take the rarity asked', { skip }, async t => {
    const host = await world(t);
    await add(host, { name: 'Trinket', kind: 'goods' });
    const out = await host.sdk.command('inventory.edit', { stack: rowOf(host, 'Trinket').stack, group: true, kind: 'equipment', slot: 'accessory-1', rarity: 'uncommon' });
    assert.equal(out.ok, true, out.message);
    assert.deepEqual(defOf(host, 'Trinket').rarity, 'uncommon');
});

test('a pack item\'s and the story\'s items refuse the hand-set words with their reasons; a story piece the reader\'s name matches is the story\'s', { skip }, async t => {
    const host = await world(t, { packs: true });
    await add(host, { name: 'Rain-Veil Hood' });
    await host.send('Hello.', reply('+ item Cane Sword | rarity: rare | equipped: weapon'));
    const hood = rowOf(host, 'Rain-Veil Hood').stack, sword = rowOf(host, 'Cane Sword').stack;
    await refused(host.sdk.command('inventory.edit', { stack: hood, group: true, kind: 'goods' }), /^Kind, slot and rarity come from the pack\.$/);
    await refused(host.sdk.command('inventory.edit', { stack: sword, group: true, rarity: 'common' }), /^Rarity comes from the story\. /);
    // adding what the story gave does not make it the reader's
    await add(host, { name: 'Cane Sword' });
    await refused(host.sdk.command('inventory.edit', { stack: rowOf(host, 'Cane Sword').stack, group: true, rarity: 'common' }), /from the story/);
    assert.notEqual(defOf(host, 'Cane Sword').hand, true);
});

test('unknown kind or rarity is refused as malformed', { skip }, async t => {
    const host = await world(t);
    await refused(add(host, { name: 'X', kind: 'weapon' }), /The kind of an item is one of/);
    await refused(add(host, { name: 'X', kind: 'equipment', rarity: 'mythic' }), /The rarity of an item is one of/);
    await add(host, { name: 'Y', kind: 'goods' });
    await refused(host.sdk.command('inventory.edit', { stack: rowOf(host, 'Y').stack, group: true, kind: 'weapon' }), /The kind of an item is one of/);
});

test('a saved character\'s gear (starting: true) comes as written while the kit is open (slot kept); after it, Common and a Problems line says so', { skip }, async t => {
    const host = await world(t);
    const first = await add(host, { name: 'Family Blade', kind: 'equipment', rarity: 'epic', slot: 'weapon', starting: true });
    assert.equal(first.ok, true, first.message);
    assert.deepEqual([defOf(host, 'Family Blade').rarity, defOf(host, 'Family Blade').slot], ['epic', 'weapon']);
    await host.send('Hello.', 'The road.');
    const out = await add(host, { name: 'Late Blade', kind: 'equipment', rarity: 'epic', slot: 'weapon', starting: true });
    assert.equal(out.ok, true, out.message);
    assert.deepEqual([defOf(host, 'Late Blade').kind, defOf(host, 'Late Blade').rarity], ['equipment', 'common']);
    assert.match(JSON.stringify(host.turn.problems()), /Late Blade came in as a Common piece: /);
});

test('after the kit, "+ Add item" with the name of a story or pack piece makes the reader\'s own Common piece, never a copy of its rarity; a hand piece still stacks', { skip }, async t => {
    const host = await world(t);
    await host.send('Hello.', reply('+ item Ash-grey Longsword | kind: equipment | rarity: rare | slot: weapon | STR +2'));
    const out = await add(host, { name: 'Ash-grey Longsword', qty: 2, kind: 'equipment', equip: READER });
    assert.equal(out.ok, true, out.message);
    assert.equal(defOf(host, 'Ash-grey Longsword').rarity, 'rare');
    const own = defOf(host, 'Your Ash-grey Longsword');
    assert.deepEqual([own.kind, own.slot, own.rarity, own.hand], ['equipment', 'weapon', 'common', true]);
    assert.equal(host.sdk.query('inventory.items').filter(item => item.name === 'Ash-grey Longsword').length, 1);
    const again = await add(host, { name: 'Your Ash-grey Longsword', kind: 'equipment' });
    assert.equal(again.ok, true, again.message);
    assert.equal(Object.values(host.head().domains.inventory.defs).filter(def => def.name.includes('Ash-grey')).length, 2);
});

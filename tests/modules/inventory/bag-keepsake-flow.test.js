// An item given to a person as their NPC State keepsake and taken back (B2), through the real pipeline: the lines, the reader's commands, the
// refusals, and replay equal to live.
import test from 'node:test';
import assert from 'node:assert/strict';
import { assemble } from '../../../core/prompt.js';
import { createRegistry } from '../../../core/registry.js';
import { fresh, reply, shape, same, indexOf, notUsed, kept, bag, stacksNamed, writePeople } from './bag-flow.helpers.js';

const SAI = { id: 'npc_sai00001', name: 'Sai', withYou: true };

async function story(t, keepsakes = []) {
    const host = await fresh(t);
    await host.send('Gear.', reply('Gear.', ['+ item Yew bow | rarity: rare | desc: a long hunting bow', '+ item Bread | qty: 3']));
    await writePeople(host, [{ ...SAI, keepsakes }]);
    return host;
}

test('giving turns your item into their keepsake, and taking it back turns it into your item again', async t => {
    const host = await story(t);
    await host.send('Give.', reply('Give.', ['- item Yew bow | to: Sai']));
    assert.deepEqual(shape(host).carried, ['Bread x3']);
    assert.equal(kept(host, 'Sai')[0][0], 'Yew bow');
    assert.match(kept(host, 'Sai')[0][1], /^a long hunting bow/);
    assert.deepEqual(bag(host).equipment.map(group => group.name), ['You', 'Sai']);
    await same(t, host, 'given');
    await host.send('Back.', reply('Back.', ['+ item Yew bow | from: Sai']));
    assert.deepEqual(shape(host).carried.sort(), ['Bread x3', 'Yew bow x1']);
    assert.deepEqual(kept(host, 'Sai'), []);
    assert.deepEqual(bag(host).equipment.map(group => group.name), ['You']);
    await same(t, host, 'taken back');
    assert.deepEqual(notUsed(host), []);
});

test('a gift of food is theirs, loose, never a keepsake; a stranger keeps no keepsake; a weapon with a full list is refused', async t => {
    const host = await story(t);
    await host.send('Two.', reply('Two.', ['- item Bread | qty: 2 | to: Sai']));
    const theirs = () => stacksNamed(host, 'Bread').filter(stack => stack.owner === SAI.id).reduce((sum, stack) => sum + stack.qty, 0);
    assert.deepEqual([stacksNamed(host, 'Bread').filter(stack => stack.owner === 'party')[0].qty, theirs(), kept(host, 'Sai')], [1, 2, []]);
    await host.send('Beggar.', reply('Beggar.', ['- item Bread | to: the beggar']));
    assert.equal(stacksNamed(host, 'Bread').filter(stack => stack.owner === 'party').length, 0, 'the last one went');
    assert.deepEqual(notUsed(host), ['NPC State has no one called beggar, so no keepsake was made']);
    const full = await story(t, Array.from({ length: 12 }, (_, i) => ({ name: `Token ${i + 1}`, description: '' })));
    await full.send('Full.', reply('Full.', ['- item Yew bow | to: Sai']));
    assert.equal(stacksNamed(full, 'Yew bow').length, 1);
    assert.deepEqual(notUsed(full), ['Sai already keeps as many keepsakes as they can']);
});

test('a keepsake a ~ npc line told first is not added twice, and the item still leaves your Bag', async t => {
    const host = await story(t);
    await host.send('Told.', reply('Told.', ['~ npc Sai | keepsake: + Yew bow — scuffed', '- item Yew bow | to: Sai']));
    assert.equal(stacksNamed(host, 'Yew bow').length, 0);
    assert.deepEqual(kept(host, 'Sai').map(entry => entry[0]), ['Yew bow']);
});

test('a from: that names a person without that keepsake is an ordinary gain', async t => {
    const host = await story(t);
    await host.send('Gift.', reply('Gift.', ['+ item Apple | from: Sai']));
    assert.equal(stacksNamed(host, 'Apple').length, 1);
});

test('the reader\'s Give and Take back do the same, and a refusal changes nothing', async t => {
    const host = await story(t);
    const give = await host.sdk.command('inventory.give', { stack: stacksNamed(host, 'Yew bow')[0].id, person: SAI.id });
    assert.equal(give.ok, true, give.message);
    assert.deepEqual([stacksNamed(host, 'Yew bow').length, kept(host, 'Sai').map(entry => entry[0])], [0, ['Yew bow']]);
    await same(t, host, 'reader gave');
    const none = await host.sdk.command('inventory.takeBack', { person: SAI.id, name: 'Ring' });
    assert.equal(none.message, 'Sai has no keepsake by that name.');
    const back = await host.sdk.command('inventory.takeBack', { person: 'Sai', name: 'yew bow' });
    assert.equal(back.ok, true, back.message);
    assert.deepEqual([stacksNamed(host, 'Yew bow').length, kept(host, 'Sai')], [1, []]);
    await same(t, host, 'reader took back');
});

test('swipe, swipe back, Re-read and middle delete keep the Bag and the keepsakes equal to a rebuild and a reload', async t => {
    const host = await story(t);
    await host.send('Give.', reply('Given.', ['- item Yew bow | to: Sai']));
    const given = await same(t, host, 'given');
    const last = host.ctx.chat.length - 1;
    await host.swipe(reply('Other.', ['+ coin 2']));
    assert.deepEqual([stacksNamed(host, 'Yew bow').length, kept(host, 'Sai')], [1, []]);
    await same(t, host, 'swiped');
    await host.st.swipeTo(last, 0);
    assert.equal(await same(t, host, 'swiped back'), given);
    assert.equal((await host.turn.reread(indexOf(host, 'Given.'))).ok, true);
    await same(t, host, 're-read');
    assert.equal(kept(host, 'Sai').length, 1);
    await host.send('Back.', reply('Returned.', ['+ item Yew bow | from: Sai']));
    await host.st.deleteMessage(indexOf(host, 'Given.'));
    await same(t, host, 'the give deleted');
    // without the give the take-back is left off: the bow never left you, and is yours once
    assert.deepEqual([stacksNamed(host, 'Yew bow').length, kept(host, 'Sai')], [1, []]);
    const entry = host.sdk.receipts().at(-1);
    await host.sdk.rewind({ index: entry.index, beforeRev: entry.receipt.rev });
    await same(t, host, 'rewound');
});

test('a reader hand-over is a receipt the next reply is told under [Happened]', async t => {
    const host = await story(t);
    const give = await host.sdk.command('inventory.give', { stack: stacksNamed(host, 'Yew bow')[0].id, person: SAI.id });
    assert.equal(give.ok, true, give.message);
    const receipt = host.store.untold().find(row => /^You give Yew bow/.test(row.summary));
    assert.equal(receipt?.narrate, true);
    assert.equal(receipt.summary, 'You give Yew bow to Sai.');
    const registry = createRegistry();
    const out = assemble({ registry, view: { chat: [], state: registry.initialState?.() ?? {} }, untold: [receipt] });
    assert.match(JSON.stringify(out), /\[Happened\][^"]*You give Yew bow to Sai\./i);
});

test('a person who is not travelling with you keeps their keepsake in the dossier only; you can still give them an item', async t => {
    const host = await fresh(t);
    await host.send('Gear.', reply('Gear.', ['+ item Yew bow | rarity: rare | desc: a long hunting bow']));
    await writePeople(host, [{ ...SAI, withYou: false }, { id: 'npc_clerk001', name: 'Ledger clerk', keepsakes: [{ name: 'Brass key', description: '' }] }]);
    assert.deepEqual(bag(host).equipment.map(group => group.name), ['You']);
    await host.send('Give.', reply('Give.', ['- item Yew bow | to: Sai']));
    assert.equal(kept(host, 'Sai')[0][0], 'Yew bow');
    assert.equal(kept(host, 'Ledger clerk')[0][0], 'Brass key');
    assert.deepEqual(bag(host).equipment.map(group => group.name), ['You']);
    await same(t, host, 'given to someone not travelling');
});

test('a companion who is away keeps their keepsake in Equipment', async t => {
    const host = await story(t);
    await host.send('Give.', reply('Give.', ['- item Yew bow | to: Sai']));
    assert.deepEqual(bag(host).equipment.map(group => group.name), ['You', 'Sai']);
    await host.send('Away.', reply('Sai leaves.', ['+ away Sai — scouting the north road | back: June 9']));
    assert.deepEqual(host.sdk.query('people.travelling').map(row => row.present), [false], 'Sai is away but still travelling');
    assert.deepEqual(bag(host).equipment.map(group => group.name), ['You', 'Sai']);
    await same(t, host, 'away with a keepsake');
});

test('more than one given to someone NPC State holds who is in the scene and does not travel with you leaves your Bag as the ordinary loss, with a note; no keepsake is made', async t => {
    const host = await fresh(t);
    await host.send('Gear.', reply('Gear.', ['+ item Sheep-shears | qty: 4', '+ item Bread | qty: 3']));
    await writePeople(host, [{ id: 'npc_giles0001', name: 'Giles', withYou: false }]);
    await host.send('Meet.', reply('Giles is here.', ['+ present Giles']));
    await host.send('Hand over.', reply('You hand them over.', ['- item Sheep-shears | qty: 4 | to: Giles']));
    assert.deepEqual([stacksNamed(host, 'Sheep-shears').length, kept(host, 'Giles')], [0, []]);
    assert.deepEqual(notUsed(host), ['a keepsake is one item, so the 4 Sheep-shears left your Bag and Giles keeps none of them as a keepsake']);
    await same(t, host, 'given many');
});

test('several weapons given to a companion travelling with you are still refused, and stay yours (nothing is lost)', async t => {
    const host = await fresh(t);
    await host.send('Gear.', reply('Gear.', ['+ item Dagger | qty: 2']));
    await writePeople(host, [{ ...SAI }]);
    await host.send('Hand.', reply('You hand them over.', ['- item Dagger | qty: 2 | to: Sai']));
    assert.deepEqual([stacksNamed(host, 'Dagger').every(stack => stack.owner === 'party'), stacksNamed(host, 'Dagger').reduce((sum, stack) => sum + stack.qty, 0)], [true, 2]);
    assert.deepEqual(kept(host, 'Sai'), []);
});

// What a travelling companion holds in the Bag, and what happens when they leave with things: Put down and a hand-over give it back, a
// hand-over to someone not travelling is refused, the name is never an id, and a rebuild and a reload equal the live chat (rule 4).
import test from 'node:test';
import assert from 'node:assert/strict';
import { fresh, reply, shape, same, writePeople, bag } from '../../../modules/inventory/bag-flow.helpers.js';

const TORKA = { id: 'npc_torka0001', name: 'Torka', withYou: true };
const stackOf = (host, name) => host.sdk.query('inventory.items').find(item => item.name === name).stack;
const ok = async (host, type, payload) => { const out = await host.sdk.command(type, payload); assert.equal(out.ok, true, `${type}: ${out.message}`); return out; };
const idsIn = value => JSON.stringify(value).match(/npc_[\p{L}\p{N}_-]+/gu) ?? [];

async function torkaHolds(t) {
    const host = await fresh(t);
    await host.send('Loot.', reply('Finds.', ['+ item Leather Satchel', '+ item Anvil']));
    await writePeople(host, [TORKA]);
    await ok(host, 'inventory.bag', { owner: TORKA.id, stack: stackOf(host, 'Leather Satchel') });
    await ok(host, 'inventory.transfer', { stack: stackOf(host, 'Anvil'), to: TORKA.id });
    return host;
}

test('a travelling companion carries the satchel and the anvil; Put down and a hand-over give them back, and the replays agree', async t => {
    const host = await torkaHolds(t);
    assert.deepEqual(bag(host).equipment.map(group => group.name), ['You', 'Torka']);
    await same(t, host, 'held by Torka');
    const down = await ok(host, 'inventory.bag', { owner: TORKA.id, stack: null });
    assert.match(down.receipt.summary, /^Torka puts down Leather Satchel \(back in the party's bag\)/);
    const back = await ok(host, 'inventory.transfer', { stack: stackOf(host, 'Anvil'), to: 'party' });
    assert.match(back.receipt.summary, /^Torka gives .*Anvil.* to the party/);
    assert.deepEqual(shape(host).carried.sort(), ['Anvil x1', 'Leather Satchel x1']);
    assert.ok(host.sdk.query('inventory.items').every(item => item.owner === 'party'));
    await same(t, host, 'given back');
});

test('a hand-over to someone who is not travelling with you is refused, and nothing moves', async t => {
    const host = await fresh(t);
    await host.send('Loot.', reply('Finds.', ['+ item Anvil']));
    await writePeople(host, [{ ...TORKA, withYou: false }]);
    const out = await host.sdk.command('inventory.transfer', { stack: stackOf(host, 'Anvil'), to: TORKA.id });
    assert.equal(out.ok, false);
    assert.match(out.message, /not in the party/);
    assert.equal(host.sdk.query('inventory.items').find(item => item.name === 'Anvil').owner, 'party');
    await same(t, host, 'refused hand-over');
});

test('a companion who left with things is "Someone who left": no id in the Bag, the summaries name them so, and Put down works', async t => {
    const host = await torkaHolds(t);
    await writePeople(host, []);
    const rows = bag(host).equipment.map(group => group.name);
    assert.deepEqual(rows, ['You', 'Someone who left']);
    assert.deepEqual(idsIn(bag(host)), [], 'the Bag names no id');
    const down = await ok(host, 'inventory.bag', { owner: TORKA.id, stack: null });
    assert.match(down.receipt.summary, /^Someone who left puts down/);
    assert.deepEqual(idsIn(down.receipt), [], 'the receipt names no id');
    await same(t, host, 'left with things');
});

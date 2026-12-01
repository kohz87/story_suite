// What a travelling companion holds, and what happens when they leave with things: the Gear view names who holds the satchel (never an id), Put down
// gives it back, a hand-over to someone not travelling is refused, and a rebuild and a reload equal the live chat (rule 4).
import test from 'node:test';
import assert from 'node:assert/strict';
import { fresh, reply, shape, same, writePeople } from '../../../modules/inventory/bag-flow.helpers.js';

const TORKA = { id: 'npc_torka0001', name: 'Torka', withYou: true };
const stackOf = (host, name) => host.sdk.query('inventory.items').find(item => item.name === name).stack;
const rowOf = (host, name) => host.sdk.query('gear.view', {}).rows[stackOf(host, name)];
const ok = async (host, type, payload) => { const out = await host.sdk.command(type, payload); assert.equal(out.ok, true, `${type}: ${out.message}`); return out; };
const idsIn = value => JSON.stringify(value).match(/npc_[\p{L}\p{N}_-]+/gu) ?? [];

async function torkaHolds(t) {
    const host = await fresh(t);
    await host.send('Loot.', reply('Finds.', ['+ item Leather Satchel', '+ item Anvil']));
    await writePeople(host, [TORKA]);
    await ok(host, 'inventory.bag', { owner: TORKA.id, stack: stackOf(host, 'Leather Satchel') });
    return host;
}

test('a travelling companion carries the satchel; Put down gives it back, and the replays agree', async t => {
    const host = await torkaHolds(t);
    assert.equal(rowOf(host, 'Leather Satchel').by, 'Torka');
    assert.equal(rowOf(host, 'Leather Satchel').gone, undefined, 'someone travelling has not left');
    assert.equal(host.sdk.query('inventory.items').find(item => item.name === 'Leather Satchel').owner, TORKA.id);
    await same(t, host, 'held by Torka');
    const down = await ok(host, 'inventory.bag', { owner: TORKA.id, stack: null });
    assert.match(down.receipt.summary, /^Torka puts down Leather Satchel \(back in the party's bag\)/);
    assert.deepEqual(shape(host).carried.sort(), ['Anvil x1', 'Leather Satchel x1']);
    assert.ok(host.sdk.query('inventory.items').every(item => item.owner === 'party'));
    await same(t, host, 'put down');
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

test('a companion who left with things is "Someone who left": no id in the Gear view, the summaries name them so, and Put down works', async t => {
    const host = await torkaHolds(t);
    await writePeople(host, []);
    const row = rowOf(host, 'Leather Satchel');
    assert.equal(row.gone, 'Someone who left');
    assert.equal(row.by, 'Someone who left');
    assert.deepEqual(idsIn(Object.values(host.sdk.query('gear.view', {}).rows).map(({ by, gone }) => [by, gone])), [], 'the view names no id');
    const down = await ok(host, 'inventory.bag', { owner: TORKA.id, stack: null });
    assert.match(down.receipt.summary, /^Someone who left puts down/);
    assert.deepEqual(idsIn(down.receipt.summary), [], 'the receipt names no id');
    await same(t, host, 'left with things');
});

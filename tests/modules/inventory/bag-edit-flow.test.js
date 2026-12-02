// A Bag Edit Save through the real pipeline (H10): a container made and filled in one Save, then a swipe, a swipe back, a Re-read, a middle delete
// and a rewind, each equal to a rebuild and a reload of the chat. Needs the Save's command and guard wired into the inventory (step b): until
// then these tests fail with "no command inventory.bagEdit".
import test from 'node:test';
import assert from 'node:assert/strict';
import { fresh, reply, same, indexOf, stacksNamed, bag } from './bag-flow.helpers.js';

async function kit(t) {
    const host = await fresh(t);
    await host.send('Kit.', reply('Packed.', ['+ item Rope x3', '+ item Arrows x12', '+ item Yew bow | rarity: rare']));
    return host;
}

// The Save that makes a Quiver and puts the arrows in it.
const quiver = host => ({
    containers: { add: [{ ref: 'k1', name: 'Quiver' }] },
    moves: [{ stack: stacksNamed(host, 'Arrows')[0].id, to: 'carried', container: 'new:k1' }],
});

test('a Save makes a container and fills it; a rebuild and a reload give the same Bag', async t => {
    const host = await kit(t);
    const result = await host.sdk.command('inventory.bagEdit', quiver(host));
    assert.equal(result.ok, true, result.message);
    assert.equal(stacksNamed(host, 'Arrows')[0].in, stacksNamed(host, 'Quiver')[0].id);
    assert.ok(bag(host).carried.some(node => node.type === 'container' && node.row.name === 'Quiver'));
    await same(t, host, 'quiver made');
});

test('swipe, swipe back, Re-read and a later message keep the Save equal to a rebuild and a reload', async t => {
    const host = await kit(t);
    assert.equal((await host.sdk.command('inventory.bagEdit', quiver(host))).ok, true);
    const made = await same(t, host, 'made');
    const last = host.ctx.chat.length - 1;
    // (a swipe replaces the reply the Save was made on, so the Save goes with it, as a give does)
    await host.swipe(reply('Other.', ['+ item Rope x3', '+ item Arrows x12', '+ item Yew bow | rarity: rare']));
    assert.equal(stacksNamed(host, 'Quiver').length, 0, 'the Save went with the reply it was made on');
    await same(t, host, 'swiped');
    await host.st.swipeTo(last, 0);
    assert.equal(await same(t, host, 'swiped back'), made);
    assert.equal((await host.turn.reread(indexOf(host, 'Packed.'))).ok, true);
    await same(t, host, 're-read');
});

test('deleting the reply that gave the items leaves the whole Save off: no container and no arrows out of place', async t => {
    const host = await kit(t);
    await host.send('Walk.', reply('Walked.', ['+ coin 1']));
    assert.equal((await host.sdk.command('inventory.bagEdit', quiver(host))).ok, true);
    await host.send('Shoot.', reply('Shot.', ['+ coin 1']));
    await host.st.deleteMessage(indexOf(host, 'Packed.'));
    await same(t, host, 'the items\' reply deleted');
    assert.equal(stacksNamed(host, 'Quiver').length, 0);
    assert.equal(stacksNamed(host, 'Arrows').length, 0);
});

test('a refused Save changes nothing, and a rewind to before the Save takes the container away again', async t => {
    const host = await kit(t);
    const refused = await host.sdk.command('inventory.bagEdit', { moves: [{ stack: 'missing', to: 'carried', container: '' }] });
    assert.equal(refused.ok, false);
    await same(t, host, 'refused');
    assert.equal(stacksNamed(host, 'Quiver').length, 0);
    assert.equal((await host.sdk.command('inventory.bagEdit', quiver(host))).ok, true);
    const entry = host.sdk.receipts().at(-1);
    await host.sdk.rewind({ index: entry.index, beforeRev: entry.receipt.rev });
    await same(t, host, 'rewound');
    assert.equal(stacksNamed(host, 'Quiver').length, 0);
});

test('a new category, a rename and an item moved into it show in the Bag and survive a rebuild and a reload', async t => {
    const host = await kit(t);
    const rope = stacksNamed(host, 'Rope')[0].id;
    const result = await host.sdk.command('inventory.bagEdit', {
        categories: { add: [{ ref: 'c1', name: 'Camp kit' }], rename: [{ id: 'supply', name: 'Stores' }], order: ['new:c1', 'quest', 'equipment', 'consumable', 'supply', 'material', 'goods'], set: [{ stack: rope, group: 'new:c1' }] },
    });
    assert.equal(result.ok, true, result.message);
    const kinds = bag(host).carried.filter(node => node.type === 'kind');
    assert.equal(kinds[0].name, 'Camp kit');
    assert.deepEqual(kinds[0].rows.map(row => row.name), ['Rope']);
    assert.equal(host.head().domains.inventory.defs[stacksNamed(host, 'Rope')[0].def].kind !== undefined, true);
    await same(t, host, 'category made');
    await host.send('Later.', reply('Later.', ['+ coin 1']));
    assert.equal(host.sdk.query('inventory.bagEdit', {}).categories[0].name, 'Camp kit');
    await same(t, host, 'later message');
});

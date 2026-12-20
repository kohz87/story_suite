// The line forms the "tidy" teaching block gives the narrator (inventory.teach.tidy) work as written: a companion's worn thing taken off or written gone,
// a loss with qty, and a loss with from: (what stays behind at a place left for good).
import test from 'node:test';
import assert from 'node:assert/strict';
import { reply, fresh, notUsed, stacksNamed, writePeople } from './bag-flow.helpers.js';

const SAI = { id: 'npc_sai00001', name: 'Sai', withYou: true };

test('a companion\'s old clothes: taken off with | equipped: none, or written gone with | qty', async t => {
    const host = await fresh(t);
    await writePeople(host, [SAI]);
    await host.send('Kit.', reply('Sai dresses.', ['+ item Patched tunic | to: Sai | equipped', '+ item Mended cloak | to: Sai | equipped']));
    assert.deepEqual(notUsed(host), []);
    assert.equal(stacksNamed(host, 'Patched tunic')[0].owner, SAI.id);
    // (a gift of clothes goes to her bag: she puts the tunic on, as the Bag's own Equip does)
    assert.equal((await host.sdk.command('inventory.equip', { stack: stacksNamed(host, 'Patched tunic')[0].id })).ok, true);
    assert.notEqual(stacksNamed(host, 'Patched tunic')[0].equipped, null, 'worn by Sai');
    await host.send('New.', reply('Sai changes.', ['~ item Patched tunic | equipped: none', '- item Mended cloak | qty: 1']));
    assert.deepEqual(notUsed(host), []);
    assert.equal(stacksNamed(host, 'Patched tunic')[0].equipped, null);
    assert.equal(stacksNamed(host, 'Patched tunic')[0].owner, SAI.id, 'still hers');
    assert.equal(stacksNamed(host, 'Mended cloak').length, 0, 'gone');
});

test('a place left for good: - item Name | from: the place takes what stays behind, from afar', async t => {
    const host = await fresh(t);
    await host.send('Camp.', reply('You camp.', ['~ place Hill Cave | kind: cave', '+ item Iron pot', '- item Iron pot | left at: Hill Cave']));
    await host.send('Leave.', reply('You leave for good.', ['~ place Far Ford | kind: village', '- item Iron pot | from: Hill Cave']));
    assert.deepEqual(notUsed(host), []);
    assert.equal(stacksNamed(host, 'Iron pot').length, 0);
});

test('used up: - item Name | qty: how many takes that many; ~ item Name | qty: 0 takes all', async t => {
    const host = await fresh(t);
    await host.send('Kit.', reply('Packed.', ['+ item Oat sheaf | qty: 20']));
    await host.send('Feed.', reply('You feed them.', ['- item Oat sheaf | qty: 5']));
    assert.equal(stacksNamed(host, 'Oat sheaf')[0].qty, 15);
    await host.send('Gone.', reply('The last goes.', ['~ item Oat sheaf | qty: 0']));
    assert.deepEqual(notUsed(host), []);
    assert.equal(stacksNamed(host, 'Oat sheaf').length, 0);
});

// The engine's Encumbered switch. (The tests of a companion who left holding a bag, and of a Re-read judged by the old roster limit, went with the
// reader's "Carry as bag" command, which no longer exists.)
import test from 'node:test';
import assert from 'node:assert/strict';
import { reply, withAstra } from './helpers/host.js';

test('the engine knows when Encumbered is off', async t => {
    t.mock.method(console, 'warn', () => {});
    for (const on of [true, false]) {
        const host = await withAstra({ 'story-block.gear': true, 'story-block.encumbrance': on });
        t.after(() => host.close());
        await host.send('Loot.', reply('Stones.', ['+ item Stone | qty: 20']));
        assert.equal(host.sdk.query('inventory.encumbrance') === null, !on);
    }
});

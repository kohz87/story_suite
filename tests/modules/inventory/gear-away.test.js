// A companion who is only away still holds their bag: the Bag does not mark it "gone", and a rebuild gives the same view as live.
import test from 'node:test';
import assert from 'node:assert/strict';
import { OPENING, castHost, castSource, entry, said } from '../cast/cast/helpers.js';
import { travelWith } from './helpers/travelling.js';

test('gear.view: someone sent away keeps their bag (no gone mark); replay == live', async t => {
    t.mock.method(console, 'warn', () => {}); t.mock.method(console, 'log', () => {});
    const host = await castHost({ source: castSource([entry('brom')]) });
    try {
        await host.send('Hello.', said('Dawn.', [...OPENING, '+ item Leather Satchel']));
        await travelWith(host, [{ id: 'npc_ren', name: 'Ren' }]);
        const stack = host.sdk.query('inventory.items').find(item => item.name === 'Leather Satchel')?.stack;
        assert.equal((await host.sdk.command('inventory.bag', { owner: 'npc_ren', stack })).ok, true);
        await host.send('Go.', said('Ren leaves.', ['+ away Ren — scouting the north road | back: June 9']));
        assert.deepEqual(host.sdk.query('people.travelling'), [], 'away is not travelling');
        const view = JSON.stringify(host.sdk.query('gear.view', {}));
        assert.match(view, /"by":"Ren"/, 'the satchel is still Ren\'s');
        assert.doesNotMatch(view, /"gone"/, 'away is not left');
        host.store.rebuild();
        assert.equal(JSON.stringify(host.sdk.query('gear.view', {})), view);
    } finally { host.close?.(); }
});

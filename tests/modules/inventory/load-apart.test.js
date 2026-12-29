// What is picked up straight onto a cart stays apart from the same thing you carry (owner, 30 Dec: ten arrows in the quiver went on the dray with the nineteen picked up; made-up names).
import test from 'node:test';
import assert from 'node:assert/strict';
import { reply, notUsed, stacksNamed, fresh } from './bag-flow.helpers.js';
import { same } from './cartload.helpers.js';
import { unmarked } from '../skills/skills-pass-helpers.js';

const START = ['~ place Tollhouse | kind: house', '+ item Iron arrows | qty: 29', '- item Iron arrows | qty: 19 | left at: Tollhouse', '+ mount Oak dray | kind: wagon | where: with the party'];
const lots = host => stacksNamed(host, 'Iron arrows').map(stack => [stack.qty, stack.on ?? stack.place ?? 'carried']).sort();

test('arrows picked up onto a cart leave the carried ones with you; an older reply loads all of them', async t => {
    for (const marked of [true, false]) {
        const host = await fresh(t);
        await host.send('Pack.', reply('The yard.', START));
        assert.deepEqual(lots(host), [[10, 'carried'], [19, 'Tollhouse']]);
        if (!marked) unmarked(host, 'loadApart');
        await host.send('Load.', reply('The dray.', ['+ item Iron arrows | qty: 19 | from: Tollhouse | on: Oak dray']));
        assert.deepEqual([lots(host), notUsed(host)], [marked ? [[10, 'carried'], [19, 'm:oak dray']] : [[29, 'm:oak dray']], []]);
        await same(t, host, 'loaded');
        const was = JSON.stringify(host.head().domains.inventory);
        assert.equal((await host.sdk.reread(host.ctx.chat.length - 1)).ok, true);
        assert.equal(JSON.stringify(host.head().domains.inventory), was, 'Re-read == live');
    }
});

test('with no cart named they join the ones you carry, as before', async t => {
    const host = await fresh(t);
    await host.send('Pack.', reply('The yard.', START));
    await host.send('Take.', reply('The yard.', ['+ item Iron arrows | qty: 19 | from: Tollhouse']));
    assert.deepEqual(lots(host), [[29, 'carried']]);
});

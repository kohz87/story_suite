// Things put into a bag you carry with "| to:" and taken out with "| from:" are moved, not lost and made again (owner, 29 Dec; made-up names).
import test from 'node:test';
import assert from 'node:assert/strict';
import { reply, notUsed, stacksNamed, fresh, writePeople } from './bag-flow.helpers.js';
import { same } from './cartload.helpers.js';
import { unmarked } from '../skills/skills-pass-helpers.js';

const START = ['~ place Tollhouse | kind: house', '+ item Deep Sack | kind: bag', '+ item Flint | in: Deep Sack', '+ item Flour | qty: 3 | in: Deep Sack', '+ item War bow | kind: weapon | equipped: main hand', '+ item Rope | qty: 2', '+ mount Ash handcart | kind: cart | where: with the party'];
const lots = (host, name) => stacksNamed(host, name).map(stack => [stack.qty, stack.place ?? (stack.in ? 'sack' : stack.equipped === null ? 'loose' : 'worn')]).sort();
const cart = host => host.head().domains.scene.mounts['m:ash handcart']?.where;

test('"to:" a carried bag puts it in there, worn or part of a pile; an older reply loses it', async t => {
    for (const marked of [true, false]) {
        const host = await fresh(t);
        await host.send('Pack.', reply('The yard.', START));
        if (!marked) unmarked(host, 'bagMoves');
        await host.send('Stow.', reply('The road.', ['- item War bow | qty: 1 | to: Deep Sack', '- item Rope | qty: 1 | to: Deep Sack', '+ item Tallow keg | qty: 2 | weight: 6', '- item Tallow keg | qty: 2 | to: Deep Sack']));
        if (!marked) { assert.deepEqual([lots(host, 'War bow'), lots(host, 'Tallow keg')], [[], []]); continue; }
        assert.deepEqual([lots(host, 'War bow'), lots(host, 'Rope'), lots(host, 'Tallow keg'), notUsed(host)], [[[1, 'sack']], [[1, 'loose'], [1, 'sack']], [[2, 'sack']], []]);
        await same(t, host, 'stowed');
        const was = JSON.stringify(host.head().domains.inventory);
        assert.equal((await host.sdk.reread(host.ctx.chat.length - 1)).ok, true);
        assert.equal(JSON.stringify(host.head().domains.inventory), was, 'Re-read == live');
        await host.send('Again.', reply('Still.', ['- item War bow | qty: 1 | to: Deep Sack', '- item Rope | to: Deep Sack']));
        assert.deepEqual([lots(host, 'War bow'), lots(host, 'Rope'), notUsed(host)], [[[1, 'sack']], [[1, 'sack'], [1, 'sack']], []]);
    }
});

test('"from:" a carried bag takes it out, never more than lie there; then it is left at the place', async t => {
    for (const marked of [true, false]) {
        const host = await fresh(t);
        await host.send('Pack.', reply('The yard.', START));
        if (!marked) unmarked(host, 'bagMoves');
        await host.send('Unpack.', reply('The loft.', ['+ item Flour | qty: 3 | from: Deep Sack', '- item Flour | qty: 2 | left at: Tollhouse / Loft', '+ item Flint | qty: 1 | from: Deep Sack', '+ item Flint | qty: 1 | from: Deep Sack']));
        const flour = stacksNamed(host, 'Flour').reduce((sum, stack) => sum + stack.qty, 0);
        assert.deepEqual([flour, lots(host, 'Flint').length > 1], marked ? [3, false] : [6, true]);
        if (!marked) continue;
        assert.deepEqual([lots(host, 'Flour'), lots(host, 'Flint'), notUsed(host)], [[[1, 'loose'], [2, 'Tollhouse / Loft']], [[1, 'loose']], []]);
        await same(t, host, 'unpacked');
        await host.send('More.', reply('Hm.', ['- item Flour | qty: 1 | to: Deep Sack', '+ item Flour | qty: 5 | from: Deep Sack', '+ item Candle | qty: 2 | from: Deep Sack']));
        assert.equal(stacksNamed(host, 'Flour').reduce((sum, stack) => sum + stack.qty, 0), 3);
        assert.match(notUsed(host).join(' '), /only Flour in Deep Sack/);
        assert.equal(stacksNamed(host, 'Candle')[0].qty, 2, 'a thing the Bag never heard of is a gain');
    }
});

test('a cart put in or taken out of the bag stays yours, and a person is given things as before', async t => {
    const host = await fresh(t);
    await host.send('Pack.', reply('The yard.', START));
    await host.send('In.', reply('The road.', ['- item Ash handcart | qty: 1 | to: Deep Sack']));
    assert.equal(cart(host), 'with the party (inside Deep Sack)');
    await host.send('Out.', reply('The barn.', ['- item Ash handcart | qty: 1 | from: Deep Sack', '~ mount Ash handcart | where: stored in the Old Barn']));
    assert.equal(cart(host), 'stored in the Old Barn');
    await writePeople(host, [{ id: 'npc_mara', name: 'Mara' }]);
    await host.send('Give.', reply('Hers.', ['- item Rope | qty: 1 | to: Mara']));
    assert.deepEqual([lots(host, 'Rope'), notUsed(host)], [[[1, 'loose']], []]);
});

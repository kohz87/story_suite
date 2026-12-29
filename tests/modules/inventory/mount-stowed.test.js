// A cart put inside a bag you carry stays with the party, and its load can be moved (owner, 29 Dec; made-up names).
import test from 'node:test';
import assert from 'node:assert/strict';
import { reply, notUsed, stacksNamed, fresh } from './bag-flow.helpers.js';
import { same } from './cartload.helpers.js';
import { unmarked } from '../skills/skills-pass-helpers.js';

const PACKED = ['~ place Tollhouse | kind: house', '+ item Deep Sack | kind: bag', '+ item Flint | in: Deep Sack', '+ mount Ash handcart | kind: cart | where: with the party', '+ item Salt block | qty: 2 | on: Ash handcart', '+ item Tarred rope | on: Ash handcart'];
const cart = host => host.head().domains.scene.mounts['m:ash handcart'].where;
const lot = (host, name) => stacksNamed(host, name).map(stack => [stack.on ?? '', stack.in ? 'in' : '']);

test('a cart stored inside a bag is with the party and its load goes into the bag; an older reply reads a place', async t => {
    for (const marked of [true, false]) {
        const host = await fresh(t);
        await host.send('Pack.', reply('The yard.', PACKED));
        if (!marked) unmarked(host, 'mountStowed');
        await host.send('Stow it.', reply('The road.', ['~ mount Ash handcart | where: stored inside Deep Sack', '~ item Salt block | in: Deep Sack']));
        if (!marked) {
            assert.equal(cart(host), 'stored inside Deep Sack');
            assert.match(notUsed(host).join('\n'), /no loose Salt block/);
            continue;
        }
        assert.equal(cart(host), 'with the party (inside Deep Sack)');
        assert.deepEqual(notUsed(host), []);
        assert.deepEqual([lot(host, 'Salt block'), lot(host, 'Tarred rope')], [[['', 'in']], [['m:ash handcart', '']]]);
        await same(t, host, 'stowed');
        await host.send('Leave it.', reply('A shed.', ['~ mount Ash handcart | where: stored in the Old Shed']));
        assert.equal(cart(host), 'stored in the Old Shed', 'a place is a place');
    }
});

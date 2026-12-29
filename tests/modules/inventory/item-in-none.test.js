// "| in: none" on an item line: the thing leaves its bag, and "in: none | on: <mount>" loads it (made-up names).
import test from 'node:test';
import assert from 'node:assert/strict';
import { reply, notUsed, stacksNamed, fresh } from './bag-flow.helpers.js';
import { same } from './cartload.helpers.js';
import { unmarked } from '../skills/skills-pass-helpers.js';

const PACKED = ['+ mount Piebald ox | kind: ox | where: with the party', '+ item Deep Sack | kind: bag', '+ item Leather saddlebags | kind: bag | in: Deep Sack', '+ item Yew bow | in: Deep Sack', '+ item Iron arrows | qty: 9 | in: Deep Sack', '+ item Oatcakes | qty: 4 | in: Leather saddlebags'];
const OUT = ['~ item Oatcakes | qty: 3 | in: Saddlebags', '~ item Leather saddlebags | in: none | on: Piebald ox', '~ item Yew bow | in: none | equipped: weapon', '~ item Iron arrows | qty: 7 | in: none'];
const one = (host, name) => stacksNamed(host, name)[0];

test('in: none takes a thing out of its bag, onto a mount, into the hand or loose, and what is in it goes along; an older reply is read as before', async t => {
    for (const marked of [true, false]) {
        const host = await fresh(t);
        await host.send('Go.', reply('The yard.', ['~ place Tollhouse | kind: house', ...PACKED]));
        assert.ok(one(host, 'Leather saddlebags').in);
        if (!marked) unmarked(host, 'inNone');
        await host.send('On.', reply('Saddled.', OUT));
        const bags = one(host, 'Leather saddlebags');
        if (!marked) {
            assert.match(notUsed(host).join('\n'), /You carry no none to put it in/);
            assert.ok(bags.in);
            continue;
        }
        assert.deepEqual(notUsed(host), []);
        assert.deepEqual([bags.on, bags.in], ['m:piebald ox', undefined]);
        assert.deepEqual([one(host, 'Oatcakes').in, one(host, 'Oatcakes').qty], [bags.id, 3]);
        assert.deepEqual([one(host, 'Yew bow').in, one(host, 'Yew bow').equipped === null], [undefined, false]);
        assert.deepEqual([one(host, 'Iron arrows').in, one(host, 'Iron arrows').qty], [undefined, 7]);
        await same(t, host, 'taken out');
        const was = JSON.stringify(host.head().domains.inventory);
        assert.equal((await host.sdk.reread(host.ctx.chat.length - 1)).ok, true);
        assert.equal(JSON.stringify(host.head().domains.inventory), was, 'Re-read == live');
        await host.send('Again.', reply('Still.', ['~ item Iron arrows | in: none']));
        assert.deepEqual(notUsed(host), [], 'already loose is no Problem');
    }
});

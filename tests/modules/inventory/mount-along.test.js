// A horse left outside a town is with the party again once the place line names it among who came along (owner, 29 Dec; made-up names).
import test from 'node:test';
import assert from 'node:assert/strict';
import { reply, notUsed, stacksNamed, fresh } from './bag-flow.helpers.js';
import { same } from './cartload.helpers.js';
import { unmarked } from '../skills/skills-pass-helpers.js';

const START = ['~ place Mill Meadow | kind: wild', '+ mount Bramble | kind: horse | where: with the party', '+ item Leather saddlebags | kind: bag | on: Bramble', '+ item Oatcakes | qty: 4 | in: Leather saddlebags'];
const LEFT = ['~ place Weirton / Quay | kind: port', '~ mount Bramble | where: Mill Meadow'];
const where = host => host.head().domains.scene.mounts['m:bramble'].where;

test('named in with:, the horse and its load travel with the party; an older reply leaves it where it was', async t => {
    for (const marked of [true, false]) {
        const host = await fresh(t);
        await host.send('Go.', reply('The meadow.', START));
        await host.send('In.', reply('The town.', LEFT));
        assert.equal(where(host), 'Mill Meadow');
        if (!marked) unmarked(host, 'mountAlong');
        await host.send('On.', reply('The road.', ['~ place North Ridge | kind: wild | with: Rav, Bramble']));
        assert.equal(where(host), marked ? 'with the party' : 'Mill Meadow');
        if (!marked) continue;
        await same(t, host, 'along');
        const was = JSON.stringify(host.head().domains.scene);
        assert.equal((await host.sdk.reread(host.ctx.chat.length - 1)).ok, true);
        assert.equal(JSON.stringify(host.head().domains.scene), was, 'Re-read == live');
        await host.send('Eat.', reply('Supper.', ['- item Oatcakes | qty: 1']));
        assert.deepEqual([notUsed(host), stacksNamed(host, 'Oatcakes')[0].qty], [[], 3]);
    }
});

test('not named, or told where it is by the same reply, it stays there; one with the party keeps its words', async t => {
    const host = await fresh(t);
    await host.send('Go.', reply('The meadow.', START));
    await host.send('In.', reply('The town.', LEFT));
    await host.send('Walk.', reply('The wharf.', ['~ place Weirton / Wharf | kind: port | with: Rav']));
    assert.equal(where(host), 'Mill Meadow');
    for (const lines of [['~ mount Bramble | where: stabled at the Old Barn', '~ place North Ridge | kind: wild | with: Rav, Bramble'], ['~ place South Ridge | kind: wild | with: Bramble', '~ mount Bramble | where: stabled at the Old Barn']]) {
        await host.send('On.', reply('The ridge.', lines));
        assert.equal(where(host), 'stabled at the Old Barn');
    }
    await host.send('Ride.', reply('Off.', ['~ mount Bramble | where: ridden, at a trot', '~ place Long Moor | kind: wild | with: Bramble']));
    assert.equal(where(host), 'ridden, at a trot');
});

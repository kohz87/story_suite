// A named horse stays a mount (rule mark `mountNoNpc`; owner, 28 Dec: Asta got a dossier on every rerun), on the suite host with NPC State.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadSuite, suiteHost } from '../break/helpers/suite.js';
import { unmarked } from '../../modules/skills/skills-pass-helpers.js';

const loaded = await loadSuite();
const options = loaded.skip ? { skip: loaded.skip } : {};
const ASTA = ['+ npc Asta | remade stallion | gaunt dun charger', '~ npc Asta | gender: male | with you: yes', '~ npc Asta | trust: up | impact: extreme | why: Rav fed him', '+ milestone Asta — given the name Asta', '~ memory Asta | the day at the alder stand', '+ present Asta'];
const NAMING = '~ mount Dun stallion | name: Asta | pace: 55';

async function begin(t) {
    const host = await suiteHost(loaded, { linesMode: () => true });
    t.after(() => host.close());
    host.ctx.name1 = 'Rav';
    await host.send('Hello.', host.reply('A yard.', ['+ mount Dun stallion | kind: horse | pace: 45 | where: with the party', '+ npc Kester | tanner | stocky, grizzled']));
    return host;
}
const names = host => (host.q('people.list', {}) ?? []).map(item => item.name).sort();
const mounts = host => Object.values(host.head().domains.scene.mounts).map(row => row.name);
const bonds = host => Object.values(host.head().domains.people.bonds.npcs).map(row => row.name);

test('a horse named in this reply gets no dossier and the reader sees no Problem', options, async t => {
    {
        const host = await begin(t);
        await host.send('I name him.', host.reply('He is Asta now.', [NAMING, ...ASTA]));
        assert.deepEqual(mounts(host), ['Asta']);
        assert.deepEqual(names(host), ['Kester']);
        assert.ok(!bonds(host).includes('Asta'));
        assert.ok(!JSON.stringify(host.ctx.chatMetadata?.storySuiteProblems ?? []).includes('npc Asta'), 'no Problem');
        const before = JSON.stringify(host.head());
        host.store.rebuild();
        assert.equal(JSON.stringify(host.head()), before, 'rebuild == live');
        const domains = JSON.stringify(host.head().domains);
        assert.equal((await host.sdk.reread(host.ctx.chat.length - 1)).ok, true);
        assert.equal(JSON.stringify(host.head().domains), domains, 'Re-read == live');
        // The name it had before is no person either, and someone new still is one.
        await host.send('On.', host.reply('Later.', ['+ npc Dun stallion | horse | dun', '+ npc Wat | cooper | pale, young']));
        assert.deepEqual(names(host), ['Kester', 'Wat']);
    }
});

test('a horse whose where: is the reader\'s own name is with the party, so gear loads on it; an older reply reads a place', options, async t => {
    for (const marked of [true, false]) {
        const host = await begin(t);
        if (!marked) unmarked(host, 'mountYou');
        await host.send('Go.', host.reply('He leads the horse out.', ['~ mount Dun stallion | where: Rav', '+ item Leather saddlebags | kind: bag | weight: 1 | on: Dun stallion']));
        const row = Object.values(host.head().domains.scene.mounts)[0];
        assert.equal(row.where, marked ? 'with the party' : 'Rav');
        const bag = Object.values(host.head().domains.inventory.stacks).find(stack => stack.def.includes('saddlebags'));
        assert.equal(bag.on, marked ? 'm:dun stallion' : undefined);
        const before = JSON.stringify(host.head());
        host.store.rebuild();
        assert.equal(JSON.stringify(host.head()), before);
        const domains = JSON.stringify(host.head().domains);
        assert.equal((await host.sdk.reread(host.ctx.chat.length - 1)).ok, true);
        assert.equal(JSON.stringify(host.head().domains), domains, 'Re-read == live');
    }
});

test('someone listed already stays a person when they are ridden; an older reply makes the person as it did', options, async t => {
    const host = await begin(t);
    await host.send('Ride.', host.reply('Kester changes shape.', ['+ mount Kester | kind: horse | pace: 60 | where: with the party', '~ npc Kester | goal: carry Rav home']));
    assert.equal(host.head().domains.people.npcs.npc_kester.goal ?? host.head().domains.people.npcs.npc_kester.currentGoal, 'carry Rav home');
    const old = await begin(t);
    unmarked(old, 'mountNoNpc');
    await old.send('I name him.', old.reply('He is Asta now.', [NAMING, ...ASTA]));
    assert.deepEqual(names(old), ['Asta', 'Kester']);
});

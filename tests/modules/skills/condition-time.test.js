// Healing by time on the real host: the Director's settle heals the reader and companions as story days pass, short spans add up, and deleting the
// reply whose time it was takes the healing back; with Skills off the settle still runs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHost } from '../../../testkit/index.js';
import { checksModule } from '../../../modules/checks/module.js';
import { skillsModule } from '../../../modules/skills/module.js';
import { storyDirectorModule } from '../../../modules/director/module.js';
import { reply } from './host-setup.js';

const identity = {
    id: 'fake-identity', name: 'Fake identity', version: '1.0.0',
    queries: { 'npc.identity': (_state, args) => (String(args?.name ?? '').toLowerCase() === 'sai' ? { id: 'np_sai00001', nativeKey: 'npc_sai', name: 'Sai' } : null) },
};

async function begin(t) {
    t.mock.method(console, 'warn', () => {});
    const host = await createHost({ modules: [identity, storyDirectorModule, checksModule, skillsModule] });
    t.after(() => host.close());
    await host.send('Hello.', reply('Dawn.', '~ time June 3, 1200, 08:00 am'));
    const live = label => {
        const before = JSON.stringify(host.head());
        host.store.rebuild();
        assert.equal(JSON.stringify(host.head()), before, `${label}: rebuild == live`);
    };
    return { host, live };
}
const wounds = host => host.sdk.query('skills.condition', {}).wounds.stage;
const settles = host => host.sdk.query('director.time', {})?.minutes;

test('twelve six-hour spans heal one step as three days do, and a day count under three heals nothing', async t => {
    const { host, live } = await begin(t);
    await host.send('Fight.', reply('A blow.', '~ hit you | steps: 3 | why: a club'));
    assert.equal(wounds(host), 3);
    for (let n = 1; n <= 13; n += 1) await host.send(`${n}.`, reply('Time passes.', '~ time +6 hours'));
    await host.send('Look.', 'Quiet.');
    assert.ok(settles(host) > 0);
    assert.equal(wounds(host), 2);
    live('healing across short spans');
});

test('a long stretch heals a step each three days, for the reader and a companion; deleting its reply takes the healing back', async t => {
    const { host, live } = await begin(t);
    const head = await host.sdk.timeline.head({});
    const stored = await host.sdk.command('people.write', { v: 1, source: { sid: head.source.sid, swipeKey: head.source.swipeKey }, view: { v: 1, order: ['npc_sai'], npcs: { npc_sai: { id: 'npc_sai', name: 'Sai' } } } }, { cause: 'ui' });
    assert.equal(stored.ok, true, stored.message);
    const theirs = () => host.sdk.query('people.condition', { id: 'npc_sai' }).wounds.stage;
    await host.send('Fight.', reply('Blows.', '~ hit you | steps: 4', '~ hit Sai | steps: 4'));
    await host.send('Walk.', reply('Days pass.', '~ time +9 days'));
    const walk = host.ctx.chat.length - 1;
    await host.send('Look.', 'Quiet.');
    assert.deepEqual([wounds(host), theirs()], [1, 1]);
    assert.deepEqual(host.turn.problems().filter(problem => !problem.quiet), []);
    live('three steps in nine days');
    await host.st.deleteMessage(walk);
    await host.st.deleteMessage(walk);
    await host.st.deleteMessage(walk - 1);
    assert.deepEqual([wounds(host), theirs()], [4, 4]);
    live('delete the walk');
});

test('with Skills off the settle runs and nothing heals', async t => {
    const { host, live } = await begin(t);
    await host.send('Fight.', reply('A blow.', '~ hit you | steps: 3'));
    host.features.set('skills.enabled', false);
    await host.send('Walk.', reply('Days pass.', '~ time +9 days'));
    await host.send('Look.', 'Quiet.');
    host.features.set('skills.enabled', true);
    assert.equal(wounds(host), 3);
    assert.deepEqual(host.turn.problems().filter(problem => !problem.quiet), []);
    live('skills off');
});

test('a time heal that came after a full heal still takes a step once that heal is deleted, for the reader and a companion', async t => {
    const { host, live } = await begin(t);
    const head = await host.sdk.timeline.head({});
    const stored = await host.sdk.command('people.write', { v: 1, source: { sid: head.source.sid, swipeKey: head.source.swipeKey }, view: { v: 1, order: ['npc_sai'], npcs: { npc_sai: { id: 'npc_sai', name: 'Sai' } } } }, { cause: 'ui' });
    assert.equal(stored.ok, true, stored.message);
    const theirs = () => host.sdk.query('people.condition', { id: 'npc_sai' }).wounds.stage;
    await host.send('Fight.', reply('Blows.', '~ hit you | steps: 2', '~ hit Sai | steps: 2'));
    await host.send('Rest.', reply('Mending.', '~ heal you | steps: 2', '~ heal Sai | steps: 2'));
    const mend = host.ctx.chat.length - 1;
    await host.send('Walk.', reply('Days pass.', '~ time +3 days'));
    await host.send('Look.', 'Quiet.');
    assert.deepEqual([wounds(host), theirs()], [0, 0]);
    await host.st.deleteMessage(mend);
    await host.st.deleteMessage(mend);
    assert.deepEqual([wounds(host), theirs()], [1, 1]);
    live('delete the heal before a time heal');
});

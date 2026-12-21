// The rule mark rankTasks on the real host: a contested try always rolls, whoever is named. A narrator's `vs:` with NPC State off, and the
// pre-roll helper's `vs:` (kept as `opposed`, nobody looked up: an unnamed guard with NPC State on or off), roll for an Adept's apprentice task;
// a helper's `vs: none` is no one, so it passes without a roll; live, rebuild and Re-read agree.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHost } from '../../../testkit/index.js';
import { createModule } from '../../../modules/director/module.js';
import { checksModule } from '../../../modules/checks/module.js';
import { skillsModule } from '../../../modules/skills/module.js';
import { checks, reply } from './host-setup.js';

// NPC State's identity query as its adapter answers it: nobody here is known.
const identity = { id: 'fake-identity', name: 'Fake identity', version: '1.0.0', queries: { 'npc.identity': () => null } };

// A host (NPC State's stand-in when `npc`) whose pre-roll answers with `answer`, the reader holding Archery at Adept.
async function hostWith(t, { answer = 'none', npc = false } = {}) {
    let sdk;
    const director = createModule({ host: { settings: id => sdk?.settings(id) ?? {}, substitute: text => text } });
    const modules = [...(npc ? [identity] : []), director, checksModule, skillsModule];
    const host = await createHost({ modules, callModel: async () => answer, settings: { modules: { 'story-block': { assistClassifier: true } } } });
    sdk = host.sdk;
    t.after(() => host.close());
    await host.send('Hello.', 'The yard is dark.');
    assert.equal((await sdk.command('skills.apply', { write: 'wr_create01', skills: [{ name: 'Archery', rank: 'Adept' }] }, { cause: 'ui' })).ok, true);
    return host;
}

const quiet = host => assert.deepEqual(host.turn.problems().filter(problem => !problem.quiet).map(problem => problem.message), []);
async function same(host, label) {
    const before = JSON.stringify(host.head());
    host.store.rebuild();
    assert.equal(JSON.stringify(host.head()), before, `${label}: rebuild == live`);
    const domains = JSON.stringify(host.head().domains);
    assert.equal((await host.turn.reread(host.ctx.chat.length - 1)).ok, true);
    assert.equal(JSON.stringify(host.head().domains), domains, `${label}: Re-read == live`);
}
const rolledRow = row => assert.ok(row.unrolled === undefined && row.die >= 1 && row.die <= 20, JSON.stringify(row));

test('a narrator\'s vs: with NPC State off rolls an Adept\'s apprentice task', async t => {
    const host = await hostWith(t);
    await host.send('I shoot.', reply('Draw.', '? check Archery — outshoot her | vs: Mira | dc: apprentice'));
    quiet(host);
    rolledRow(checks(host).at(-1));
    await same(host, 'vs off');
});

for (const npc of [false, true]) {
    test(`the helper's vs: rolls an Adept's apprentice task, an unnamed guard included (NPC State ${npc ? 'on' : 'off'})`, async t => {
        const host = await hostWith(t, { npc, answer: '? check Archery — past the gate | dc: apprentice | vs: the gate guard' });
        await host.send('I slip past.', 'The guard turns.');
        quiet(host);
        rolledRow(checks(host).at(-1));
        await same(host, `helper vs, npc ${npc}`);
    });
}

test('the helper\'s vs: none is no one: the apprentice task passes without a roll', async t => {
    const host = await hostWith(t, { answer: '? check Archery — the near mark | dc: apprentice | vs: none' });
    await host.send('I shoot.', 'The arrow flies.');
    assert.equal(checks(host).at(-1).unrolled, 'Adept');
});

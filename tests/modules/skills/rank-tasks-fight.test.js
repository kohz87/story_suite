// The rule mark rankTasks on the real host, with the world pulse on: a check reads a fight as the pulse does, from the replies before its own
// (the reply's pulse result is stored before its check is captured). A fight that starts on reply 4 and stands unchanged on reply 6 (a round
// of misses) is still a fight on reply 8, so an Adept's apprentice task there rolls; a slot that stood the same on the two replies before is a
// leftover, and the task passes without a roll. Live, rebuild, Re-read and Continue (after a middle delete too) and swipe agree; a pre-roll, made before its
// reply's pulse, reads every result there is.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHost } from '../../../testkit/index.js';
import { createModule } from '../../../modules/director/module.js';
import { checksModule } from '../../../modules/checks/module.js';
import { skillsModule } from '../../../modules/skills/module.js';
import { checks, reply } from './host-setup.js';
import { int, pack, pin, success } from '../data-modules/helpers.js';
import { slotValue } from '../../../core/slot.js';

// A Foes block (a data module with the role `foes`, as cast/cast/entries-parts/foes.js reads it): `+ dm foes — <why> | kind: meet` sets one live group.
const FOES = { slug: 'foes', name: 'Foes', schema: 1, stateVersion: 1, scope: 'chat', role: 'foes',
    state: { foe1: { type: 'text', max: 40, default: '' }, count1: int(0, 0, 9), hurt1: int(0, 0, 9) },
    kinds: { meet: { op: '+', labels: {}, effects: [{ op: 'set', path: ['foe1'], value: 'Ridge cutpurses' }, { op: 'set', path: ['count1'], value: 2 }, { op: 'set', path: ['hurt1'], value: 3 }] } } };
const MEET = '+ dm foes — they close in | kind: meet';

// `answer`: what the pre-roll helper answers (then it is on).
async function hostWith(t, answer = null) {
    let sdk;
    const director = createModule({ host: { settings: id => sdk?.settings(id) ?? {}, substitute: text => text } });
    const helper = answer ? { callModel: async () => answer, settings: { modules: { 'story-block': { assistClassifier: true } } } } : {};
    const host = await createHost({ modules: [director, checksModule, skillsModule], ...helper });
    sdk = host.sdk;
    t.after(() => host.close());
    success(await host.packs.packs.install(pack([FOES])));
    await host.send('Hello.', 'The yard is dark.');
    await pin(host);
    assert.equal((await sdk.command('skills.apply', { write: 'wr_create01', skills: [{ name: 'Archery', rank: 'Adept' }] }, { cause: 'ui' })).ok, true);
    return host;
}

const SEEN = '1:Ridge cutpurses:2:3';
const CHECK = '? check Archery — the near mark | dc: apprentice';
const pulseAts = host => (slotValue(host.head().domains.director.pulse)?.results ?? []).map(entry => [entry.at, entry.foes ?? '']);

const rolled = (row, label) => assert.ok(row.unrolled === undefined && row.die >= 1 && row.die <= 20, `${label}: ${JSON.stringify(row)}`);

async function same(host, label) {
    const before = JSON.stringify(host.head());
    host.store.rebuild();
    assert.equal(JSON.stringify(host.head()), before, `${label}: rebuild == live`);
    const domains = JSON.stringify(host.head().domains);
    assert.equal((await host.turn.reread(host.ctx.chat.length - 1)).ok, true);
    assert.equal(JSON.stringify(host.head().domains), domains, `${label}: Re-read == live`);
}

test('a fight that started on reply 4 and saw a round of misses on reply 6 is still a fight on reply 8: the apprentice task rolls', async t => {
    const host = await hostWith(t);
    await host.send('Cutpurses!', reply('They close in.', MEET));
    await host.send('I swing.', 'Nobody lands a blow.');
    await host.send('I shoot.', reply('Draw.', CHECK));
    assert.equal(host.ctx.chat.length - 1, 8, 'the check stands on reply 8');
    assert.deepEqual(pulseAts(host).slice(-3), [[4, ''], [6, SEEN], [8, SEEN]], 'the pulse (before each reply\'s lines) saw the fight on replies 6 and 8');
    rolled(checks(host).at(-1), 'live');
    await same(host, 'mid-fight');
    await host.swipe(reply('Draw again.', CHECK));
    rolled(checks(host).at(-1), 'swipe');
    await same(host, 'swipe');
});

test('after a middle delete a Re-read of reply 8 reads the fight as it was written (its pulse keeps the reply\'s old place)', async t => {
    const host = await hostWith(t);
    await host.send('Cutpurses!', reply('They close in.', MEET));
    await host.send('I swing.', 'Nobody lands a blow.');
    await host.send('I shoot.', reply('Draw.', CHECK));
    const checksBefore = JSON.stringify(host.head().domains.checks);
    await host.st.deleteMessage(1);
    assert.equal((await host.turn.reread(host.ctx.chat.length - 1)).ok, true);
    assert.equal(JSON.stringify(host.head().domains.checks), checksBefore, 'the same rolled row');
});

test('a Continue after a middle delete reads the fight from the reply\'s stored pulse place, as its Re-read does: live == Re-read', async t => {
    const host = await hostWith(t);
    await host.send('Cutpurses!', reply('They close in.', MEET));
    await host.send('I swing.', 'Nobody lands a blow.');
    await host.send('I shoot.', 'Draw.');
    await host.st.deleteMessage(1);
    assert.equal(host.ctx.chat.length - 1, 7, 'the reply now stands at 7');
    assert.deepEqual(pulseAts(host).at(-1), [8, SEEN], 'its pulse keeps the old place');
    await host.cont(reply('', CHECK));
    rolled(checks(host).at(-1), 'Continue');
    const domains = JSON.stringify(host.head().domains);
    assert.equal((await host.turn.reread(host.ctx.chat.length - 1)).ok, true);
    assert.equal(JSON.stringify(host.head().domains), domains, 'Re-read == live');
});

for (const [label, quietReplies, expected] of [['mid-fight', 1, 'rolls'], ['leftover', 2, 'passes']]) {
    test(`a pre-roll (made before its reply's pulse) reads every result before it: ${label}, the apprentice task ${expected}`, async t => {
        const host = await hostWith(t, CHECK);
        await host.send('Cutpurses!', reply('They close in.', MEET));
        for (let n = 0; n < quietReplies; n += 1) await host.send('I swing.', 'Nobody lands a blow.');
        await host.send('I shoot.', 'Draw.');
        const row = checks(host).at(-1);
        assert.equal(row.chain, 1, 'a pre-roll');
        if (expected === 'rolls') rolled(row, label); else assert.equal(row.unrolled, 'Adept');
        await same(host, `pre-roll ${label}`);
    });
}

test('a Foes slot unchanged on the two replies before is a leftover: the apprentice task passes without a roll', async t => {
    const host = await hostWith(t);
    await host.send('Cutpurses!', reply('They close in.', MEET));
    await host.send('I swing.', 'Nobody lands a blow.');
    await host.send('I wait.', 'They are gone; the slot stays.');
    await host.send('I shoot.', reply('Draw.', CHECK));
    assert.equal(checks(host).at(-1).unrolled, 'Adept');
    await same(host, 'leftover');
});

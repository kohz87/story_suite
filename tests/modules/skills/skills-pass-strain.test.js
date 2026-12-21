// Under the rule mark skillsPass a roll with no matching skill still strains the roller from the hard word's number, the reader or a companion, and
// a wound a try at Spent costs is told with the result. A reply without the mark strains nothing for an untrained roll and tells no wound line.
import test from 'node:test';
import assert from 'node:assert/strict';
import { added, begin, checks, reply } from './host-setup.js';
import { unmarked } from './skills-pass-helpers.js';

const mine = host => host.sdk.query('skills.condition', {});
const theirs = host => host.sdk.query('people.condition', { id: 'npc_sai' });
const rolled = host => host.store.receipts().map(item => item.receipt).filter(item => item.type === 'capture.check');
const quiet = host => assert.deepEqual(host.turn.problems().filter(problem => !problem.quiet).map(problem => problem.message), []);
const reread = async (host, label) => {
    const before = JSON.stringify(host.head().domains);
    assert.equal((await host.turn.reread(host.ctx.chat.length - 1)).ok, true);
    assert.equal(JSON.stringify(host.head().domains), before, `${label}: Re-read == live`);
};

test('an untrained roll at hard or above strains the reader and a companion, below it nobody; Re-read and rebuild agree', async t => {
    const { host, live } = await begin(t);
    await host.send('1.', reply('Up.', '? check Athletics — an ordinary climb | dc: normal', '? check Singing — a tune | who: Sai | dc: fair'));
    assert.deepEqual([mine(host).strain.stage, theirs(host).strain.stage], [0, 0]);
    await host.send('2.', reply('Leap.', '? check Athletics — the gap | dc: grandmaster', '? check Swimming — the weir | who: Sai | dc: master'));
    assert.deepEqual([mine(host).strain.stage, theirs(host).strain.stage], [2, 1]);
    quiet(host);
    await reread(host, 'untrained');
    live('untrained');
});

test('turning Skills off after an untrained strain keeps it on Re-read', async t => {
    const { host } = await begin(t);
    await host.send('1.', reply('Leap.', '? check Athletics — the gap | dc: grandmaster'));
    const before = JSON.stringify(host.head().domains.skills);
    host.features.set('skills.enabled', false);
    assert.equal((await host.turn.reread(host.ctx.chat.length - 1)).ok, true);
    assert.equal(JSON.stringify(host.head().domains.skills), before);
    assert.deepEqual(host.turn.problems().filter(problem => problem.code === 'FEATURE_OFF'), []);
});

test('a reply without the mark strains nothing for a roll with no matching skill', async t => {
    const { host, live } = await begin(t);
    const restore = unmarked(host, 'skillsPass');
    await host.send('1.', reply('Leap.', '? check Athletics — the gap | dc: grandmaster', '? check Swimming — the weir | who: Sai | dc: grandmaster'));
    restore();
    assert.deepEqual([mine(host).strain.stage, theirs(host).strain.stage], [0, 0]);
    await reread(host, 'unmarked');
    live('unmarked');
});

// Both to Spent (a grandmaster try twice, two steps each), then hard tries until one of each has failed.
async function failAtSpent(host, who, name) {
    const call = (text, dc) => reply(text, `? check ${name} — ${text}${who ? ` | ${who}` : ''} | dc: ${dc}`);
    for (const n of [1, 2]) await host.send(`${n}.`, call(`ready ${n}`, 'grandmaster'));
    for (let n = 0; n < 40; n += 1) {
        await host.send(`try ${n}.`, call(`mark ${n}`, 40));
        if (checks(host).at(-1).band === 'failure') return rolled(host).at(-1);
    }
    return assert.fail('no failure');
}

for (const [label, who, name, told, wounds] of [
    ['the reader, trained', '', 'Archery', 'You were Spent', mine],
    ['the reader, untrained', '', 'Athletics', 'You were Spent', mine],
    ['a companion, trained', 'who: Sai', 'Lightning', 'Sai was Spent', theirs],
    ['a companion, untrained', 'who: Sai', 'Swimming', 'Sai was Spent', theirs],
]) {
    test(`a failure at Spent tells its wound: ${label}`, async t => {
        const { host, live } = await begin(t);
        const receipt = await failAtSpent(host, who, name);
        assert.ok(receipt.summary.endsWith(`, a failure. ${told}: the failure cost a wound (already counted).`), receipt.summary);
        assert.equal(receipt.narrate, true);
        assert.ok(wounds(host).wounds.stage > 0);
        assert.deepEqual(added(checks(host).at(-1)).filter(([reason]) => reason === 'Spent'), [['Spent', -2]]);
        const { request } = await host.send('Go on.', 'You go on.');
        assert.ok(JSON.stringify(request.chat).includes(`${told}: the failure cost a wound (already counted).`), 'the narrator is told');
        live(label);
    });
}

test('a reply without the mark tells no wound line', async t => {
    const { host } = await begin(t);
    const restore = unmarked(host, 'skillsPass');
    for (let n = 0; n < 12; n += 1) await host.send(`${n}.`, reply('Draw.', `? check Archery — mark ${n} | dc: 40`));
    restore();
    assert.ok(mine(host).wounds.stage > 0, 'a wound was taken');
    assert.ok(rolled(host).every(receipt => !receipt.summary.includes('Spent')));
});

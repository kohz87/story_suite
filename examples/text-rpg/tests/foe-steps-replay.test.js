// Each reply keeps its own foe bands (rule marks `foeSteps`, `foeBandsFine`, neither) through rebuild, Re-read, swipe and a middle delete, for `+ foes` and `+ downtime`.
import test from 'node:test';
import assert from 'node:assert/strict';
import { BUY, astraOf, reply, slice } from './helpers/host.js';
import { HUNT, WEEK, rebuilt, started } from './helpers/downtime-play.js';

// A reply as an earlier version stored it: captured now, the newer marks taken off its record, then read again.
async function sendAs(host, without, text, lines) {
    await host.send(text, reply(text, lines));
    const at = host.ctx.chat.length - 1;
    const record = host.ctx.chat[at].extra.storySuite;
    record.rules = record.rules.filter(rule => !without.includes(rule));
    assert.equal((await host.turn.reread(at)).ok, true);
    return at;
}
const rereadAll = async (host, ...indexes) => {
    const live = JSON.stringify(slice(host));
    for (const at of indexes) {
        assert.equal((await host.turn.reread(at)).ok, true);
        assert.equal(JSON.stringify(slice(host)), live, `Re-read of ${at} == live`);
    }
};
const dropReply = async (host, at) => { await host.st.deleteMessage(at); await host.st.deleteMessage(at - 1); };
const threats = host => Object.fromEntries(Object.values(slice(host).foes.groups).map(group => [group.name, group.threat]));
const wolves = name => [`+ foes ${name} | count: 2 | kind: common`];
const OLD_FINE = ['foeSteps'];
const OLDEST = ['foeSteps', 'foeBandsFine'];
const marks = (host, at) => ['foeBandsFine', 'foeSteps'].filter(rule => host.ctx.chat[at].extra.storySuite.rules.includes(rule));

// [level, the creation stats that level asks for, the threat of common foes under: fine, steps, neither]
for (const [level, stats, [fine, steps, wide]] of [[5, { ...BUY, str: 11 }, [1, 2, 2]], [14, { ...BUY, str: 16, vit: 10 }, [1, 2, 1]]]) {
    test(`level ${level}: three groups declared by three generations of replies keep their own threats`, async t => {
        const host = await started(t, { level, stats });
        const a = await sendAs(host, OLD_FINE, 'One.', wolves('Alpha'));
        const b = await sendAs(host, [], 'Two.', wolves('Bravo'));
        const c = await sendAs(host, OLDEST, 'Three.', wolves('Charlie'));
        const all = { Alpha: fine, Bravo: steps, Charlie: wide };
        assert.deepEqual(threats(host), all);
        rebuilt(host);
        await rereadAll(host, a, b, c);
        assert.deepEqual([a, b, c].map(at => marks(host, at)), [['foeBandsFine'], ['foeBandsFine', 'foeSteps'], []], 'a Re-read adds no mark');

        await host.swipe(reply('Three again.', wolves('Charlie')));
        assert.deepEqual(threats(host), { ...all, Charlie: steps }, 'a new swipe is a new reply');
        await host.st.swipeTo(c, 0);
        assert.deepEqual(threats(host), all);
        rebuilt(host);

        await dropReply(host, b);
        assert.deepEqual(threats(host), { Alpha: fine, Charlie: wide });
        assert.deepEqual(host.store.problems(), []);
        rebuilt(host);
        await rereadAll(host, a, c - 2);
    });
}

test('downtime at level 14: a reply with `downtimeXp` only keeps the finer bands, one with `foeSteps` the steps', async t => {
    const host = await started(t, { level: 14, stats: { ...BUY, str: 16, vit: 10 } });
    const xp = () => astraOf(host).xp;
    const old = await sendAs(host, OLD_FINE, 'A week out.', [HUNT, WEEK]);
    assert.equal(xp(), 1318, 'common prey is beneath: 7 × 2.5 = 17.5, rounded once');
    const fresh = await sendAs(host, [], 'Another week.', [HUNT, WEEK]);
    assert.equal(xp(), 1353, 'common prey is even: 7 × 5');
    rebuilt(host);
    await rereadAll(host, old, fresh);

    await host.swipe(reply('A shorter wait.', [HUNT, '! time +2 days']));
    assert.equal(xp(), 1328);
    await host.st.swipeTo(fresh, 0);
    assert.equal(xp(), 1353);
    rebuilt(host);

    await dropReply(host, old);
    assert.equal(xp(), 1335, 'the later reply keeps its own bands');
    assert.deepEqual(host.store.problems(), []);
    rebuilt(host);
    await rereadAll(host, fresh - 2);
});

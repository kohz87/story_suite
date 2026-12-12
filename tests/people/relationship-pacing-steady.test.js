// The anti-lever gate on help and shared danger (static rule mark `helpSteady`, owner 12 Dec): a repeat never backfires and still gives at least 1 trust or
// affection where the line raised it; the other approaches, and a reply written before the mark, are gated as they were; replay equals live.
import test from 'node:test';
import assert from 'node:assert/strict';
import { gateApproach } from '../../modules/people/meters/npc-meters-gate.js';
import { dossiers, suite } from './helpers/pacing-suite.js';
import { gateOf, gateOn, record, shape, tailOf } from './relationship-pacing.helpers.js';

const care = (via = 'help', by = 1, impact = '') => `~ npc Oren | trust: +${by} | affection: +${by} | via: ${via}${impact ? ` | impact: ${impact}` : ''}`;
const feel = s => { const { trust, affection, tension } = s.npc('Oren').meters; return [trust, affection, tension]; };
const started = async (settings = {}) => { const s = await suite({ allowance: null, features: gateOn, settings }); await s.setDay(1); return s; };
const noGateCue = s => assert.ok(tailOf(s).optional.every(line => !/lands less|backfires/.test(line)), JSON.stringify(tailOf(s).optional));

// An older reply: every rule mark it would get except `helpSteady`.
function older(host) {
    const { setRuleMarks } = host.store;
    host.store.setRuleMarks = (index, names) => {
        if (names.includes('helpSteady')) names.splice(names.indexOf('helpSteady'), 1);
        return setRuleMarks(index, names);
    };
    return () => { host.store.setRuleMarks = setRuleMarks; };
}

for (const via of ['help', 'shared-danger']) {
    test(`${via}: four times in a day, each still gives 1 trust and 1 affection, never tension, and no cue says it lands less`, async () => {
        const s = await started();
        for (let n = 1; n <= 4; n += 1) {
            await s.say([care(via)]);
            assert.deepEqual(feel(s), [n, n, 0], `time ${n}`);
            assert.equal(gateOf(s), `via ${via}`, 'nothing was made smaller, so nothing is said');
            noGateCue(s);
        }
        assert.equal(JSON.parse(record(s).via).length, 4, 'every time is kept in the window');
    });
}

test('a larger repeat is still halved, and says so; strong never backfires help either', async () => {
    const s = await started();
    await s.say([care('help', 2, 'meaningful')]);
    await s.say([care('help', 2, 'meaningful')]);
    assert.deepEqual(feel(s), [3, 3, 0], '2, then half of 2');
    assert.equal(gateOf(s), 'via help · 2nd in 1 day · less');
    await s.say([care('help', 2, 'meaningful')]);
    assert.deepEqual(feel(s), [4, 4, 0]);
    assert.equal(gateOf(s), 'via help · 3rd in 1 day · less');
    const strong = await started({ gateStrength: 'strong' });
    for (let n = 1; n <= 3; n += 1) { await strong.say([care()]); assert.deepEqual(feel(strong), [n, n, 0]); }
});

test('praise, a gift, flirting and a threat backfire on the third time as before', async () => {
    for (const via of ['praise', 'gift', 'flirt', 'threat']) {
        const s = await started();
        for (let n = 1; n <= 3; n += 1) await s.say([care(via)]);
        assert.deepEqual(feel(s), [0, 1, 1], `${via}: 1 and 1, nothing, then trust −1 and tension +1`);
        assert.equal(gateOf(s), `via ${via} · 3rd in 1 day · backfired`);
    }
});

test('on a checkpoint a repeat large enough to open it is not cut, so it gives what the first time would; praise there is cut as before', async () => {
    for (const [at, by, impact, after] of [[50, 3, 'major', 51], [75, 6, 'extreme', 77], [90, 6, 'extreme', 91]]) {
        for (const via of ['help', 'shared-danger']) {
            const records = dossiers();
            records.npc_oren.relationship.trust = at;
            const s = await suite({ allowance: null, features: gateOn, records });
            await s.setDay(1);
            await s.say([`~ npc Oren | affection: +1 | via: ${via}`]);
            await s.say([`~ npc Oren | trust: +${by} | via: ${via} | impact: ${impact}`]);
            assert.equal(s.npc('Oren').meters.trust, after, `${via} from ${at}`);
            assert.equal(gateOf(s), `via ${via}`);
        }
    }
    const at = (via, value) => gateApproach({ source: 'story', via, day: 1, reply: 'sw_c', name: 'Oren', trust: value, delta: { trust: 3 }, ring: [{ d: 1, r: 'sw_a', v: via }], settings: {}, steady: true, whole: ['trust'] }).delta.trust;
    assert.deepEqual([at('help', 50), at('praise', 50)], [3, 1]);
});

test('only what the line raised is kept: a fall stays as written, a meter it left out stays still, tension gets no floor', () => {
    const ring = [{ d: 1, r: 'sw_a', v: 'help' }, { d: 1, r: 'sw_b', v: 'help' }];
    const gate = delta => gateApproach({ source: 'story', via: 'help', day: 1, reply: 'sw_c', name: 'Oren', trust: 0, delta, ring, settings: {}, steady: true });
    assert.deepEqual([gate({ trust: -2 }).delta, gate({ trust: -2 }).mode], [{ trust: -2 }, 'none']);
    assert.deepEqual([gate({ affection: 1 }).delta, gate({ affection: 1 }).mode], [{ affection: 1 }, 'none']);
    assert.deepEqual([gate({ trust: 1, tension: 1 }).delta, gate({ trust: 1, tension: 1 }).mode], [{ trust: 1, tension: 0 }, 'less']);
});

test('an older reply backfires as it did, also on rebuild, Re-read and reload; the next reply is steady', async () => {
    const s = await started();
    const restore = older(s.host);
    for (let n = 1; n <= 3; n += 1) await s.say([care()]);
    assert.deepEqual(feel(s), [0, 1, 1]);
    const old = shape(s);
    restore();
    s.host.store.rebuild();
    assert.equal(shape(s), old, 'rebuild');
    assert.equal((await s.host.sdk.reread(s.host.store.headIndex())).ok, true);
    assert.deepEqual(feel(s), [0, 1, 1], 'a Re-read keeps the older rule');
    await s.host.st.loadChat(s.host.ctx.chat);
    await s.adapter.ticked();
    assert.deepEqual(feel(s), [0, 1, 1], 'reload');
    await s.say([care()]);
    assert.deepEqual(feel(s), [1, 2, 1], 'the fourth time, under the new rule');
});

test('replay equals live: a swipe, a Re-read, a rebuild, a middle delete and a cold reload', async () => {
    const s = await started();
    await s.say([care()]);
    const middle = await s.say([care('help', 2, 'meaningful')]);
    await s.say([care()]);
    await s.swipe([care('shared-danger')]);
    await s.swipe([care()]);
    assert.deepEqual(feel(s), [3, 3, 0]);
    assert.equal((await s.host.sdk.reread(s.host.store.headIndex())).ok, true);
    assert.deepEqual(feel(s), [3, 3, 0], 'a Re-read gives what the reply gave');
    const check = async label => {
        const live = shape(s);
        s.host.store.rebuild();
        assert.equal(shape(s), live, `${label}: rebuild`);
        await s.host.st.loadChat(s.host.ctx.chat);
        await s.adapter.ticked();
        assert.equal(shape(s), live, `${label}: cold reload`);
    };
    await check('three replies');
    await s.host.st.deleteMessage(middle);
    await s.host.st.deleteMessage(middle - 1);
    await check('after the delete');
    assert.deepEqual(s.host.store.problems(), []);
});

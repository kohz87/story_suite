// The anti-lever gate without its backfire (static rule mark `noBackfire`, owner 12 Dec): a repeated approach wears down to nothing and never turns into lost
// trust or added tension; what the story itself says they lose or mind is always kept; a reply written before the mark is gated as it was.
import test from 'node:test';
import assert from 'node:assert/strict';
import { gateApproach } from '../../modules/people/meters/npc-meters-gate.js';
import { dossiers, suite } from './helpers/pacing-suite.js';
import { gateOf, gateOn, olderReplies, shape, tailOf } from './relationship-pacing.helpers.js';

const WEARING = ['praise', 'gift', 'flirt', 'threat'];
const line = (via, parts, impact = 'ordinary') => `~ npc Oren | ${parts} | via: ${via} | impact: ${impact}`;
const feel = s => { const { trust, affection, tension } = s.npc('Oren').meters; return [trust, affection, tension]; };
const started = async (extra = {}) => { const s = await suite({ allowance: null, features: gateOn, ...extra }); await s.setDay(1); return s; };

test('each approach five times in a day: full, half, then nothing; never a loss, never tension', async () => {
    for (const via of WEARING) {
        const s = await started();
        const seen = [];
        for (let n = 1; n <= 5; n += 1) { await s.say([line(via, 'trust: +3 | affection: +3', 'major')]); seen.push(feel(s)); }
        assert.deepEqual(seen, [[3, 3, 0], [4, 4, 0], [4, 4, 0], [4, 4, 0], [4, 4, 0]], via);
        assert.equal(gateOf(s), `via ${via} · 5th in 1 day · less`);
        assert.ok(tailOf(s).optional.every(text => !/backfire/.test(text)));
    }
});

test('light gives nothing from the fourth time, strong from the second', async () => {
    for (const [gateStrength, after] of [['light', [3, 5, 7, 7, 7]], ['strong', [3, 3, 3]]]) {
        const s = await started({ settings: { gateStrength } });
        for (const want of after) { await s.say([line('praise', 'affection: +3', 'major')]); assert.deepEqual(feel(s), [0, want, 0], gateStrength); }
    }
});

test('when the story itself says they mind, it counts in full, also on a repeat: trust down, tension up', async () => {
    for (const via of WEARING) {
        const s = await started();
        for (let n = 1; n <= 2; n += 1) await s.say([line(via, 'affection: +1')]);
        const before = feel(s);
        await s.say([line(via, 'trust: -1 | tension: +1')]);
        assert.deepEqual(feel(s), [before[0] - 1, before[1], before[2] + 1], via);
        assert.equal(gateOf(s), `via ${via}`, 'nothing was made smaller, so nothing is said');
    }
    const help = await started();
    for (let n = 1; n <= 3; n += 1) await help.say([line('help', 'tension: +1')]);
    assert.deepEqual(feel(help), [0, 0, 3]);
});

test('praise or a gift to someone who distrusts you still reads as pressure, as before', async () => {
    const records = dossiers();
    records.npc_oren.relationship.trust = -50;
    const s = await started({ records });
    await s.say([line('praise', 'affection: +1')]);
    assert.deepEqual(feel(s), [-50, 0, 1]);
    assert.equal(gateOf(s), 'via praise · suspicion');
});

test('praise or a gift worn out on someone who distrusts you gives nothing: no trust gained, no tension added', async () => {
    for (const via of ['praise', 'gift']) {
        const records = dossiers();
        records.npc_oren.relationship.trust = -50;
        const s = await started({ records });
        for (let n = 1; n <= 2; n += 1) await s.say([line(via, 'trust: +3 | affection: +3', 'major')]);
        const before = feel(s);
        for (let n = 3; n <= 6; n += 1) { await s.say([line(via, 'trust: +3 | affection: +3', 'major')]); assert.deepEqual(feel(s), before, `${via}, time ${n}`); }
        assert.equal(gateOf(s), `via ${via} · 6th in 1 day · less`);
    }
});

test('an older reply backfires at the place the strength sets, and the next prompt says so', async () => {
    for (const [gateStrength, at] of [['light', 4], ['normal', 3], ['strong', 2]]) {
        const s = await started({ settings: { gateStrength } });
        olderReplies(s.host, 'noBackfire');
        for (let n = 1; n <= at; n += 1) {
            assert.equal(s.npc('Oren')?.meters.tension ?? 0, 0, `${gateStrength}, before time ${n}`);
            await s.say([line('praise', 'affection: +1')]);
        }
        assert.deepEqual([feel(s)[0], feel(s)[2]], [-1, 1], gateStrength);
        assert.ok(tailOf(s).optional.includes('Oren has noticed the repeated praise; it backfires.'), JSON.stringify(tailOf(s)));
    }
});

test('no delta, kind, strength or count makes a repeat lower trust or affection, or raise tension, beyond what the line says; from someone who distrusts you, once it is worn out', () => {
    for (const kind of [...WEARING, 'help', 'shared-danger']) for (const strength of ['light', 'normal', 'strong']) for (let before = 0; before <= 6; before += 1) {
        const ring = Array.from({ length: before }, (_, i) => ({ d: 1, r: `sw_${i}`, v: kind }));
        for (let trust = -3; trust <= 3; trust += 1) for (let affection = -3; affection <= 3; affection += 1) for (let tension = -3; tension <= 3; tension += 1) {
            const delta = { trust, affection, tension };
            const out = gateApproach({ source: 'story', via: kind, day: 1, reply: 'sw_x', name: 'Oren', trust: 0, delta, ring, settings: { strength }, steady: true, calm: true });
            const low = gateApproach({ source: 'story', via: kind, day: 1, reply: 'sw_x', name: 'Oren', trust: -50, delta, ring, settings: { strength }, steady: true, calm: true });
            if (before + 1 >= { light: 4, normal: 3, strong: 2 }[strength]) assert.deepEqual(low.delta, out.delta);
            assert.notEqual(out.mode, 'back');
            assert.notEqual(low.mode, 'back');
            assert.equal(out.delta.tension, tension);
            for (const meter of ['trust', 'affection']) assert.ok(delta[meter] <= 0 ? out.delta[meter] === delta[meter] : out.delta[meter] >= 0 && out.delta[meter] <= delta[meter]);
        }
    }
});

test('an older reply keeps its backfire on rebuild, Re-read and reload; new replies, a swipe and a middle delete replay as live', async () => {
    const s = await started();
    const restore = olderReplies(s.host, 'noBackfire');
    for (let n = 1; n <= 3; n += 1) await s.say([line('praise', 'affection: +1')]);
    assert.deepEqual(feel(s), [-1, 1, 1]);
    restore();
    assert.equal((await s.host.sdk.reread(s.host.store.headIndex())).ok, true);
    assert.deepEqual(feel(s), [-1, 1, 1], 'a Re-read keeps the older rule');
    const middle = await s.say([line('praise', 'affection: +1')]);
    assert.deepEqual(feel(s), [-1, 1, 1], 'the fourth time, under the new rule: nothing');
    await s.say([line('gift', 'affection: +1')]);
    await s.swipe([line('praise', 'trust: +2', 'meaningful')]);
    await s.swipe([line('gift', 'affection: +2', 'meaningful')]);
    assert.equal((await s.host.sdk.reread(s.host.store.headIndex())).ok, true);
    assert.deepEqual(feel(s), [-1, 3, 1]);
    const check = async label => {
        const live = shape(s);
        s.host.store.rebuild();
        assert.equal(shape(s), live, `${label}: rebuild`);
        await s.host.st.loadChat(s.host.ctx.chat);
        await s.adapter.ticked();
        assert.equal(shape(s), live, `${label}: cold reload`);
    };
    await check('five replies');
    await s.host.st.deleteMessage(middle);
    await s.host.st.deleteMessage(middle - 1);
    await check('after the delete');
    assert.deepEqual(s.host.store.problems(), []);
});

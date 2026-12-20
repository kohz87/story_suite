// The world pulse beside the Director's requests, on the real host: a reply with a request has no pulse of its own, in the prompt as in what is stored.
import test from 'node:test';
import assert from 'node:assert/strict';
import { newsSuite } from './helpers/news-suite.js';

const pulse = s => s.host.head().domains.director.pulse[0].results;

test('a reply asked for news or a secret has no pulse line; the next ones roll again; swipe, Re-read and rebuild equal live', async () => {
    const s = await newsSuite({ secrets: true });
    await s.happen('ev_bridge01');
    let asked = 0;
    for (let i = 0; i < 8; i += 1) {
        await s.say(['~ npc Oren | trust: +1']);
        const own = Boolean(s.now().row);
        asked += own;        assert.equal(/\[Director\]/.test(s.tail()), own);
        assert.equal(pulse(s).at(-1).skipped === 'asked', own, `reply ${i}`);
        if (own) assert.doesNotMatch(s.tail(), /World this reply:/);
    }
    assert.equal(asked, 2, 'the second of two in a row (the suite\'s first reply had the other), then the wait of three replies, then one');
    assert.ok(s.same());
    await s.swipe([]);
    assert.equal(pulse(s).at(-1).skipped === 'asked', Boolean(s.now().row));
    assert.ok(s.same());
    const was = JSON.stringify(pulse(s));
    for (const key of ['ready.on', 'ready.news']) s.set(key, false);
    assert.equal((await s.host.turn.reread(s.host.ctx.chat.length - 1)).ok, true);
    assert.equal(JSON.stringify(pulse(s)), was, 'a Re-read while off keeps what the reply was');
    await s.say([]);
    assert.notEqual(pulse(s).at(-1).skipped, 'asked');
    assert.deepEqual(s.problems(), []);
});

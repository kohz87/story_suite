// Small signs on the real host, told as clues now (a pack secret's sign is its one clue): what the narrator is sent, where nothing of it is kept, and that replay
// shows the same. The sign of a reply from before clues: director-clues-old.test.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import { RITE, VEIL } from './helpers/ready-suite.js';
import { SIGNS, signsSuite } from './helpers/signs-suite.js';

const NOTHING = { Oren: 0, 'Sister Temiwa': 0 };
const END = 'Show this in one sentence, in passing, and do not come back to it in this reply, as something you could notice. Nobody explains it, asks about it or gives it weight.';
const shown = s => Object.values(SIGNS).find(sign => s.tail().includes(`World this reply: ${sign} ${END}`)) ?? null;
const marks = s => s.host.head().domains.notebook?.clues ?? {};

test('each once, four replies apart at least; swipe shows the same sign; replay equals live', async () => {
    const s = await signsSuite({ trust: NOTHING });
    const seen = [];
    for (let i = 0; i < 14; i += 1) { await s.say([]); if (shown(s)) seen.push([i, shown(s)]); }
    assert.deepEqual(seen.map(([, sign]) => sign).sort(), [SIGNS.rite, SIGNS.veil], 'Oren\'s second secret waits for his first');
    assert.ok(seen[1][0] - seen[0][0] > 4);
    assert.deepEqual(Object.keys(marks(s)).sort(), [`${RITE}#1`, `${VEIL}#1`].sort());
    assert.deepEqual(s.ready()?.signs ?? {}, {}, 'no sign marked: clues');
    assert.ok(s.same());
    const other = await signsSuite({ trust: NOTHING });
    await other.say([]);
    const first = shown(other);
    assert.ok(first);
    const was = JSON.stringify(marks(other));
    await other.swipe([]);
    assert.deepEqual([shown(other), JSON.stringify(marks(other))], [first, was]);
    other.set('ready.on', false);
    assert.equal((await other.host.turn.reread(other.host.store.headIndex())).ok, true);
    assert.equal(JSON.stringify(marks(other)), was, 'a Re-read while off keeps the mark');
    assert.deepEqual([...s.problems(), ...other.problems()], []);
});

test('sign text not in the dossier, nor anywhere in the state; the receipt\'s list says only that there was one', async () => {
    const s = await signsSuite({ trust: NOTHING });
    await s.say([]);
    const sign = shown(s);
    const { receipt } = s.host.store.receipts().find(item => item.receipt.data?.kind === 'CLUE');
    assert.equal(receipt.data.shown, 'World this reply: A clue');
    assert.ok(sign && !JSON.stringify(s.host.head().domains).includes(sign));
    assert.equal(JSON.stringify([receipt.data, receipt.ops ?? []]).includes(sign), false);
});

test('never with a request, never for a held secret; the next request waits three replies', async () => {
    const s = await signsSuite({ trust: { Oren: 12, 'Sister Temiwa': 0 } });
    await s.tell('Not now.', ['~ held Oren | why: danger']);
    assert.match(s.tail(), /\[Director\]/);
    let last = null;
    const asks = [];
    const signs = [];
    for (let i = 1; i < 16; i += 1) {
        await s.tell('Not now.', ['~ held Oren | why: danger']);
        const asked = /\[Director\]/.test(s.tail());
        const sign = shown(s);
        assert.ok(!(asked && sign));
        assert.notEqual(sign, SIGNS.rite);
        if (sign) { signs.push(sign); last = i; }
        if (asked && last !== null) asks.push(i - last);
    }
    assert.deepEqual(signs, [SIGNS.veil]);
    assert.ok(asks.every(gap => gap > 3), asks.join());
    assert.ok(s.same());
    assert.deepEqual(s.problems(), []);
});

test('no signs in the pack, or the secrets off: nothing is shown and nothing marked', async () => {
    for (const options of [{ signs: {} }, { secrets: false, news: true, settings: { 'lives.on': true } }]) {
        const s = await signsSuite({ trust: NOTHING, ...options });
        for (let i = 0; i < 6; i += 1) { await s.say([]); assert.equal(shown(s), null); }
        assert.deepEqual(marks(s), {});
        assert.deepEqual(s.problems(), []);
    }
});

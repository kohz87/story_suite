// Clues on the real host: a made-up secret's two clues and a pack secret's sign, told in the world pulse's place; the `~ clue` line; the request's waits; and
// that a swipe, a Re-read, a middle delete and a rebuild show the same. Where the words are kept and shown: director-clues-leaks.test.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import { SIGNS } from './helpers/signs-suite.js';
import { VEIL } from './helpers/ready-suite.js';
import { CLUES } from './helpers/notebook-suite.js';
import { clueSuite } from './helpers/clue-suite.js';

test('a made-up secret: clue 1 at once, clue 2 six replies or more after it, each once; asked only after clue 2, never within three replies of a clue', async () => {
    const s = await clueSuite({ signs: {} });
    const key = await s.make();
    const seen = [];
    for (let i = 0; i < 24; i += 1) {
        await s.say([]);
        seen.push({ i, clue: CLUES.findIndex(clue => s.line().includes(clue)), asked: s.asked() && s.tail().includes(`~ told ${key}`) });
    }
    const at = n => seen.filter(item => item.clue === n).map(item => item.i);
    assert.deepEqual([at(0).length, at(1).length], [1, 1], JSON.stringify(seen));
    assert.equal(at(0)[0], 0, 'clue 1 on the first reply after it was made: Bram is in his fourth reply and more');
    assert.ok(at(1)[0] - at(0)[0] >= 6);
    const asks = seen.filter(item => item.asked).map(item => item.i);
    assert.ok(asks.length > 0);
    assert.ok(asks.every(i => i > at(1)[0] + 3), `asks ${asks.join()}, clue 2 at ${at(1)[0]}`);
    assert.ok(seen.every(item => !(item.asked && item.clue >= 0)));
    assert.deepEqual(Object.keys(s.book().clues).sort(), [`${key}#1`, `${key}#2`]);
    assert.ok(s.same());
    assert.deepEqual(s.problems(), []);
});

test('the line as the narrator reads it; the entry keeps the clue\'s id; a ~ clue line writes seen only for this reply\'s clue, with a quote of the reply', async () => {
    const s = await clueSuite({ signs: {} });
    const key = await s.make();
    const id = `${key}#1`;
    // (the quote is the reader's words: refused)
    await s.tell('Bram looks away.', [`~ clue ${id} | quote: "watch his old rope burn"`], 'I watch his old rope burn.');
    assert.equal(s.line(), `World this reply: ${CLUES[0]} Show this in one sentence, in passing, and do not come back to it in this reply, as something you could notice. Nobody explains it, asks about it or gives it weight. Then write: ~ clue ${id} | quote: "that sentence".`);
    assert.deepEqual([s.entry().kind, s.entry().of, s.entry().text], ['CLUE', id, '']);
    assert.deepEqual(s.book().seen ?? {}, {});
    const turn = s.book().clues[id];
    const swipe = async (text, lines) => { await s.host.swipe(`${text}\n\n<Changes>\n${lines.join('\n')}\n</Changes>`); await s.adapter.ticked(); };
    await swipe('Bram rubs an old rope burn on his palm and says nothing.', [`~ clue ${id} | quote: "rubs an old rope burn on his palm"`]);
    assert.deepEqual([s.entry().of, s.book().clues[id]], [id, turn], 'a swipe shows the same clue');
    assert.deepEqual(s.book().seen, { [id]: turn });
    // (written again with no quote of its own, or naming the other clue: refused, and seen goes with the first telling)
    for (const [text, lines] of [['Bram looks away.', [`~ clue ${id} | quote: "rubs an old rope burn"`]], ['Bram rubs an old rope burn on his palm.', [`~ clue ${key}#2 | quote: "rubs an old rope burn"`]]]) {
        await swipe(text, lines);
        assert.deepEqual(s.book().seen, {}, lines[0]);
    }
    await s.say([`~ clue ${id} | quote: "The story goes on"`]);
    assert.deepEqual(s.book().seen, {}, 'no clue in this reply');
    assert.ok(s.same());
});

test('swipe, Re-read on and off, a middle delete and a rebuild equal live', async () => {
    const s = await clueSuite();
    const key = await s.make();
    for (let i = 0; i < 6; i += 1) await s.say([]);
    const was = JSON.stringify(s.book().clues);
    await s.swipe([]);
    assert.equal(JSON.stringify(s.book().clues), was);
    for (const on of [true, false]) {
        s.set('ready.on', on);
        assert.equal((await s.host.turn.reread(s.host.store.headIndex())).ok, true);
        assert.equal(JSON.stringify(s.book().clues), was, `Re-read with the switch ${on ? 'on' : 'off'}`);
    }
    s.set('ready.on', true);
    for (let i = 0; i < 8; i += 1) await s.say([]);
    assert.ok(Object.keys(s.book().clues).includes(`${key}#2`));
    const live = s.live();
    await s.host.st.deleteMessage(s.host.store.headIndex() - 4);
    assert.ok(s.same(), 'a middle delete');
    assert.notEqual(s.live(), live);
    await s.say([]);
    assert.ok(s.same());
    assert.deepEqual(s.problems(), []);
});

test('a pack secret: its sign is its one clue, ticked in the rows once shown (a held one has none: director-signs.test.js)', async () => {
    const s = await clueSuite();
    let shown = null;
    for (let i = 0; i < 12 && !shown; i += 1) { await s.say([]); shown = Object.values(SIGNS).find(sign => s.line().includes(sign)) ?? null; }
    assert.ok(shown);
    assert.match(s.line(), /Then write: ~ clue sec_[0-9a-z]{8}#1 \| quote: "that sentence"\.$/);
    const rows = s.host.sdk.query('director.notebook.rows', {});
    const row = rows.find(item => item.clues.some(clue => clue.text === shown));
    assert.deepEqual(row.clues, [{ text: shown, shown: true }]);
    assert.ok(rows.filter(item => item.kind === 'pack' && item !== row).every(item => item.clues.every(clue => clue.shown === false)));
    assert.equal(JSON.stringify(s.host.head().domains).includes(shown), false, 'never copied into the state');
    assert.deepEqual(s.book().made, {});
    assert.ok(Object.keys(s.book().clues).every(id => /#1$/.test(id) && id !== `${VEIL}#2`));
    assert.ok(s.same());
});

test('seen goes with its reply: kept by a rebuild, a Re-read on and off and a later reply deleted; the clue\'s reply deleted takes the clue and seen away', async () => {
    const s = await clueSuite({ signs: {} });
    const key = await s.make();
    const id = `${key}#1`;
    await s.tell('Bram rubs an old rope burn on his palm and says nothing.', [`~ clue ${id} | quote: "rubs an old rope burn on his palm"`]);
    const at = s.host.store.headIndex();
    const turn = s.book().clues[id];
    for (let i = 0; i < 4; i += 1) await s.say([]);
    assert.deepEqual(s.book().seen, { [id]: turn });
    assert.ok(s.same());
    for (const on of [false, true]) {
        s.set('ready.on', on);
        assert.equal((await s.host.turn.reread(at)).ok, true);
        assert.deepEqual([s.book().clues[id], s.book().seen], [turn, { [id]: turn }], `Re-read with the switch ${on ? 'on' : 'off'}`);
    }
    await s.host.st.deleteMessage(at + 4);   // (a later reply)
    assert.ok(s.same(), 'a later reply deleted');
    assert.deepEqual(s.book().seen, { [id]: turn });
    await s.host.st.deleteMessage(at);
    assert.ok(s.same(), 'the clue\'s reply deleted');
    assert.deepEqual([Object.hasOwn(s.book().clues ?? {}, id), s.book().seen ?? {}], [false, {}]);
    assert.deepEqual(s.problems(), []);
});

test('a made-up secret asked once and held, its clue gone with a deleted reply, is still asked again; it waits for its clues without leaving the three live', async () => {
    const s = await clueSuite({ signs: {}, trust: { Oren: 12, 'Sister Temiwa': 12 } });
    const key = await s.make();
    const live = () => s.host.sdk.query('director.notebook.rows', {}).filter(row => row.state === 'live').map(row => row.kind);
    assert.deepEqual(live().sort(), ['made', 'pack', 'pack'], 'waiting for its clue, still live');
    let held = null;
    for (let i = 0; i < 30 && held === null; i += 1) {
        await s.say([]);
        if (s.asked() && s.tail().includes(`~ told ${key}`)) { await s.swipe(['~ held Bram | why: danger']); held = s.host.store.headIndex(); }
    }
    assert.ok(held !== null);
    // (asked after both its clues: the replies of both deleted, the later first)
    const clueAts = s.host.store.receipts().filter(item => item.index < held && item.receipt.data?.kind === 'CLUE').map(item => item.index);
    assert.equal(clueAts.length, 2);
    for (const at of clueAts.sort((a, b) => b - a)) await s.host.st.deleteMessage(at);
    assert.deepEqual(s.book().clues, {}, 'its clues gone');
    assert.ok(s.same());
    let again = false;
    for (let i = 0; i < 30 && !again; i += 1) { await s.say([]); again = s.asked() && s.tail().includes(`~ told ${key}`); }
    assert.ok(again, 'asked again after its hold');
});

test('a made-up secret that kept one clue is asked after it; with the pulse off, a secret of two clues waits for none', async () => {
    const one = await clueSuite({ signs: {} });
    const key = await one.make([CLUES[0]]);
    let asked = -1;
    for (let i = 0; i < 12 && asked < 0; i += 1) { await one.say([]); if (one.asked() && one.tail().includes(`~ told ${key}`)) asked = i; }
    assert.ok(asked > 3, `asked at ${asked}: three replies after its one clue`);
    assert.deepEqual(Object.keys(one.book().clues), [`${key}#1`]);
    const off = await clueSuite({ signs: {}, settings: { 'pulse.mode': 'off' } });
    const made = await off.make();
    let told = -1;
    for (let i = 0; i < 12 && told < 0; i += 1) { await off.say([]); if (off.asked() && off.tail().includes(`~ told ${made}`)) told = i; }
    assert.ok(told >= 0, 'asked with no clue shown');
    assert.deepEqual(off.book().clues ?? {}, {});
    assert.ok(one.same() && off.same());
});

test('a made-up secret kept with no clue (every clue of the answer dropped) shows none and is still asked for', async () => {
    const s = await clueSuite({ signs: {} });
    const key = await s.make([]);
    let asked = -1;
    for (let i = 0; i < 12 && asked < 0; i += 1) {
        await s.say([]);
        assert.equal(CLUES.some(clue => s.line().includes(clue)), false);
        if (s.asked() && s.tail().includes(`~ told ${key}`)) asked = i;
    }
    assert.ok(asked >= 0, 'asked for with no clue to wait for');
    assert.deepEqual(s.book().clues ?? {}, {});
    assert.ok(s.same());
    assert.deepEqual(s.problems(), []);
});

test('the live count the pulse step was written with: stored when not three, kept by a Re-read and a rebuild, a swipe takes the count set now', async () => {
    const s = await clueSuite();
    const pulsePayload = () => s.host.ctx.chat.at(-1).extra.storySuite.receipts.find(receipt => receipt.type === 'director.pulse').replan.payload;
    await s.say([]);
    assert.equal(Object.hasOwn(pulsePayload(), 'live'), false, 'three: nothing more stored');
    s.set('ready.live', 9);
    await s.say([]);
    assert.equal(pulsePayload().live, 5, 'held to five');
    s.set('ready.live', 4);
    const was = JSON.stringify(s.host.head());
    assert.equal((await s.host.turn.reread(s.host.store.headIndex())).ok, true);
    assert.equal(pulsePayload().live, 5, 'a Re-read keeps what it was written with');
    assert.equal(JSON.stringify(s.host.head()), was);
    assert.ok(s.same());
    await s.swipe([]);
    assert.equal(pulsePayload().live, 4, 'a swipe is written again, with the count set now');
    assert.ok(s.same());
    assert.deepEqual(s.problems(), []);
});

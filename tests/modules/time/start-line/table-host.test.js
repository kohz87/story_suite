// The greeting's start line on the real host: every row of the design's reading-and-replay table (swipes and edits before the first message, the first send,
// swipes, deletes, Re-read, Continue, reload and rebuild after it).
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { readRecord } from '../../../../core/persist.js';
import { createHost } from '../../../../testkit/index.js';
import { createModule } from '../../../../modules/director/module.js';
import { LINE, LINE_START, OTHER, PACK_START, PROSE, anHourOn, codes, date, greetingOf, lined, pack, place, receipts, reply, say, snapshot, sound, startHost } from './start.helpers.js';

const GREETINGS = [lined(LINE), lined(OTHER)];
const OTHER_START = [600, 3, 2, 570];
const seeds = h => receipts(h, 'director.seed');
const prompt = h => h.st.requests.at(-1).chat.map(message => message.content).join('\n');
const nothingStored = (h, label) => {
    assert.equal(date(h), null, label);
    assert.equal(seeds(h).length + receipts(h, 'scene.startPlace').length, 0, label);
};

test('a greeting swiped or edited before the first message: nothing is stored, and the first send reads what is shown then', async () => {
    const h = await startHost({ greetings: GREETINGS });
    nothingStored(h, 'at chat open');
    assert.equal(place(h), 'Bluewatch', 'screens before the first message show the pack start');
    await h.st.swipeTo(0, 1);
    nothingStored(h, 'swiped');
    await h.st.editMessage(0, lined('<!-- ~ start 601-05-04 | place: Hulkrow -->'));
    nothingStored(h, 'edited');
    await say(h);
    assert.deepEqual(date(h).slice(0, 3), [601, 5, 4]);
    assert.equal(place(h), 'Hulkrow');
    assert.deepEqual(seeds(h).map(entry => [entry.index, entry.receipt.cause]), [[0, 'system']], 'stored on the greeting');
    assert.match(seeds(h)[0].receipt.summary, /\(from the greeting\)/);
    assert.deepEqual(receipts(h, 'scene.startPlace').map(entry => entry.index), [0]);
    await sound(h, 'edited then sent');
    h.done();
});

test('after the first send: swipe, regenerate, Continue and Re-read of the first reply and of the greeting keep the start', async () => {
    const h = await startHost({ greetings: GREETINGS });
    await say(h);
    const kept = (label) => {
        assert.deepEqual(date(h)?.slice(0, 3), [599, 10, 1], label);
        assert.equal(place(h), 'Hulkrow', label);
        assert.equal(seeds(h).length, 1, label);
        assert.equal(receipts(h, 'scene.startPlace').length, 1, label);
    };
    await h.swipe(reply('Again.'));
    kept('swipe of the first reply');
    await h.regenerate(reply('Once more.'));
    kept('regenerate');
    await h.cont(' And on.');
    kept('Continue');
    assert.equal((await h.sdk.reread(2)).ok, true);
    kept('Re-read of the reply');
    await h.sdk.reread(0);
    kept('Re-read of the greeting');
    await sound(h, 'after the first reply');
    h.done();
});

test('delete back to the greeting only, then swipe: each swipe keeps its own stored start, and an edited line is applied at the next send', async () => {
    const h = await startHost({ greetings: GREETINGS });
    await say(h);
    await h.st.deleteMessage(2);
    await h.st.deleteMessage(1);
    assert.deepEqual(date(h), LINE_START, 'the start stays on that swipe');
    assert.equal(place(h), 'Hulkrow');
    await h.st.swipeTo(0, 1);
    nothingStored(h, 'another greeting has its own record');
    await say(h);
    assert.deepEqual(date(h).slice(0, 3), OTHER_START.slice(0, 3));
    await h.st.deleteMessage(2);
    await h.st.deleteMessage(1);
    await h.st.swipeTo(0, 0);
    assert.deepEqual(date(h), LINE_START, 'swiping back restores its stored start');
    await h.st.editMessage(0, lined('<!-- ~ start 605-01-01 -->'));
    assert.deepEqual(date(h), LINE_START, 'an edit alone moves nothing');
    await say(h);
    assert.deepEqual(date(h).slice(0, 3), [605, 1, 1], 'with no reply left, the next send makes the start again from the line as it reads');
    assert.equal(seeds(h).length, 1);
    await sound(h, 'swiped back');
    h.done();
});

test('a middle delete, deleting the greeting itself, a rebuild and a reload keep the start; nothing is read again', async () => {
    const h = await startHost({ greetings: [lined(LINE)] });
    await say(h);
    await say(h, ['! time +2h']);
    await say(h, ['! time +3h']);
    await h.st.deleteMessage(4);
    await h.st.deleteMessage(3);
    assert.deepEqual(date(h).slice(0, 3), [599, 10, 1]);
    assert.equal(place(h), 'Hulkrow');
    await sound(h, 'middle delete, rebuild and fresh load');
    const before = snapshot(h);
    await h.st.loadChat(structuredClone(h.ctx.chat));
    assert.equal(snapshot(h), before, 'reload');
    const clockBefore = date(h);
    await h.st.deleteMessage(0);
    assert.deepEqual(date(h), clockBefore, 'carried to the next carrier');
    await say(h);
    assert.equal(place(h), 'Hulkrow');
    assert.equal(seeds(h).length <= 1, true, 'nothing is re-read');
    h.done();
});

test('greeting regeneration seeds nothing, from the line or the pack; the next send uses the pack start', async () => {
    const h = await startHost({ greetings: [lined(LINE)] });
    await h.swipe('A freshly written greeting with no line.');
    assert.equal(seeds(h).length, 0);
    assert.equal(receipts(h, 'scene.startPlace').length, 0);
    await say(h);
    assert.deepEqual(date(h).slice(0, 3), PACK_START.slice(0, 3));
    assert.equal(place(h), 'Bluewatch');
    await sound(h, 'regenerated greeting');
    h.done();
});

test('a bare line in a lone greeting is rewritten to the comment form in the shown text and every swipe, and the record survives', async () => {
    const bare = line => line.replace(/^<!-- | -->$/g, '');
    const h = await startHost({ greetings: [lined(bare(LINE)), `${PROSE}\n${bare(OTHER)}\nA gull cries.`, '~ Start of Chapter One ~\nProse.', '~ Start of Chapter 1 ~\nProse.'] });
    const greeting = h.ctx.chat[0];
    assert.deepEqual(greeting.swipes, [lined(LINE), `${PROSE}\n${OTHER}\nA gull cries.`, '~ Start of Chapter One ~\nProse.', '~ Start of Chapter 1 ~\nProse.'], 'a decorative header stays plain text');
    assert.equal(greeting.mes, lined(LINE));
    assert.ok(h.st.saves.length, 'saved');
    assert.ok(h.st.rendered.includes(0), 'redrawn');
    const record = () => readRecord(h.ctx.chat[0]);
    const sid = record()?.sid;
    assert.ok(sid);
    await h.st.swipeTo(0, 1);
    await h.st.swipeTo(0, 0);
    assert.equal(record()?.sid, sid, 'swiped away and back');
    await h.st.loadChat(structuredClone(h.ctx.chat));
    assert.equal(record()?.sid, sid, 'reload');
    await say(h);
    assert.equal(record()?.sid, sid);
    assert.deepEqual(date(h), anHourOn(LINE_START));
    await sound(h, 'rewritten');
    h.done();
});

test('a bare line added to a lone greeting is rewritten on the next swipe back; a chat the reader has written in is never rewritten', async () => {
    const h = await startHost({ greetings: [PROSE, PROSE] });
    await h.st.editMessage(0, lined('~ start 599-10-01'));
    assert.equal(h.ctx.chat[0].mes, lined('~ start 599-10-01'));
    await h.st.swipeTo(0, 1);
    await h.st.swipeTo(0, 0);
    assert.equal(h.ctx.chat[0].mes, lined('<!-- ~ start 599-10-01 -->'));
    await say(h);
    await h.st.editMessage(0, lined('~ start 600-10-01'));
    await h.st.loadChat(structuredClone(h.ctx.chat));
    assert.equal(h.ctx.chat[0].mes, lined('~ start 600-10-01'));
    h.done();
});

test('a decorative bare header and a greeting with no line change nothing and report nothing', async () => {
    for (const greeting of ['~ Start of Chapter One ~\nProse.', '~ Start of Chapter 1 ~\nProse.', '~ start of the 2nd act\nProse.', PROSE]) {
        const h = await startHost({ greetings: [greeting] });
        assert.deepEqual([h.ctx.chat[0].mes, h.st.saves.length], [greeting, 0], 'not rewritten or saved at chat open');
        await say(h);
        assert.ok(prompt(h).includes(greeting), `sent whole: ${greeting}`);
        assert.deepEqual(date(h), anHourOn(PACK_START));
        assert.equal(place(h), 'Bluewatch');
        assert.deepEqual(codes(h), []);
        assert.equal(h.ctx.chat[0].mes, greeting);
        h.done();
    }
});

test('a refused line (later than the pack start, or an unknown place) is not used at all, and one Problem says why', async () => {
    for (const [line, code] of [['<!-- ~ start 611-10-02 | place: Hulkrow -->', 'START_LATER'], ['<!-- ~ start 599-10-01 | place: Nowhere -->', 'START_PLACE'], ['<!-- ~ start someday -->', 'START_UNREADABLE']]) {
        const h = await startHost({ greetings: [lined(line)] });
        await say(h);
        assert.deepEqual(date(h), anHourOn(PACK_START), line);
        assert.equal(place(h), 'Bluewatch', line);
        assert.deepEqual(codes(h), [code], line);
        await h.swipe(reply('Again.'));
        assert.deepEqual(codes(h), [code], 'told once');
        await sound(h, line);
        h.done();
    }
});

test('the same day at a later hour is fine, and a pack with no start date takes the line\'s clock', async () => {
    const same = await startHost({ greetings: [lined('<!-- ~ start 611-10-01 23:00 -->')] });
    await say(same);
    assert.deepEqual(date(same), [611, 10, 2, 0], '23:00 and an hour');
    assert.equal(place(same), 'Bluewatch', 'no place in the line: the pack\'s');
    same.done();
    const open = await startHost({ greetings: [lined(LINE)], packText: pack({ date: null }) });
    await say(open);
    assert.deepEqual(date(open).slice(0, 3), [599, 10, 1]);
    assert.equal(place(open), 'Hulkrow');
    await sound(open, 'no pack date');
    open.done();
});

test('what the reader set by hand wins: a hand-set clock leaves the whole line unused; a hand-set place stays and the date applies', async () => {
    const timed = await startHost({ greetings: [lined(LINE)] });
    assert.equal((await timed.sdk.command('director.clock', { year: 608, month: 2, day: 3, minutes: 60 })).ok, true);
    await say(timed);
    assert.deepEqual(date(timed).slice(0, 3), [608, 2, 3]);
    assert.equal(place(timed), 'Bluewatch');
    assert.equal(receipts(timed, 'scene.startPlace').length, 0);
    timed.done();
    const placed = await startHost({ greetings: [lined(LINE)] });
    assert.equal((await placed.sdk.command('scene.place', { name: 'My Farm' })).ok, true);
    await say(placed);
    assert.deepEqual(date(placed), anHourOn(LINE_START));
    assert.equal(place(placed), 'My Farm');
    assert.deepEqual(codes(placed), []);
    placed.done();
});

test('neither command is a button\'s: from the screen both are refused', async () => {
    const h = await startHost({ greetings: [PROSE] });
    for (const [type, payload] of [['director.seed', { greeting: { year: 599, month: 10, day: 1, hour: 7, minute: 0 } }], ['scene.startPlace', { name: 'Hulkrow', kind: '', region: '' }]]) {
        const out = await h.sdk.command(type, payload);
        assert.deepEqual([out.ok, out.code], [false, 'REFUSED'], type);
    }
    h.done();
});

test('old chats: a chat whose first reply lacks the mark never reads a line, and a reader who wrote twice is past it', async () => {
    const h = await startHost({ greetings: [PROSE], packText: pack({ date: null }) });
    await say(h);
    assert.equal(date(h), null);
    const strip = record => { record.rules = (record.rules ?? []).filter(name => name !== 'greetingStart'); };
    const old = structuredClone(h.ctx.chat);
    strip(old[2].extra.storySuite);
    for (const info of old[2].swipe_info ?? []) if (info.extra?.storySuite) strip(info.extra.storySuite);
    old[0].mes = old[0].swipes[0] = lined(LINE);
    await h.st.loadChat(old);
    await h.swipe(reply('Again.'));
    assert.equal(date(h), null, 'no mark: not read');
    assert.equal(place(h), 'Bluewatch');
    await say(h);
    await h.st.deleteMessage(4);
    await say(h);
    assert.equal(date(h), null, 'the second message of the reader\'s is past it');
    h.done();
});

test('with Story Director off there is no clock; the line\'s place still applies, once', async () => {
    const h = await createHost({});
    assert.equal((await h.packs.packs.install(pack(), { origin: 'pack.json' })).ok, true);
    await h.st.loadChat([greetingOf(lined(LINE))]);
    await h.send('Go on.', reply('Hm.'));
    assert.equal(h.head().domains.scene.place.name, 'Hulkrow');
    await h.swipe(reply('Again.'));
    await h.send('Go on.', reply('Hm.'));
    assert.equal(h.head().domains.scene.place.name, 'Hulkrow');
    assert.equal(h.sdk.receipts().filter(entry => entry.receipt.type === 'scene.startPlace').length, 1);
    assert.deepEqual(h.turn.problems().filter(item => item.code === 'REFUSED'), []);
    h.close();
});

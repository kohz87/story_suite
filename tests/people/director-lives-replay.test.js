// Background lives replayed: a draw keeps the chat position it was written at (a middle delete, then a Re-read of a later reply, leaves it), and a reply
// written before the beats (its draw with no `beats: 1`) re-reads and rebuilds with no beats table and no chat position.
import test from 'node:test';
import assert from 'node:assert/strict';
import { folk, livesSuite, person } from './helpers/lives-suite.js';
import { steady } from './helpers/steady-random.js';

const DRAW = 'director.lives.draw';
const draws = s => s.host.ctx.chat.map((message, at) => [at, message.extra?.storySuite?.receipts ?? []]).filter(([, list]) => list.some(receipt => receipt.type === DRAW)).map(([at]) => at);

test('a middle delete, then a Re-read of the newest reply: lives as it was, each day mark at the place its reply was written', () => steady(async () => {
    const s = await livesSuite({ records: folk([person('Oren', 'copy the old rite'), person('Kest', '')]) });
    await s.reply([], ['Kest', 'Oren']);
    for (let i = 0; i < 6; i += 1) await s.pass(1, ['Oren']);
    const was = s.lv().now[0].marks;
    assert.deepEqual(was.map(mark => mark[2]), draws(s), 'each mark keeps its reply\'s place');
    const payload = s.host.ctx.chat.at(-1).extra.storySuite.receipts.find(receipt => receipt.type === DRAW).replan.payload;
    assert.deepEqual([payload.at, payload.beats], [s.host.store.headIndex(), 1]);
    await s.host.st.deleteMessage(3);
    assert.ok(s.same(), 'a middle delete: rebuild equals live');
    const before = JSON.stringify(s.lv());
    assert.equal((await s.host.turn.reread(s.host.store.headIndex())).ok, true);
    assert.equal(JSON.stringify(s.lv()), before, 'a Re-read of the newest reply leaves lives as it was');
    assert.ok(s.same(), 'and a rebuild gives the same');
    await s.pass(1, ['Oren']);
    assert.equal(s.lv().now[0].marks.at(-1)[2], s.host.store.headIndex(), 'a new draw: its own place');
    assert.deepEqual(s.problems(), []);
}));

// The chat as the version before the beats wrote it: draws with no flag and no place, marks of two numbers, no beats table, pulses with lives: 1 alone
// (each record a new copy, as a chat opened from its file has: the store keeps what it read of the old ones).
function asBefore(s) {
    for (const message of s.host.ctx.chat) {
        if (!message.extra?.storySuite) continue;
        const record = message.extra.storySuite = structuredClone(message.extra.storySuite);
        for (const receipt of record.receipts ?? []) {
            if (receipt.type === DRAW) receipt.replan.payload = { persona: receipt.replan.payload.persona };
            if (receipt.type === 'director.pulse') delete receipt.replan.payload.beats;
        }
        record.ops = (record.ops ?? []).filter(op => !op.path.startsWith('/domains/lives/beats')).map(op => (op.path === '/domains/lives/now'
            ? { ...op, value: op.value.map(slot => ({ ...slot, marks: slot.marks.map(([from, day]) => [from, day]) })) } : op));
    }
}
const old = lv => !Object.hasOwn(lv, 'beats') && lv.now[0].marks.every(mark => mark.length === 2);

test('a chat written with lives before the beats: a rebuild and a Re-read of a reply with a draw add no beats table and no chat position', () => steady(async () => {
    const s = await livesSuite({ records: folk([person('Oren', 'copy the old rite'), person('Kest', '')]) });
    await s.reply([], ['Kest', 'Oren']);
    for (let i = 0; i < 4; i += 1) await s.pass(1, ['Oren']);
    asBefore(s);
    s.host.store.rebuild();
    const before = JSON.stringify(s.lv());
    assert.ok(old(s.lv()), `rebuilt as written: ${before}`);
    const [, middle] = draws(s);
    for (const at of [middle, s.host.store.headIndex()]) {
        assert.equal((await s.host.turn.reread(at)).ok, true);
        assert.equal(JSON.stringify(s.lv()), before, `a Re-read of reply ${at} adds nothing`);
    }
    assert.ok(s.same(), 'a rebuild gives the same');
    assert.ok(old(s.lv()));
    await s.pass(1, ['Oren']);
    assert.equal(s.lv().now[0].marks.at(-1)[2], s.host.store.headIndex(), 'a new reply draws with the beats');
    assert.deepEqual(s.lv().beats, {});
    assert.ok(s.same());
}));

test('the first draw\'s reply deleted in a chat with the beats: rebuild equals live', () => steady(async () => {
    const s = await livesSuite({ records: folk([person('Oren', 'copy the old rite'), person('Kest', '')]) });
    await s.reply([], ['Kest', 'Oren']);
    for (let i = 0; i < 3; i += 1) await s.pass(1, ['Oren']);
    await s.host.st.deleteMessage(draws(s)[0]);
    assert.ok(s.same(), 'rebuild equals live');
    await s.pass(1, ['Oren']);
    assert.deepEqual(s.lv().beats, {}, 'the next draw makes the table again');
    assert.ok(s.same());
}));

test('the first draw\'s reply deleted while a later beat\'s mark stands: the mark stays, rebuild equals live, and after the next draw too', () => steady(async () => {
    const s = await livesSuite({ records: folk([person('Oren', 'copy the old rite'), person('Kest', '')]) });
    await s.reply(['~ npc Kest | trust: down | impact: meaningful | why: You took the ledger from the mill'], ['Kest', 'Oren']);
    await s.reply([], ['Oren']);
    await s.pass(1);
    await s.pass(1, ['Oren']);
    for (let i = 0; i < 8 && !Object.keys(s.lv().beats ?? {}).length; i += 1) await s.reply([], ['Kest', 'Oren']);
    const marks = Object.keys(s.lv().beats);
    assert.deepEqual(marks.map(key => key[0]), ['c'], 'something you did came back');
    await s.host.st.deleteMessage(draws(s)[0]);
    assert.deepEqual(Object.keys(s.lv().beats), marks, 'its mark stands');
    assert.ok(s.same(), 'rebuild equals live');
    await s.pass(1, ['Oren']);
    assert.deepEqual(Object.keys(s.lv().beats), marks);
    assert.ok(s.same(), 'after the next draw too');
    assert.deepEqual(s.problems(), []);
}));

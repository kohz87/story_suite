// Background lives spread over time on the real host (modules/director/lives/choose.js `bands`): a new draw carries `bands: 1` and draws three people seen
// on the same day; a draw written before (no flag) re-reads to the one person the old groups chose, and rebuilds the same; a swipe draws again as live; someone who
// cannot talk yet is never drawn.
import test from 'node:test';
import assert from 'node:assert/strict';
import { folk, livesSuite, person } from './helpers/lives-suite.js';
import { steady } from './helpers/steady-random.js';

const DRAW = 'director.lives.draw';
const NAMES = ['Oren', 'Temiwa', 'Kest', 'Ilse', 'Dace', 'Bram'];
const six = () => folk(NAMES.map(name => person(name, `the goal of ${name}`)));
const drawAt = s => s.host.ctx.chat.map((message, at) => [at, message.extra?.storySuite?.receipts ?? []]).filter(([, list]) => list.some(receipt => receipt.type === DRAW)).map(([at]) => at);
const payloadAt = (s, at) => s.host.ctx.chat[at].extra.storySuite.receipts.find(receipt => receipt.type === DRAW).replan.payload;

test('a new draw carries bands: 1; one written before re-reads as the old groups chose', () => steady(async () => {
    const s = await livesSuite({ records: six() });
    await s.reply([], NAMES);
    await s.reply([], []);
    await s.pass(1);
    const at = drawAt(s).at(-1);
    assert.equal(payloadAt(s, at).bands, 1);
    assert.equal(s.drawn().length, 3, 'all seen a day ago: the recent group takes the empty groups\' picks');
    // (the chat as the version before wrote it: each record a new copy, as a chat opened from its file has)
    const record = s.host.ctx.chat[at].extra.storySuite = structuredClone(s.host.ctx.chat[at].extra.storySuite);
    delete record.receipts.find(receipt => receipt.type === DRAW).replan.payload.bands;
    assert.equal((await s.host.turn.reread(at)).ok, true);
    assert.equal(s.drawn().length, 1, 'a Re-read draws as written: one of the group of 1 to 3 days');
    assert.equal(payloadAt(s, at).bands, undefined, 'and its draw stays without the flag');
    const before = JSON.stringify(s.lv());
    assert.equal((await s.host.turn.reread(at)).ok, true);
    assert.equal(JSON.stringify(s.lv()), before, 'again the same');
    assert.ok(s.same());
    assert.deepEqual(s.problems(), []);
}));

test('a swipe of a reply that drew draws again, with the flag; rebuild equals live', () => steady(async () => {
    const s = await livesSuite({ records: six() });
    await s.reply([], NAMES);
    await s.reply([], []);
    await s.pass(1);
    const was = JSON.stringify(s.lv());
    await s.swipe(['~ time +1d']);
    assert.equal(payloadAt(s, drawAt(s).at(-1)).bands, 1);
    assert.equal(JSON.stringify(s.lv()), was, 'the same day and seed draw the same');
    assert.ok(s.same());
    await s.swipe([]);
    assert.deepEqual(s.drawn(), [], 'a swipe with no new day takes the draw back');
    assert.ok(s.same());
}));

test('someone who cannot talk yet is never drawn', () => steady(async () => {
    const s = await livesSuite({ records: folk([person('Ys', 'learn to walk', { apparentAge: '~1' }), person('Oren', 'copy the old rite')]) });
    await s.reply([], ['Ys', 'Oren']);
    await s.reply([], []);
    await s.pass(1);
    assert.deepEqual(s.drawn(), ['oren']);
}));

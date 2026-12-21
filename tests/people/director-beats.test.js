// The pulse's beats of the people you know on the real host: something you did comes back, someone from before, a change of heart; each told once, the same on
// a swipe, a Re-read and a rebuild, and gone with the reply that told it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { folk, livesSuite, person } from './helpers/lives-suite.js';
import { setPersonaReader } from '../../modules/time/tracker/initiative.js';
import { steady } from './helpers/steady-random.js';
import { apply, rebaseOps } from '../../core/ops.js';

const WORLD = /World this reply: [^\n]*/;
const line = s => WORLD.exec(s.tail())?.[0] ?? '';
const beats = s => Object.keys(s.lv()?.beats ?? {});
const same = (s, text) => assert.ok(s.same(), text);
// Replies with `who` until the pulse tells a line matching `like` (at most `n`): the line.
const until = async (s, like, who = null, n = 8) => {
    for (let i = 0; i < n; i += 1) {
        await s.reply([], who);
        if (like.test(line(s))) return line(s);
    }
    return assert.fail(`no line like ${like}: ${line(s)}`);
};
const never = async (s, like, n = 6) => { for (let i = 0; i < n; i += 1) { await s.reply(); assert.doesNotMatch(line(s), like); } };
// The reply that told `first`, swiped, rebuilt and read again (while the switch is off): the same line and the same lives.
const replays = async (s, first) => {
    const was = JSON.stringify(s.lv());
    await s.swipe([]);
    assert.equal(line(s), first);
    assert.equal(JSON.stringify(s.lv()), was);
    same(s, 'a rebuild gives the same');
    s.set('lives.on', false);
    assert.equal((await s.host.turn.reread(s.host.store.headIndex())).ok, true);
    assert.equal(JSON.stringify(s.lv()), was, 'a Re-read while off keeps what was told');
    s.set('lives.on', true);
};

test('something you did comes back: told once by the one it touched, two days on; a swipe and a Re-read the same; deleting the reply takes the mark', () => steady(async () => {
    const s = await livesSuite({ records: folk([person('Oren', 'copy the old rite'), person('Kest', '')]) });
    await s.reply(['~ npc Kest | trust: down | impact: meaningful | why: You took the ledger from the mill'], ['Kest', 'Oren']);
    assert.ok(Object.values(s.people().npcs.npc_kest.memoryStamps).some(stamp => stamp.v?.some(move => move.amount <= -2)), 'the memory keeps the move');
    await s.reply([], ['Oren']);
    await s.pass(1);
    assert.doesNotMatch(await until(s, /World this reply/, ['Kest', 'Oren']).catch(() => ''), /not forgotten/, 'one day on: not yet');
    await s.pass(1, ['Oren']);
    const first = await until(s, /not forgotten/, ['Kest', 'Oren']);
    assert.match(first, /^World this reply: Kest has not forgotten what happened 2 days ago: "You took the ledger from the mill"\. It shows in one thing they say or do toward .+, cooler for it; nobody explains it at length, and the scene goes on\.$/);
    assert.deepEqual(beats(s).map(key => key[0]), ['c']);
    await replays(s, first);
    const at = s.host.store.headIndex();
    await never(s, /not forgotten/);
    const { receipt } = s.host.store.receipts().find(item => item.receipt.data?.kind === 'CONSEQUENCE');
    assert.equal(receipt.data.shown, 'World this reply: Something you did comes back');
    assert.match(receipt.summary, /toward \{\{user\}\}, cooler for it/, 'the receipt keeps the macro');
    assert.match(first, /toward You, cooler for it/, 'the host fills it in (the test host\'s reader is "You")');
    await s.host.st.deleteMessage(at);
    assert.deepEqual(beats(s), [], 'the reply that told it is gone, and its mark with it');
    same(s, 'a middle delete: rebuild equals live');
    await until(s, /not forgotten/);
    assert.deepEqual(s.problems(), []);
}));

test('through someone tied to them; and what someone saw you do', t => steady(async () => {
    const s = await livesSuite({ records: folk([person('Oren', 'copy the old rite'), person('Kest', '')]) });
    setPersonaReader(() => 'Astra');   // (the reader's own character: what Oren saw is about her)
    t.after(() => setPersonaReader(null));
    await s.reply(['~ npc Kest | affection: up | impact: major | why: Astra pulled Kest from the river', '~ know Oren | about: Astra | fact: Astra broke the lock of the mill | how: saw', '~ know Oren | about: Kest | fact: Kest sold the mill | how: saw'], ['Kest', 'Oren']);
    await s.write({ graph: { version: 1, edges: [{ aId: 'npc_kest', bId: 'npc_oren', aToB: 'old friend', bToA: 'old friend' }], unresolved: [] }, count: 0 });
    await s.pass(3, ['Oren']);
    const heard = await until(s, /heard from|not forgotten/, ['Oren']);
    const at = s.host.store.headIndex();
    const other = await until(s, /heard from|not forgotten/, ['Oren'], 12);   // (beats more than eight replies apart)
    assert.ok(s.host.store.headIndex() - at > 8 * 2, 'more than eight replies after the first (a reply and the reader\'s message each)');
    const both = [heard, other].sort();
    assert.match(both[0], /^World this reply: Oren has heard from Kest what happened 3 days ago: "Astra pulled Kest from the river"\. It shows in one thing they say or do toward .+, warmer for it; Kest does not appear/);
    assert.match(both[1], /^World this reply: Oren has not forgotten what happened 3 days ago: "Astra broke the lock of the mill"\. It shows in one thing they say or do toward [^,]+; nobody/);
    assert.equal(beats(s).length, 2);
    await never(s, /heard from|not forgotten/);
    same(s);
    await s.host.st.deleteMessage(at);
    assert.equal(beats(s).length, 1, 'the first one\'s reply deleted: the later mark stands');
    same(s, 'a middle delete: rebuild equals live');
    assert.deepEqual(s.problems(), []);
}));

test('someone from before: twenty days unseen, once for the time away; seen again, the count starts over', () => steady(async () => {
    const s = await livesSuite({ records: folk([person('Oren', 'copy the old rite'), person('Kest', '')]) });
    await s.reply([], ['Kest', 'Oren']);
    await s.reply([], ['Oren']);
    await s.pass(19);
    await never(s, /last saw/, 4);
    await s.pass(1);
    const back = await until(s, /last saw/);
    assert.match(back, /^World this reply: (Kest, whom .+ last saw 20 days ago, turns up in passing where .+ is: a greeting, a word or a nod, then they go about their business unless .+ keeps them\. Nobody explains it at length\.|Word comes that Kest, whom .+ last saw 20 days ago, has been asking after .+\. One line tells it; Kest does not appear\.)$/);
    assert.deepEqual(beats(s).map(key => key[0]), ['r']);
    const at = s.host.store.headIndex();
    await replays(s, back);
    for (let i = 0; i < 3; i += 1) { await s.pass(15); await never(s, /last saw/, 3); }   // (65 days away: still told once)
    await s.host.st.deleteMessage(at);
    assert.deepEqual(beats(s), [], 'its mark went with its reply');
    same(s, 'a middle delete: rebuild equals live');
    await until(s, /last saw/);
    const told = beats(s);
    await s.reply([], ['Kest', 'Oren']);
    await s.reply([], ['Oren']);
    await s.pass(20);
    await until(s, /last saw 20 days ago/);
    assert.equal(beats(s).length, 1);
    assert.notDeepEqual(beats(s), told, 'a new time away is told again; the mark of the one before went at a draw once they were seen');
    assert.deepEqual(s.problems(), []);
}));

test('a change of heart: a drawn goal that has stood ten days, its news told, once for that goal; the narrator\'s new goal is never asked about again so soon', () => steady(async () => {
    const s = await livesSuite({ records: folk([person('Oren', ''), person('Kest', 'buy back the mill')]) });
    await s.pass(1);   // (the steady random source draws Kest with the goal not reached from here)
    await s.reply([], ['Kest', 'Oren']);
    await s.reply([], ['Oren']);
    let row = null;
    for (let i = 0; i < 12 && !row; i += 1) { await s.pass(1); row = Object.values(s.lv().rows).find(one => one.person === 'npc_kest' && one.how !== 'done'); }
    assert.ok(row, 'Kest drawn with the goal not reached');
    const day = () => Math.floor(s.minutes() / 1440);
    for (let i = 0; i < 2; i += 1) await s.pass(4);
    const now = Object.values(s.lv().rows).find(one => one.person === 'npc_kest');
    assert.deepEqual([now.day > row.day, now.since], [true, row.day], 'drawn again with the same goal: the day it was first drawn is kept');
    await s.pass(9 - (day() - row.day));
    await never(s, /change of heart/, 4);
    await s.pass(1);
    await never(s, /change of heart/, 4);   // (ten days, but his news not told: a new goal would take it away)
    const heart = await until(s, /change of heart/, ['Kest', 'Oren'], 30);   // (back: his news told first, then the change of heart)
    assert.ok(Object.entries(s.lv().rows).some(([key, one]) => one.person === 'npc_kest' && Object.hasOwn(s.lv().told, key)), 'his news told');
    assert.match(heart, /^World this reply: Kest has had a change of heart: their goal, "buy back the mill", no longer holds them, (from wants of their own|after the setback they met)\. Show it in passing, in one thing they say or do; nobody explains it at length\. Then write their new goal as a change line\.$/);
    assert.deepEqual(beats(s).map(key => key[0]), ['h']);
    const at = s.host.store.headIndex();
    await replays(s, heart);
    await s.reply(['~ npc Kest | goal: leave the valley']);
    await never(s, /change of heart/);
    same(s);
    await s.host.st.deleteMessage(at);
    assert.deepEqual(beats(s), [], 'its mark went with its reply');
    await never(s, /change of heart/, 3);
    same(s, 'a middle delete: rebuild equals live');
    assert.deepEqual(s.problems(), []);
}));

test('switch off: nothing told and nothing marked, whatever the story holds', () => steady(async () => {
    const s = await livesSuite({ lives: false, records: folk([person('Oren', 'copy the old rite'), person('Kest', 'buy back the mill')]) });
    await s.reply(['~ npc Kest | trust: down | impact: meaningful | why: You took the ledger from the mill'], ['Kest', 'Oren']);
    await s.reply([], ['Oren']);
    await s.pass(25);
    for (let i = 0; i < 8; i += 1) { await s.reply([], ['Kest', 'Oren']); assert.doesNotMatch(line(s), /forgotten|last saw|change of heart|quiet moment/); }
    assert.equal(s.lv(), undefined);
}));

test('a mark stored with its reply, replayed over a base saved without the beats (a sealed base, a savepoint from before them), still applies', () => steady(async () => {
    const s = await livesSuite({ records: folk([person('Oren', 'copy the old rite'), person('Kest', '')]) });
    await s.reply(['~ npc Kest | trust: down | impact: meaningful | why: You took the ledger from the mill'], ['Kest', 'Oren']);
    await s.reply([], ['Oren']);
    await s.pass(1);
    await s.pass(1, ['Oren']);
    await until(s, /not forgotten/, ['Kest', 'Oren']);
    const ops = s.host.ctx.chat.at(-1).extra.storySuite.ops.filter(op => op.path.startsWith('/domains/lives/beats/'));
    assert.deepEqual(ops.map(op => op.op), ['add']);
    const base = JSON.parse(JSON.stringify(s.host.head()));
    delete base.domains.lives.beats;
    assert.throws(() => apply(base, ops), undefined, 'as stored, it has nowhere to go');
    const after = apply(base, rebaseOps(base, ops, { scratch: name => s.host.registry.scratch(name), replayed: true }).ops);
    assert.deepEqual(after.domains.lives.beats, s.lv().beats);
}));

test('a reply written with lives before the beats (its pulse step carries lives: 1 and no beats: 1) re-reads with no beat', () => steady(async () => {
    const s = await livesSuite({ records: folk([person('Oren', 'copy the old rite'), person('Kest', '')]) });
    await s.reply(['~ npc Kest | trust: down | impact: meaningful | why: You took the ledger from the mill'], ['Kest', 'Oren']);
    await s.reply([], ['Oren']);
    await s.pass(1);
    await s.pass(1, ['Oren']);
    await until(s, /not forgotten/, ['Kest', 'Oren']);
    const at = s.host.store.headIndex();
    assert.deepEqual(beats(s).map(key => key[0]), ['c']);
    // (the step as the version without beats stored it)
    const step = s.host.ctx.chat[at].extra.storySuite.receipts.find(receipt => receipt.type === 'director.pulse');
    const { beats: flag, ...payload } = step.replan.payload;
    assert.deepEqual([flag, payload.lives], [1, 1]);
    step.replan.payload = payload;
    assert.equal((await s.host.turn.reread(at)).ok, true);
    const receipt = s.host.store.receipts().findLast(item => item.receipt.type === 'director.pulse').receipt;
    assert.notEqual(receipt.data.kind, 'CONSEQUENCE');
    assert.doesNotMatch(receipt.summary, /not forgotten/);
    assert.deepEqual(beats(s), [], 'no mark');
    assert.ok(s.same(), 'a rebuild gives the same');
}));

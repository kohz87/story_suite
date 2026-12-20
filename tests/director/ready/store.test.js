// What a reply is asked, as stored (modules/director/ready): the row and the slot `now`, the room of 60 rows, the skip reasons without the world pulse,
// and swipes, deletes, a rewind, a Re-read and a rebuild equal live.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHost } from '../../../testkit/index.js';
import { createModule, PARTS } from '../../../modules/director/module.js';
import { readyDomain } from '../../../modules/director/ready/domain.js';
import { skipFor, foesKept } from '../../../modules/director/ready/skip.js';

// The real part with a hook that asks as told: `asks` holds the payloads of the next replies.
async function open() {
    const asks = [];
    const parts = PARTS.map(([name, part]) => (name === 'ready' ? [name, { ...part, hooks: { beforeGenerate: (view, info) => (info.commit === false || !asks.length ? undefined : { commands: [{ type: 'director.ready.ask', payload: { at: view.chat.length - (info.type === 'swipe' ? 1 : 0), ...asks.shift() } }] }) } }] : [name, part]));
    const host = await createHost({ modules: [createModule({ parts })] });
    const ready = () => host.head().domains.ready;
    const same = why => { const live = JSON.stringify(host.head().domains); host.store.rebuild(); assert.equal(JSON.stringify(host.head().domains), live, why); };
    return { host, asks, ready, same, now: () => ready()?.now?.[0], rows: () => Object.values(ready()?.rows ?? {}) };
}
const A = { person: 'npc_a', note: 'sec_aaaaaaaa' };
const B = { person: 'npc_b', note: 'sec_bbbbbbbb' };

test('a row for a reply asked, `now` for every reply; nothing stored in a chat never asked; nothing told to the narrator', async () => {
    const s = await open();
    await s.host.send('Hello.', 'Hi.');
    assert.equal(s.ready(), undefined, 'off: no slice at all');
    s.asks.push(A, { why: 'wait' });
    await s.host.send('One.', 'Reply.');
    const [id] = Object.keys(s.ready().rows);
    assert.deepEqual(s.rows(), [{ ...A, day: null, turn: 1, out: null }]);
    assert.deepEqual({ ...s.now(), sid: typeof s.now().sid }, { at: 4, sid: 'string', turn: 1, clock: null, row: id });
    assert.deepEqual(readyDomain.validate(s.ready()), []);
    assert.equal(s.host.store.untold().some(receipt => receipt.type === 'director.ready.ask'), false);
    await s.host.send('Two.', 'Reply.');
    assert.deepEqual([s.now().turn, s.now().row, s.now().why, s.rows().length], [2, null, 'wait', 1]);
    s.same('rebuild');
});

test('swipe, Re-read, middle delete, the first asked reply deleted, and a rewind: the later rows stand, and all equal live', async () => {
    const s = await open();
    s.asks.push(A, B, A, B, A);
    await s.host.send('One.', 'Reply one.');
    await s.host.send('Two.', 'Reply two.');
    const sid = s.now().sid;
    await s.host.swipe('Reply two, again.');
    assert.deepEqual(s.rows().map(row => [row.person, row.turn]), [['npc_a', 1], ['npc_a', 2]], 'the swipe has its own ask');
    assert.notEqual(s.now().sid, sid);
    await s.host.send('Three.', 'Reply three.');
    await s.host.send('Four.', 'Reply four.');
    s.same('swipe');
    const before = JSON.stringify(s.ready());
    assert.equal((await s.host.turn.reread(s.host.store.headIndex())).ok, true);
    assert.equal(JSON.stringify(s.ready().rows).replace(/rd_\w+/g, 'rd'), JSON.stringify(JSON.parse(before).rows).replace(/rd_\w+/g, 'rd'), 'a Re-read keeps what was asked');
    s.same('Re-read');
    await s.host.st.deleteMessage(2);   // the first asked reply (0 is the greeting)
    assert.deepEqual(s.rows().map(row => row.turn), [2, 3, 4]);
    s.same('first asked reply deleted');
    await s.host.st.deleteMessage(5);
    assert.deepEqual(s.rows().map(row => row.turn), [2, 4]);
    s.same('middle delete');
    assert.deepEqual(readyDomain.validate(s.ready()), []);
    await s.host.st.deleteMessage(s.host.ctx.chat.length - 1);
    s.same('rewind');
});

test('at most 60 rows: the oldest go', async () => {
    const s = await open();
    for (let i = 0; i < 63; i += 1) s.asks.push(i % 2 ? A : B);
    for (let i = 0; i < 63; i += 1) await s.host.send('On.', 'On.');
    const turns = s.rows().map(row => row.turn).sort((a, b) => a - b);
    assert.deepEqual([turns.length, turns[0], turns.at(-1)], [60, 4, 63]);
    assert.deepEqual(readyDomain.validate(s.ready()), []);
    s.same('rebuild');
    for (const [index, why] of [[2, 'the first asked reply, whose row a later one dropped'], [40, 'one in the middle'], [120, 'one that dropped a row itself']]) {
        await s.host.st.deleteMessage(index);
        assert.deepEqual(readyDomain.validate(s.ready()), [], why);
        s.same(why);
    }
});

test('a reply asked more than 60 asks back is deleted: every later ask stands, with no problem, equal live', async () => {
    const s = await open();
    for (let i = 0; i < 70; i += 1) s.asks.push(i % 2 ? A : B);
    for (let i = 0; i < 70; i += 1) await s.host.send('On.', 'On.');
    const last = s.now().row;
    await s.host.st.deleteMessage(6);
    assert.ok(s.ready().rows[last]);
    assert.equal(s.now().row, last);
    assert.deepEqual((s.host.store.problems?.() ?? []).map(item => item.message), []);
    s.same('deleted far back');
    s.asks.push(A);
    await s.host.send('On.', 'On.');
    assert.equal(s.rows().length, 60, 'the next ask trims again');
});

test('rest, jump and fight are known from `now` alone, with the pulse off; no clock is no reason', () => {
    const at = (minutes, more = {}) => ({ domains: { director: { time: { minutes } }, ...more } });
    const rested = minutes => ({ dataModules: { instances: { x: { chat: { fields: { 'rested-at': minutes } } } } } });
    assert.equal(skipFor(at(1000), { clock: 900 }), '');
    assert.equal(skipFor(at(1300), { clock: 900 }), 'jump');
    assert.equal(skipFor(at(1000, rested(950)), { clock: 900 }), 'rest');
    assert.equal(skipFor(at(1000), null), '', 'the first reply knows nothing before it');
    assert.equal(skipFor({ domains: { director: {} } }, { clock: null }), '');
    const foes = { dataModules: { active: { f: { hash: 'h' } }, pins: { h: { definition: { role: 'foes' } } }, instances: { f: { chat: { fields: { foe1: 'Cutpurses', count1: 2, hurt1: 3 } } } } } };
    let before = { clock: 900 };
    const seen = [];
    for (let i = 0; i < 4; i += 1) { seen.push(skipFor(at(900, foes), before)); before = { clock: 900, ...foesKept(at(900, foes), before) }; }
    assert.deepEqual(seen, ['fight', 'fight', '', ''], 'the same foes two replies running are a leftover, as the pulse reads them');
});

test('switched on with no NPC State beside it: nothing is asked, nothing stored, no problem', async () => {
    let live = null;
    const host = await createHost({ modules: [createModule({ host: { settings: id => live?.settings(id) ?? null } })], settings: { modules: { 'story-director': { 'ready.on': true } } } });
    live = host.sdk;
    await host.send('One.', 'Reply.');
    assert.equal(host.head().domains.ready, undefined);
    assert.deepEqual(host.problems?.() ?? [], []);
});

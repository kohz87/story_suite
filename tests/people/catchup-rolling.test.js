// N8 rolling catch-up (owner 17 Nov): each person waits N replies between Refreshes; after a reply at most K people go.
import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.__npcMock = { extensionSettings: {}, context: { chat: [] }, saveSettingsCalls: 0 };
const { createCatchUpPart } = await import('../../modules/people/calls/runtime-catchup.js');
const { pickRolling } = await import('../../modules/people/calls/catchup-pick.js');
const { noteManualRefresh } = await import('../../modules/people/calls/catchup-history.js');
const { useReplySids } = await import('../../modules/people/runtime/runtime-narration-parts/journal-keys.js');
const { recordReadMark } = await import('../../modules/people/runtime/runtime-narration.js');

// A chat of replies with a journal. `every` = N, `people` = K. Each reply names who is in it and has its own ID (hosted; without a host there is no journal).
function rig({ every = 4, people = 1 } = {}) {
    const state = { npcs: [], pendingBackfills: [], captureJournal: [], turn: 0 };
    const chat = [];
    globalThis.__npcMock.context = { chat };
    useReplySids(at => chat[at]?.sid ?? null);
    const deps = {
        readSettings: () => ({ narrationCaptureCatchUp: every, narrationCaptureCatchUpPeople: people }), getChatKey: () => 'chat', getChatState: () => state,
        isHostSwipeActive: () => false, isScanBusy: () => false, persist: () => {}, processPendingBackfills: async () => {}, refreshNpcFromChat: async (id, options) => { options.onCall(); return true; },
    };
    const part = createCatchUpPart({}, deps);
    let n = 0;
    // (a record per person, and the turn the reply handler counts)
    const known = ids => { for (const id of ids) if (!state.npcs.some(npc => npc.id === id)) state.npcs.push({ id, name: `Person ${id}` }); };
    // (the picked Refreshes run after the reply, as live: a take is the story's once its call is sent)
    // (`said`: who the reply's story text names; the older tests name everyone who is here, so the quiet-person rule does not come into them)
    const next = async (present, said = present) => {
        const at = chat.length;
        chat.push({ name: 'Narrator', mes: `reply ${n += 1} ${said.map(id => `Person ${id}`).join(' and ')}`, is_user: false, sid: `s${n}` });
        known(present);
        state.turn += 1;
        const due = part.noteCaptureCatchUp('chat', present, at);
        await part.runCaptureCatchUp('chat', due, 0, at);
        return due;
    };
    return { state, chat, part, next, manual: id => noteManualRefresh(state, chat, id) };
}
async function run(r, present, count) {
    const got = [];
    for (let n = 0; n < count; n += 1) got.push(await r.next(present));
    return got;
}

test('pick: nobody is due before they have waited N replies, then one person per reply, 3 of every 4 replies (N=4, K=1)', async () => {
    const r = rig();
    assert.deepEqual(await run(r, ['a', 'b', 'c', 'd', 'e'], 9), [[], [], [], ['a'], ['b'], ['c'], [], ['d'], ['e']]);
});

test('pick: N=5, K=1 allows 4 per 5 replies; K=2, N=4 allows 6 per 4 and 2 per reply', async () => {
    const five = rig({ every: 5 });
    const taken = (await run(five, 'abcdefgh'.split(''), 14)).map(list => list.length);
    for (let from = 0; from + 5 <= taken.length; from += 1) assert.ok(taken.slice(from, from + 5).reduce((a, b) => a + b, 0) <= 4, `window at ${from}`);
    assert.ok(taken.some(count => count === 1) && taken.every(count => count <= 1));
    const two = rig({ people: 2 });
    const counts = (await run(two, 'abcdefghij'.split(''), 14)).map(list => list.length);
    assert.ok(counts.every(count => count <= 2));
    for (let from = 0; from + 4 <= counts.length; from += 1) assert.ok(counts.slice(from, from + 4).reduce((a, b) => a + b, 0) <= 6);
    assert.ok(counts.includes(2));
});

test('pick: a person not seen in the last N replies is never taken, and one seen only in the current reply can be', async () => {
    const r = rig({ every: 2 });
    await run(r, ['gone'], 2);   // seen early, then away
    const later = await run(r, ['a'], 4);
    assert.ok(!later.flat().includes('gone'));
    assert.ok(later.flat().includes('a'));
});

test('pick: overdue (3N replies, 12 at the default) jumps the queue, longest-waiting first, ahead of the most seen', () => {
    const quiet = Array.from({ length: 14 }, () => ({ seen: ['busy'], took: [], manual: [] }));
    quiet[0].seen = ['busy', 'rare'];
    quiet[9].took = ['busy'];   // busy: last Refreshed 5 replies ago (eligible, not overdue); `rare` never (waited 15)
    const history = [...quiet, { seen: ['busy', 'rare'], took: [], manual: [] }];
    assert.deepEqual(pickRolling(named(history), 4, 1), ['rare'], 'overdue first although busy was seen 4 times');
    assert.deepEqual(pickRolling(named(history), 4, 2), ['rare', 'busy']);
    const two = [...Array.from({ length: 14 }, () => ({ seen: [], took: [], manual: [] })), { seen: ['x', 'y'], took: [], manual: [] }];
    two[0].seen = ['x', 'y'];
    two[1].manual = ['y'];   // both overdue; x has waited longer (never) than y (13)
    assert.deepEqual(pickRolling(named(two), 4, 1), ['x'], 'longest-waiting first');
});

test('pick: otherwise the most seen in the last N replies; ties go to the one refreshed longest ago, then by id', () => {
    const base = Array.from({ length: 6 }, () => ({ seen: [], took: [], manual: [] }));
    const h = base.map(item => ({ ...item }));
    h[2].took = ['b']; h[1].took = ['c'];   // b 4 ago... c 5 ago (they are the only ones refreshed)
    h[3].seen = ['a', 'b', 'c', 'm']; h[4].seen = ['a', 'b', 'c', 'm']; h[5].seen = ['a', 'b', 'c', 'm', 'z'];
    h[2].seen = ['m'];
    h[0].seen = ['a', 'b', 'c', 'm'];   // present from the first reply, never Refreshed (m, a: waited 6)
    // seen in the last 4 replies (idx 2-5): m 4, a 3, b 3, c 3, z 1. m has waited 6 (never), a 6, b 3 (not eligible), c 4 (eligible).
    assert.deepEqual(pickRolling(named(h), 4, 1), ['m'], 'most seen');
    const tie = h.map(item => ({ ...item, seen: [...item.seen].filter(id => id !== 'm') }));
    // a 3 (waited 6), c 3 (waited 4): the same count, a has waited longest.
    assert.deepEqual(pickRolling(named(tie), 4, 1), ['a']);
    assert.deepEqual(pickRolling(named(tie), 4, 2), ['a', 'c'], 'b is not due yet');
});

test('pick: the people left over keep their place and lead next time', async () => {
    const r = rig({ every: 4, people: 1 });
    const first = await run(r, ['a', 'b', 'c'], 4);   // reply 4: a goes; b, c wait
    assert.deepEqual(first[3], ['a']);
    assert.deepEqual(await r.next(['a', 'b', 'c']), ['b'], 'the next reply: b (leads over c by id, and nobody was pushed back)');
    assert.deepEqual(await r.next(['a', 'b', 'c']), ['c'], 'c was skipped twice and still goes next');
});

test('manual Refresh: A refreshed at reply 1 is next eligible at reply 5 (N=4), others can go meanwhile', async () => {
    const r = rig();
    await run(r, ['d', 'e', 'a'], 1);
    r.manual('a');   // after reply 1
    const rest = await run(r, ['a', 'd', 'e'], 8);   // replies 2..9
    const flat = rest.flat();
    assert.ok(rest[0].length === 0 && rest[1].length === 0, 'replies 2 and 3: still inside the first wait');
    assert.ok(!rest.slice(0, 3).flat().includes('a'), 'A is not taken before reply 5');
    assert.ok(rest.findIndex(list => list.includes('a')) + 2 >= 5, 'and not before reply 5');
    assert.ok(flat.includes('d') && flat.includes('e'));
});

// (Hand-built histories: everyone seen is also named, as the older tests of the picker meant; the quiet-person rule has its own tests below.)
const named = history => history.map(reply => ({ ...reply, news: reply.seen }));

// The store gives back an earlier reply's records and turn (a swipe, a rewind); a reload gives back the records and turn alone, with no journal.
const stored = state => structuredClone({ npcs: state.npcs, turn: state.turn, refreshMarks: state.refreshMarks ?? null });

test('a swipe, a swipe back and a rewind pick from the records of the reply before, as live did', async () => {
    const r = rig();
    await run(r, ['a', 'b', 'c'], 4);
    const before = stored(r.state);
    const first = await r.next(['a', 'b', 'c']);
    const after = stored(r.state);
    Object.assign(r.state, structuredClone(before));
    r.chat.pop();
    assert.deepEqual(await r.next(['a', 'b', 'c']), first, 'the new swipe decides what the old one did');
    Object.assign(r.state, structuredClone(after));
    assert.deepEqual(r.part.noteCaptureCatchUp('chat', ['a', 'b', 'c'], r.chat.length - 1), first, 'asked again on the same reply: the same answer');
});

test('a reload loses the journal and nothing else: the counts go on, also with a reload after every second reply', async () => {
    const steady = rig();
    const live = await run(steady, ['a', 'b', 'c'], 12);
    const r = rig();
    const got = [];
    for (let n = 0; n < 12; n += 1) {
        if (n && n % 2 === 0) { const kept = stored(r.state); Object.assign(r.state, kept, { captureJournal: [] }); }
        got.push(await r.next(['a', 'b', 'c']));
    }
    assert.deepEqual(got, live);
});

test('hiding every earlier reply changes no pick', async () => {
    const steady = rig();
    const live = await run(steady, ['a', 'b', 'c'], 9);
    const r = rig();
    const got = [];
    for (let n = 0; n < 9; n += 1) { got.push(await r.next(['a', 'b', 'c'])); for (const message of r.chat) message.is_system = true; }
    assert.deepEqual(got, live);
});

test('an edited Re-read keeps the reply\'s journal marks', async () => {
    const r = rig();
    await run(r, ['a', 'b', 'c'], 4);
    const last = r.chat.length - 1;
    const original = r.chat[last].mes;
    for (const text of ['grown '.repeat(40), 'x']) {
        r.chat[last].mes = text;
        assert.ok(recordReadMark(r.state, r.chat, last).roll?.took, 'the edited reply keeps its marks');
        r.chat[last].mes = original;
        recordReadMark(r.state, r.chat, last);
    }
});

test('a newcomer in a long chat waits N replies from their first reply, not overdue and not ahead of the others (N=4, K=1)', () => {
    const history = Array.from({ length: 30 }, () => ({ seen: ['b'], took: [], manual: [] }));
    history[20].took = ['b'];   // b: Refreshed 10 replies ago, due and not overdue
    history.push({ seen: ['z', 'b'], took: [], manual: [] });
    assert.deepEqual(pickRolling(named(history), 4, 1), ['b'], 'z has been seen for one reply');
    const later = [...history, ...Array.from({ length: 3 }, () => ({ seen: ['z'], took: [], manual: [] }))];
    assert.ok(pickRolling(named(later), 4, 3).includes('z'), 'after N replies seen, z is due like anyone');
    assert.ok(!pickRolling(named(history.slice(0, 31).concat({ seen: ['z'], took: [], manual: [] })), 4, 3).includes('z'), 'two replies seen: not yet');
});

test('news: a quiet present person who was Refreshed is passed over, the next one gets the slot, and they keep waiting (N=4, K=1)', async () => {
    const r = rig();
    const first = await run(r, ['a', 'b'], 4);   // both named; a goes at reply 4
    assert.deepEqual(first[3], ['a']);
    // a and b are both here from now on, but only b is named: a was Refreshed and has had no news since
    const got = [];
    for (let n = 0; n < 8; n += 1) got.push(await r.next(['a', 'b'], ['b']));
    assert.ok(!got.flat().includes('a'), 'a is passed over while quiet');
    assert.ok(got.flat().includes('b'), 'b, who is named, is Refreshed again');
});

test('news: the first Refresh is never skipped, and a quiet person named again is eligible', async () => {
    const r = rig({ every: 2 });
    const first = await run(r, ['a'], 2).then(list => list.flat());
    assert.deepEqual(first, ['a'], 'never Refreshed, never named: taken at once');
    const quiet = [];
    for (let n = 0; n < 5; n += 1) quiet.push(...await r.next(['a'], []));
    assert.deepEqual(quiet, [], 'Refreshed once, not named since');
    assert.deepEqual(await r.next(['a'], ['a']), ['a'], 'named again: eligible');
});

test('news: an alias counts, whole words only, case ignored; the lines of the reply count too', async () => {
    const r = rig({ every: 2 });
    await run(r, ['a'], 2);   // a Refreshed at reply 2
    r.state.npcs[0].aliases = ['Old Wen'];
    assert.deepEqual(await r.next(['a'], []), [], 'quiet');
    const at = r.chat.length;
    r.chat.push({ name: 'Narrator', mes: 'the Oldwens came', is_user: false, sid: 'sx' });
    r.state.turn += 1;
    assert.deepEqual(r.part.noteCaptureCatchUp('chat', ['a'], at), [], 'a part of a longer word does not count');
    r.chat.push({ name: 'Narrator', mes: 'old WEN laughed', is_user: false, sid: 'sy' });
    r.state.turn += 1;
    assert.deepEqual(r.part.noteCaptureCatchUp('chat', ['a'], at + 1), ['a']);
    r.chat.push({ name: 'Narrator', mes: 'nobody here', is_user: false, sid: 'sz' });
    r.state.turn += 1;
    assert.deepEqual(r.part.noteCaptureCatchUp('chat', ['a'], at + 2), [], 'the take above counts as a Refresh and nobody is named since');
});

test('news: the picker passes over a Refreshed person with no news after their Refresh, and never one with none in reach', () => {
    const history = Array.from({ length: 8 }, () => ({ seen: ['a', 'b'], took: [], manual: [], news: [] }));
    history[1].took = ['a'];
    assert.deepEqual(pickRolling(history, 4, 2), ['b'], 'a: Refreshed, no news since; b: never Refreshed');
    history[1].news = ['a'];
    assert.deepEqual(pickRolling(history, 4, 2), ['b'], 'news in the same reply as the Refresh was read by it');
    history[5].news = ['a'];
    assert.deepEqual(pickRolling(history, 4, 2), ['b', 'a'], 'news after the Refresh: eligible again');
    history[3].manual = ['b'];
    assert.deepEqual(pickRolling(history, 4, 2), ['a'], 'a manual Refresh is a Refresh too');
});

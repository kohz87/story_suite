// The later fill's rules: who is due and when, what a swipe and a delete do to the record's counts, the budget it shares with the rolling Refresh, and the cut answer.
import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.__npcMock = { extensionSettings: {}, context: { chat: [], name1: 'Kazuma' }, saveSettingsCalls: 0 };   // the host stubs read it when the imports load
const { createCatchUpPart } = await import('../../modules/people/calls/runtime-catchup.js');
const { FILL_LATER_REPLIES, markFillLater, noteFillPresence, pickFillLater } = await import('../../modules/people/calls/fill-later.js');
const { emptyProfileFields, narrowToProfileFields } = await import('../../modules/people/calls/fill-later-scope.js');
const { noteReply } = await import('../../modules/people/calls/refresh-marks.js');
const { marksFor } = await import('../../modules/people/calls/refresh-marks-store.js');
const { useReplySids } = await import('../../modules/people/runtime/runtime-narration-parts/journal-keys.js');
const chat = () => globalThis.__npcMock.context.chat;
useReplySids(at => chat()[at]?.sid ?? null);
let sids = 0;
const reply = (mes = 'A reply.') => { chat().push({ name: 'Narrator', mes, is_user: false, sid: `s${sids += 1}` }); return chat().length - 1; };
const person = (id, extra = {}) => ({ id, name: id, aliases: [], archived: false, background: '', personality: '', ...extra });
const fresh = (...npcs) => { chat().length = 0; return { npcs, pendingBackfills: [], turn: 0 }; };
// One reply with `here` in it (`turn` goes up, as the reply handler does); the person due after it is marked, as the catch-up does.
function step(state, here, mes) {
    const at = reply(mes);
    state.turn += 1;
    const counted = noteFillPresence(state, chat(), at, here);
    const due = pickFillLater(state, counted, 'Kazuma');
    // (the call is sent: the fields are asked)
    if (due) { markFillLater(state, chat(), at, due.id, due.fields); noteReply(state, { fill: { [due.id]: due.fields } }); }
    return due;
}

test('due on the 3rd reply after the meeting, for the empty fields only, and asked once however long the chat grows', () => {
    const state = fresh(person('a', { personality: 'Quiet.' }));
    assert.equal(FILL_LATER_REPLIES, 3);
    assert.deepEqual([1, 2, 3].map(() => step(state, ['a'])), [null, null, null]);
    assert.deepEqual(step(state, ['a']), { id: 'a', fields: ['background'] });
    for (let at = 0; at < 120; at += 1) assert.equal(step(state, ['a']), null);
    assert.deepEqual(marksFor(state, 'a').asked, ['background'], 'kept with the people');
});

test('replies without them do not count, and an NPC State line that names them does', () => {
    const state = fresh(person('a', { name: 'Mira Deep' }));
    step(state, ['a']);
    for (let at = 0; at < 5; at += 1) assert.equal(step(state, []), null);
    assert.equal(step(state, [], 'Talk of her.\n<Changes>\n~ npc Mira | mood: calm\n</Changes>'), null);
    assert.equal(step(state, [], '+ milestone Mira Deep — a promise was kept'), null);
    assert.equal(step(state, [], 'Mira is only spoken of.'), null, 'prose alone is no line');
    assert.deepEqual(step(state, [], '~ taste Mira Deep | likes: tea'), { id: 'a', fields: ['background', 'personality'] });
});

// A swipe and a rewind reach NPC State as the store's records of an earlier reply (turn and marks together).
test('rewinding past the reply that asked asks again; the records of a reply that asked do not', () => {
    const state = fresh(person('a'));
    for (let n = 0; n < 3; n += 1) step(state, ['a']);
    const before = structuredClone(state);
    assert.ok(step(state, ['a']));
    const asked = structuredClone(state);
    Object.assign(state, structuredClone(before));
    assert.ok(step(state, ['a']), 'swiped or deleted: the mark went with it');
    Object.assign(state, asked);
    assert.equal(step(state, ['a']), null, 'swiped back: still asked');
});

test('replies hidden afterwards stay counted, and what was asked stays asked', () => {
    const state = fresh(person('a'));
    const hide = () => { for (const message of chat()) message.is_system = true; };
    for (let n = 0; n < 3; n += 1) { step(state, ['a']); hide(); }
    assert.ok(step(state, ['a']), 'counted though hidden');
    for (let n = 0; n < 8; n += 1) { hide(); assert.equal(step(state, ['a']), null); }
});

test('marks from a later turn than the story has (a dossier from a longer chat) count nothing', () => {
    const state = fresh(person('a'));
    state.refreshMarks = { a: { here: 9, last: 400, took: [400], seen: [399], since: 399 } };
    assert.deepEqual([1, 2, 3].map(() => step(state, ['a'])), [null, null, null]);
    assert.ok(step(state, ['a']));
});

test('nobody dead, archived, minor, the reader\'s own character, locked or waiting for a backfill is picked', () => {
    for (const extra of [{ archived: true }, { minor: true }, { lifeState: 'deceased', lifeStateCertainty: 'explicit' }, { name: 'Kazuma' }, { manualProfileFields: ['background', 'personality'] }]) {
        const state = fresh(person('a', extra));
        for (let n = 0; n < 6; n += 1) assert.equal(step(state, ['a']), null, JSON.stringify(extra));
    }
    const state = fresh(person('a'));
    state.pendingBackfills = [{ npcId: 'a' }];
    for (let n = 0; n < 6; n += 1) assert.equal(step(state, ['a']), null);
    state.pendingBackfills = [];
    assert.ok(step(state, ['a']));
});

function part(state, settings, refresh = async () => true, traces = [], deps = {}) {
    const made = createCatchUpPart({}, {
        diagnosticStore: { record: (key, row) => traces.push(row) },
        readSettings: () => ({ autoScan: true, fillEmptyProfileLater: true, narrationCaptureCatchUp: 50, narrationCaptureCatchUpPeople: 1, ...settings }),
        getChatKey: () => 'chat', getChatState: () => state, isHostSwipeActive: () => false, isScanBusy: () => false, persist: () => {}, processPendingBackfills: async () => 0, refreshNpcFromChat: refresh, ...deps,
    });
    // (the reply handler counts the turn, then asks the catch-up)
    return { ...made, noteCaptureCatchUp: (key, ids, at, options) => { if (options?.sameReply !== true) state.turn += 1; return made.noteCaptureCatchUp(key, ids, at, options); } };
}
const roll = (state, at) => state.captureJournal.find(entry => entry.key === `sid:${chat()[at].sid}`)?.roll;

test('it takes one of the rolling Refresh\'s slots, first, and waits when the window has none left', () => {
    const full = person('b', { background: 'x', personality: 'y' });
    const state = fresh(person('a'), full);
    const { noteCaptureCatchUp } = part(state, { narrationCaptureCatchUp: 2 });
    const due = [];
    for (let n = 0; n < 8; n += 1) { const at = reply(); due.push(noteCaptureCatchUp('chat', ['a', 'b'], at, { fill: true })); }
    due.forEach(list => assert.ok(list.length <= 1, 'one slot a reply'));
    for (let at = 1; at < due.length; at += 1) assert.ok(due[at - 1].length + due[at].length <= 1, 'one in any 2 replies');
    assert.equal(state.captureJournal.filter(entry => entry.roll?.fill?.a).length, 1);
});

test('with the fill off, or Refresh every at 0, nothing is asked; at 0 nothing is counted at all', () => {
    for (const [settings, options] of [[{ fillEmptyProfileLater: false }, { fill: true, rolling: false }], [{ narrationCaptureCatchUp: 0 }, { fill: true }], [{ narrationCaptureCatchUp: 0 }, { fill: true, rolling: false }]]) {
        const state = fresh(person('a'));
        const { noteCaptureCatchUp } = part(state, settings);
        for (let n = 0; n < 6; n += 1) assert.deepEqual(noteCaptureCatchUp('chat', ['a'], reply(), options), [], JSON.stringify(settings));
        assert.equal(state.captureJournal, undefined);
        assert.equal(state.refreshMarks, undefined);
    }
});

test('with background scans, a person the scan already took on this reply gets no narrow fill', () => {
    const state = fresh(person('a'));
    const { noteCaptureCatchUp } = part(state, { narrationCaptureCatchUp: 4 });
    for (let n = 0; n < 3; n += 1) assert.deepEqual(noteCaptureCatchUp('chat', ['a'], reply(), { fill: true, rolling: false }), []);
    const at = reply();
    assert.deepEqual(noteCaptureCatchUp('chat', ['a'], at), [], 'the scan\'s rolling look: seen for one reply only');
    roll(state, at).took = ['a'];
    state.refreshMarks = { a: { ...marksFor(state, 'a'), took: [state.turn] } };
    assert.deepEqual(noteCaptureCatchUp('chat', ['a'], at, { fill: true, rolling: false, sameReply: true }), []);
    assert.equal(roll(state, at).fill, undefined);
});

// One due fill, run through runCaptureCatchUp with a Refresh that behaves as `how` says.
async function ran(how) {
    const state = fresh(person('a'));
    const traces = [];
    const { noteCaptureCatchUp, runCaptureCatchUp } = part(state, {}, async (id, options) => {
        if (how !== 'not sent') options.onCall();
        if (how === 'failed') options.onFailed();
        if (how === 'nothing') options.onNothing();
        return how === 'nothing' || how === 'wrote';
    }, traces);
    let at = 0;
    let due = [];
    for (let n = 0; n < 4; n += 1) { at = reply(); due = noteCaptureCatchUp('chat', ['a'], at, { fill: true }); }
    assert.deepEqual(due, ['a']);
    state.pendingBackfills = [{ npcId: 'a', reason: 'repair' }];   // queued while the fill waits to run
    await runCaptureCatchUp('chat', due, 0, at);
    return { state, at, traces };
}

test('a fill whose call was sent stays asked, failed or discarded; only one that never asked the model is given back', async () => {
    for (const [how, kept] of [['not sent', false], ['failed', true], ['discarded', true], ['nothing', true], ['wrote', true]]) {
        const { state, at } = await ran(how);
        assert.equal(Boolean(roll(state, at).fill.a), kept, how);
        assert.equal(roll(state, at).took.includes('a'), kept, how);
        assert.deepEqual(marksFor(state, 'a').asked, kept ? ['background', 'personality'] : undefined, how);
        assert.equal(Boolean(marksFor(state, 'a').took), kept, how);
    }
});

test('a narrow fill never clears a queued full repair', async () => {
    for (const how of ['wrote', 'nothing']) assert.deepEqual((await ran(how)).state.pendingBackfills, [{ npcId: 'a', reason: 'repair' }], how);
});

test('a skipped, failed, discarded or empty automatic Refresh leaves a Diagnostics line; one that wrote leaves none', async () => {
    const expected = { 'not sent': /^later fill skipped before the call/, failed: /^later fill failed/, discarded: /^later fill discarded/, nothing: /^later fill wrote nothing/ };
    for (const [how, pattern] of Object.entries(expected)) {
        const { traces, at } = await ran(how);
        assert.equal(traces.length, 1, how);
        assert.match(traces[0].type, pattern);
        assert.ok(traces[0].type.length <= 80, 'the store cuts a type at 80 characters');
        assert.deepEqual([traces[0].npcIds, traces[0].sourceMessageId], [['a'], at]);
    }
    assert.deepEqual((await ran('wrote')).traces, []);
});

test('with background scans and Auto scan off the fill makes no call and counts nothing; the rolling Refresh\'s own replies still fill', () => {
    const off = fresh(person('a'));
    const { noteCaptureCatchUp } = part(off, { autoScan: false });
    for (let n = 0; n < 8; n += 1) assert.deepEqual(noteCaptureCatchUp('chat', ['a'], reply(), { fill: true, rolling: false }), []);
    assert.equal(off.captureJournal, undefined);
    assert.equal(off.refreshMarks, undefined);
    const onePass = fresh(person('a'));
    const hosted = part(onePass, { autoScan: false });
    const due = Array.from({ length: 4 }, () => hosted.noteCaptureCatchUp('chat', ['a'], reply(), { fill: true }));
    assert.deepEqual(due.at(-1), ['a']);
});

// One person due a fill, picked and not yet run. `chatNow` is the open chat; the Refresh sends its call unless `sends` is false.
function waiting(state, chatNow = { key: 'chat' }) {
    const stored = [];
    const made = part(state, {}, async (id, options) => { options.onCall(); return true; }, [], { getChatKey: () => chatNow.key, persist: () => stored.push(structuredClone(state.refreshMarks ?? null)) });
    let at = 0;
    let due = [];
    for (let n = 0; n < 4; n += 1) { at = reply(); due = made.noteCaptureCatchUp('chat', ['a'], at, { fill: true }); }
    assert.deepEqual(due, ['a']);
    return { ...made, at, due, stored, chatNow };
}

test('a pick stores nothing until its call is sent, and the next reply still counts it as taken and asked', async () => {
    const state = fresh(person('a'));
    const one = waiting(state);
    assert.deepEqual([marksFor(state, 'a').took, marksFor(state, 'a').asked], [undefined, undefined]);
    assert.deepEqual(roll(state, one.at).fill, { a: ['background', 'personality'] }, 'the running Refresh reads this');
    assert.deepEqual(one.noteCaptureCatchUp('chat', ['a'], reply(), { fill: true }), [], 'not picked twice while it waits');
    await one.runCaptureCatchUp('chat', one.due, 0, one.at);
    assert.deepEqual([marksFor(state, 'a').took, marksFor(state, 'a').asked], [[state.turn - 1], ['background', 'personality']]);
    assert.deepEqual(one.stored.at(-1).a.asked, ['background', 'personality'], 'and saved');
});

test('a chat switch before the call leaves no mark and gives the slot back: the field is asked for on return', async () => {
    const state = fresh(person('a'));
    const one = waiting(state);
    one.chatNow.key = 'another';
    await one.runCaptureCatchUp('chat', one.due, 0, one.at);
    assert.deepEqual([marksFor(state, 'a').took, marksFor(state, 'a').asked], [undefined, undefined]);
    assert.deepEqual([roll(state, one.at).took, roll(state, one.at).fill], [[], {}], 'a replay finds none either');
    assert.ok(one.stored.every(map => !map?.a?.asked && !map?.a?.took), 'nothing was ever saved');
    one.chatNow.key = 'chat';
    assert.deepEqual(one.noteCaptureCatchUp('chat', ['a'], reply(), { fill: true }), ['a']);
});

test('the answer is cut to the asked fields, with their quotes only', () => {
    assert.deepEqual(emptyProfileFields({ background: ' ', personality: '', manualProfileFields: ['personality'] }), ['background']);
    const parsed = { npcs: [{ id: 'a', name: 'a', background: 'B', personality: 'P', mood: 'm', memories: ['x'] }], profile_updates: [{ id: 'a', speech: 's', background: 'B', evidence: { background: ['q'], speech: ['q'] } }], keyRelationshipEdges: [{}], secretEvents: [1] };
    assert.equal(narrowToProfileFields(parsed, ['background']), true);
    assert.deepEqual(parsed, { npcs: [{ id: 'a', name: 'a', background: 'B' }], profileUpdates: [{ id: 'a', background: 'B', evidence: { background: ['q'] } }], keyRelationshipEdges: [] });
    assert.equal(narrowToProfileFields({ npcs: [{ id: 'a', mood: 'm' }] }, ['background']), false);
});

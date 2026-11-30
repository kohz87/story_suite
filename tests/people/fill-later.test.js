// The later fill's rules: who is due and when, what a swipe and a delete do to the marks, the budget it shares with the rolling Refresh, and the cut answer.
import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.__npcMock = { extensionSettings: {}, context: { chat: [], name1: 'Kazuma' }, saveSettingsCalls: 0 };   // the host stubs read it when the imports load
const { createCatchUpPart } = await import('../../modules/people/calls/runtime-catchup.js');
const { FILL_LATER_REPLIES, markFillLater, noteFillPresence, pickFillLater } = await import('../../modules/people/calls/fill-later.js');
const { emptyProfileFields, narrowToProfileFields } = await import('../../modules/people/calls/fill-later-scope.js');
const { useReplySids } = await import('../../modules/people/runtime/runtime-narration-parts/journal-keys.js');
const chat = () => globalThis.__npcMock.context.chat;
useReplySids(at => chat()[at]?.sid ?? null);
let sids = 0;
const reply = (mes = 'A reply.') => { chat().push({ name: 'Narrator', mes, is_user: false, sid: `s${sids += 1}` }); return chat().length - 1; };
const person = (id, extra = {}) => ({ id, name: id, aliases: [], archived: false, background: '', personality: '', ...extra });
const fresh = (...npcs) => { chat().length = 0; return { npcs, pendingBackfills: [] }; };
// One reply with `here` in it; the person due after it is marked, as the catch-up does.
function step(state, here, mes) {
    const at = reply(mes);
    noteFillPresence(state, chat(), at, here);
    const due = pickFillLater(state, chat(), at, 'Kazuma');
    if (due) markFillLater(state, chat(), at, due.id, due.fields);
    return due;
}

test('due on the 3rd reply after the meeting, for the empty fields only, and asked once however long the chat grows', () => {
    const state = fresh(person('a', { personality: 'Quiet.' }));
    assert.equal(FILL_LATER_REPLIES, 3);
    assert.deepEqual([1, 2, 3].map(() => step(state, ['a'])), [null, null, null]);
    assert.deepEqual(step(state, ['a']), { id: 'a', fields: ['background'] });
    for (let at = 0; at < 120; at += 1) assert.equal(step(state, ['a']), null);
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

test('deleting or swiping away the reply that asked asks again; swiping back does not', () => {
    const state = fresh(person('a'));
    for (let n = 0; n < 3; n += 1) step(state, ['a']);
    assert.ok(step(state, ['a']));
    const asked = chat().pop();
    assert.ok(step(state, ['a']), 'deleted: the mark went with it');
    chat().pop();
    chat().push(asked);
    assert.equal(step(state, ['a']), null, 'swiped back: still asked');
});

test('replies SillyTavern hid still count and still remember what was asked; SillyTavern\'s own notes count nothing', () => {
    const state = fresh(person('a'));
    const hide = () => { for (const message of chat()) message.is_system = true; };
    for (let n = 0; n < 3; n += 1) { step(state, ['a']); hide(); }
    assert.ok(step(state, ['a']), 'counted though hidden');
    hide();
    for (let n = 0; n < 8; n += 1) { assert.equal(step(state, ['a']), null, 'asked once though the reply that asked is hidden'); hide(); }
    for (const message of chat()) message.extra = { type: 'narrator' };
    assert.equal(step(state, ['a']), null, 'only notes behind: the count starts over');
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

function part(state, settings, refresh = async () => true) {
    return createCatchUpPart({}, {
        readSettings: () => ({ fillEmptyProfileLater: true, narrationCaptureCatchUp: 0, narrationCaptureCatchUpPeople: 1, ...settings }),
        getChatKey: () => 'chat', getChatState: () => state, isHostSwipeActive: () => false, isScanBusy: () => false, persist: () => {}, processPendingBackfills: async () => 0, refreshNpcFromChat: refresh,
    });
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

test('with the setting off, or without the handler asking, nothing is marked', () => {
    for (const [settings, options] of [[{ fillEmptyProfileLater: false }, { fill: true }], [{}, {}]]) {
        const state = fresh(person('a'));
        const { noteCaptureCatchUp } = part(state, settings);
        for (let n = 0; n < 6; n += 1) assert.deepEqual(noteCaptureCatchUp('chat', ['a'], reply(), options), []);
        assert.equal(state.captureJournal, undefined);
    }
});

test('with background scans, a person the scan already took keeps the mark and gets no narrow fill', () => {
    const state = fresh(person('a'), person('b'));
    const { noteCaptureCatchUp } = part(state, { narrationCaptureCatchUp: 1 });
    for (let n = 0; n < 3; n += 1) noteCaptureCatchUp('chat', ['a'], reply(), { fill: true, rolling: false });
    const at = reply();
    assert.deepEqual(noteCaptureCatchUp('chat', ['a'], at), ['a'], 'the scan\'s own Refresh');
    assert.deepEqual(noteCaptureCatchUp('chat', ['a'], at, { fill: true, rolling: false }), []);
    assert.deepEqual([roll(state, at).took, roll(state, at).fill], [['a'], undefined]);
});

test('a Refresh that did not run gives the mark back; one whose call failed keeps it', async () => {
    for (const [failed, kept] of [[false, false], [true, true]]) {
        const state = fresh(person('a'));
        const { noteCaptureCatchUp, runCaptureCatchUp } = part(state, {}, async (id, options) => { if (failed) options.onFillFailed(); return false; });
        let at = 0;
        let due = [];
        for (let n = 0; n < 4; n += 1) { at = reply(); due = noteCaptureCatchUp('chat', ['a'], at, { fill: true }); }
        assert.deepEqual(due, ['a']);
        await runCaptureCatchUp('chat', due, 0, at);
        assert.equal(Boolean(roll(state, at).fill.a), kept);
        assert.equal(roll(state, at).took.includes('a'), kept);
    }
});

test('the answer is cut to the asked fields, with their quotes only', () => {
    assert.deepEqual(emptyProfileFields({ background: ' ', personality: '', manualProfileFields: ['personality'] }), ['background']);
    const parsed = { npcs: [{ id: 'a', name: 'a', background: 'B', personality: 'P', mood: 'm', memories: ['x'] }], profile_updates: [{ id: 'a', speech: 's', background: 'B', evidence: { background: ['q'], speech: ['q'] } }], keyRelationshipEdges: [{}], secretEvents: [1] };
    assert.equal(narrowToProfileFields(parsed, ['background']), true);
    assert.deepEqual(parsed, { npcs: [{ id: 'a', name: 'a', background: 'B' }], profileUpdates: [{ id: 'a', background: 'B', evidence: { background: ['q'] } }], keyRelationshipEdges: [] });
    assert.equal(narrowToProfileFields({ npcs: [{ id: 'a', mood: 'm' }] }, ['background']), false);
});

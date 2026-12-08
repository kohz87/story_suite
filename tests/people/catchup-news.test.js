// Who a reply names for the quiet Refresh (catchup-news.js): first names, names in scripts without spaces, the lines' own text, and a replay of the marks.
import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.__npcMock = { extensionSettings: {}, context: { chat: [] }, saveSettingsCalls: 0 };
const { newsIds, stringsIn } = await import('../../modules/people/calls/catchup-news.js');
const { createCatchUpPart } = await import('../../modules/people/calls/runtime-catchup.js');
const { useReplySids } = await import('../../modules/people/runtime/runtime-narration-parts/journal-keys.js');
const { recordAcceptedCapture } = await import('../../modules/people/runtime/runtime-narration.js');
const { marksFor } = await import('../../modules/people/calls/refresh-marks-store.js');

const cast = [{ id: 'a', name: 'Tamsin Vell' }, { id: 'b', name: 'Tamsin Orre' }, { id: 'c', name: '王小明' }, { id: 'd', name: 'Jo "Red" Kay' }, { id: 'e', name: 'Wenna' }, { id: 'f', name: 'Captain Ysmer' }];

test('news: a first name alone names the person; two people sharing it are both named; part of a longer word is not', () => {
    assert.deepEqual(newsIds([cast[0]], ['Tamsin laughed.']), ['a']);
    assert.deepEqual(newsIds(cast, ['tamsin laughed.']), ['a', 'b']);
    assert.deepEqual(newsIds([cast[0]], ['Tamsins came.']), []);
    assert.deepEqual(newsIds(cast, ['Ysmer nodded.']), ['f'], 'the name after a title');
    assert.deepEqual(newsIds(cast, ['Vell left.']), ['a'], 'a last name');
});

test('news: a name in a script without spaces is found as plain text', () => {
    assert.deepEqual(newsIds(cast, ['王小明说你好']), ['c']);
    assert.deepEqual(newsIds(cast, ['nobody']), []);
});

test('news: the lines are searched by their text, not their JSON (a name after a line break or holding a quote)', () => {
    const parsed = { lines: ['x\nTamsin Vell smiled'], who: 'Jo "Red" Kay' };
    assert.deepEqual(stringsIn(parsed), ['x\nTamsin Vell smiled', 'Jo "Red" Kay']);
    assert.deepEqual(newsIds(cast, [stringsIn(parsed).join('\n')]), ['a', 'b', 'd']);
});

// A chat run live through the catch-up part; the replies' roll entries then rebuild the marks on a fresh state.
function rig(every = 2) {
    const state = { npcs: cast.map(npc => ({ ...npc })), pendingBackfills: [], captureJournal: [], turn: 0 };
    const chat = [];
    globalThis.__npcMock.context = { chat };
    useReplySids(at => chat[at]?.sid ?? null);
    const deps = { readSettings: () => ({ narrationCaptureCatchUp: every, narrationCaptureCatchUpPeople: 1 }), getChatKey: () => 'chat', getChatState: () => state,
        isHostSwipeActive: () => false, isScanBusy: () => false, persist: () => {}, processPendingBackfills: async () => {}, refreshNpcFromChat: async () => true };
    return { state, chat, part: createCatchUpPart({}, deps), deps, every };
}
async function reply(r, mes, parsed) {
    const at = r.chat.length;
    r.chat.push({ name: 'Narrator', mes, is_user: false, sid: `s${at}` });
    if (parsed) recordAcceptedCapture(r.state, r.chat, at, { parsed });
    r.state.turn += 1;
    const due = r.part.noteCaptureCatchUp('chat', ['a', 'c'], at);
    await r.part.runCaptureCatchUp('chat', due, 0, at);
    return due;
}

test('news: a person named only in the parsed lines counts as named', async () => {
    const r = rig();
    await reply(r, 'quiet', null); await reply(r, 'quiet', null);   // (everyone present is Refreshed in the first replies)
    for (let n = 0; n < 4; n += 1) await reply(r, 'nothing', null);
    const before = marksFor(r.state, 'c').news;
    await reply(r, 'nothing', { lines: ['x\n王小明 left', 'x\nWenna'] });
    assert.equal(marksFor(r.state, 'c').news, r.state.turn);
    assert.notEqual(before, r.state.turn);
    // (a one-word name straight after a line break: JSON's escaped \nWenna would hide it)
    assert.equal(marksFor(r.state, 'e').news, r.state.turn);
});

test('news: a replay of the replies\' rolls rebuilds the same marks and so the same picks', async () => {
    const r = rig(3);
    const texts = ['Tamsin sat', 'nothing', '王小明 spoke', 'nothing', 'nothing', 'Tamsin Vell left', 'nothing', 'nothing', 'nothing', '王小明 came'];
    const live = [];
    for (const text of texts) live.push(await reply(r, text, null));
    const fresh = rig(3);
    fresh.state.npcs = r.state.npcs.map(npc => ({ ...npc }));
    const rolls = r.state.captureJournal.map(entry => entry.roll);
    assert.ok(rolls.every(roll => Array.isArray(roll?.news)), 'every reply keeps its news');
    for (const roll of rolls) { fresh.state.turn += 1; await fresh.part.replayCatchUp({ roll }, fresh.state.turn, true); }
    for (const id of ['a', 'b', 'c', 'd']) assert.deepEqual(marksFor(fresh.state, id), marksFor(r.state, id), `marks of ${id}`);
    assert.deepEqual(fresh.state.refreshMarks, r.state.refreshMarks);
});

test('news: a news turn later than the state\'s turn is read as the current turn, not dropped', () => {
    const state = { turn: 15, refreshMarks: { a: { took: [10], news: 20 } } };
    assert.deepEqual(marksFor(state, 'a'), { took: [10], news: 15 });
    assert.deepEqual(marksFor({ turn: 15, refreshMarks: { a: { news: 12 } } }, 'a'), { news: 12 });
});

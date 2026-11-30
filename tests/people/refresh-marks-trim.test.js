// The stored counts hold only what can still be read: old turns, finished fill counts and people the picker never takes go; the picks stay the same.
import test from 'node:test';
import assert from 'node:assert/strict';
import { markRefresh, noteReply, rollHistory } from '../../modules/people/calls/refresh-marks.js';
import { trimmedMarks } from '../../modules/people/calls/refresh-marks-trim.js';
import { pickRolling } from '../../modules/people/calls/catchup-pick.js';
import { peopleState, peopleView } from '../../modules/people/view.js';
import { diff } from '../../core/ops/diff.js';
globalThis.__npcMock = { extensionSettings: {}, context: { chat: [] } };   // the host stubs read it when the import loads
const { noteFillPresence } = await import('../../modules/people/calls/fill-later.js');
const { useReplySids } = await import('../../modules/people/runtime/runtime-narration-parts/journal-keys.js');

const told = id => ({ id, background: 'Born here.', personality: 'Calm.' });
const story = (...npcs) => ({ npcs, candidates: [], dismissed: [], userDismissedGroups: [], socialGraph: {}, portraitAssets: {}, turn: 0 });
function reply(live, ids, take = []) {
    live.turn += 1;
    noteReply(live, { seen: ids, here: ids }, 4);
    for (const id of take) markRefresh(live, id, 'took', { every: 4 });
}

test('someone away keeps only their first sighting, and turns past the lookback go', () => {
    const live = story(told('npc_a'), told('npc_b'));
    reply(live, ['npc_a', 'npc_b'], ['npc_b']);
    reply(live, ['npc_a']);
    while (live.turn < 5) reply(live, ['npc_b']);
    assert.deepEqual(live.refreshMarks.npc_a, { seen: [2], since: 1 });
    reply(live, ['npc_b']);
    assert.deepEqual(live.refreshMarks.npc_a, { since: 1 });
    while (live.turn < 80) reply(live, ['npc_b']);
    assert.deepEqual(live.refreshMarks.npc_b.took, [1], 'turn 1 is the oldest the picker still reads');
    reply(live, ['npc_b']);
    assert.deepEqual(live.refreshMarks, { npc_a: { since: 1 }, npc_b: { seen: [78, 79, 80, 81], since: 1 } });
});

test('here and last go once no empty field is left to ask for; asked stays', () => {
    const live = story({ id: 'npc_a', personality: 'Calm.' });
    reply(live, ['npc_a']);
    assert.equal(live.refreshMarks.npc_a.here, 1);
    noteReply(live, { fill: { npc_a: ['background'] } }, 4);
    assert.deepEqual(live.refreshMarks.npc_a, { seen: [1], since: 1, asked: ['background'] });
    const full = story({ id: 'npc_b' });
    reply(full, ['npc_b']);
    full.npcs[0] = told('npc_b');   // (filled by a scan: the next store drops the fill's count)
    assert.deepEqual(JSON.parse(peopleView(full).refreshMarks).npc_b, { seen: [1], since: 1 });
});

test('archived and dead people are left out, and the cache read back from the store says the same', () => {
    const live = story(told('npc_a'), told('npc_b'), told('npc_c'));
    reply(live, ['npc_a', 'npc_b', 'npc_c']);
    live.npcs[0].archived = true;
    Object.assign(live.npcs[1], { lifeState: 'deceased', lifeStateCertainty: 'explicit' });
    assert.deepEqual(Object.keys(peopleState(peopleView(live)).refreshMarks), ['npc_c']);
    live.refreshMarks = trimmedMarks(live);
    assert.deepEqual(Object.keys(live.refreshMarks), ['npc_c']);
});

// Every mark as the picker read it before any was cut: the last `reach` replies, with a first sighting older than them held at the oldest one.
function uncut(replies, reach) {
    const from = Math.max(0, replies.length - reach);
    const list = replies.slice(from).map(item => ({ ...item, seen: [...item.seen] }));
    for (const id of new Set(replies.slice(0, from).flatMap(item => item.seen))) if (!list[0].seen.includes(id)) list[0].seen.push(id);
    return list;
}

test('a long story picks the same people from the trimmed counts as from every mark', () => {
    const ids = Array.from({ length: 12 }, (_, n) => `npc_${String(n).padStart(2, '0')}`);
    const live = story(...ids.map(told));
    const replies = [];
    for (let turn = 1; turn <= 300; turn += 1) {   // (well past the 20 waits, with long absences: npc_00 leaves for 150 replies)
        live.turn = turn;
        const here = ids.filter((_, n) => (turn + n * n) % (n + 2) === 0 && !(n === 0 && turn > 100 && turn <= 250));
        noteReply(live, { seen: here }, 4);
        replies.push({ seen: here, took: [], manual: [] });
        const due = pickRolling(rollHistory(live, 4), 4, 2);
        assert.deepEqual(due, pickRolling(uncut(replies, 80), 4, 2), `turn ${turn}`);
        for (const id of due) markRefresh(live, id, 'took', { every: 4 });
        replies.at(-1).took = due;
    }
});

test('a reply that changes no count writes no change to the stored string', () => {
    const live = story(told('npc_a'));
    reply(live, ['npc_a'], ['npc_a']);
    const before = peopleView(live);
    live.turn += 1;
    noteReply(live, { seen: [] }, 4);
    assert.deepEqual(diff(before, peopleView(live)).map(op => op.path), ['/turn']);
});

test('with background scans only the later fill counts a reply, and old takes still go', () => {
    const live = story(told('npc_a'));
    const chat = Array.from({ length: 90 }, (_, n) => ({ is_user: false, mes: `Reply ${n}.`, sid: `s${n}` }));
    useReplySids(at => chat[at]?.sid ?? null);
    live.turn = 1;
    markRefresh(live, 'npc_a', 'took', { every: 4 });
    live.turn = 90;
    noteFillPresence(live, chat, 89, ['npc_a'], 4);
    assert.deepEqual(live.refreshMarks, {});
});

test('someone back after longer than the lookback is still overdue, as their first sighting says', () => {
    const live = story(told('npc_a'), told('npc_b'), told('npc_c'));
    reply(live, ['npc_a']);
    while (live.turn < 99) reply(live, ['npc_b', 'npc_c'], [live.turn % 2 ? 'npc_b' : 'npc_c']);   // (the others are refreshed as they go)
    reply(live, ['npc_a', 'npc_b', 'npc_c']);
    assert.equal(pickRolling(rollHistory(live, 4), 4, 2)[0], 'npc_a');
});

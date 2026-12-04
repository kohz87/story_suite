// The automatic Refresh's counts: one string under the people slice's own key, never on a person's record; they go to the store and back, and the take window holds.
import test from 'node:test';
import assert from 'node:assert/strict';
import { markRefresh, noteReply, returnRefresh, rollHistory } from '../../modules/people/calls/refresh-marks.js';
import { marksFor } from '../../modules/people/calls/refresh-marks-store.js';
import { pickRolling } from '../../modules/people/calls/catchup-pick.js';
import { peopleState, peopleView } from '../../modules/people/view.js';
import { normalizeNpcRecord } from '../../modules/people/core/core.js';
import { decodeNpcStateBundle, encodeNpcStateBundle } from '../../modules/people/bundle/bundle.js';
import { validatePeople } from '../../modules/people/domain/validate.js';
import { createPeoplePart } from '../../modules/people/domain/part.js';
import { diff } from '../../core/ops/diff.js';
import { apply } from '../../core/ops/apply.js';
import { remakeHolders } from '../../core/ops/holders.js';

const record = () => normalizeNpcRecord({ id: 'npc_ann', name: 'Ann' });
const state = () => ({ npcs: [record()], candidates: [], dismissed: [], userDismissedGroups: [], socialGraph: {}, portraitAssets: {}, turn: 0 });
// One reply that counts Ann for both and takes her when asked.
function reply(live, { take = false, fill = false } = {}) {
    live.turn += 1;
    noteReply(live, { seen: ['npc_ann'], here: ['npc_ann'] }, 4);
    if (take) markRefresh(live, 'npc_ann', 'took');
    if (fill) noteReply(live, { fill: { npc_ann: ['background'] } });
}

test('the marks make a view the store accepts, and come back from it whole, through the record normalizer', () => {
    const live = state();
    for (let n = 0; n < 4; n += 1) reply(live, { take: n === 3, fill: n === 3 });
    markRefresh(live, 'npc_ann', 'manual');
    const view = peopleView(live);
    assert.deepEqual(validatePeople(view), []);
    assert.equal(typeof view.refreshMarks, 'string');
    assert.equal(JSON.stringify(view.npcs).includes('refreshMarks'), false, 'nothing of it on a person record');
    const back = peopleState(JSON.parse(JSON.stringify(view)));
    assert.deepEqual(back.refreshMarks, live.refreshMarks);
    assert.deepEqual(back.refreshMarks, { npc_ann: { seen: [1, 2, 3, 4], since: 1, here: 4, last: 4, took: [4], manual: 4, asked: ['background'] } });
    assert.equal(peopleView(back).refreshMarks, view.refreshMarks, 'the same counts, the same string');
    assert.notEqual(validatePeople({ ...view, refreshMarks: {} }).length, 0);
});

test('a story with no counts stores no key, and reading it back clears what the cache held', () => {
    const view = peopleView(state());
    assert.equal('refreshMarks' in view, false);
    assert.equal(peopleState(view).refreshMarks, null);
    for (const bad of ['', '{', '[1]']) assert.equal(peopleState({ ...view, refreshMarks: bad }).refreshMarks, null);
    // Stored once, the key stays though empty (it is never removed); a person who is gone takes their counts with them.
    const live = state();
    reply(live);
    live.npcs = [];
    assert.equal(peopleView(live).refreshMarks, '{}');
});

test('the queries other modules and the view read, and a dossier export, hold none of the counts', () => {
    const live = state();
    reply(live);
    const slice = { domains: { people: peopleView(live) } };
    const ask = (name, args) => createPeoplePart().queries[name](slice, args, { query: () => null });
    const dossier = ask('people.dossier', { id: 'npc_ann' });
    assert.equal(dossier.name, 'Ann');
    const exported = decodeNpcStateBundle(encodeNpcStateBundle(live, { chatKey: 'chat' }));
    assert.equal(exported.state.npcs[0].name, 'Ann');
    for (const out of [dossier, ask('people.list', {}), exported]) assert.doesNotMatch(JSON.stringify(out), /refreshMarks|"(seen|since|took|asked)\\?":/);
});

test('the rolling history the picker reads is rebuilt from the counts alone', () => {
    const live = state();
    for (let n = 0; n < 6; n += 1) reply(live, { take: n === 3 });
    const history = rollHistory(live, 4);
    assert.equal(history.length, 6);
    assert.deepEqual(history.map(item => item.seen.length), [1, 0, 1, 1, 1, 1], 'the first sighting, then the last 4 turns');
    assert.deepEqual(history.map(item => item.took.length), [0, 0, 0, 1, 0, 0]);
});

test('every take in the window counts: a fill after the same person\'s Refresh fills the window (N=4, K=1: 3 in any 4)', () => {
    const live = { npcs: ['a', 'b', 'c', 'd'].map(name => ({ id: `npc_${name}` })), turn: 0 };
    const everyone = live.npcs.map(npc => npc.id);
    const take = id => markRefresh(live, id, 'took', { every: 4 });
    for (let turn = 18; turn <= 20; turn += 1) { live.turn = turn; noteReply(live, { seen: everyone }, 4); take(turn === 18 ? 'npc_a' : 'npc_b'); }
    live.turn = 21;
    noteReply(live, { seen: everyone }, 4);
    assert.deepEqual(marksFor(live, 'npc_b').took, [19, 20]);
    assert.deepEqual(pickRolling(rollHistory(live, 4), 4, 1), []);
    assert.deepEqual(pickRolling(rollHistory(live, 4), 4, 1, ['npc_c']), [], 'a fill goes by the same limit');
});

test('takes older than the window go but the newest before it, and giving one back removes its own turn alone', () => {
    const live = state();
    const take = turn => { live.turn = turn; markRefresh(live, 'npc_ann', 'took', { every: 4 }); };
    for (const turn of [2, 5, 20]) take(turn);
    assert.deepEqual(marksFor(live, 'npc_ann').took, [5, 20], 'the wait is still measured from the take before');
    take(22);
    assert.deepEqual(marksFor(live, 'npc_ann').took, [5, 20, 22]);
    returnRefresh(live, 'npc_ann', { turn: 22 });
    assert.deepEqual(marksFor(live, 'npc_ann').took, [5, 20]);
    returnRefresh(live, 'npc_ann', { turn: 20 });
    assert.deepEqual(marksFor(live, 'npc_ann').took, [5]);
});

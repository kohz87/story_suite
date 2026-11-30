// The automatic Refresh's counts on a person's record: they go to the store and back, and survive the store's own replay when the reply that began them is deleted.
import test from 'node:test';
import assert from 'node:assert/strict';
import { markRefresh, noteReply, rollHistory } from '../../modules/people/calls/refresh-marks.js';
import { peopleState, peopleView } from '../../modules/people/view.js';
import { normalizeNpcRecord } from '../../modules/people/core/core.js';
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
    const back = peopleState(JSON.parse(JSON.stringify(view)));
    assert.deepEqual(back.npcs[0].refreshMarks, live.npcs[0].refreshMarks);
    assert.deepEqual(normalizeNpcRecord(back.npcs[0]).refreshMarks, live.npcs[0].refreshMarks);
    assert.deepEqual(live.npcs[0].refreshMarks, { seen: [1, 2, 3, 4], since: 1, here: 4, last: 4, took: 4, asked: ['background'], manual: 4 });
});

test('the dossier query other modules and the view read leaves the marks out', () => {
    const live = state();
    reply(live);
    const dossier = createPeoplePart().queries['people.dossier']({ domains: { people: peopleView(live) } }, { id: 'npc_ann' }, { query: () => null });
    assert.equal(dossier.name, 'Ann');
    assert.equal('refreshMarks' in dossier, false);
});

test('the rolling history the picker reads is rebuilt from the records alone', () => {
    const live = state();
    for (let n = 0; n < 6; n += 1) reply(live, { take: n === 3 });
    const history = rollHistory(live, 4);
    assert.equal(history.length, 6);
    assert.deepEqual(history.map(item => item.seen.length), [1, 0, 1, 1, 1, 1], 'the first sighting, then the last 4 turns');
    assert.deepEqual(history.map(item => item.took.length), [0, 0, 0, 1, 0, 0]);
});

test('deleting the reply that first stored the marks keeps every later reply\'s writes (the store\'s replay)', () => {
    const slice = live => { const { turn, ...rest } = peopleView(live); return { domains: { people: { ...rest, turn } } }; };
    const live = state();
    const blocks = [slice(live)];
    for (let n = 0; n < 6; n += 1) { reply(live, { take: n === 3, fill: n === 3 }); blocks.push(slice(live)); }
    const holders = name => (name === 'people' ? createPeoplePart().domains.people.holders : null);
    let replayed = blocks[0];
    for (let n = 2; n < blocks.length; n += 1) {   // block 1 (the first marks) is deleted
        const remade = remakeHolders(replayed, diff(blocks[n - 1], blocks[n]), holders);
        replayed = apply(replayed, [...remade.made, ...remade.ops]);
    }
    const marks = replayed.domains.people.npcs.npc_ann.refreshMarks;
    assert.deepEqual([marks.took, marks.asked, marks.last, marks.here], [4, ['background'], 6, 6], 'a later reply\'s count is absolute: the deleted reply stays counted');
    assert.deepEqual(validatePeople(replayed.domains.people), []);
});

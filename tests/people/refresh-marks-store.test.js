// The automatic Refresh's counts through the real store and NPC State's people sync (hosted): a middle delete of the reply that first stored them, a swipe, a
// rewind and a reload give the cache what the story stands on, with no Problem.
import test from 'node:test';
import assert from 'node:assert/strict';
import { markRefresh, noteReply } from '../../modules/people/calls/refresh-marks.js';
import { peopleRig } from './helpers/people-rig.js';
import { proveHead } from './helpers/proofs.js';

const ANN = 'npc_mira';   // (the rig's first publication adds Mira and Tom)
// One reply as NPC State counts it: the turn, who it holds, and on `take` an automatic Refresh sent.
const counted = (turn, { take = false, fill = false } = {}) => state => {
    state.turn = turn;
    noteReply(state, { seen: [ANN], here: [ANN] }, 4);
    if (take) markRefresh(state, ANN, 'took', { every: 4 });
    if (fill) noteReply(state, { fill: { [ANN]: ['background'] } });
};
const stored = rig => rig.host.head().domains.people.refreshMarks;
const same = async (rig, label) => {
    await proveHead(rig, label);
    assert.deepEqual(rig.live.state.refreshMarks, stored(rig) === undefined ? null : JSON.parse(stored(rig)), `${label}: the cache holds the store's counts`);
    assert.deepEqual(rig.host.store.problems(), [], `${label}: no Problem`);
    assert.ok(!Object.values(rig.host.head().domains.people.npcs).some(npc => 'refreshMarks' in npc), `${label}: none on a person record`);
};

// Reply 1 has people and no counts; reply 2 is the first to store them.
async function story(t) {
    const rig = await peopleRig(t);
    await rig.reply('One.', state => { state.turn = 1; });
    assert.equal(stored(rig), undefined);
    const at = {};
    for (let turn = 2; turn <= 6; turn += 1) {
        await rig.reply(`Turn ${turn}.`, counted(turn, { take: turn === 5, fill: turn === 5 }));
        at[turn] = stored(rig);
    }
    await same(rig, 'told');
    assert.deepEqual(JSON.parse(at[6])[ANN], { seen: [3, 4, 5, 6], since: 2, here: 5, last: 6, took: [5], asked: ['background'] });
    return { rig, at };
}
const indexOf = (rig, text) => rig.host.ctx.chat.findIndex(message => !message.is_user && message.mes === text);

test('deleting the reply that first stored the counts keeps what every later reply stored', async t => {
    const { rig, at } = await story(t);
    await rig.host.st.deleteMessage(indexOf(rig, 'Turn 2. reply.'));
    await same(rig, 'after the delete');
    assert.equal(stored(rig), at[6]);
    await rig.reply('Seven.', counted(7));
    await same(rig, 'a reply after the delete');
    await same(await rig.reload(), 'reloaded after the delete');
});

test('a swipe gives back the counts of the reply before, and none before the first', async t => {
    const { rig, at } = await story(t);
    await rig.host.swipe('Another sixth reply.');
    await same(rig, 'swiped');
    assert.equal(stored(rig), at[5]);
    const early = await peopleRig(t);
    await early.reply('One.', state => { state.turn = 1; });
    await early.reply('Two.', counted(2));
    await early.host.swipe('Another second reply.');
    await same(early, 'swiped away from the first counts');
    assert.equal(early.live.state.refreshMarks, null);
});

test('a rewind and a reload give back the counts the story stands on', async t => {
    const { rig, at } = await story(t);
    const index = rig.host.store.headIndex();
    const [first] = rig.host.sdk.receipts().filter(entry => entry.index === index && entry.receipt.type === 'people.write');
    const done = await rig.host.sdk.rewind({ index, beforeRev: first.receipt.rev });
    assert.equal(done.ok, true, done.message);
    await same(rig, 'rewound');
    assert.equal(stored(rig), at[5]);
    const again = await rig.reload();
    await same(again, 'reloaded');
    assert.equal(stored(again), at[5]);
});

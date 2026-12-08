// The queue's batching (fake passes, made-up names): who is grouped, the in-flight guard over every member for the whole batch, the single call for a miss.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createBackfillQueuePart } from '../../modules/people/calls/runtime-backfill-queue.js';

const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
const MISS = Symbol('miss');

function rig({ names = ['Ferrin', 'Ilsa', 'Mott'], answered = names, rejected = [], batchMs = 40, replay = false } = {}) {
    const state = {
        npcs: names.map(name => ({ id: 'id-' + name, name })),
        pendingBackfills: names.map(name => ({ npcId: 'id-' + name, label: name, reason: 'new-person', requestedAt: 1, requestedMessageId: 9, attempts: 0 })),
    };
    const log = [];
    const part = createBackfillQueuePart({
        BACKFILL_MAX_ATTEMPTS: 3,
        batchMiss: MISS,
        batchKeyOf: request => (replay || request.batchTried || request.attempts ? null : '9|0'),
        batchFillAnswers: async group => { log.push('batch:' + group.map(item => item.label).join('+')); await wait(batchMs); return { answers: new Map(group.filter(item => answered.includes(item.label)).map(item => [item.npcId, { npcs: [{ name: item.label }] }])), stop: false }; },
        backfillNpcFromHistory: async (request, id, options) => {
            log.push((options.answer ? 'merge:' : 'single:') + request.label);
            await wait(10);
            return options.answer && rejected.includes(request.label) ? MISS : true;   // (an answer the pass cannot use: the queue asks again without it)
        },
        replayLacksFill: () => false, stillRelevant: () => true, getChatKey: () => 'chat', getChatState: () => state, isHostSwipeActive: () => false,
        isScanBusy: () => false, persist: () => {}, requireReadyChatMutation: () => true,
    });
    return { part, state, log };
}

test('three people of a reply: one batch call, then each person\'s own pass with their answer', async () => {
    const { part, state, log } = rig();
    await part.processPendingBackfillsInner(9, { limit: 0, admissions: true });
    assert.equal(log.filter(line => line.startsWith('batch')).length, 1);
    assert.equal(log[0], 'batch:Ferrin+Ilsa+Mott');
    assert.deepEqual(log.slice(1).sort(), ['merge:Ferrin', 'merge:Ilsa', 'merge:Mott']);
    assert.equal(state.pendingBackfills.length, 0);
});

test('four people: three and one; one person: no batch; a replay: no batch', async () => {
    const four = rig({ names: ['Ferrin', 'Ilsa', 'Mott', 'Sabeth'] });
    await four.part.processPendingBackfillsInner(9, { limit: 0, admissions: true });
    assert.deepEqual(four.log.filter(line => !line.startsWith('merge')), ['batch:Ferrin+Ilsa+Mott', 'single:Sabeth']);
    const one = rig({ names: ['Ferrin'] });
    await one.part.processPendingBackfillsInner(9, { limit: 0, admissions: true });
    assert.deepEqual(one.log, ['single:Ferrin']);
    const replayed = rig({ replay: true });
    await replayed.part.processPendingBackfillsInner(9, { limit: 0, admissions: true });
    assert.deepEqual(replayed.log.filter(line => line.startsWith('batch')), []);
    assert.equal(replayed.log.length, 3);
});

test('a person the answer does not serve gets the single call in the same run, and is marked as batch-tried', async () => {
    const { part, state, log } = rig({ answered: ['Ferrin', 'Mott'] });
    let marked = null;
    const original = state.pendingBackfills.slice();
    await part.processPendingBackfillsInner(9, { limit: 0, admissions: true });
    marked = original.map(item => [item.label, item.batchTried === true]);
    assert.deepEqual(marked, [['Ferrin', true], ['Ilsa', true], ['Mott', true]]);
    assert.ok(log.includes('merge:Ferrin') && log.includes('merge:Mott'));
    assert.ok(log.includes('single:Ilsa') && !log.includes('merge:Ilsa'));
    assert.equal(state.pendingBackfills.length, 0);
});

test('an answer the person\'s pass cannot use (scope miss, target moved) is dropped for the single call, counted once', async () => {
    const { part, state, log } = rig({ rejected: ['Mott'] });
    await part.processPendingBackfillsInner(9, { limit: 0, admissions: true });
    assert.deepEqual(log.filter(line => /^(merge|single):Mott/.test(line)), ['merge:Mott', 'single:Mott']);
    assert.equal(state.pendingBackfills.length, 0);
});

test('every member is held for the whole batch: an overlapping pass takes none of them, and nobody is asked twice', async () => {
    const { part, log } = rig({ batchMs: 80 });
    const first = part.processPendingBackfillsInner(9, { limit: 0, admissions: true });
    await wait(10);
    const second = part.processPendingBackfillsInner(9, { limit: 0, admissions: true });
    await Promise.all([first, second]);
    assert.equal(log.filter(line => line.startsWith('batch')).length, 1);
    assert.equal(log.filter(line => /^(merge|single):/.test(line)).length, 3, 'one pass each: ' + log.join(','));
});

test('a stopped batch (route cancelled) leaves everyone queued and untried', async () => {
    const { part, state } = rig();
    const stopper = createBackfillQueuePart({
        BACKFILL_MAX_ATTEMPTS: 3, batchMiss: MISS, batchKeyOf: () => '9|0', batchFillAnswers: async () => ({ answers: new Map(), stop: true }),
        backfillNpcFromHistory: async () => { throw new Error('no pass after a stop'); },
        replayLacksFill: () => false, stillRelevant: () => true, getChatKey: () => 'chat', getChatState: () => state, isHostSwipeActive: () => false,
        isScanBusy: () => false, persist: () => {}, requireReadyChatMutation: () => true,
    });
    assert.equal(await stopper.processPendingBackfillsInner(9, { limit: 0, admissions: true }), 0);
    assert.equal(state.pendingBackfills.length, 3);
    assert.ok(state.pendingBackfills.every(item => !item.batchTried && item.attempts === 0));
    assert.ok(part);
});

// The queue's batching (fake passes, made-up names): who is grouped, the in-flight guard over every member for the whole batch, the single call for a miss.
import test from 'node:test';
import assert from 'node:assert/strict';
import { answerFor } from '../../modules/people/calls/fill-batch-answer.js';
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
        batchFillAnswers: async group => { log.push('batch:' + group.map(item => item.label).join('+')); await wait(batchMs); return { answers: new Map(group.filter(item => answered.includes(item.label)).map(item => [item.npcId, { npcs: [{ name: item.label }] }])), fingerprints: new Map(), stop: false, asked: true, timedOut: false }; },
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

// A queue whose batch call is scripted: what the call reports, whether a scan holds the chat, and what was written.
function scripted({ outcome, names = ['Ferrin', 'Ilsa', 'Mott'], busy = false, chat = () => 'chat', maxPeople } = {}) {
    const state = {
        npcs: names.map(name => ({ id: 'id-' + name, name })),
        pendingBackfills: names.map(name => ({ npcId: 'id-' + name, label: name, reason: 'new-person', requestedAt: 1, requestedMessageId: 9, attempts: 0 })),
    };
    const seen = { persists: 0, passes: [], batches: [], live: 0, peak: 0, options: [] };
    const part = createBackfillQueuePart({
        BACKFILL_MAX_ATTEMPTS: 3, batchMiss: MISS, batchKeyOf: request => (request.batchTried || request.attempts ? null : '9|0'),
        ...(maxPeople ? { batchMaxPeople: () => maxPeople } : {}),
        batchFillAnswers: async group => { seen.batches.push(group.map(item => item.label)); return outcome(group, seen); },
        backfillNpcFromHistory: async (request, id, options) => {
            seen.passes.push(request.label); seen.options.push(options);
            seen.live += 1; seen.peak = Math.max(seen.peak, seen.live);
            await wait(10);
            seen.live -= 1;
            return true;
        },
        replayLacksFill: () => false, stillRelevant: () => true, getChatKey: () => chat(), getChatState: () => state, isHostSwipeActive: () => false,
        isScanBusy: () => busy, persist: () => { seen.persists += 1; }, requireReadyChatMutation: () => true,
    });
    return { part, state, seen };
}
const result = extra => ({ answers: new Map(), fingerprints: new Map(), stop: false, asked: false, timedOut: false, ...extra });

test('a batch that made no call (nothing asked) marks nobody and writes nothing', async () => {
    const { part, state, seen } = scripted({ outcome: () => result() });
    await part.processPendingBackfillsInner(9, { limit: 0, admissions: true });
    assert.equal(state.pendingBackfills.length, 0);
    assert.equal(seen.persists, 3, 'only the three single settles write');
});

test('a scan or a chat that is not ready while the batch is set up: stop, no mark, no write, no pass', async () => {
    const { part, state, seen } = scripted({ outcome: () => result({ stop: true }) });
    assert.equal(await part.processPendingBackfillsInner(9, { limit: 0, admissions: true }), 0);
    assert.equal(seen.persists, 0);
    assert.deepEqual(seen.passes, []);
    assert.ok(state.pendingBackfills.every(item => !item.batchTried));
});

test('the chat switched while the batch was set up: no pass runs on the new chat', async () => {
    let chat = 'chat-a';
    const { part, state, seen } = scripted({ chat: () => chat, outcome: () => { chat = 'chat-b'; return result({ asked: true }); } });
    await part.processPendingBackfillsInner(9, { limit: 0, admissions: true });
    assert.deepEqual(seen.passes, []);
    assert.equal(seen.persists, 0);
    assert.ok(state.pendingBackfills.every(item => !item.batchTried));
});

test('a batch that timed out marks its members batch-tried (the one write) and stops; with a scan on the chat the write is deferred', async () => {
    const timed = () => result({ stop: true, asked: true, timedOut: true });
    const free = scripted({ outcome: timed });
    await free.part.processPendingBackfillsInner(9, { limit: 0, admissions: true });
    assert.equal(free.state.pendingBackfills.length, 3);
    assert.ok(free.state.pendingBackfills.every(item => item.batchTried === true && item.attempts === 0));
    assert.equal(free.seen.persists, 1);
    assert.deepEqual(free.seen.passes, []);
    const busy = scripted({ outcome: timed, busy: true });
    await busy.part.processPendingBackfillsInner(9, { limit: 0, admissions: true });
    assert.equal(busy.seen.persists, 0, 'no write while a scan holds the chat');
});

test('a batch call that was made marks its members; the answer carries the record fingerprint', async () => {
    const { part, state, seen } = scripted({ outcome: group => result({ asked: true, answers: new Map(group.map(item => [item.npcId, { npcs: [] }])), fingerprints: new Map(group.map(item => [item.npcId, 'fp-' + item.label])) }) });
    const original = state.pendingBackfills.slice();
    await part.processPendingBackfillsInner(9, { limit: 0, admissions: true });
    assert.ok(original.every(item => item.batchTried === true));
    assert.deepEqual(seen.options.map(option => option.answerFingerprint).sort(), ['fp-Ferrin', 'fp-Ilsa', 'fp-Mott']);
});

test('the scanner maximum output makes the batch smaller (two of three), and under two people there is no batch', async () => {
    const two = scripted({ maxPeople: 2, outcome: () => result() });
    await two.part.processPendingBackfillsInner(9, { limit: 0, admissions: true });
    assert.deepEqual(two.seen.batches, [['Ferrin', 'Ilsa']]);
    const none = scripted({ maxPeople: 1, outcome: () => result() });
    await none.part.processPendingBackfillsInner(9, { limit: 0, admissions: true });
    assert.deepEqual(none.seen.batches, []);
    assert.deepEqual(none.seen.passes.sort(), ['Ferrin', 'Ilsa', 'Mott']);
});

test('the single calls after a full batch miss run one at a time (one slot, as a single call)', async () => {
    const { part, seen } = scripted({ outcome: () => result({ asked: true }) });
    await part.processPendingBackfillsInner(9, { limit: 0, admissions: true });
    assert.equal(seen.passes.length, 3);
    assert.equal(seen.peak, 1);
});

test('the name fallback is used only when exactly one member has that name, and never takes another member\'s id', () => {
    const member = (id, name) => ({ request: { npcId: id, label: name }, existing: { id, name } });
    const parsed = { Ilsa: { npcs: [{ name: 'Ilsa' }] }, 'id-b': { npcs: [{ name: 'x' }] } };
    const twins = [member('id-a', 'Ilsa'), member('id-b', 'Ilsa')];
    assert.equal(answerFor(parsed, twins[0].request, twins[0].existing, twins), null, 'two people named Ilsa: not by name');
    assert.deepEqual(answerFor(parsed, twins[1].request, twins[1].existing, twins).npcs.map(item => item.name), ['x'], 'their own id still works');
    const pair = [member('id-a', 'Ilsa'), member('id-c', 'Mott')];
    assert.deepEqual(answerFor(parsed, pair[0].request, pair[0].existing, pair).npcs.map(item => item.name), ['Ilsa']);
    assert.equal(answerFor({ 'id-c': { npcs: [{ name: 'Ilsa' }] }, Mott: { npcs: [{ name: 'Mott' }] } }, pair[1].request, pair[1].existing, pair).npcs[0].name, 'Ilsa', 'the key another member owns is read by that member only');
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { createScanOperationRegistry } from '../../modules/people/calls/scan-operations.js';
import { createBackfillQueuePart } from '../../modules/people/calls/runtime-backfill-queue.js';

// One person is filled by one pass at a time: a second pass that starts during the first pass's setup awaits skips them.

const wait = ms => new Promise(r => setTimeout(r, ms));
const NAMES = ['Aldo', 'Brin', 'Cova'];

function rig({ prep = 20, fail = false, reason = 'new-person', keyOf = () => 'chat' } = {}) {
    const ops = createScanOperationRegistry({ timeoutMs: 60000 });
    const states = {};
    const stateFor = key => states[key] ||= {
        npcs: NAMES.map(n => ({ id: 'id-' + n, name: n })),
        pendingBackfills: NAMES.map(n => ({ npcId: 'id-' + n, label: n, reason, requestedAt: 1, requestedMessageId: 9, attempts: 0 })),
    };
    const calls = [];
    const part = createBackfillQueuePart({
        BACKFILL_MAX_ATTEMPTS: 3,
        backfillNpcFromHistory: async request => {
            const key = keyOf();
            await wait(prep);
            if (ops.isBusy(key, { ignoreParallel: true })) return false;
            const op = ops.begin(key, 'backfill', { npcId: request.npcId, parallel: true });
            if (!op) return false;
            calls.push(key + ':' + request.label);
            await wait(60);
            ops.end(key, op);
            return !fail;
        },
        replayLacksFill: () => false, stillRelevant: () => true, getChatKey: keyOf, getChatState: stateFor, isHostSwipeActive: () => false,
        isScanBusy: (key, o) => ops.isBusy(key, o), persist: () => {}, requireReadyChatMutation: () => true,
    });
    return { part, calls, stateFor };
}

test('two overlapping passes fill each person once', async () => {
    const { part, calls, stateFor } = rig();
    const a = part.processPendingBackfillsInner(9, { limit: 0, admissions: true });
    await wait(5);
    const b = part.processPendingBackfillsInner(9, { limit: 1, admissions: true });
    await Promise.all([a, b]);
    assert.deepEqual([...calls].sort(), NAMES.map(n => 'chat:' + n));
    assert.equal(stateFor('chat').pendingBackfills.length, 0);
});

test('a failed fill stays queued, uncounted twice, and a later pass retries it', async () => {
    const { part, calls, stateFor } = rig({ fail: true, reason: 'repair' });
    const a = part.processPendingBackfillsInner(9, { limit: 3 });
    await wait(5);
    const b = part.processPendingBackfillsInner(9, { limit: 3 });
    await Promise.all([a, b]);
    assert.equal(calls.length, 3);
    const queue = stateFor('chat').pendingBackfills;
    assert.equal(queue.length, 3, 'all three are still queued');
    assert.ok(queue.every(item => item.attempts === 1), 'one attempt each, not two');
    queue.forEach(item => { item.lastAttemptAt = 0; });
    await part.processPendingBackfillsInner(9, { limit: 3, admissions: true });
    assert.equal(calls.length, 6, 'the next pass fills them again');
});

test('a guard of another chat does not block this chat', async () => {
    let key = 'chat-a';
    const { part, calls } = rig({ keyOf: () => key });
    const a = part.processPendingBackfillsInner(9, { limit: 0, admissions: true });
    await wait(5);
    key = 'chat-b';
    await part.processPendingBackfillsInner(9, { limit: 0, admissions: true });
    await a.catch(() => {});
    assert.equal(calls.filter(c => c.startsWith('chat-b:')).length, 3, 'the new chat filled its own people');
});

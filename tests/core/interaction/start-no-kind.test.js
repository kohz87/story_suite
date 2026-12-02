// With no board left in the core, no interaction kind may be offered before a send: an `interactionStart` for any kind (the removed fight
// board's included) is dropped with one quiet Problem, and the reader's send goes on as without it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { startInteraction, START_KINDS } from '../../../core/interaction/start.js';

const KINDS = ['story-block/fight', 'trade/haggle', 'duel'];

function offer(kindId) {
    const problems = [];
    const out = startInteraction({
        answer: { interactionStart: { kindId, title: 'Contest', anchor: 'sid_1', message: 'hash_1', choices: [] } },
        moduleId: 'test-module',
        chat: [{ mes: 'Hello.', is_user: true }],
        metadata: () => ({}),
        bus: { emit() {} },
        kindOf: id => ({ id, title: 'Contest' }),
        problem: row => problems.push(row),
        state: {},
    });
    return { out, problems };
}

test('no kind is allowed to start: START_KINDS is empty', () => {
    assert.deepEqual(START_KINDS, []);
});

for (const kindId of KINDS) {
    test(`an interactionStart for ${kindId} is dropped with one quiet Problem; the send goes on (null)`, () => {
        const { out, problems } = offer(kindId);
        assert.equal(out, null);
        assert.equal(problems.length, 1);
        assert.equal(problems[0].code, 'INTERACTION_START');
        assert.equal(problems[0].quiet, true);
    });
}

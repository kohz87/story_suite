// The planner's call is asked once more only after a broken connection; a refusal, an empty answer or a time-out is not asked again.
import test from 'node:test';
import assert from 'node:assert/strict';

import { callOnce } from '../../../../modules/cast/cast/plan-parts/call-once.js';

/** A model whose `callModel` gives the answers in order (the last one again after that). */
function scripted(...answers) {
    const calls = [];
    return {
        calls,
        callModel: async request => {
            calls.push(request);
            return answers[Math.min(calls.length - 1, answers.length - 1)];
        },
    };
}

const REQUEST = { role: 'quick', prompt: 'Who moves?' };

test('an answer that is ok is asked once', async () => {
    const model = scripted({ ok: true, text: '~ cast fenna | Ashford | went upriver' });
    const answer = await callOnce(model, REQUEST);
    assert.equal(answer.ok, true);
    assert.equal(model.calls.length, 1);
});

test('a failed connection is asked once more, and the second answer is the one given', async () => {
    const model = scripted({ ok: false, error: 'FAILED' }, { ok: true, text: 'answer' });
    const answer = await callOnce(model, REQUEST);
    assert.deepEqual(answer, { ok: true, text: 'answer' });
    assert.equal(model.calls.length, 2);
    assert.equal(model.calls[1], REQUEST, 'the same request is sent again');
});

test('two broken connections in a row: two requests at most, the second failure is returned', async () => {
    const model = scripted({ ok: false, error: 'FAILED' }, { ok: false, error: 'FAILED' }, { ok: true, text: 'never asked' });
    const answer = await callOnce(model, REQUEST);
    assert.equal(answer.error, 'FAILED');
    assert.equal(model.calls.length, 2);
});

test('a refusal, a time-out or an empty answer is not asked again', async () => {
    for (const answer of [{ ok: false, error: 'REFUSED' }, { ok: false, error: 'TIMEOUT' }, { ok: true, text: '' }]) {
        const model = scripted(answer, { ok: true, text: 'never asked' });
        assert.deepEqual(await callOnce(model, REQUEST), answer);
        assert.equal(model.calls.length, 1, `${answer.error ?? 'empty'} is asked once`);
    }
});

test('no answer at all (a host without the call) is given back as it is', async () => {
    const model = scripted(undefined);
    assert.equal(await callOnce(model, REQUEST), undefined);
    assert.equal(model.calls.length, 1);
});

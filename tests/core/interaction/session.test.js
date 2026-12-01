// A session records its first witness, player and policy, keeps only reader inputs, and refuses a changed setup.

import test from 'node:test';
import assert from 'node:assert/strict';
import { hashJson } from '../../../core/replay.js';
import { createSession, interactionKey, interactionPayload, stageInteraction } from '../../../core/interaction/session.js';

const kind = {
    version: 1,
    title: 'Probe',
    limits: { steps: 5, stepInputs: 2 },
    witness: state => ({ room: state.room }),
    validate: (state, setup, steps, step) => (step.inputs[0]?.choice === 'go' ? null : 'Choose go.'),
    play: (state, setup, steps) => ({ view: { steps: steps.length }, result: { steps: steps.length }, stop: 'open' }),
};

const actors = [
    { id: 'hero', name: 'Astra', player: true },
    { id: 'mate', name: 'Ren' },
];
const step = { inputs: [{ actor: 'hero', choice: 'go', args: { through: 'north' } }] };

test('create, name and stage one segment without storing derived fields in the payload', () => {
    const session = createSession({
        origin: 'reply-1', anchor: 'reply-1', attempt: 2, kindId: 'test/probe', version: 1, seed: 0x1234, setup: { room: 1 },
    });
    assert.equal(session.id, 'reply-1:2:test/probe');
    assert.equal(interactionKey(session), 'i:reply-1%3A2%3Atest%2Fprobe:reply-1:0');
    const staged = stageInteraction({ session, step, kind, kindId: 'test/probe', state: { room: 1 }, actors });
    assert.equal(staged.error, undefined, staged.error?.message);
    assert.deepEqual(staged.session.steps, [step]);
    assert.deepEqual(staged.preview.result, { steps: 1 });
    assert.equal(staged.session.player, 'hero');
    assert.deepEqual(staged.session.policy, { choosers: 'own', travellingKinds: [], travelling: [] });
    assert.deepEqual(staged.session.witness, { offset: 0, hash: hashJson({ room: 1 }) });
    const payload = interactionPayload(staged.session);
    assert.equal(payload.key, 'i:reply-1%3A2%3Atest%2Fprobe:reply-1:0');
    assert.equal(payload.witness.hash, hashJson({ room: 1 }));
    assert.equal(payload.player, 'hero');
    assert.deepEqual(payload.policy, { choosers: 'own', travellingKinds: [], travelling: [] });
    assert.equal(Object.hasOwn(payload, 'base'), false);
});

test('a changed witness refuses the next stage, and the recorded policy still governs it', () => {
    const session = createSession({ origin: 'r', anchor: 'r', kindId: 'test/probe', seed: 9, setup: { room: 1 } });
    const first = stageInteraction({ session, step, kind, kindId: 'test/probe', state: { room: 1 }, actors });
    assert.equal(first.error, undefined, first.error?.message);
    const changed = stageInteraction({ session: first.session, step, kind, kindId: 'test/probe', state: { room: 2 }, actors });
    assert.equal(changed.error.code, 'CHANGED');

    const companion = stageInteraction({
        session: first.session,
        step: { inputs: [{ actor: 'mate', choice: 'go' }] },
        kind,
        kindId: 'test/probe',
        state: { room: 1 },
        actors,
        policy: { choosers: 'own', travellingKinds: ['test/probe'], travelling: ['ren'] },
    });
    assert.equal(companion.error.code, 'NOT_YOURS');
    assert.equal(first.session.steps.length, 1, 'a refusal changes nothing');
});

test('a step that would take the preview\'s result past the result limit is refused before it is stored (the settle would refuse it); the steps already staged stand', () => {
    const grows = { ...kind, limits: { steps: 5, stepInputs: 2, resultBytes: 200 }, play: (state, setup, steps) => ({ view: {}, result: { lines: 'x'.repeat(80 * steps.length) }, stop: 'open' }) };
    const session = createSession({ origin: 'r', anchor: 'r', kindId: 'test/probe', seed: 9, setup: { room: 1 } });
    const one = stageInteraction({ session, step, kind: grows, kindId: 'test/probe', state: { room: 1 }, actors });
    const two = stageInteraction({ session: one.session, step, kind: grows, kindId: 'test/probe', state: { room: 1 }, actors });
    assert.equal(two.error, undefined, 'two steps fit');
    const three = stageInteraction({ session: two.session, step, kind: grows, kindId: 'test/probe', state: { room: 1 }, actors });
    assert.deepEqual(three.error, { code: 'TOO_BIG', message: 'The Probe holds all one reply can save. Send to go on.' });
    assert.equal(two.session.steps.length, 2);
});

test('the first stage records who is travelling, and the recorded names govern the later steps', () => {
    const session = createSession({ origin: 'r', anchor: 'r', kindId: 'test/probe', seed: 9, setup: { room: 1 } });
    const both = { inputs: [{ actor: 'hero', choice: 'go' }, { actor: 'mate', choice: 'go' }] };
    const first = stageInteraction({ session, step: both, kind: { ...kind, limits: { steps: 5, stepInputs: 2 }, validate: () => null }, kindId: 'test/probe', state: { room: 1 }, actors,
        policy: { choosers: 'own', travellingKinds: ['test/probe'], travelling: ['ren'] } });
    assert.equal(first.error, undefined, first.error?.message);
    assert.deepEqual(first.session.policy, { choosers: 'own', travellingKinds: ['test/probe'], travelling: ['ren'] });
    const later = stageInteraction({ session: first.session, step: both, kind: { ...kind, limits: { steps: 5, stepInputs: 2 }, validate: () => null }, kindId: 'test/probe', state: { room: 1 }, actors,
        policy: { choosers: 'own', travellingKinds: ['test/probe'], travelling: [] } });
    assert.equal(later.error, undefined, 'Ren leaving after the first stage changes nothing in this segment');
});

// The policy lets the reader choose for their own actor, and, in a kind that names it, for everyone travelling with them.

import test from 'node:test';
import assert from 'node:assert/strict';
import { STORY_ACTION_POLICY, policyProblem } from '../../../core/interaction/policy.js';

const actors = [
    { id: 'hero', name: 'Astra', player: true },
    { id: 'mate', name: 'Ren' },
    { id: 'npc', name: 'Innkeeper' },
];
const travelling = { ...STORY_ACTION_POLICY, travelling: ['ren'] };

test('the owner rule is the one recorded constant', () => {
    assert.deepEqual(STORY_ACTION_POLICY, {
        choosers: 'own',
        travellingKinds: [],
        othersBy: 'code-or-model',
    });
    assert.equal(Object.isFrozen(STORY_ACTION_POLICY), true);
});

test('own, travelling, recorded and missing-player cases all use NOT_YOURS', () => {
    assert.equal(policyProblem(travelling, 'test/probe', actors, { actor: 'hero' }), null);
    assert.equal(policyProblem(travelling, 'test/probe', actors, { actor: 'mate' }).code, 'NOT_YOURS', 'travelling counts in fights only');
    const shared = { ...travelling, travellingKinds: ['test/probe'] };
    assert.equal(policyProblem(shared, 'test/probe', actors, { actor: 'mate' }), null);
    assert.match(policyProblem(shared, 'test/probe', actors, { actor: 'npc' }).message, /everyone travelling with you in the Probe/);
    assert.equal(policyProblem(STORY_ACTION_POLICY, 'test/probe', actors, { actor: 'mate' }).code, 'NOT_YOURS', 'nobody recorded as travelling');
    assert.equal(policyProblem({ choosers: 'own', travellingKinds: ['test/probe'], travelling: ['ren'] }, 'test/probe', actors, { actor: 'mate' }), null);
    assert.equal(policyProblem({ choosers: 'own', travellingKinds: [], travelling: ['ren'] }, 'test/probe', actors, { actor: 'mate' }).code, 'NOT_YOURS');
    assert.equal(policyProblem(travelling, 'test/probe', actors, { actor: 'missing' }).code, 'NOT_YOURS');
    assert.match(policyProblem(travelling, 'test/probe', actors.filter(actor => !actor.player), { actor: 'mate' }).message,
        /Your own character is not on the Probe/);
});

// stepCondition (modules/skills/condition-stepped.js): a zero step marks nothing; otherwise the count is stepped by the steps on the 0..max track.
import test from 'node:test';
import assert from 'node:assert/strict';
import { stepCondition } from '../../../modules/skills/condition-stepped.js';

const recorder = () => {
    const calls = [];
    return { calls, stepped: (...args) => calls.push(args) };
};

test('a step is marked on the track 0..max with the step as asked (a heal past zero keeps its full request)', () => {
    const ctx = recorder();
    stepCondition(ctx, 'skills', '/condition/wounds', -5, 5);
    stepCondition(ctx, 'people', '/condition/strain/npc_sai/strain', 2, 3);
    assert.deepEqual(ctx.calls, [
        ['skills', '/condition/wounds', -5, { min: 0, max: 5 }],
        ['people', '/condition/strain/npc_sai/strain', 2, { min: 0, max: 3 }],
    ]);
});

test('a zero or odd step marks nothing', () => {
    const ctx = recorder();
    stepCondition(ctx, 'skills', '/condition/wounds', 0, 5);
    stepCondition(ctx, 'skills', '/condition/wounds', 1.5, 5);
    stepCondition(ctx, 'skills', '/condition/wounds', undefined, 5);
    assert.deepEqual(ctx.calls, []);
});

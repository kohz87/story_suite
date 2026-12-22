// ctx.stepped's mark (core/commands/ctx-stepped.js): the owner, the path, the bounds, and one stored step per count per command.
import test from 'node:test';
import assert from 'node:assert/strict';
import { firstStep, markStepped } from '../../core/commands/ctx-stepped.js';

const registry = { domainOwner: domain => (domain === 'skills' ? 'skills' : 'other') };
const fresh = () => ({ absolute: new Set(), anchored: new Map(), stepped: new Map() });
const code = fn => { try { fn(); return null; } catch (error) { return error.code; } };

test('a step is marked on the count, with its bounds, under the domain path', () => {
    const tx = fresh();
    markStepped(tx, { registry, moduleId: 'skills', domain: 'skills', path: '/condition/wounds', by: -5, bounds: { min: 0, max: 5 } });
    assert.deepEqual([...tx.stepped], [['/domains/skills/condition/wounds', { by: -5, min: 0, max: 5 }]]);
});

test('missing bounds are none, and only the owner may step a count', () => {
    const tx = fresh();
    markStepped(tx, { registry, moduleId: 'skills', domain: 'skills', path: '/x', by: 1 });
    assert.deepEqual(tx.stepped.get('/domains/skills/x'), { by: 1, min: null, max: null });
    assert.equal(code(() => markStepped(fresh(), { registry, moduleId: 'people', domain: 'skills', path: '/x', by: 1 })), 'NOT_OWNER');
});

test('bad input is refused: a path, a step that is not whole, bounds that are not whole or cross', () => {
    const base = { registry, moduleId: 'skills', domain: 'skills' };
    assert.equal(code(() => markStepped(fresh(), { ...base, path: 'wounds', by: 1 })), 'INVALID');
    assert.equal(code(() => markStepped(fresh(), { ...base, path: '/x', by: 0.5 })), 'INVALID');
    assert.equal(code(() => markStepped(fresh(), { ...base, path: '/x', by: 1, bounds: { min: 2, max: 1 } })), 'INVALID');
    assert.equal(code(() => markStepped(fresh(), { ...base, path: '/x', by: 1, bounds: { max: 'five' } })), 'INVALID');
});

test('two steps the same way by one command add up; another way or another track is refused', () => {
    const base = { registry, moduleId: 'skills', domain: 'skills', path: '/x', by: 1, bounds: { min: 0, max: 3 } };
    const tx = fresh();
    markStepped(tx, base);
    markStepped(tx, { ...base, by: 2 });
    assert.deepEqual(tx.stepped.get('/domains/skills/x'), { by: 3, min: 0, max: 3 });
    assert.equal(code(() => markStepped(tx, { ...base, by: -1 })), 'CONFLICT');
    assert.equal(code(() => markStepped(tx, { ...base, bounds: { min: 0, max: 5 } })), 'CONFLICT');
});

test('a count already set or anchored by this command is refused', () => {
    const base = { registry, moduleId: 'skills', domain: 'skills', path: '/x', by: 1 };
    const set = fresh();
    set.absolute.add('/domains/skills/x');
    assert.equal(code(() => markStepped(set, base)), 'CONFLICT');
    const anchored = fresh();
    anchored.anchored.set('/domains/skills/x', { period: 1, roll: 'same' });
    assert.equal(code(() => markStepped(anchored, base)), 'CONFLICT');
});

test('a first step goes on the add that makes the count; a map made with it is split, so the count has an add of its own', () => {
    const step = { value: 9, by: 20, min: 0, max: 9 };
    const own = [{ op: 'add', path: '/domains/p/gain/a b', value: 9 }];
    assert.equal(firstStep(own, '/domains/p/gain/a b', step), true);
    assert.deepEqual(own, [{ op: 'add', path: '/domains/p/gain/a b', ...step }]);
    const made = [{ op: 'add', path: '/domains/p/gain', value: { 'a/b': 9 } }];
    assert.equal(firstStep(made, '/domains/p/gain/a~1b', step), true);
    assert.deepEqual(made, [{ op: 'add', path: '/domains/p/gain', value: {} }, { op: 'add', path: '/domains/p/gain/a~1b', ...step }]);
    assert.equal(firstStep([], '/domains/p/gain/x', step), false);
});

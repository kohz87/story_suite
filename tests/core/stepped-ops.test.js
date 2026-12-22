// The stepped replay rule (core/ops/stepped.js): a step is applied to the count replay finds and clamped there, never copied from the landed value.
import test from 'node:test';
import assert from 'node:assert/strict';
import { rebaseOps } from '../../core/ops.js';
import { isStepped, steppedMove, steppedValue } from '../../core/ops/stepped.js';

test('a step lands on the count and is clamped to its bounds, both ways', () => {
    assert.equal(steppedValue({ by: 3, min: 0, max: 5 }, 0), 3);
    assert.equal(steppedValue({ by: 3, min: 0, max: 5 }, 4), 5, 'clamped at the top');
    assert.equal(steppedValue({ by: -5, min: 0, max: 5 }, 3), 0, 'a heal past zero stops at zero');
    assert.equal(steppedValue({ by: -1, min: 0, max: 5 }, 0), 0);
});

test('with no bound a step is plain addition, and a count not there counts from 0', () => {
    assert.equal(steppedValue({ by: 7, min: null, max: null }, 10), 17);
    assert.equal(steppedValue({ by: 2, min: 0, max: 5 }, undefined), 2);
    assert.equal(steppedValue({ by: -2, min: 0, max: 5 }, undefined), 0);
});

test('the middle-delete case: a heal past zero is not stored as the landed step, so a later hit lands in full', () => {
    // hit 3 (0 -> 3), heal 5 (3 -> 0; the request is -5), hit 2. Delete the first hit: heal 5 on 0 stays 0, then hit 2 lands 2.
    const heal = { op: 'replace', path: '/c/wounds', value: 0, was: 3, by: -5, min: 0, max: 5 };
    const hit = { op: 'replace', path: '/c/wounds', value: 2, was: 0, by: 2, min: 0, max: 5 };
    const afterHeal = steppedMove(heal, 0);
    assert.equal(afterHeal.value, 0);
    assert.equal(steppedMove(hit, afterHeal.value).value, 2);
});

test('steppedMove keeps the mark and sets was to the count it found, or drops was when there is none', () => {
    const op = { op: 'replace', path: '/c/strain', value: 1, was: 0, by: 1, min: 0, max: 3 };
    const moved = steppedMove(op, 2);
    assert.deepEqual(moved, { op: 'replace', path: '/c/strain', value: 3, was: 2, by: 1, min: 0, max: 3 });
    const absent = steppedMove({ ...op, was: undefined }, undefined);
    assert.equal(Object.hasOwn(absent, 'was'), false);
    assert.equal(absent.value, 1);
});

test('isStepped takes only a replace with a whole-number step, a numeric value and whole-number or missing bounds', () => {
    assert.equal(isStepped({ op: 'replace', path: '/c/w', value: 2, was: 0, by: 2, min: 0, max: 5 }), true);
    assert.equal(isStepped({ op: 'replace', path: '/c/w', value: 2, by: 2 }), true, 'bounds may be left out');
    assert.equal(isStepped({ op: 'add', path: '/c/w', value: 2, by: 2 }), false);
    assert.equal(isStepped({ op: 'replace', path: '/c/w', value: 2, by: 1.5 }), false);
    assert.equal(isStepped({ op: 'replace', path: '/c/w', value: 2, by: 2, max: '5' }), false);
    assert.equal(isStepped(null), false);
});

test('`over`: an upward step stops at the top but never takes back a count already past it', () => {
    const op = { by: 20, min: 0, max: 99, over: true };
    assert.deepEqual([90, 99, 120, 10].map(now => steppedValue(op, now)), [99, 99, 120, 30]);
    assert.equal(steppedValue({ ...op, over: undefined }, 120), 99, 'without it, as before');
    assert.equal(steppedMove({ op: 'replace', path: '/c/w', value: 99, was: 90, ...op }, 120).over, true);
});

test('`less`: the top is less what the named item of a list says where replay finds it, a first step (an add) too; without it, as stored', () => {
    const at = rank => ({ domains: { p: { list: [{ name: 'Other', rank: 6 }, { name: 'Ice', rank, progress: 5 }], gain: { x: 10 } } } });
    const op = { path: '/domains/p/gain/x', by: 500, min: 0, max: 399, over: true, less: { list: '/domains/p/list', name: 'ice', by: { rank: 100, progress: 1 } } };
    const landed = (rank, more) => rebaseOps(at(rank), [{ ...op, ...more }], { replayed: true }).ops[0].value;
    assert.deepEqual([2, 3, 4].map(rank => landed(rank, { op: 'replace', value: 194, was: 0 })), [194, 94, 10]);
    assert.deepEqual([2, 3, 4].map(rank => landed(rank, { op: 'add', path: '/domains/p/gain/y', value: 194 })), [194, 94, 0]);
    const list = { op: 'replace', path: '/domains/p/list', value: [{ name: 'Ice', rank: 2 }] };
    const after = (rank, before, more) => rebaseOps(at(rank), [...before, { ...op, ...more }], { replayed: true }).ops.at(-1).value;
    assert.equal(after(3, [list], { op: 'replace', value: 199, was: 10 }), 199, 'the list as the block\'s earlier op leaves it');
    assert.equal(after(3, [{ op: 'remove', path: '/domains/p/gain/x' }, { op: 'add', path: '/domains/p/gain/x', value: 50 }, list], { op: 'replace', value: 199, was: 50, by: 20 }), 70, 'and the count');
    const gone = { ...op.less, name: 'Fire' };
    assert.deepEqual([landed(3, { op: 'replace', value: 194, was: 0, less: gone }), landed(3, { op: 'add', path: '/domains/p/gain/y', value: 194, less: gone })], [10, 0], 'the item is not there: nothing is added');
    assert.equal(landed(3, { op: 'replace', value: 199, was: 10, max: 199, less: undefined }), 199, 'a step stored with a fixed top');
    assert.equal(landed(3, { op: 'add', path: '/domains/p/gain/y', value: 199, by: undefined, less: undefined }), 199, 'a first gain stored with none');
});

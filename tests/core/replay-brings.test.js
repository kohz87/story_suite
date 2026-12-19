// Rule t (ctx.bring): the thing a block's changes stand on is stored as an `add` marked `ifGone`, and a replay puts it there only when it is gone.
import test from 'node:test';
import assert from 'node:assert/strict';
import { apply, rebaseOps } from '../../core/ops.js';

const op = { op: 'add', path: '/domains/bag/defs/pear', value: { name: 'Pear', desc: 'green' }, ifGone: true };
const leaf = { op: 'replace', path: '/domains/bag/defs/pear/desc', value: 'ripe' };
const stateOf = bag => ({ v: 2, meta: { rev: 1, claims: {} }, domains: { bag } });
const after = (bag, ops) => {
    const state = stateOf(bag);
    const rebased = rebaseOps(state, ops, { replayed: true });
    return apply(state, rebased.ops ?? rebased).domains.bag;
};

test('gone: it is put back as it was found, and a later change of the block fits on it', () => {
    assert.deepEqual(after({ defs: {} }, [op]), { defs: { pear: { name: 'Pear', desc: 'green' } } });
    assert.deepEqual(after({ defs: {} }, [op, leaf]), { defs: { pear: { name: 'Pear', desc: 'ripe' } } });
});

test('still there: what it is now is kept', () => {
    assert.deepEqual(after({ defs: { pear: { name: 'Pear', desc: 'bruised' } } }, [op]), { defs: { pear: { name: 'Pear', desc: 'bruised' } } });
});

test('what would hold it is not there: it is passed over', () => {
    assert.deepEqual(after({}, [op]), {});
});

test('a list an item was taken out of and another put in: a replay takes out and puts in the same, on the list as it is then', () => {
    const op2 = { op: 'replace', path: '/domains/bag/kept', value: ['b', 'new'], drop: 'a', plus: ['new'] };
    assert.deepEqual(after({ kept: ['a', 'b'] }, [op2]), { kept: ['b', 'new'] });
    assert.deepEqual(after({ kept: ['a', 'b', 'c'] }, [op2]), { kept: ['b', 'c', 'new'] });
});

// Lenient item lines: a count written after or before the name is read; a line with no name or a bad quantity gives a plain reason.
import test from 'node:test';
import assert from 'node:assert/strict';
import { lenientItemLine } from '../../../modules/inventory/lenient-item.js';
import { line } from './helpers/fake-ctx.js';

test('a count after the name (x3, ×3) is read as the quantity and taken out of the name', () => {
    for (const name of ['Rope x3', 'Rope ×3', 'Rope X3']) {
        const out = lenientItemLine(line('+', 'item', name, { desc: 'hemp' }));
        assert.equal(out.ok, true);
        assert.equal(out.changed, true);
        assert.equal(out.line.name, 'Rope');
        assert.equal(out.line.labels.qty, '3');
        assert.equal(out.line.labels.desc, 'hemp', 'other labels are kept');
    }
});

test('a count before the name ("3 x Rope") is read the same way', () => {
    const out = lenientItemLine(line('+', 'item', '3 x Rope'));
    assert.deepEqual([out.ok, out.changed, out.line.name, out.line.labels.qty], [true, true, 'Rope', '3']);
});

test('digits that are part of a name stay, and a labelled quantity wins over a count in the name', () => {
    const plain = lenientItemLine(line('+', 'item', 'Boots 7 League'));
    assert.deepEqual([plain.changed, plain.line.name], [false, 'Boots 7 League']);
    const both = lenientItemLine(line('+', 'item', 'Rope x3', { qty: '5' }));
    assert.equal(both.changed, false);
    assert.equal(both.line.name, 'Rope x3');
    assert.equal(both.line.labels.qty, '5');
});

test('a quantity label written in a loose form is normalised to a plain number', () => {
    const out = lenientItemLine(line('+', 'item', 'Rope', { quantity: '×2' }));
    assert.equal(out.ok, true);
    assert.equal(out.line.labels.qty, '2');
    assert.equal(Object.keys(out.line.labels).includes('quantity'), false);
});

test('a line with no name, or a quantity that is not a number, is refused with a reason', () => {
    assert.deepEqual(lenientItemLine(line('+', 'item', '   ')), { ok: false, reason: 'it has no item name' });
    // (a name that is only a count is kept as written: "x3" has no name before its x, so it is not read as a count)
    assert.deepEqual(lenientItemLine(line('+', 'item', 'x3')).line.name, 'x3');
    assert.deepEqual(lenientItemLine(line('+', 'item', 'Rope', { qty: 'a few' })), { ok: false, reason: 'the quantity "a few" is not a number' });
});

test('lines of other kinds pass through unchanged', () => {
    const coin = line('+', 'coin', 'Silver', { qty: 'lots' });
    assert.deepEqual(lenientItemLine(coin), { ok: true, line: coin, changed: false });
});

test('a name that only ends in an x and a number, or in sizes, stays a name', () => {
    for (const name of ['Box 2', 'Wax 2', 'Onyx 1', 'timber 4 x 4', 'timber 4×4', '2 x 4 plank']) {
        const out = lenientItemLine(line('+', 'item', name));
        assert.deepEqual([out.ok, out.changed, out.line.name], [true, false, name]);
    }
});

test('a count in brackets, after a comma, or on its own is read as the quantity', () => {
    for (const name of ['Rope (x3)', 'Rope, qty: 3', 'Rope (quantity: 3)', 'Rope×3']) {
        const out = lenientItemLine(line('+', 'item', name));
        assert.deepEqual([out.line.name, out.line.labels.qty], ['Rope', '3'], name);
    }
    const alone = lenientItemLine({ ...line('+', 'item', 'Rope'), text: 'x3' });
    assert.deepEqual([alone.line.name, alone.line.labels.qty, alone.line.text], ['Rope', '3', '']);
});

test('a label written with no | before it is refused with a reason', () => {
    assert.deepEqual(lenientItemLine(line('+', 'item', 'Rope note: hemp')), { ok: false, reason: '"note:" needs a | before it' });
});

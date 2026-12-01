// The `in:` label of an item line names the container the stack goes inside.
import test from 'node:test';
import assert from 'node:assert/strict';
import { containerNameOf } from '../../../modules/inventory/container-label.js';
import { line } from './helpers/fake-ctx.js';

test('containerNameOf reads the in label of an item line', () => {
    assert.equal(containerNameOf(line('+', 'item', 'Arrows', { in: 'Quiver' })), 'Quiver');
    assert.equal(containerNameOf(line('~', 'item', 'Arrows', { in: 'Pack' })), 'Pack');
});

test('containerNameOf is null without the label, or with a blank one', () => {
    assert.equal(containerNameOf(line('+', 'item', 'Arrows', {})), null);
    assert.equal(containerNameOf(line('+', 'item', 'Arrows', { in: '   ' })), null);
    assert.equal(containerNameOf(null), null);
});

// Item descriptions: cleaned to 300 characters (120 on a reply without the rule mark descLong), read from a story line's `| desc:` label, a pack's text first, the first mention kept.
import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanDesc, lineDesc, descFor, rowDesc } from '../../../modules/inventory/desc.js';
import { INVENTORY_PROMPT_BLOCKS } from '../../../modules/inventory/prompt-blocks.js';
const [DESC_TEACH, BAG_TEACH] = INVENTORY_PROMPT_BLOCKS.map(block => block.text);
import { line } from './helpers/fake-ctx.js';

test('cleanDesc collapses whitespace, trims, and keeps at most 300 characters', () => {
    assert.equal(cleanDesc('  a   rope\n\tof hemp  '), 'a rope of hemp');
    assert.equal(cleanDesc(''), null);
    assert.equal(cleanDesc('   '), null);
    assert.equal(cleanDesc(null), null);
    assert.equal(cleanDesc(42), null);
    const long = 'x'.repeat(400);
    const out = cleanDesc(long);
    assert.equal(out.length, 300);
    assert.equal(cleanDesc(long, 120).length, 120);
    assert.equal(cleanDesc(`${'y'.repeat(299)} z`).length <= 300, true);
});

test('lineDesc reads the desc label (or description) of an item line', () => {
    assert.equal(lineDesc(line('+', 'item', 'Rope', { desc: 'hemp rope, 10 m' })), 'hemp rope, 10 m');
    assert.equal(lineDesc(line('+', 'item', 'Rope', { description: 'coiled' })), 'coiled');
    assert.equal(lineDesc(line('+', 'item', 'Rope', { qty: '2' })), null);
    assert.equal(lineDesc(line('+', 'item', 'Rope', { desc: '   ' })), null);
});

test('descFor: the pack wins, then the def keeps its own (first mention), then the line gives one', () => {
    const fresh = { id: 'story/rope', name: 'Rope' };
    const line1 = line('+', 'item', 'Rope', { desc: 'from the line' });
    assert.equal(descFor(fresh, { pack: 'from the pack', line: line1 }), 'from the pack');
    assert.equal(descFor(fresh, { line: line1 }), 'from the line');
    assert.equal(descFor({ ...fresh, desc: 'set by the reader' }, { line: line1 }), 'set by the reader');
    assert.equal(descFor({ ...fresh, desc: 'set by the reader' }, { pack: 'from the pack', line: line1 }), 'from the pack');
    assert.equal(descFor(fresh, {}), null);
    assert.equal(descFor(fresh), null);
});

test('rowDesc is the text a Bag row shows, empty when there is none', () => {
    assert.equal(rowDesc({ desc: 'a lantern' }), 'a lantern');
    assert.equal(rowDesc({}), '');
    assert.equal(rowDesc(null), '');
});

test('the grammar teaching names the label and its limit in one sentence', () => {
    assert.match(DESC_TEACH, /\| desc:/);
    assert.match(DESC_TEACH, /300 characters/);
    assert.equal(DESC_TEACH.split(/(?<=\.)\s/).length, 1);
});

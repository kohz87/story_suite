// blockText: a block's sent text is its default with values filled, unless the bound host (or the reader) has other text.
import test from 'node:test';
import assert from 'node:assert/strict';
import { blockText } from '../../../core/prompt-blocks/block-text.js';
import { bindPromptHost } from '../../../core/prompt-blocks/bound.js';

const BLOCKS = Object.freeze([
    Object.freeze({ id: 'demo.line', module: 'demo', title: 'Line', kind: 'wording', text: 'Keep at most [[max]] lines.', values: () => ({ max: 3 }) }),
    Object.freeze({ id: 'demo.plain', module: 'demo', title: 'Plain', kind: 'format', text: '+ thing Name' }),
]);

test('with no host bound, the default text with its values filled is sent', () => {
    bindPromptHost(null);
    assert.equal(blockText(BLOCKS, 'demo.line'), 'Keep at most 3 lines.');
    assert.equal(blockText(BLOCKS, 'demo.line', { max: 5 }), 'Keep at most 5 lines.');
    assert.equal(blockText(BLOCKS, 'demo.plain'), '+ thing Name');
});

test('a bound host\'s text wins, filled with the values given', () => {
    bindPromptHost({ text: (id, values) => (id === 'demo.line' ? `Only ${values.max}.` : null) });
    try {
        assert.equal(blockText(BLOCKS, 'demo.line', { max: 2 }), 'Only 2.');
        assert.equal(blockText(BLOCKS, 'demo.plain'), '+ thing Name', 'a host that knows nothing gives the default');
    } finally {
        bindPromptHost(null);
    }
});

test('an unknown block id is an error, not a silent empty line', () => {
    assert.throws(() => blockText(BLOCKS, 'demo.missing'), /No prompt block demo\.missing/);
});

// The checks module's prompt blocks: each one registers, the ids are unique, and the text is the line and teaching the module sends now.
import test from 'node:test';
import assert from 'node:assert/strict';
import { CHECKS_PROMPT_BLOCKS } from '../../../modules/checks/prompt-blocks.js';
import { part } from '../../../modules/checks/index.js';
import { createBlockRegistry } from '../../../core/prompt-blocks/registry.js';

const CHECK_GRAMMAR = part.kinds.check.grammar();
const CHECK_TEACHING = part.context.static();
const byId = id => CHECKS_PROMPT_BLOCKS.find(block => block.id === id);

test('every checks block registers, and no id is repeated', () => {
    const registry = createBlockRegistry();
    for (const block of CHECKS_PROMPT_BLOCKS) registry.register(block);
    const ids = CHECKS_PROMPT_BLOCKS.map(block => block.id);
    assert.equal(new Set(ids).size, ids.length);
    assert.equal(registry.list().length, ids.length);
});

test('the check line is one format block, the same text the line is read by', () => {
    assert.equal(byId('checks.line.check').kind, 'format');
    assert.equal(byId('checks.line.check').text, CHECK_GRAMMAR);
    assert.match(CHECK_GRAMMAR, /^\? check <skill or stat> — what is tried \| dc: fair\|normal\|hard\|very hard\|near impossible \| who: Name \| vs: Name \(no result: code rolls once/);
});

test('the four teaching paragraphs are wording and, one per line, the teaching the static prompt sends', () => {
    const teaching = CHECKS_PROMPT_BLOCKS.filter(block => block.id.startsWith('checks.teach.'));
    assert.equal(teaching.length, 4);
    for (const block of teaching) assert.equal(block.kind, 'wording');
    assert.equal(teaching.map(block => block.text).join('\n'), CHECK_TEACHING);
    for (const word of ['great', 'success', 'at a cost', 'failure', 'An easy try needs no check', 'hard', 'near impossible', 'leave dc out for normal']) assert.ok(CHECK_TEACHING.includes(word), word);
    assert.doesNotMatch(CHECK_TEACHING, /\*\*|#|\bLUK\b|\blevel\b/i);
});

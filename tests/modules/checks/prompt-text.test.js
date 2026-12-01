import test from 'node:test';
import assert from 'node:assert/strict';
import { CHECK_GRAMMAR, CHECK_TEACHING } from '../../../modules/checks/prompt-text.js';

test('the grammar line is fixed: the same shape it was taught in', () => {
    assert.match(CHECK_GRAMMAR, /^\? check <skill or stat> — what is tried \| dc: easy\|normal\|hard\|very hard \| who: Name \| vs: Name \(no result: code rolls once/);
});

test('the teaching names the four results and says the code decides them; it is plain short text', () => {
    for (const word of ['great', 'success', 'at a cost', 'failure', 'easy', 'hard', 'near impossible', 'default']) assert.ok(CHECK_TEACHING.includes(word), word);
    assert.ok(CHECK_TEACHING.split('\n').length <= 6);
    assert.doesNotMatch(CHECK_TEACHING, /\*\*|#|\bLUK\b|\blevel\b/i);
});

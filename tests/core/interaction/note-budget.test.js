// The settled-note allowance is measured on the longest v1 fight, never guessed: a change to the number or to the note is a reviewed diff.
import test from 'node:test';
import assert from 'node:assert/strict';
import { INTERACTION_NOTE_TOKENS, noteLong, settleCue } from '../../../core/interaction/note.js';
import { estimateTokens } from '../../../core/prompt-parts/shared-helpers.js';

// A settled note as long as the allowance lets one be (the allowance was measured on the longest board fight note; that kind is gone, the number stays).
const note = (tokens = INTERACTION_NOTE_TOKENS) => 'a'.repeat(Math.max(0, tokens * 4 - 8));

test('the allowance is a whole number of tens, and a note of that size fits', () => {
    assert.equal(INTERACTION_NOTE_TOKENS % 10, 0);
    assert.ok(estimateTokens(note()) <= INTERACTION_NOTE_TOKENS);
});

test('a note over its allowance names the kind in a quiet Problem and is never cut', () => {
    assert.equal(noteLong(note(), {}, 'Fight'), null, 'a note at the allowance fits');
    const long = `${note()} | ${note()}`;
    const problem = noteLong(long, {}, 'Fight');
    assert.equal(problem.code, 'NOTE_LONG');
    assert.equal(problem.quiet, true);
    assert.match(problem.message, /Fight/);
    assert.equal(noteLong(note(), { limits: { noteTokens: 100 } }, 'Fight').code, 'NOTE_LONG', 'a kind limit overrides the number');
    assert.equal(settleCue({ type: 'interaction.settle', summary: long }), long, 'the cue is the whole summary');
    assert.equal(settleCue({ type: 'rpg.dice', summary: long }), '', 'only a settle receipt is read directly');
});

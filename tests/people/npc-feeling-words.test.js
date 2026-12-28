// The words the story model gets for the built-in meters in place of numbers: the bands, the names per meter and the line.
import test from 'node:test';
import assert from 'node:assert/strict';
import { feelingLine, feelingPart, feelingWord } from '../../modules/people/meters/npc-meters-prompt-parts/feeling-words.js';

test('the word turns past each gate, on both sides of 0', () => {
    const trust = [[0, ''], [9, ''], [10, 'a little trust'], [25, 'a little trust'], [26, 'trust'], [50, 'trust'], [51, 'deep trust'], [75, 'deep trust'], [76, 'unwavering trust'], [100, 'unwavering trust']];
    for (const [value, word] of trust) {
        assert.equal(feelingWord('trust', value), word, String(value));
        assert.equal(feelingWord('trust', -value), word.replace('trust', 'distrust'), String(-value));
    }
});

test('each meter has its own words, the far ends included; another meter has none', () => {
    const row = value => ['affection', 'desire', 'tension'].map(meter => feelingWord(meter, value));
    assert.deepEqual(row(60), ['deep affection', 'deep desire', 'deep tension']);
    assert.deepEqual(row(90), ['unwavering affection', 'unwavering desire', 'unbearable tension']);
    assert.deepEqual(row(-30), ['dislike', 'aversion', 'ease']);
    assert.deepEqual(row(-90), ['hatred', 'unwavering aversion', 'complete ease']);
    assert.equal(feelingWord('loyalty', 40), null);
});

test('the line names what is not neutral, with the rule; a second line is short', () => {
    const kel = feelingPart('Kel', ['trust', 'a little affection', '', '']);
    assert.equal(feelingLine([kel, feelingPart('Gerd', ['', ''])]), 'How they feel about {{user}} now: Kel: trust, a little affection; Gerd: neutral. Anything not named is neutral. Play them no closer than this, even if another note sounds warmer.');
    assert.equal(feelingLine([kel], true), 'Also: Kel: trust, a little affection.');
});

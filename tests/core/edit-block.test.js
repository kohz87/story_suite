// F1: the change block an edit is compared on (core/turn/edit-block.js). Story text around the block never counts.
import test from 'node:test';
import assert from 'node:assert/strict';
import { blockEdited, blockRegion } from '../../core/turn/edit-block.js';

const reply = (story, block = '<Changes>\n! tick 30\n</Changes>') => `${story}\n\n${block}`;

test('blockRegion is the block alone, trailing space ignored', () => {
    assert.equal(blockRegion(reply('Story.')), '<Changes>\n! tick 30\n</Changes>');
    assert.equal(blockRegion(`Story.\n<Changes>\n! tick 30\n</Changes>   \n\n`), '<Changes>\n! tick 30\n</Changes>');
});

test('the hidden comment that holds a read block is the same region', () => {
    const hidden = '<!-- STORY_SUITE_V2\n<Changes>\n! tick 30\n</Changes>\n-->';
    assert.equal(blockRegion(`Story.\n${hidden}`), hidden);
});

test('a reply with no block has an empty region, and null or missing text is an empty region too', () => {
    assert.equal(blockRegion('Just prose.'), '');
    assert.equal(blockRegion(null), '');
    assert.equal(blockRegion(undefined), '');
});

test('a text-only edit leaves the block as it was: not edited', () => {
    assert.equal(blockEdited(reply('Story 0 goes on.'), reply('Story 0 goes on, told again in other words.')), false);
    assert.equal(blockEdited(reply('Found.'), reply('Found it at dawn, in the rain.')), false);
});

test('an edit that adds a word a capture reads, a day name or a cast name, still leaves the block: not edited', () => {
    assert.equal(blockEdited(reply('They met.'), reply('They met on Monday with Mira.')), false);
});

test('an edit to a line of the block is edited', () => {
    assert.equal(blockEdited(reply('Story.'), reply('Story.', '<Changes>\n! tick 31\n</Changes>')), true);
});

test('a line added to the block, or the block removed, is edited', () => {
    assert.equal(blockEdited(reply('Story.'), reply('Story.', '<Changes>\n! tick 30\n+ coin 5\n</Changes>')), true);
    assert.equal(blockEdited(reply('Story.'), 'Story.'), true);
    assert.equal(blockEdited('Story.', reply('Story.')), true);
});

test('a whitespace change after the block alone is not an edit of the block', () => {
    assert.equal(blockEdited(reply('Story.'), `${reply('Story.')}   `), false);
});

test('a change-looking line in the prose, outside the block, is not an edit of the block', () => {
    assert.equal(blockEdited(reply('Story.'), `Story.\n! tick 99\n\n<Changes>\n! tick 30\n</Changes>`), false);
});

test('a non-string side is not known to differ', () => {
    assert.equal(blockEdited(null, reply('Story.')), false);
    assert.equal(blockEdited(reply('Story.'), undefined), false);
});

test('story text after the hidden comment, after a bare block or between two blocks is not part of the block', () => {
    const hidden = '<!-- STORY_SUITE_V2\n<Changes>\n! tick 30\n</Changes>\n-->';
    assert.equal(blockEdited(`Story.\n\n${hidden}`, `Story.\n\n${hidden}\nOne more line of story.`), false);
    assert.equal(blockEdited(reply('Story.'), `${reply('Story.')}\nOne more line of story.`), false);
    assert.equal(blockEdited(`Story.\n\n${hidden}\nOn.\n\n${hidden}`, `Story.\n\n${hidden}\nOn, retold.\n\n${hidden}`), false);
});

test('a block added after the hidden comment is edited, and so is text inside a block left open', () => {
    const hidden = '<!-- STORY_SUITE_V2\n<Changes>\n! tick 30\n</Changes>\n-->';
    assert.equal(blockEdited(hidden, `${hidden}\n<Changes>\n+ coin 5\n</Changes>`), true);
    assert.equal(blockEdited('A.\n<Changes>\n+ coin 5\n', 'A.\n<Changes>\n+ coin 5\n+ coin 6\n'), true);
});

test('a mention of the tag in the story is not a block', () => {
    assert.equal(blockEdited('A <Changes> word in it.', 'A <Changes> word in it, retold.'), false);
});

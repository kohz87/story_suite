// The Choices and Inner chatter blocks compose to exactly the grammar lines kinds.js sends today (the static golden depends on it).
import test from 'node:test';
import assert from 'node:assert/strict';
import { EXTRA_KINDS } from '../../../modules/scene/extras-parts/kinds.js';
import { chatterGrammar } from '../../../modules/scene/extras-parts/grammar-lines.js';
import { CHOICE_BLOCKS, CHATTER_BLOCKS } from '../../../modules/scene/extras-parts/prompt-blocks.js';
import { choiceValues, chatterValues, composeGrammar } from '../../../modules/scene/extras-parts/prompt-grammar.js';
import { CHATTER_MAX } from '../../../modules/scene/extras-parts/limits.js';

const [choiceHead, choiceWording] = CHOICE_BLOCKS;
const [chatterHead, chatterWording] = CHATTER_BLOCKS;

test('the choice block composes to the choice grammar line byte for byte', () => {
  assert.equal(composeGrammar(choiceHead.text, choiceWording.text, choiceValues()), EXTRA_KINDS.choice.grammar);
});

test('the chatter block composes to the chatter grammar line for the default cap, and for another cap', () => {
  assert.equal(composeGrammar(chatterHead.text, chatterWording.text, chatterValues(CHATTER_MAX)), EXTRA_KINDS.chatter.grammar);
  assert.equal(composeGrammar(chatterHead.text, chatterWording.text, chatterValues(5)), chatterGrammar(5));
  assert.equal(composeGrammar(chatterHead.text, chatterWording.text, chatterValues(99)), chatterGrammar(CHATTER_MAX));
});

test('the format heads are read-only and the wording blocks are editable', () => {
  for (const block of [...CHOICE_BLOCKS, ...CHATTER_BLOCKS]) {
    assert.equal(block.module, 'scene');
    assert.equal(block.kind, block.id.endsWith('.format') ? 'format' : 'wording');
  }
});

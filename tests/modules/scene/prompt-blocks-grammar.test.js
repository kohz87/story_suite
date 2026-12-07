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

// Written out as they were before the blocks: kinds.js now builds its lines from the blocks, and no golden scenario has these features on.
const CHOICE_LINE = '? choice Climb the wall (2 to 4 lines at the end: short next moves the reader\'s character could make, at most 80 characters each; the reader picks, code never acts on them)';
const chatterLine = cap => `~ chatter Name: …a short unspoken thought, one line for each NPC in the scene who has something on their mind, and always one for each companion travelling with {{user}} (an animal's is a feeling or an urge, not words), up to ${cap} (only NPCs in the scene, at most 240 characters; nobody hears it, so the story never reacts to it)`;

test('the choice block composes to the choice grammar line byte for byte', () => {
  assert.equal(composeGrammar(choiceHead.text, choiceWording.text, choiceValues()), CHOICE_LINE);
  assert.equal(EXTRA_KINDS.choice.grammar, CHOICE_LINE);
});

test('the chatter block composes to the chatter grammar line for the default cap, and for another cap', () => {
  assert.equal(composeGrammar(chatterHead.text, chatterWording.text, chatterValues(CHATTER_MAX)), chatterLine(3));
  assert.equal(EXTRA_KINDS.chatter.grammar, chatterLine(3));
  assert.equal(chatterGrammar(5), chatterLine(5));
  assert.equal(chatterGrammar(99), chatterLine(3), 'a cap out of range is the default');
});

test('the format heads are read-only and the wording blocks are editable', () => {
  for (const block of [...CHOICE_BLOCKS, ...CHATTER_BLOCKS]) {
    assert.equal(block.module, 'scene');
    assert.equal(block.kind, block.id.endsWith('.format') ? 'format' : 'wording');
  }
});

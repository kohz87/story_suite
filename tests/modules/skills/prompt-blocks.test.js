// The skills module's prompt blocks: each one registers, the ids are unique, and the text is the grammar and teaching the module sends now.
import test from 'node:test';
import assert from 'node:assert/strict';
import { SKILLS_PROMPT_BLOCKS } from '../../../modules/skills/prompt-blocks.js';
import { SKILL_GRAMMAR, TRAIN_GRAMMAR, SKILL_TEACHING } from '../../../modules/skills/prompt-text.js';
import { HIT_GRAMMAR, HEAL_GRAMMAR, REST_GRAMMAR, CONDITION_TEACHING } from '../../../modules/skills/condition-prompt-text.js';
import { createBlockRegistry } from '../../../core/prompt-blocks/registry.js';

const byId = id => SKILLS_PROMPT_BLOCKS.find(block => block.id === id);

test('every skills block registers, and no id is repeated', () => {
    const registry = createBlockRegistry();
    for (const block of SKILLS_PROMPT_BLOCKS) registry.register(block);
    const ids = SKILLS_PROMPT_BLOCKS.map(block => block.id);
    assert.equal(new Set(ids).size, ids.length);
});

test('the change-line grammars are format blocks with the text the module sends', () => {
    const grammar = { 'skills.line.skill': SKILL_GRAMMAR, 'skills.line.train': TRAIN_GRAMMAR, 'skills.line.hit': HIT_GRAMMAR, 'skills.line.heal': HEAL_GRAMMAR, 'skills.line.rest': REST_GRAMMAR };
    for (const [id, text] of Object.entries(grammar)) {
        assert.equal(byId(id).kind, 'format', id);
        assert.equal(byId(id).text, text, id);
    }
});

test('the two teaching paragraphs are wording and are the teaching the static prompt sends', () => {
    assert.equal(byId('skills.teach.skills').kind, 'wording');
    assert.equal(byId('skills.teach.wounds').kind, 'wording');
    assert.equal(byId('skills.teach.skills').text, SKILL_TEACHING);
    assert.equal(byId('skills.teach.wounds').text, CONDITION_TEACHING);
});

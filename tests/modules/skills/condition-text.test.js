import test from 'node:test';
import assert from 'node:assert/strict';
import { leadWords, conditionLead, stripLead } from '../../../modules/skills/condition-lead.js';
import { conditionTags } from '../../../modules/skills/condition-tags.js';
import { conditionView } from '../../../modules/skills/condition-view.js';
import { conditionTail } from '../../../modules/skills/condition-tail.js';
import { SKILLS_PROMPT_BLOCKS } from '../../../modules/skills/prompt-blocks.js';
const text = id => SKILLS_PROMPT_BLOCKS.find(block => block.id === id).text;
const [HIT_GRAMMAR, HEAL_GRAMMAR, REST_GRAMMAR, SKILL_GRAMMAR, TRAIN_GRAMMAR] = ['hit', 'heal', 'rest', 'skill', 'train'].map(name => text(`skills.line.${name}`));
const SKILL_TEACHING = text('skills.teach.skills');
const CONDITION_TEACHING = text('skills.teach.wounds');

test('the Condition line is led by the wound and strain words, then the free text', () => {
    assert.deepEqual(leadWords({ wounds: 3, strain: 1 }), ['wounded', 'tired']);
    assert.deepEqual(leadWords({ wounds: 0, strain: 0 }), []);
    assert.equal(conditionLead({ wounds: 3, strain: 1, text: ' left   boot soaked ' }), 'wounded, tired; left boot soaked');
    assert.equal(conditionLead({ wounds: 0, strain: 0, text: 'damp' }), 'damp');
    assert.equal(conditionLead({ wounds: 4, strain: 3 }), 'badly wounded, spent');
});

test('a lead the stored text already starts with is not said twice; other text is kept whole', () => {
    assert.equal(stripLead('wounded, tired; left boot soaked', ['wounded', 'tired']), 'left boot soaked');
    assert.equal(stripLead('wounded; left boot soaked', ['wounded', 'tired']), 'left boot soaked');
    assert.equal(stripLead('soaked, wet; left alone', ['wounded', 'tired']), 'soaked, wet; left alone');
    assert.equal(stripLead('damp; cold', []), 'damp; cold');
    assert.equal(stripLead('hurt, spent; wet through', []), 'wet through', 'a lead that has since healed is not repeated');
    assert.equal(stripLead('Wounded, tired', ['wounded', 'tired']), '');
    assert.equal(stripLead('tired', []), 'tired');
    assert.equal(conditionLead({ wounds: 3, strain: 1, text: 'wounded, tired; left boot soaked' }), 'wounded, tired; left boot soaked');
});

test('the card tags come in order: wounds, strain, other states, gear damage; first stages give no tag', () => {
    assert.deepEqual(conditionTags({ wounds: 0, strain: 0, other: ['cold'] }), [{ kind: 'other', text: 'cold' }]);
    assert.deepEqual(conditionTags({ wounds: 2, strain: 2, other: ['wet'], gear: ['boot torn'] }), [
        { kind: 'wounds', text: 'Hurt' },
        { kind: 'strain', text: 'Strained' },
        { kind: 'other', text: 'wet' },
        { kind: 'gear', text: 'boot torn' },
    ]);
});

test('the view gives each track its stage and word, the lead words and the tags', () => {
    const view = conditionView({ wounds: 4, strain: 1, shield: [] }, { gear: ['shield cracked'] });
    assert.deepEqual(view.wounds, { stage: 4, word: 'Badly wounded' });
    assert.deepEqual(view.strain, { stage: 1, word: 'Tired' });
    assert.deepEqual(view.lead, ['badly wounded', 'tired']);
    assert.deepEqual(view.tags.map(tag => tag.kind), ['wounds', 'strain', 'gear']);
});

test('the narrator is told only the people who are not unhurt or fresh', () => {
    assert.equal(conditionTail([{ name: 'You', cond: { wounds: 0, strain: 0 } }]), '');
    assert.equal(conditionTail([{ name: 'You', cond: { wounds: 0, strain: 1 } }, { name: 'Sai', cond: { wounds: 2, strain: 0 } }]), 'Condition now: You: tired. Sai: hurt.');
});

test('the wording is short and in the grammar the lines use', () => {
    assert.equal(HIT_GRAMMAR, '~ hit <who> | steps: <n> | why: <cause>');
    assert.equal(HEAL_GRAMMAR, '~ heal <who> | steps: <n>');
    assert.equal(REST_GRAMMAR, '~ rest <who> | kind: night or short');
    assert.ok(CONDITION_TEACHING.length < 220, `teaching is ${CONDITION_TEACHING.length} characters`);
});

// NPC State's short-fields wording block: the owner's approved text, its id and shape, and that it is a frozen wording block.
import test from 'node:test';
import assert from 'node:assert/strict';
import { SHORT_FIELDS_PROMPT_BLOCK } from '../../modules/people/lines-short-fields-block.js';

const APPROVED = 'Keep each dossier field short: Personality, Voice and Background in two or three short sentences; Habits and Mannerisms as a short list, one item per line. When something changes, rewrite the field instead of adding to it.';

test('the block carries the owner-approved wording verbatim', () => {
    assert.equal(SHORT_FIELDS_PROMPT_BLOCK.text, APPROVED);
});

test('the block has the NPC State wording shape: its id, module, title and kind', () => {
    assert.equal(SHORT_FIELDS_PROMPT_BLOCK.id, 'npc-state.lines.short-fields');
    assert.equal(SHORT_FIELDS_PROMPT_BLOCK.module, 'npc-state');
    assert.equal(SHORT_FIELDS_PROMPT_BLOCK.title, 'NPC State: short dossier fields');
    assert.equal(SHORT_FIELDS_PROMPT_BLOCK.kind, 'wording');
});

test('the block is frozen and has no placeholders the host must fill', () => {
    assert.equal(Object.isFrozen(SHORT_FIELDS_PROMPT_BLOCK), true);
    assert.equal(/\{\{[^}]+\}\}/.test(SHORT_FIELDS_PROMPT_BLOCK.text), false);
});

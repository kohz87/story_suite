// NPC State's prompt blocks for the one-pass rules, the relationships paragraph, the change-line grammars and the away paragraph: the text each
// block carries is the text the module sends now (the rules, the paragraph, the grammars and the away teaching), and no id is repeated.
import test from 'node:test';
import assert from 'node:assert/strict';
import { NPC_LINES_PROMPT_BLOCKS, NPC_LINES_FLAGS } from '../../modules/people/lines-prompt-blocks.js';
import { NPC_RELATIONSHIP_PROMPT_BLOCKS } from '../../modules/people/relationship-prompt-blocks.js';
import { NPC_GRAMMAR_PROMPT_BLOCKS } from '../../modules/people/grammar-prompt-blocks.js';
import { AWAY_PROMPT_BLOCKS } from '../../modules/people/away/away-prompt-blocks.js';
import { buildLinesRules } from '../../modules/people/core/core-prompts-lines-parts/rules.js';
import { linesMeterText } from '../../modules/people/meters/npc-meters-prompt-parts/lines-text.js';
import { APPROACH_KINDS } from '../../modules/people/meters/npc-meters-gate.js';
import { noteKinds } from '../../modules/people/notes/npc-notes-kinds-parts/grammar.js';
import { TEXT as AWAY_TEXT } from '../../modules/people/away/away-prompt.js';
import { fillTokens } from '../../core/prompt-blocks/fill.js';
import { createBlockRegistry } from '../../core/prompt-blocks/registry.js';

const ALL = [...NPC_LINES_PROMPT_BLOCKS, ...NPC_RELATIONSHIP_PROMPT_BLOCKS, ...NPC_GRAMMAR_PROMPT_BLOCKS, ...AWAY_PROMPT_BLOCKS];
const byId = id => ALL.find(block => block.id === id);

test('every block registers, and no id is repeated across the NPC State lists', () => {
    const registry = createBlockRegistry();
    for (const block of ALL) registry.register(block);
    const ids = ALL.map(block => block.id);
    assert.equal(new Set(ids).size, ids.length);
});

test('the one-pass rules, in the order they are sent, are the rules the builder sends (the two flagged ones on and off)', () => {
    const flagged = Object.keys(NPC_LINES_FLAGS);
    const text = on => NPC_LINES_PROMPT_BLOCKS.filter(block => on || !flagged.includes(block.id)).map(block => block.text).join('\n');
    assert.equal(text(false), buildLinesRules());
    assert.equal(text(true), buildLinesRules({ moodWord: true, levelOn: true }));
    assert.deepEqual(Object.values(NPC_LINES_FLAGS).sort(), ['levelOn', 'moodWord']);
});

test('the relationships paragraph fills to the paragraph the meter text sends, with and without the approach and the rules', () => {
    const paragraph = fillTokens(byId('npc-state.relationships').text, { meters: 'trust, affection, desire, tension' });
    const approach = fillTokens(byId('npc-state.approach').text, { kinds: APPROACH_KINDS.join(', ') });
    assert.equal(linesMeterText({ via: true }), `${paragraph} ${approach}`);
    assert.equal(linesMeterText({ via: false }), paragraph);
});

test('a reader meter with a rule joins the paragraph list, and the rules sentence fills from its rules', () => {
    const paragraph = fillTokens(byId('npc-state.relationships').text, { meters: 'trust, affection, desire, tension, calm' });
    const rules = fillTokens(byId('npc-state.meter-rules').text, { rules: 'calm steady, slow to change' });
    assert.equal(linesMeterText({ via: false, rules: ['calm steady, slow to change'], meters: ['calm'] }), `${paragraph} ${rules}`);
});

test('the change-line grammars are format blocks and are the grammar lines the notes module sends', () => {
    const kinds = noteKinds(() => {});
    for (const kind of ['lie', 'know', 'taste', 'tie']) {
        assert.equal(byId(`npc-state.line.${kind}`).kind, 'format');
        assert.equal(byId(`npc-state.line.${kind}`).text, kinds[kind].grammar(), kind);
    }
    assert.equal(byId('npc-state.line.away').text, AWAY_TEXT.grammar);
});

test('the away teaching is the paragraph the away module sends', () => {
    assert.equal(byId('npc-state.away.teach').kind, 'wording');
    assert.equal(byId('npc-state.away.teach').text, AWAY_TEXT.static);
});

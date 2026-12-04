// A reader's edit to one block of checks, skills, inventory (items and money) and NPC State reaches the text the next reply is sent, and the defaults change nothing.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHost } from '../../../testkit/index.js';
import { BUILTIN_MODULES } from '../../../core/modules-list.js';
import { staticParts } from '../../../core/prompt-parts/static.js';
import { bindPromptHost } from '../../../core/prompt-blocks/bound.js';
import { buildLinesRules } from '../../../modules/people/core/core-prompts-lines-parts/rules.js';
import { linesMeterText } from '../../../modules/people/meters/npc-meters-prompt-parts/lines-text.js';
import { noteKinds } from '../../../modules/people/notes/npc-notes-kinds-parts/grammar.js';
import { TEXT as AWAY_TEXT } from '../../../modules/people/away/away-prompt.js';

const sent = host => staticParts(host.registry).map(part => part.text).join('\n');
const override = (host, id, text) => { host.ctx.chatMetadata.storySuite = { promptOverrides: { [id]: { text, base: 'x' } } }; };

async function live(t) {
    t.mock.method(console, 'warn', () => {});
    const host = await createHost({ core: true, modules: BUILTIN_MODULES });
    t.after(() => host.close());
    return host;
}

test('an edited checks block and an edited skills block are the text the static prompt sends', async t => {
    const host = await live(t);
    assert.ok(sent(host).includes('Code rolls; the result comes under [Happened].'));
    override(host, 'checks.teach.roll', 'MY ROLL RULE.');
    assert.ok(sent(host).includes('MY ROLL RULE.'));
    assert.ok(!sent(host).includes('Code rolls; the result comes under [Happened].'));
    override(host, 'skills.teach.wounds', 'MY WOUND RULE.');
    assert.ok(sent(host).includes('MY WOUND RULE.'));
});

test('a line break in an edited item teaching block still sends one item line', async t => {
    const host = await live(t);
    override(host, 'inventory.teach.containers', 'Line one.\nLine two.');
    assert.match(sent(host), /\+ item [^\n]*Line one\. Line two\./);
    assert.ok(host.registry.contexts().some(context => context.kind === 'item') || sent(host).includes('+ item'));
});

test('an edited item teaching block and an edited money block are the text the static prompt sends', async t => {
    const host = await live(t);
    override(host, 'inventory.teach.desc', 'MY DESC RULE.');
    assert.ok(sent(host).includes('MY DESC RULE.'));
    override(host, 'inventory.money.single-unit', 'MY MONEY RULE for [[plural]].');
    assert.match(sent(host), /MY MONEY RULE for \w+\./);
});

test('a format block (the check line) is read-only: an override of it does not change the grammar sent', async t => {
    const host = await live(t);
    const before = sent(host);
    override(host, 'checks.line.check', '? check <what> — MY CHECK LINE');
    assert.equal(sent(host), before);
});

test('NPC State reads its rules, relationships, grammar and away blocks when it builds them', () => {
    const edits = { 'npc-state.lines.death': 'MY DEATH RULE.', 'npc-state.relationships': 'MY RELATIONSHIPS ([[meters]]).', 'npc-state.line.lie': '~ lie MY LIE LINE', 'npc-state.away.teach': 'MY AWAY TEACHING.', 'npc-state.line.away': '+ away MY AWAY LINE' };
    const defaults = { rules: buildLinesRules(), meters: linesMeterText({ via: true }), lie: noteKinds(() => {}).lie.grammar(), away: AWAY_TEXT.static };
    bindPromptHost({ text: (id, values) => (edits[id] === undefined ? undefined : edits[id].replace('[[meters]]', values?.meters ?? '')) });
    try {
        assert.ok(buildLinesRules().includes('MY DEATH RULE.'));
        assert.ok(!buildLinesRules().includes('Death: when the story shows'));
        assert.ok(linesMeterText({ via: false }).startsWith('MY RELATIONSHIPS (trust, affection, desire, tension).'));
        assert.equal(noteKinds(() => {}).lie.grammar(), '~ lie MY LIE LINE');
        assert.equal(AWAY_TEXT.static, 'MY AWAY TEACHING.');
        assert.equal(AWAY_TEXT.grammar, '+ away MY AWAY LINE');
    } finally { bindPromptHost(null); }
    assert.equal(buildLinesRules(), defaults.rules);
    assert.equal(linesMeterText({ via: true }), defaults.meters);
    assert.equal(noteKinds(() => {}).lie.grammar(), defaults.lie);
    assert.equal(AWAY_TEXT.static, defaults.away);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { suite, dossiers } from './helpers/pacing-suite.js';
import { buildLinesRules } from '../../modules/people/core/core-prompts-lines-parts/rules.js';

// `~ npc Ys | looks: ~14` (lines mode, a reply with the `npcLooks` rule mark): the age a person looks now replaces their apparent age (owner, 3 Dec:
// twins who woke taller stayed ~10). A field the reader locked stays; an unreadable one is a problem; replay equals live.
const blank = () => ({ trust: 0, affection: 0, desire: 0, tension: 0 });
const ys = (extra = {}) => ({ id: 'npc_ys', name: 'Ys', aliases: [], present: true, apparentAge: '~10', memories: [], memoryStamps: {}, relationship: blank(), fieldChangeMessages: {}, ...extra });
const make = extra => suite({ lines: true, records: { ...dossiers(), npc_ys: ys(extra) } });
const her = s => s.host.head().domains.people.npcs.npc_ys;
const told = s => s.host.store.receipts().map(item => item.receipt.summary).join('\n');
const snap = s => JSON.stringify(s.host.head().domains.people);

test('looks: sets the apparent age anew, with the look, and says so; replay equals live', async () => {
    const s = await make();
    const at = await s.say(['~ npc Ys | look: taller and longer-limbed, grey shawl | looks: ~14']);
    assert.equal(her(s).apparentAge, '~14');
    assert.equal(her(s).appearance, 'taller and longer-limbed, grey shawl');
    assert.equal(her(s).fieldChangeMessages.apparentAge, at);
    assert.match(told(s), /Ys: now looks ~14/);
    await s.say(['~ npc Ys | looks: early teens']);
    assert.equal(her(s).apparentAge, '~13', 'a teen\'s words are kept as a number (rule mark youngLooks)');
    const live = snap(s);
    s.host.store.rebuild();
    assert.equal(snap(s), live);
});

test('a locked apparent age stays; a looks that is no age is a problem; the age itself is untouched', async () => {
    const s = await make({ age: '10', manualProfileFields: ['apparentAge'] });
    await s.say(['~ npc Ys | looks: ~14']);
    assert.equal(her(s).apparentAge, '~10');
    assert.match(told(s), /looks is locked by you/);
    const t = await make();
    await t.say(['~ npc Ys | looks: unknown']);
    assert.equal(her(t).apparentAge, '~10');
    assert.match(told(t), /looks: "unknown" is not an age someone looks/);
});

test('the rule teaches the label', () => {
    assert.match(buildLinesRules({}), /\| looks: ~14\)/);
});

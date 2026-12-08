// The batched fill-in's prompt (made-up names): today's single prompt with the six approved edits, the people after the window, one answer key each.
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildBackfillBatchPrompt, buildBackfillPrompt } from '../../modules/people/core/core.js';

const STORY = 'Ferrin the ferry warden ties the boat. Ilsa Brannoch counts copper at the toll hut. Mott Fennick hums by the rail.';
const person = (name, extra = {}) => ({ id: 'npc_' + name.split(' ')[0].toLowerCase(), name, existingNpc: { id: 'npc_' + name.split(' ')[0].toLowerCase(), name, role: 'ferry hand', appearance: 'a grey coat', present: true, ...extra }, fillLooks: true });
const PEOPLE = [person('Ferrin'), person('Ilsa Brannoch'), person('Mott Fennick')];
const OPTIONS = { transcript: STORY, userName: 'Pell', charName: 'Narrator', quoteFacts: true, layeredSecrets: true };
const single = p => buildBackfillPrompt({ ...OPTIONS, targetName: p.name, existingNpc: p.existingNpc, fillLooks: p.fillLooks });
// The lines of today's prompt the approved wording changes or moves into a person's section: every other line is in the batch prompt as it was.
const CHANGED = ['You are NPC State', 'Requested NPC: ', '1. Search', '3. If ', '8. PRESENT', 'HIDDEN NOTES:'];

test('two and three people: today\'s lines unchanged, the six edits, the order rules, window, people, keys', () => {
    for (const count of [2, 3]) {
        const people = PEOPLE.slice(0, count);
        const prompt = buildBackfillBatchPrompt({ ...OPTIONS, people });
        const gone = single(people[0]).split('\n').filter(line => line && !prompt.includes(line));
        assert.equal(gone.length, CHANGED.length, gone.map(line => line.slice(0, 30)).join(' | '));
        assert.ok(CHANGED.every(start => gone.some(line => line.startsWith(start))));
        const at = text => prompt.indexOf(text);
        const order = ['\nRules:\n', '\nSTAGE 4 APPEARANCE', '\nHIDDEN NOTES:', '\nRecent story history:\n' + STORY, '\nRequested NPC 1 (answer key "npc_ferrin"): Ferrin', '\nRequested NPC 2 (answer key "npc_ilsa"): Ilsa Brannoch', '\nAnswer keys: '];
        assert.ok(order.every((text, index) => at(text) > (index ? at(order[index - 1]) : -1)), 'order');
        assert.equal(prompt.includes('Requested NPC 3'), count === 3);
        assert.ok(prompt.endsWith(`Answer keys: ${people.map(p => `"${p.id}"`).join(', ')}. Output that one JSON object only.`));
        assert.equal(prompt.split('\nExisting dossier (identity hint;').length - 1, count, 'one dossier line each, after the window');
        assert.ok(at('\nExisting dossier') > at('Recent story history:'));
        assert.equal(prompt.split('\nFILL LOOKS').length - 1, count);
        assert.match(prompt, /The player EXPLICITLY chose to keep each requested NPC listed after the story history\./);
        assert.match(prompt, /never put one requested NPC's facts in another's answer/);
        assert.match(prompt, /HIDDEN NOTES: each requested dossier is NEW/);
        assert.match(prompt, /Answer with ONE JSON object that has one entry per requested NPC, keyed by its answer key: \{"<answer key>":<that NPC's answer>,\.\.\.\}\. Each NPC's answer has exactly this shape:\nReturn shape \(write it as JSON;/);
    }
});

test('the birthday rule follows the window; Stage 4 forms and custom fields stay with their person; no layered notes, no hidden-notes edit', () => {
    const story = STORY + ' Ferrin was born on the third of spring.';
    const forms = { appearanceForms: [{ name: 'gull', appearance: 'a grey gull', body: 'own' }], currentForm: 'gull', customFields: { Level: '4' } };
    const people = [person('Ferrin', forms), person('Ilsa Brannoch')];
    const options = { ...OPTIONS, transcript: story, layeredSecrets: false, customFieldNames: ['Level'] };
    const prompt = buildBackfillBatchPrompt({ ...options, people });
    const one = buildBackfillPrompt({ ...options, targetName: 'Ferrin', existingNpc: people[0].existingNpc, fillLooks: true });
    const gone = one.split('\n').filter(line => line && !prompt.includes(line));
    assert.ok(gone.every(line => CHANGED.slice(0, 5).some(start => line.startsWith(start))), gone.join(' | '));
    const at = text => prompt.indexOf(text);
    assert.ok(at('CUSTOM FIELDS (Level)') < at('Recent story history:'), 'the custom rule is above the window');
    assert.ok(prompt.slice(at(story) + story.length, at('Requested NPC 1')).startsWith('\nBIRTHDAY:'), 'the birthday rule right after the window, before the people');
    assert.equal(prompt.split('\nBIRTHDAY:').length - 1, 1);
    const first = prompt.slice(at('Requested NPC 1'), at('Requested NPC 2'));
    assert.match(first, /Established Stage 4 appearance forms/);
    assert.match(first, /Established custom fields/);
    assert.doesNotMatch(prompt.slice(at('Requested NPC 2')), /Established/);
    assert.doesNotMatch(prompt, /HIDDEN NOTES/);
});

test('fewer than two people, or event notes to watch: no batch prompt, and a single prompt is untouched', () => {
    assert.equal(buildBackfillBatchPrompt({ ...OPTIONS, people: PEOPLE.slice(0, 1) }), null);
    assert.equal(buildBackfillBatchPrompt({ ...OPTIONS, people: [] }), null);
    assert.equal(buildBackfillBatchPrompt({ ...OPTIONS, eventWatch: [{ key: 's1', name: 'Ferrin', event: 'x' }], people: PEOPLE.slice(0, 2) }), null);
    const text = single(PEOPLE[0]);
    assert.ok(text.startsWith("You are NPC State Delta's targeted dossier backfill extractor. The player EXPLICITLY chose to keep one NPC."));
    assert.ok(text.includes('Requested NPC: Ferrin\n') && !text.includes('answer key'));
});

// The batched Refresh's prompt (made-up names): the single prompt with its approved edits, the people after the window, one answer key each.
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildProfileRefreshPrompt, buildRefreshBatchPrompt } from '../../modules/people/core/core.js';

const WINDOW = '[m3] Narrator: Ferrin ties the boat and hums.\n[m5] Narrator: Ilsa counts copper twice.';
const npc = (name, extra = {}) => ({ id: 'npc_' + name.toLowerCase(), name, role: 'ferry hand', personality: name + ' is wary.', background: 'Born by the river.', ...extra });
const SHARED = { transcript: WINDOW, userName: 'Pell', charName: 'Narrator', turn: 9, fillBackground: true, customFieldNames: ['Level'] };
const watch = name => [{ key: 's1', name, event: name + ' shows the ring' }];

test('today\'s lines unchanged but the three edited ones, one window, each person\'s own part with their notes', () => {
    const people = [{ targetNpc: npc('Ferrin'), eventWatch: watch('Ferrin') }, { targetNpc: npc('Ilsa', { background: '' }), storedReads: { tastes: 'likes: figs', ties: [] } }];
    const prompt = buildRefreshBatchPrompt({ ...SHARED, people });
    const single = buildProfileRefreshPrompt({ ...SHARED, ...people[0] });
    const gone = single.split('\n').filter(line => line && !prompt.includes(line));
    assert.deepEqual(gone.map(line => line.slice(0, 12)), ['NPC State De', '1. Return ON', 'Target NPC: ', 'Use the exac'], gone.join(' | '));
    assert.equal(prompt.split(WINDOW).length, 2, 'the window once');
    assert.equal(prompt.split('CUSTOM FIELDS (Level)').length, 2, 'the custom rule once');
    const [, first, second] = prompt.split(/\nTarget NPC \d \(answer key /);
    assert.ok(first.startsWith('"npc_ferrin"): Ferrin (npc_ferrin)') && second.startsWith('"npc_ilsa"): Ilsa (npc_ilsa)'));
    assert.ok(first.includes('Ferrin is wary') && !first.includes('Ilsa is wary') && first.includes('shows the ring') && !first.includes('FILL BACKGROUND'));
    assert.ok(second.includes('Ilsa is wary') && second.includes('likes: figs') && second.includes('FILL BACKGROUND') && !second.includes('shows the ring'));
    assert.ok(prompt.endsWith('Answer keys: "npc_ferrin", "npc_ilsa". Output that one JSON object only.'));
    assert.match(prompt, /Never put one person's facts, habits, words or quotes in another's answer/);
    assert.match(prompt, /keyed by their answer key/);
});

test('one person or nobody: no batch prompt', () => {
    assert.equal(buildRefreshBatchPrompt({ ...SHARED, people: [{ targetNpc: npc('Ferrin') }] }), null);
    assert.equal(buildRefreshBatchPrompt({ ...SHARED }), null);
});

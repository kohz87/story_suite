// The tracking model's small rules: which kinds are its own, what a late line may add, and the order of its prompt.
import test from 'node:test';
import assert from 'node:assert/strict';
import { isShownKind, isTrackedLine } from '../../../core/tracker/kinds.js';
import { refusedWhy } from '../../../modules/assist/safety.js';
import { trackerPrompt } from '../../../modules/assist/tracker.js';

test('its kinds are the people, their thoughts and the choices; nothing of value', () => {
    for (const line of ['~ npc Mira | goal: rest', '+ npc Mira | clerk', '+ milestone Mira — a promise', '~ chatter Mira: hm', '? choice Leave', '~ tie Mira | with: Sai', '+ pregnancy Pip | by: Asta']) assert.equal(isTrackedLine(line), true, line);
    for (const line of ['+ coin 3', '- item Rope', '~ place Mill', '+ present Mira', '? check stealth', '~ reveal Mira | opened: x', 'npc', '']) assert.equal(isTrackedLine(line), false, line);
    assert.deepEqual(['chatter', 'choice', 'npc'].map(isShownKind), [true, true, false]);
});

test('a late line may add a new person or a turning point, never value', () => {
    const late = { late: true };
    for (const kind of ['present', 'npc', 'milestone', 'pregnancy']) assert.equal(refusedWhy({ op: '+', kind, name: 'Mira' }, null, late), '', kind);
    for (const kind of ['item', 'coin', 'quest', 'world', 'skill']) assert.notEqual(refusedWhy({ op: '+', kind, name: 'x' }, null, late), '', kind);
});

test('the fixed part comes first and the reply last, with the reader named', () => {
    const base = { rules: 'R', meters: 'M', grammar: ['~ chatter Name: x'], persona: 'Astra', dossiers: 'D', context: 'C', written: ['~ npc Sai | goal: eat'], message: 'I wave to {{user}}.' };
    const one = trackerPrompt({ ...base, story: 'First.' });
    const two = trackerPrompt({ ...base, story: 'Second.', dossiers: 'E' });
    const at = one.indexOf('The people as recorded');
    assert.equal(one.slice(0, at), two.slice(0, at));
    assert.ok(one.trimEnd().endsWith('"""\nFirst.\n"""'));
    assert.ok(one.includes('I wave to Astra.') && one.includes('Already recorded:\n~ npc Sai | goal: eat'));
});

test('who is with young already is told after the names, and only when someone is', () => {
    const base = { grammar: [], persona: 'Astra', story: 'First.' };
    assert.match(trackerPrompt({ ...base, expecting: ['Pip', 'Mira'] }), /Known to be with young already:\nPip, Mira/);
    assert.doesNotMatch(trackerPrompt({ ...base, expecting: [] }), /with young/);
});

test('the choices are asked for after the reply, only while they are on and not written yet', () => {
    const input = { grammar: ['~ chatter Name: x', '? choice Climb the wall (2 to 4)'], persona: 'Astra', story: 'First.' };
    assert.match(trackerPrompt(input), /"""\nFirst\.\n"""\n\nLast, always write 2 to 4 \? choice lines: .* what Astra could do next/);
    assert.doesNotMatch(trackerPrompt({ ...input, grammar: ['~ chatter Name: x'] }), /Last, always/);
    assert.doesNotMatch(trackerPrompt({ ...input, written: ['? choice Leave'] }), /Last, always/);
});

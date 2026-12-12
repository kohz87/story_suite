// Which of the reader's skills a reply's own kills were made with, read from its death receipts (rule mark killPractice).
import test from 'node:test';
import assert from 'node:assert/strict';
import { killSkills } from '../../../modules/skills/kill-practice.js';

const rows = [{ id: 'sk_a', name: 'Mori' }, { id: 'sk_b', name: 'Riding' }, { id: 'sk_c', name: 'Weapon throwing' }, { id: 'sk_d', name: 'C++ (odd' }];
const death = byYou => ({ type: 'capture.npc', data: { key: 'npc_x', died: true, ...(byYou ? { byYou } : {}) } });

test('a skill named as whole words counts: one word as written, several in any case', () => {
    const of = how => killSkills([death(how)], rows);
    assert.deepEqual(of('Rav severed his soul with a thin pass of Mori.'), ['sk_a']);
    assert.deepEqual(of('Rav killed her with Mori after a Weapon Throwing volley'), ['sk_a', 'sk_c']);
    assert.deepEqual(of('trampled while riding from Rav into the Morituri camp'), []);
    assert.deepEqual(of('Rav used C++ (odd) words'), ['sk_d'], 'a name is never read as a pattern');
    const more = [{ id: 'sk_s', name: 'Shadow' }, { id: 'sk_t', name: 'Shadow Step' }, { id: 'sk_r', name: "Reaper's Edge" }];
    assert.deepEqual(killSkills([death('Rav cut her down with Shadow Step')], more), ['sk_t'], 'the longer name only');
    assert.deepEqual(killSkills([death('Rav’s Reaper’s Edge took her')], more), ['sk_r'], 'either apostrophe');
});

test('a death the reader is not named in, another receipt, and nothing at all give none', () => {
    assert.deepEqual(killSkills([death(null), { type: 'capture.npc', data: { byYou: 'with Mori' } }, null, {}], rows), []);
    assert.deepEqual([killSkills(undefined, rows), killSkills([death('Rav, Mori')], undefined)], [[], []]);
});

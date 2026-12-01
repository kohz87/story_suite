import test from 'node:test';
import assert from 'node:assert/strict';
import { makeState, replay, run, write } from './helpers.js';
import { standingOf } from '../../../modules/skills/row.js';

const entries = [{ name: 'Archery', rank: 'Adept', cost: 'straining', description: 'Bows' }, { name: 'Lockpicking' }];

test('skills.create names the character and adds the starting skills in one write; a retry is the same write', () => {
    const id = write();
    const payload = { write: id, name: 'Wessel', skills: entries };
    const first = run(makeState(), 'skills.create', payload);
    assert.equal(first.ok, true, first.message);
    const slice = first.state.domains.skills;
    assert.equal(slice.name, 'Wessel');
    assert.deepEqual(Object.values(slice.skills).map(row => [row.name, standingOf(row).rank, row.cost, standingOf(row).progress]), [['Archery', 2, 'straining', 0], ['Lockpicking', 0, 'free', 0]]);
    const again = run(first.state, 'skills.create', payload);
    assert.deepEqual(again.state.domains.skills, slice);
    assert.deepEqual(replay(makeState(), [first]).domains, first.state.domains);
});

test('skills.create is all or none, and only the reader makes a character', () => {
    const bad = run(makeState(), 'skills.create', { write: write(), name: 'Wessel', skills: [...entries, { name: 'Sailing', rank: 'Admiral' }] });
    assert.equal(bad.code, 'INVALID');
    assert.equal(run(makeState(), 'skills.create', { write: write(), name: '', skills: [] }).code, 'INVALID');
    assert.equal(run(makeState(), 'skills.create', { write: write(), name: 'Wessel', skills: [] }, { cause: 'story' }).code, 'REFUSED');
    const first = run(makeState(), 'skills.create', { write: write(), name: 'Wessel', skills: entries });
    assert.equal(run(first.state, 'skills.create', { write: write(), name: 'Wessel', skills: [{ name: 'archery' }] }).code, 'REFUSED');
});

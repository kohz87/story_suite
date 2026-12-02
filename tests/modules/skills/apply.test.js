import test from 'node:test';
import assert from 'node:assert/strict';
import { makeState, replay, run, write } from './helpers.js';
import { standingOf } from '../../../modules/skills/row.js';

const entries = [{ name: 'Archery', rank: 'Adept', cost: 'straining', progress: 30, description: 'Bows' }, { name: 'Lockpicking' }];
const rowsOf = state => Object.values(state.domains.skills.skills).map(row => [row.name, standingOf(row).rank, standingOf(row).progress, row.cost]);

test('skills.apply adds new skills in one write; a retry is the same write; replay gives the same state', () => {
    const payload = { write: write(), skills: entries };
    const first = run(makeState(), 'skills.apply', payload);
    assert.equal(first.ok, true, first.message);
    assert.deepEqual(rowsOf(first.state), [['Archery', 2, 30, 'straining'], ['Lockpicking', 0, 0, 'free']]);
    const again = run(first.state, 'skills.apply', payload);
    assert.deepEqual(again.state.domains.skills, first.state.domains.skills);
    assert.deepEqual(replay(makeState(), [first]).domains, first.state.domains);
});

test('the same name updates only the fields given; an id renames; remove takes a skill away', () => {
    const first = run(makeState(), 'skills.apply', { write: write(), skills: entries });
    const [archery, lock] = Object.keys(first.state.domains.skills.skills);
    const next = run(first.state, 'skills.apply', { write: write(), skills: [{ name: 'archery', description: 'Bows and slings' }, { id: lock, name: 'Picking' }], remove: [] });
    assert.equal(next.ok, true, next.message);
    assert.deepEqual(rowsOf(next.state), [['Archery', 2, 30, 'straining'], ['Picking', 0, 0, 'free']]);
    assert.equal(next.state.domains.skills.skills[archery].description, 'Bows and slings');
    const last = run(next.state, 'skills.apply', { write: write(), remove: [lock] });
    assert.deepEqual(rowsOf(last.state), [['Archery', 2, 30, 'straining']]);
});

test('skills.apply is all or none, and only the reader applies', () => {
    const state = run(makeState(), 'skills.apply', { write: write(), skills: entries }).state;
    const bad = run(state, 'skills.apply', { write: write(), skills: [{ name: 'Sailing' }, { name: 'Diving', rank: 'Admiral' }] });
    assert.equal(bad.code, 'INVALID');
    assert.equal(bad.state, state);
    assert.equal(run(state, 'skills.apply', { write: write(), skills: [{ name: 'Sailing' }, { id: 'sk_zzzzzzzz', name: 'X' }] }).code, 'NOT_FOUND');
    assert.equal(run(state, 'skills.apply', { write: write(), skills: [{ name: 'Sailing' }] }, { cause: 'story' }).code, 'REFUSED');
    assert.equal(run(state, 'skills.apply', { write: write(), skills: [{ rank: 'Adept' }] }).code, 'INVALID');
    const [id] = Object.keys(state.domains.skills.skills);
    assert.equal(run(state, 'skills.apply', { write: write(), skills: [{ id, name: 'Lockpicking' }] }).code, 'REFUSED');
    const many = Array.from({ length: 41 }, (_, at) => ({ name: `Skill ${at}` }));
    assert.equal(run(makeState(), 'skills.apply', { write: write(), skills: many }).code, 'LIMITED');
});

test('a fresh entry is refused when the name is taken (no silent overwrite); an entry that is not fresh updates', () => {
    const first = run(makeState(), 'skills.apply', { write: write(), skills: entries });
    const clash = run(first.state, 'skills.apply', { write: write(), skills: [{ name: 'archery', fresh: true }] });
    assert.equal(clash.code, 'REFUSED');
    assert.equal(run(first.state, 'skills.apply', { write: write(), skills: [{ name: 'Sailing', fresh: true }, { name: 'sailing', fresh: true }] }).code, 'REFUSED');
    assert.equal(run(first.state, 'skills.apply', { write: write(), skills: [{ name: 'Sailing', fresh: true }] }).ok, true);
});

test('reader stores the persona name, so a line naming the reader finds them; replay gives the same state', () => {
    const made = run(makeState(), 'skills.apply', { write: write(), reader: ' Astra ' });
    assert.equal(made.ok, true, made.message);
    assert.equal(made.state.domains.skills.name, 'Astra');
    assert.equal(run(makeState(), 'skills.apply', { write: write(), reader: 5 }).code, 'INVALID');
    assert.deepEqual(replay(makeState(), [made]).domains, made.state.domains);
});

test('a persona name over 40 characters is cut, not refused, so the skills in the same write still go in', () => {
    const made = run(makeState(), 'skills.apply', { write: write(), reader: 'A'.repeat(90), skills: [{ name: 'Swimming', fresh: true }] });
    assert.equal(made.ok, true, made.message);
    assert.equal(made.state.domains.skills.name.length, 40);
});
